import { randomUUID } from "node:crypto";
import type { SpawnOptions } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CodexError } from "@job-board/ai-codex";
import { interviewMessages, interviewSuggestions, profileSources } from "@job-board/db/schema";
import { expect, it, vi } from "vitest";
import {
  changeProfile,
  readProfile,
  selectProfileFacts,
  writeAgentFact,
} from "@/features/profile/server/service";
import { disconnectSource, SourceError } from "@/features/sources/server/service";
import type { SourceEvidence } from "@/features/sources/server/types";
import { deleteInterviews } from "@/features/storage/server/service";
import { applyMigrations } from "../../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../../packages/db/test/helpers.ts";
import { runInterview } from "./coordinator";
import { interview, type Reply, type TurnInput } from "./interviewer";
import { acceptCommand, details, history, readMessages, type Claim } from "./store";

vi.mock("server-only", () => ({}));
// Exercise the real provider contract for one interview while keeping the CLI entirely offline.
vi.mock("node:child_process", async (importOriginal) => {
  const child = await importOriginal<typeof import("node:child_process")>();
  const fixture = fileURLToPath(new URL("./interview.fixture.mjs", import.meta.url));
  return {
    ...child,
    spawn: (_command: string, args: string[], options: SpawnOptions) =>
      child.spawn(process.execPath, [fixture, ...args], options),
  };
});
const built = "Made exports resumable";
const addition: Reply["changes"][number] = {
  action: "add",
  section: "Projects",
  group: null,
  statementId: null,
  text: built,
  title: null,
  startDate: null,
  endDate: null,
  basis: "attributed",
  quote: built,
};
const answer: Reply = {
  reply: "Who benefited from this work?",
  changes: [addition],
  nextChoice: null,
  scopeComplete: false,
  readyToFinish: false,
};

function required<T>(value: T | undefined): T {
  if (!value) throw new Error("Missing test fixture.");
  return value;
}
function setup() {
  const workspace = temporaryWorkspace();
  const connection = workspace.connect();
  const db = connection.db;
  applyMigrations({
    db,
    migrationsDirectory: fileURLToPath(
      new URL("../../../../../../packages/db/drizzle", import.meta.url),
    ),
  });
  const id = randomUUID();
  const sourceId = randomUUID();
  db.insert(profileSources)
    .values({
      id: sourceId,
      kind: "github",
      value: "sam",
      label: "@sam",
      createdAt: new Date().toISOString(),
    })
    .run();
  const choice = {
    key: "tools/exports",
    label: "Export tools",
    reason: "Merged a change",
    sourceId,
  };
  const services = {
    survey: vi.fn<() => Promise<(typeof choice)[]>>(async () => [choice]),
    read: vi.fn<() => Promise<SourceEvidence>>(async () => ({
      text: built,
      key: choice.key,
      attribution: "Sam",
    })),
    reserve: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    generate: vi.fn<(input: TurnInput) => Promise<Reply>>().mockResolvedValue(answer),
  };
  const send = (text: string, version = 0, targetId: string | null = null) =>
    required(
      acceptCommand(db, {
        action: "message",
        version,
        id,
        text,
        targetId,
        requestId: randomUUID(),
      }),
    );
  const research = () =>
    required(
      acceptCommand(db, {
        action: "research",
        version: 0,
        id,
        sourceIds: [sourceId],
        text: "",
        requestId: randomUUID(),
        targetId: null,
      }),
    );
  const version = () => details(db, id).interview.version;
  const run = (claim: Claim) => runInterview(db, claim, services);
  return {
    db,
    workspace,
    connection,
    services,
    id,
    sourceId,
    choice,
    send,
    run,
    research,
    version,
  };
}

it("delivers an explicit statement and a follow-up through the actual AI SDK and CLI contract", async () => {
  const { db, id, send } = setup();
  vi.stubEnv("JOB_BOARD_CODEX_PATH", undefined);
  try {
    await runInterview(db, send("I built the recovery tool."));
    expect(details(db, id).interview).toMatchObject({ state: "waiting", detail: null });
    const saved = required(selectProfileFacts(db)[0]);
    expect(saved).toMatchObject({ section: "Projects", text: "Built the recovery tool." });
    expect(readMessages(db, { id }).messages).toMatchObject([
      { role: "candidate", text: "I built the recovery tool." },
      { role: "interviewer", text: "Who used the recovery tool?", changes: [{ id: saved.id }] },
    ]);
  } finally {
    vi.unstubAllEnvs();
  }
});

it("records explicit work, separates interpretations and leaves the decision to finish with the candidate", async () => {
  const { db, id, services, run, send, version } = setup();
  services.generate.mockResolvedValueOnce({
    ...answer,
    changes: [
      { ...addition, basis: "explicit" },
      { ...addition, text: "Led the exports team", basis: "suggestion" },
    ],
    readyToFinish: true,
  });
  await run(send(built + ". My teammate built the browser controls."));
  expect(selectProfileFacts(db)).toMatchObject([{ text: built }]);
  const { suggestions, interview } = details(db, id);
  expect(interview).toMatchObject({ state: "waiting", readyToFinish: true });
  expect(suggestions).toMatchObject([
    { description: expect.stringContaining("Led the exports team") },
  ]);
  acceptCommand(db, {
    id,
    action: "dismiss",
    version: version(),
    suggestionId: required(suggestions[0]).id,
  });
  const fact = required(readProfile(db).statements[0]);
  services.generate.mockResolvedValueOnce({
    ...answer,
    changes: [
      {
        ...addition,
        action: "move",
        statementId: fact.id,
        section: "Experience",
        group: "Northwind",
      },
    ],
  });
  await run(send("Let's explore the rest of that work.", version()));
  expect(readProfile(db).sections.map((s) => s.title)).toEqual(["Projects"]);
  acceptCommand(db, {
    id,
    action: "accept",
    version: version(),
    suggestionId: required(details(db, id).suggestions[0]).id,
  });
  expect(selectProfileFacts(db)).toMatchObject([
    { text: built, section: "Experience", group: "Northwind" },
  ]);
});

it("follows a qualitative outcome, keeps credit with the team and moves on after a skip", async () => {
  const { db, id, services, run, send, version } = setup();
  const decision = "I designed the retry control. My teammate implemented it.";
  const outcome = "Support could recover exports without calling engineering.";
  const skip = "Skip this question and move to another topic.";
  services.generate
    .mockResolvedValueOnce({
      ...answer,
      reply: "Who used the retry control?",
      changes: [{ ...addition, basis: "explicit", text: decision, quote: decision }],
    })
    .mockResolvedValueOnce({
      ...answer,
      reply: "How did you decide which exports could be retried?",
      changes: [{ ...addition, basis: "explicit", text: outcome, quote: outcome }],
    })
    .mockResolvedValueOnce({
      ...answer,
      reply: "We've covered your design and the team's outcome. Finish here?",
      readyToFinish: true,
      changes: [],
    })
    .mockResolvedValueOnce({
      ...answer,
      reply: "Which other workflow did you simplify?",
      changes: [],
    });
  await run(send(decision));
  for (const text of [outcome, skip]) await run(send(text, version()));
  expect(services.generate.mock.calls[2]?.[0].prompt.history.map((m) => m.text)).toEqual([
    decision,
    "Who used the retry control?",
    outcome,
    "How did you decide which exports could be retried?",
    skip,
  ]);
  expect(selectProfileFacts(db).map((f) => f.text)).toEqual([decision, outcome]);
  expect(details(db, id).interview.readyToFinish).toBe(true);
  await run(send("Let's talk about onboarding.", version()));
  expect(details(db, id).interview).toMatchObject({ state: "waiting", readyToFinish: false });
  acceptCommand(db, { id, version: version(), action: "finish" });
  expect(details(db, id).interview.state).toBe("finished");
  expect(services.generate).toHaveBeenCalledTimes(4);
});

it("preserves corrected work through a reserve pause, restart, resume and deletion during a late reply", async () => {
  const { db, id, services, run, workspace, connection, research, choice } = setup();
  const corrected = "I designed export recovery. A teammate implemented the worker.";
  expect(selectProfileFacts(db)).toEqual([]);
  services.survey.mockResolvedValueOnce([choice, { ...choice, key: "tools/worker" }]);
  services.reserve.mockImplementation(async () =>
    services.generate.mock.calls.length ? "Weekly reserve reached." : null,
  );
  await run(research());
  expect(details(db, id).interview.paused).toBe("Weekly reserve reached.");
  const original = required(readProfile(db).statements[0]);
  expect(original.text).toBe(built);
  changeProfile(db, {
    action: "edit",
    id: original.id,
    revision: original.revision,
    startDate: null,
    endDate: null,
    text: corrected,
  });
  connection.close();
  const reopened = workspace.connect().db;
  expect(history(reopened)).toMatchObject([{ paused: "Weekly reserve reached." }]);
  expect(readMessages(reopened, { id }).messages.at(-1)?.text).toBe(answer.reply);
  expect(services.generate).toHaveBeenCalledTimes(1);
  services.reserve.mockResolvedValue(null);
  services.generate.mockImplementationOnce(async () => {
    deleteInterviews(reopened, [id]);
    return answer;
  });
  const resume = required(
    acceptCommand(reopened, {
      id,
      action: "resume",
      requestId: randomUUID(),
      version: details(reopened, id).interview.version,
    }),
  );
  await runInterview(reopened, resume, services);
  const resumed = required(services.generate.mock.calls[1])[0];
  expect(resumed.evidence?.choice.key).toBe("tools/worker");
  expect(resumed.prompt.profile).toMatchObject([{ text: corrected }]);
  expect(resumed.prompt.history).toEqual([]);
  expect(history(reopened)).toEqual([]);
  expect(reopened.select().from(interviewMessages).all()).toEqual([]);
  expect(reopened.select().from(interviewSuggestions).all()).toEqual([]);
  expect(reopened.select().from(profileSources).all()).toHaveLength(1);
  expect(selectProfileFacts(reopened)).toMatchObject([{ text: corrected }]);
});

it("changes the question during the same interview, discards a late edit and retains an unrelated finding", async () => {
  const { db, id, services, run, send, version } = setup();
  const initial = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    text: "Implemented offline search",
  });
  const correction = "I designed offline search. My teammate built the index.";
  services.generate
    .mockImplementationOnce(async () => {
      changeProfile(db, {
        action: "edit",
        id: initial.id,
        revision: initial.revision,
        startDate: null,
        endDate: null,
        text: correction,
      });
      return {
        ...answer,
        reply: "How did you index the data?",
        changes: [
          { ...addition, action: "edit", statementId: initial.id, text: "Led indexing" },
          addition,
        ],
      };
    })
    .mockResolvedValue({
      ...answer,
      reply: "How did you show which results could still open?",
      changes: [],
    });
  await run(send("I led the indexing project", 0, initial.id));
  expect(services.generate).toHaveBeenCalledTimes(2);
  const updated = required(services.generate.mock.calls[1])[0].prompt;
  expect(updated).toMatchObject({ selected: correction, history: [] });
  expect(updated.correction).toBeTruthy();
  expect(readMessages(db, { id }).messages.map((m) => m.text)).not.toContain(
    "How did you index the data?",
  );
  expect(details(db, id).suggestions).toMatchObject([
    { description: expect.stringContaining(built) },
  ]);
  expect(selectProfileFacts(db)).toMatchObject([{ text: correction }]);
  await run(send("Tell me more.", version()));
  expect(JSON.stringify(services.generate.mock.calls.at(-1)?.[0].prompt)).not.toContain(
    "I led the indexing project",
  );
  const current = required(readProfile(db).statements[0]);
  changeProfile(db, { action: "delete", id: current.id, revision: current.revision });
  await run(send("Next topic", version()));
  expect(services.generate.mock.calls.at(-1)?.[0].prompt.selected).toContain("removed");
});

it("pauses before spending, permits a message and explicitly resumes the saved research topic after restart", async () => {
  const { db, workspace, connection, id, services, run, send, research, version } = setup();
  services.reserve
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce("Weekly limit reached the reserve.");
  await run(research());
  expect(services.generate).not.toHaveBeenCalled();
  expect(details(db, id).interview.paused).toContain("Weekly");
  services.generate.mockResolvedValueOnce({ ...answer, changes: [] });
  await run(send("Skip to my next project", version()));
  expect(services.generate).toHaveBeenCalledTimes(1);
  expect(details(db, id).interview.paused).toContain("Weekly");
  connection.close();
  const reopened = workspace.connect().db;
  const resume = () =>
    required(
      acceptCommand(reopened, {
        id,
        action: "resume",
        version: details(reopened, id).interview.version,
        requestId: randomUUID(),
      }),
    );
  services.generate.mockRejectedValueOnce(new CodexError("exhausted"));
  await runInterview(reopened, resume(), services);
  expect(details(reopened, id).interview.paused).toContain("usage limit");
  await runInterview(reopened, resume(), services);
  expect(selectProfileFacts(reopened)).toMatchObject([
    { section: "GitHub", group: "tools/exports", text: built },
  ]);
  expect(services.survey).toHaveBeenCalledTimes(1);
});

it("rejects late writes on disconnect and continues after partial failure using only authorized material", async () => {
  const { db, id, sourceId, choice, services, run, research } = setup();
  services.survey.mockResolvedValueOnce([{ ...choice, key: "missing" }, choice]);
  services.read.mockRejectedValueOnce(new SourceError("Access denied."));
  services.generate.mockImplementationOnce(async () => {
    disconnectSource(db, sourceId);
    return answer;
  });
  await run(research());
  expect(selectProfileFacts(db)).toEqual([]);
  const messages = readMessages(db, { id }).messages.map((m) => m.text);
  expect(messages.join(" ")).toContain("Access denied.");
  expect(messages.join(" ")).toContain("disconnected");
  expect(messages).not.toContain(answer.reply);
});

it("reorders work on steering, rejects a cancelled result and allows explicit retry after an invalid reply", async () => {
  const { db, id, choice, services, run, send, research, version } = setup();
  const steering = "Look at tools/cloud too";
  services.survey
    .mockImplementationOnce(async () => {
      expect(
        acceptCommand(db, {
          id,
          action: "message",
          text: steering,
          version: version(),
          targetId: null,
          requestId: randomUUID(),
        }),
      ).toBeUndefined();
      return [choice];
    })
    .mockResolvedValueOnce([choice, { ...choice, key: "tools/cloud" }]);
  services.generate.mockImplementationOnce(async () => {
    acceptCommand(db, { action: "stop", id, version: version() });
    return answer;
  });
  await run(research());
  expect(services.generate.mock.calls[0]?.[0].evidence?.choice.key).toBe("tools/cloud");
  expect(selectProfileFacts(db)).toEqual([]);
  expect(details(db, id).interview.state).toBe("stopped");
  services.generate.mockResolvedValueOnce({ ...answer, reply: "" });
  await run(send("I designed the retry controls.", version()));
  expect(details(db, id).interview.state).toBe("interrupted");
  expect(services.generate).toHaveBeenCalledTimes(2);
  await run(
    required(
      acceptCommand(db, { id, version: version(), action: "retry", requestId: randomUUID() }),
    ),
  );
  expect(services.generate).toHaveBeenCalledTimes(3);
  expect(details(db, id).interview.state).toBe("waiting");
});

it("honors a narrower scope without reading the remaining repositories", async () => {
  const { db, id, services, choice, sourceId, run } = setup();
  const text = "Please look only at tools/cloud.";
  services.survey.mockResolvedValueOnce([choice, { ...choice, key: "tools/cloud" }]);
  services.generate.mockResolvedValueOnce({ ...answer, scopeComplete: true });
  await run(
    required(
      acceptCommand(db, {
        action: "research",
        id,
        version: 0,
        targetId: null,
        requestId: randomUUID(),
        text,
        sourceIds: [sourceId],
      }),
    ),
  );
  expect(services.generate.mock.calls[0]?.[0].prompt.researchDirection).toBe(text);
  expect(services.generate.mock.calls[0]?.[0].evidence?.choice.key).toBe("tools/cloud");
  expect(services.read).toHaveBeenCalledTimes(1);
  expect(details(db, id).interview.state).toBe("waiting");
});

it("records fresh work after a correction but never attributes the repository description", async () => {
  const { db, services, run, research } = setup();
  const now = Date.now();
  const time = vi.spyOn(Date, "now").mockReturnValue(now - 1000);
  const fact = writeAgentFact(db, { action: "add", section: "Projects", text: "Built the API" });
  changeProfile(db, { action: "delete", id: fact.id, revision: fact.revision });
  time.mockReturnValue(now);
  const description = "Built a new database";
  services.read.mockResolvedValueOnce({
    key: "tools/cloud",
    text: description + ". " + built,
    attribution: "Sam",
    activity: [{ key: "pulls/7", text: built, date: now - 500 }],
  });
  services.generate.mockResolvedValueOnce({
    ...answer,
    changes: [addition, { ...addition, text: description, quote: description }],
  });
  await run(research());
  expect(selectProfileFacts(db)).toMatchObject([{ text: built }]);
});

it("keeps a removed fact out of the profile when rediscovered through another source", async () => {
  const { db, id, services, run, research, version } = setup();
  await run(research());
  const fact = required(readProfile(db).statements[0]);
  changeProfile(db, { action: "delete", id: fact.id, revision: fact.revision });
  const other = randomUUID();
  db.insert(profileSources)
    .values({
      id: other,
      kind: "website",
      value: "https://example.com",
      label: "Portfolio",
      createdAt: new Date().toISOString(),
    })
    .run();
  services.survey.mockResolvedValueOnce([
    { sourceId: other, key: other, label: "Portfolio", reason: "Selected" },
  ]);
  services.read.mockResolvedValueOnce({ key: "web", text: built, attribution: "Candidate" });
  await run(
    required(
      acceptCommand(db, {
        id,
        action: "research",
        version: version(),
        sourceIds: [other],
        text: "",
        requestId: randomUUID(),
        targetId: null,
      }),
    ),
  );
  expect(selectProfileFacts(db)).toHaveLength(0);
  const suggestionId = required(details(db, id).suggestions[0]).id;
  acceptCommand(db, { id, version: version(), action: "accept", suggestionId });
  expect(selectProfileFacts(db)).toMatchObject([{ text: built }]);
});

it("finishes a multi-source run with one timed answer informed by the earlier findings", async () => {
  const { db, id, services, choice, run, research } = setup();
  services.survey.mockResolvedValueOnce([choice, { ...choice, key: "tools/worker" }]);
  const finding = "I found a recovery tool in the exports project.";
  services.generate.mockResolvedValueOnce({ ...answer, reply: finding, changes: [] });
  await run(research());
  expect(services.generate).toHaveBeenCalledTimes(2);
  expect(services.generate.mock.calls[1]?.[0].prompt.history).toEqual([
    { role: "progress", text: finding },
  ]);
  const { messages } = readMessages(db, { id });
  expect(messages.at(-2)).toMatchObject({ role: "progress", text: finding, durationMs: null });
  expect(messages.filter((m) => m.role === "interviewer")).toMatchObject([
    { text: answer.reply, durationMs: expect.any(Number) },
  ]);
  expect(details(db, id).interview.state).toBe("waiting");
});

it("skips excluded projects and discards a late reply if its repository was hidden during the turn", async () => {
  const { db, id, services, choice, run, research } = setup();
  changeProfile(db, { action: "hideRepository", repository: "tools/practice" });
  services.survey.mockResolvedValueOnce([{ ...choice, key: "tools/practice" }, choice]);
  services.generate.mockImplementationOnce(async () => {
    changeProfile(db, { action: "hideRepository", repository: choice.key });
    return answer;
  });
  await run(research());
  expect(services.read).toHaveBeenCalledTimes(1);
  expect(services.generate).toHaveBeenCalledTimes(1);
  expect(services.generate.mock.calls[0]?.[0].evidence?.choice.key).toBe(choice.key);
  const { messages } = readMessages(db, { id });
  expect(messages.map((m) => m.text)).not.toContain(answer.reply);
  expect(messages.at(-1)).toMatchObject({ role: "progress", durationMs: expect.any(Number) });
  expect(details(db, id)).toMatchObject({ interview: { state: "waiting" }, suggestions: [] });
  expect(selectProfileFacts(db)).toEqual([]);
});

it("attaches an explicit achievement to the selected position and sends the relationship on the next turn", async () => {
  const { db, run, services, send, version } = setup();
  const position = writeAgentFact(db, {
    action: "add",
    section: "Work experience",
    group: "Northwind",
    title: "Engineer",
    text: "Built export tools.",
  });
  services.generate.mockResolvedValueOnce({
    ...answer,
    changes: [
      { ...addition, statementId: position.id, basis: "explicit" },
      { ...addition, statementId: randomUUID(), text: "Unrelated", basis: "explicit" },
    ],
  });
  await run(send(built, 0, position.id));
  expect(selectProfileFacts(db)).toMatchObject([
    { text: "Engineer", parentId: null },
    { text: "Built export tools.", parentId: position.id },
    { text: built, section: "Work experience", group: "Northwind", parentId: position.id },
  ]);
  services.generate.mockResolvedValueOnce({ ...answer, changes: [] });
  await run(send("The support team.", version()));
  expect(services.generate.mock.calls[1]?.[0].prompt.profile).toMatchObject([
    { id: position.id },
    { text: built, parentId: position.id },
    { text: "Built export tools.", parentId: position.id },
  ]);
});

it("lets Send review only selected sources named by the candidate, using the same model for every step", async () => {
  const { db, id, services, sourceId } = setup();
  const linkedIn = randomUUID();
  const url = "https://www.linkedin.com/in/sam/";
  db.insert(profileSources)
    .values({
      id: linkedIn,
      kind: "social",
      label: url,
      value: url,
      createdAt: new Date().toISOString(),
    })
    .run();
  const cv = randomUUID();
  db.insert(profileSources)
    .values({
      id: cv,
      kind: "file",
      label: "CV.pdf",
      value: "private-upload-key",
      createdAt: new Date().toISOString(),
    })
    .run();
  const text = "Please check my LinkedIn profile for my job titles.";
  const options = { model: "selected-model", reasoning: "high" } as const;
  const claim = required(
    acceptCommand(db, {
      action: "message",
      version: 0,
      id,
      text,
      targetId: null,
      requestId: randomUUID(),
      sourceIds: [cv, linkedIn],
      options,
    }),
  );
  const generate = vi.fn<typeof interview>(interview);
  services.survey.mockResolvedValueOnce([
    { key: linkedIn, sourceId: linkedIn, label: url, reason: "Read your public profile" },
  ]);
  services.read.mockResolvedValueOnce({ key: linkedIn, text: "Engineer", attribution: "Sam" });
  await runInterview(db, claim, { ...services, generate });
  const input = required(generate.mock.calls[0])[0];
  expect(input.prompt.selectedSources).toHaveLength(2);
  expect(input.prompt.selectedSources).toContainEqual(
    expect.objectContaining({ kind: "file", label: "CV.pdf" }),
  );
  expect(JSON.stringify(input.prompt)).not.toMatch(/@sam|private-upload-key/);
  expect(input.sources.map((s) => s.id)).not.toContain(sourceId);
  expect(services.survey).toHaveBeenCalledExactlyOnceWith(
    db,
    linkedIn,
    expect.any(AbortSignal),
    text,
  );
  expect(generate).toHaveBeenCalledTimes(2);
  expect(generate.mock.calls[1]?.[0].prompt).toMatchObject({
    researchDirection: text,
    evidence: { project: url, text: "Engineer" },
  });
  for (const call of generate.mock.calls) expect(call.at(-1)).toEqual(options);
  expect(services.reserve).toHaveBeenCalledWith(db, expect.any(AbortSignal), options.model);
  expect(readMessages(db, { id }).messages.at(-1)?.text).toBe("You worked as an engineer.");
  expect(selectProfileFacts(db)).toHaveLength(0);
});

it("does not survey a source for an ordinary reply or if it was disconnected while deciding", async () => {
  const { db, id, services, run, sourceId, version } = setup();
  const send = (text: string, revision = 0) =>
    required(
      acceptCommand(db, {
        action: "message",
        id,
        text,
        targetId: null,
        requestId: randomUUID(),
        sourceIds: [sourceId],
        version: revision,
      }),
    );
  services.generate.mockResolvedValueOnce({ ...answer, changes: [], requestedSources: [] });
  await run(send("I use GitHub at work."));
  expect(services.generate.mock.calls[0]?.[0].prompt.selectedSources).toEqual([
    { number: 1, kind: "github", label: "@sam", mention: "$github:sam" },
  ]);
  services.generate.mockImplementationOnce(async () => {
    disconnectSource(db, sourceId);
    return { ...answer, requestedSources: [1] };
  });
  await run(send("Check my GitHub.", version()));
  expect(services.survey).not.toHaveBeenCalled();
  expect(services.read).not.toHaveBeenCalled();
  expect(readMessages(db, { id }).messages.at(-1)?.text).toMatch(/sources changed/);
});

it("reports an inaccessible single source instead of counting a failed read as evidence", async () => {
  const { db, id, services, run, research } = setup();
  services.read.mockRejectedValueOnce(new SourceError("This page requires sign-in."));
  await run(research());
  expect(services.generate).not.toHaveBeenCalled();
  expect(readMessages(db, { id }).messages.at(-1)?.text).toMatch(/requires sign-in/);
});

it("keeps a mentioned file scoped even on Retry and rejects a disconnected mention before generation", async () => {
  const { db, id, services, run, sourceId, version } = setup();
  const file = randomUUID();
  db.insert(profileSources)
    .values({
      id: file,
      kind: "file",
      label: "My CV.pdf",
      value: "private-upload",
      createdAt: new Date().toISOString(),
    })
    .run();
  const text = "Please review $file:My-CV.pdf";
  const send = () =>
    acceptCommand(db, {
      action: "message",
      version: version(),
      id,
      text,
      targetId: null,
      requestId: randomUUID(),
      sourceIds: [file, sourceId],
    });
  const claim = required(
    acceptCommand(db, {
      action: "message",
      version: 0,
      id,
      text,
      targetId: null,
      requestId: randomUUID(),
      sourceIds: [file, sourceId],
    }),
  );
  services.generate.mockRejectedValueOnce(new CodexError("invalid-response"));
  await run(claim);
  expect(details(db, id).interview.state).toBe("interrupted");
  services.generate.mockResolvedValueOnce({ ...answer, changes: [], requestedSources: [] });
  await run(
    required(
      acceptCommand(db, {
        action: "retry",
        id,
        version: version(),
        requestId: randomUUID(),
        sourceIds: [file, sourceId],
      }),
    ),
  );
  for (const [input] of services.generate.mock.calls) {
    expect(input.prompt.selectedSources).toEqual([
      { number: 1, kind: "file", label: "My CV.pdf", mention: "$file:My-CV.pdf" },
    ]);
  }
  disconnectSource(db, file);
  expect(send).toThrow("Select the source");
});
