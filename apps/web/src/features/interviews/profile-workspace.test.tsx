// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "@job-board/db";
import { resolveDatabasePaths } from "@job-board/db/paths";
import { interviewSuggestions, profileSources } from "@job-board/db/schema";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/interviews/route";
import { POST as changeProfile } from "@/app/api/profile/route";
import { ProfileSettings } from "@/features/profile/profile-settings";
import { readProfile, readRepositories, writeAgentFact } from "@/features/profile/server/service";
import { sourceList, type SourceKind } from "@/features/sources/schemas";
import { connectSource, listSources } from "@/features/sources/server/service";
import { deleteInterviews } from "@/features/storage/server/service";
import { applyMigrations } from "../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../packages/db/test/helpers.ts";
import { setupCollectionControls } from "../../../test/collection-controls";
import { deferred } from "../../../test/deferred";
import { acceptCommand, history, record, session, updateSession } from "./server/store";
import { ModelSettings } from "./model-settings";
import { setHiddenModels } from "./models";
import { ProfileWorkspace } from "./profile-workspace";

vi.mock("server-only", () => ({}));
const getDatabase = vi.hoisted(() => vi.fn<() => DatabaseConnection["db"]>());
const after = vi.hoisted(() => vi.fn<(task: () => Promise<void>) => void>());
vi.mock("next/server", () => ({ after }));
vi.mock("@/server/database", () => ({ getDatabase }));
vi.mock("./server/coordinator", () => ({
  runInterview: () => {
    throw new Error("Unscripted generation");
  },
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  after.mockClear();
});
function setup(mobile = false, sources: { id: string; kind: SourceKind; label: string }[] = []) {
  setupCollectionControls();
  const listeners = new Set<() => void>();
  const resize = (narrow: boolean) => {
    mobile = narrow;
    act(() => listeners.forEach((listener) => listener()));
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("reduced-motion") || (mobile && query.includes("max-width")),
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  const workspace = temporaryWorkspace();
  const { db } = workspace.connect();
  applyMigrations({
    db,
    migrationsDirectory: resolveDatabasePaths({ dataDirectory: workspace.root })
      .migrationsDirectory,
  });
  getDatabase.mockReturnValue(db);
  for (const source of sources) {
    db.insert(profileSources)
      .values({
        ...source,
        value: source.kind === "github" ? source.label.slice(1) : source.label,
        createdAt: new Date().toISOString(),
      })
      .run();
  }
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    const path = String(input);
    if (path === "/api/profile?view=repositories") return Response.json(readRepositories(db));
    if (path === "/api/profile" && init?.method !== "POST") return Response.json(readProfile(db));
    if (path === "/api/sources") {
      if (init?.method === "POST") {
        await connectSource(
          db,
          JSON.parse(String(init.body)),
          new AbortController().signal,
          workspace.root,
        );
      }
      return Response.json(sourceList.parse(listSources(db)));
    }
    if (path === "/api/interviews/models")
      return Response.json({
        defaultModel: "atlas",
        models: [
          { id: "atlas", name: "Atlas", efforts: ["low", "medium"], defaultEffort: "low" },
          { id: "swift", name: "Swift", efforts: ["high", "xhigh"], defaultEffort: "high" },
        ],
      });
    if (path.startsWith("/api/usage")) return Response.json({ exhausted: false, windows: [] });
    if (path !== "/api/profile" && !path.startsWith("/api/interviews"))
      throw new Error("Unexpected request");
    const headers = new Headers(init?.headers);
    headers.set("host", "localhost");
    headers.set("origin", "http://localhost");
    const request = new Request("http://localhost" + path, { ...init, headers });
    if (path === "/api/profile") return changeProfile(request);
    return init?.method === "POST" ? POST(request) : GET(request);
  });
  vi.stubGlobal("fetch", fetcher);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { retry: false } },
  });
  const mount = () =>
    render(
      <QueryClientProvider client={client}>
        <ProfileWorkspace />
      </QueryClientProvider>,
    );
  return { db, client, mount, user: userEvent.setup(), fetcher, resize };
}
const button = (name: string) => screen.getByRole("button", { name });

it("opens a selected contribution without starting work and returns keyboard focus when dismissed", async () => {
  const { db, mount, user } = setup(true);
  writeAgentFact(db, { action: "add", section: "Work experience", text: "Redesigned checkout." });
  mount();
  const article = await screen.findByRole("article", { name: "Redesigned checkout." });
  await user.click(button("Actions for Redesigned checkout."));
  await user.click(await screen.findByRole("menuitem", { name: "Add context" }));
  const panel = await screen.findByRole("dialog", { name: "Profile interview" });
  expect(within(panel).getByText("Redesigned checkout.")).toBeVisible();
  const agent = createAgent();
  expect(
    agent
      .snapshot()
      .filter((entry) => !entry.offPage)
      .map((entry) => entry.label),
  ).toEqual(expect.arrayContaining(["Interview message", "Start interview"]));
  await user.type(
    within(panel).getByRole("textbox", { name: "Interview message" }),
    "Explain my role.",
  );
  await user.click(button("Close interview panel"));
  await waitFor(() => expect(article).toHaveFocus());
  expect(history(db)).toHaveLength(0);
  expect(after).not.toHaveBeenCalled();
});

it("keeps the profile and message available on provider failure and offers a deliberate retry", async () => {
  const { db, mount, user, client } = setup();
  mount();
  await user.click(await screen.findByRole("button", { name: "Start interview" }));
  await waitFor(() => expect(after).toHaveBeenCalledTimes(1));
  const selected = history(db)[0];
  if (!selected) throw new Error("Missing interview");
  await screen.findByText("Start a guided interview about my experience.");
  updateSession(db, selected.id, {
    state: "interrupted",
    owner: null,
    leaseUntil: null,
    detail: "Check your Codex sign-in.",
  });
  await act(() => client.invalidateQueries({ queryKey: ["interviews"] }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Check your Codex sign-in.");
  expect(button("Retry")).toHaveAccessibleDescription("Check your Codex sign-in.");
  expect(button("Add section")).toBeEnabled();
  await user.click(button("History"));
  await user.click(await screen.findByRole("button", { name: /Start a guided/ }));
  await screen.findByText("Check your Codex sign-in.");
  expect(after).toHaveBeenCalledTimes(1);
  await user.click(button("Retry"));
  await waitFor(() => expect(after).toHaveBeenCalledTimes(2));
});

it("keeps a draft while reviewing findings, switching tools and skipping a question", async () => {
  const { db, mount, user } = setup();
  const id = randomUUID();
  acceptCommand(db, {
    id,
    action: "message",
    version: 0,
    text: "My project",
    targetId: null,
    requestId: randomUUID(),
  });
  updateSession(db, id, { state: "waiting", owner: null, leaseUntil: null, detail: null });
  db.insert(interviewSuggestions)
    .values(
      ["Rebuilt search", "Improved exports"].map((text) => ({
        id: randomUUID(),
        interviewId: id,
        description: text,
        change: { action: "add", section: "Projects", text },
      })),
    )
    .run();
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /My project.*In progress/ }));
  const field = await screen.findByRole("textbox", { name: "Interview message" });
  await user.type(field, "A detail to add later");
  await user.click(button("Suggestions (2)"));
  const review = screen.getByRole("list", { name: "Suggested changes" });
  await user.click(
    within(review).getByRole("button", { name: "Dismiss", description: "Improved exports" }),
  );
  await waitFor(() => expect(button("Suggestions (1)")).toHaveFocus());
  await user.click(button("Sources"));
  expect(review).not.toBeVisible();
  expect(button("Add source")).toBeVisible();
  await user.click(button("Suggestions (1)"));
  await user.click(
    within(review).getByRole("button", { name: "Accept", description: "Rebuilt search" }),
  );
  await waitFor(() => expect(field).toHaveFocus());
  expect(readProfile(db).statements.map((item) => item.text)).toEqual(["Rebuilt search"]);
  expect(after).not.toHaveBeenCalled();
  await user.click(button("Skip question"));
  await screen.findByText("Skip this question and move to another topic.");
  expect(field).toHaveValue("A detail to add later");
  expect(after).toHaveBeenCalledTimes(1);
});

it("starts from a narrow screen, sends only on request, and keeps reading independent of generation", async () => {
  const { mount, user, db } = setup(true);
  mount();
  await user.click(await screen.findByRole("button", { name: "Interview" }));
  const panel = await screen.findByRole("dialog", { name: "Profile interview" });
  const field = within(panel).getByRole("textbox", { name: "Interview message" });
  await user.type(field, "I redesigned search.");
  expect(after).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  await screen.findByText("I redesigned search.");
  expect(history(db)).toHaveLength(1);
  expect(after).toHaveBeenCalledTimes(1);
  await user.click(button("Stop"));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(panel).not.toBeInTheDocument());
  expect(after).toHaveBeenCalledTimes(1);
  expect(history(db)[0]?.state).toBe("stopped");
});

it("preserves source and message drafts across toggles and starts research only on request", async () => {
  const url = "https://www.example.org/" + "work-sample-".repeat(12);
  const { mount, user } = setup(true, [{ id: randomUUID(), kind: "website", label: url }]);
  mount();
  await user.click(await screen.findByRole("button", { name: "Interview" }));
  const message = screen.getByRole("textbox", { name: "Interview message" });
  await user.type(message, "Consider the import tool.");
  const toggle = button("Sources");
  toggle.focus();
  await user.keyboard("{Enter}");
  const panel = await screen.findByRole("region", { name: "Interview sources" });
  const checkbox = await within(panel).findByRole("checkbox", { name: "Include " + url });
  expect(checkbox).toBeChecked();
  const actions = screen.getByRole("group", { name: "Interview actions" });
  const research = within(actions).getByRole("button", { name: "Research sources" });
  expect(research).toHaveTextContent("Research sources");
  expect(research).toHaveAccessibleDescription(/Codex allowance/u);
  await user.click(checkbox);
  expect(screen.queryByRole("button", { name: "Research sources" })).not.toBeInTheDocument();
  await user.click(within(panel).getByRole("button", { name: "Add source" }));
  const address = within(panel).getByRole("textbox", { name: "GitHub username" });
  await user.type(address, "new-work");
  await user.click(toggle);
  await waitFor(() => expect(panel).not.toBeVisible());
  expect(message).toHaveValue("Consider the import tool.");
  await user.click(toggle);
  expect(address).toHaveValue("new-work");
  expect(checkbox).not.toBeChecked();
  expect(after).not.toHaveBeenCalled();
});

it("keeps History topics readable on focus when a long title is clipped", async () => {
  const { db, mount, user } = setup();
  const id = randomUUID();
  const text = "Investigate the migration in https://example.org/acme/customer-accounts";
  acceptCommand(db, {
    id,
    action: "message",
    version: 0,
    text,
    targetId: null,
    requestId: randomUUID(),
  });
  updateSession(db, id, { state: "interrupted", owner: null, leaseUntil: null });
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  const row = await screen.findByRole("button", { name: /Investigate the migration.*Interrupted/ });
  const label = within(row).getByText(text);
  Object.defineProperties(label, { clientWidth: { value: 130 }, scrollWidth: { value: 460 } });
  await user.keyboard("{Tab}{Tab}");
  await waitFor(() => expect(row).toHaveFocus());
  expect(await screen.findByRole("tooltip")).toHaveTextContent(text);
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("textbox", { name: "Interview message" })).toBeVisible();
  expect(after).not.toHaveBeenCalled();
});

it("keeps the active interview, draft and excluded sources across a layout change", async () => {
  const included = randomUUID();
  const { db, mount, user, resize } = setup(false, [
    { id: included, kind: "github", label: "@sam" },
    { id: randomUUID(), kind: "file", label: "Private CV.pdf" },
  ]);
  mount();
  await user.click(await screen.findByRole("button", { name: "Sources" }));
  await user.click(await screen.findByRole("checkbox", { name: "Include Private CV.pdf" }));
  const message = () => screen.getByRole("textbox", { name: "Interview message" });
  await user.type(message(), "Review my search project");
  resize(true);
  expect(await screen.findByRole("dialog", { name: "Profile interview" })).toBeVisible();
  expect(message()).toHaveValue("Review my search project");
  expect(screen.getByRole("checkbox", { name: "Include Private CV.pdf" })).not.toBeChecked();
  expect(after).not.toHaveBeenCalled();
  await user.click(button("Research sources"));
  await screen.findByText("Reviewing sources…");
  const id = history(db)[0]?.id;
  if (!id) throw new Error("Missing investigation");
  expect(session(db, id)?.research).toMatchObject({ sources: [included] });
  expect(button("Stop")).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument();
  await user.type(message(), "Look at the ranking logic");
  expect(button("Send")).toBeEnabled();
  resize(false);
  expect(await screen.findByRole("complementary", { name: "Profile interview" })).toBeVisible();
  expect(message()).toHaveValue("Look at the ranking logic");
  expect(button("Stop")).toBeEnabled();
  expect(after).toHaveBeenCalledTimes(1);
});

it("keeps a selected investigation running across navigation and dismisses removed content", async () => {
  const selected = randomUUID();
  const { db, mount, user, client } = setup(false, [
    { id: selected, kind: "github", label: "@sam" },
    { id: randomUUID(), kind: "file", label: "Private CV.pdf" },
  ]);
  const page = mount();
  await user.click(await screen.findByRole("button", { name: "Sources" }));
  await user.click(await screen.findByRole("checkbox", { name: "Include Private CV.pdf" }));
  expect(after).not.toHaveBeenCalled();
  await user.click(button("Research sources"));
  await screen.findByText("Reviewing sources…");
  const id = history(db)[0]?.id;
  if (!id) throw new Error("Missing investigation");
  expect(session(db, id)?.research).toMatchObject({ sources: [selected] });
  page.unmount();
  mount();
  await user.click(
    await screen.findByRole("button", { name: "History", description: "Interview in progress" }),
  );
  await user.click(await screen.findByRole("button", { name: /Profile research/ }));
  await user.click(await screen.findByRole("button", { name: "Reviewing sources…" }));
  expect(
    within(screen.getByRole("list", { name: "Earlier activity" })).getByText(
      "Research authorized.",
    ),
  ).toBeVisible();
  expect(after).toHaveBeenCalledTimes(1);
  deleteInterviews(db, [id]);
  await act(() => client.invalidateQueries({ queryKey: ["interviews"] }));
  await screen.findByText("This interview is no longer available.");
  expect(screen.queryByRole("log")).not.toBeInTheDocument();
  expect(after).toHaveBeenCalledTimes(1);
});

it("keeps saved changes visible between activity groups and shows the current step only once", async () => {
  const { db, mount, user } = setup();
  const id = randomUUID();
  const entry = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    text: "Built the importer.",
  });
  acceptCommand(db, {
    id,
    action: "message",
    version: 0,
    text: "Import project",
    targetId: null,
    requestId: randomUUID(),
  });
  const row = session(db, id);
  if (!row) throw new Error("Missing session");
  record(db, row, "progress", "Read the project brief.");
  record(db, row, "progress", "Saved a contribution.", {
    changes: [{ id: entry.id, label: "Importer" }],
  });
  record(db, row, "progress", "Read the rollout notes.");
  record(db, row, "progress", "Checking the results.");
  updateSession(db, id, { detail: "Checking the results." });
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Import project/ }));
  const panel = await screen.findByRole("complementary", { name: "Profile interview" });
  const latest = await within(panel).findByRole("button", { name: "Checking the results." });
  expect(latest).toHaveAttribute("aria-expanded", "false");
  expect(within(panel).getByRole("button", { name: "Importer" })).toBeVisible();
  await user.click(latest);
  const steps = within(panel).getByRole("list", { name: "Earlier activity" });
  expect(
    within(steps)
      .getAllByRole("listitem")
      .map((step) => step.textContent),
  ).toEqual(["Read the rollout notes."]);
  expect(within(panel).getAllByText("Checking the results.")).toHaveLength(1);
  expect(after).not.toHaveBeenCalled();
});

function longInterview(db: DatabaseConnection["db"]) {
  const id = randomUUID();
  acceptCommand(db, {
    id,
    action: "message",
    version: 0,
    text: "Project history",
    targetId: null,
    requestId: randomUUID(),
  });
  const row = session(db, id);
  if (!row) throw new Error("Missing interview");
  for (let i = 1; i <= 116; i++) record(db, row, "interviewer", "Answer " + i);
  updateSession(db, id, { state: "finished", owner: null, leaseUntil: null });
  return id;
}

function measureTranscript() {
  const rowHeight = 92;
  for (const property of ["clientHeight", "offsetHeight"] as const) {
    vi.spyOn(HTMLElement.prototype, property, "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.hasAttribute("data-virtual-scroll") ? 3 * rowHeight : rowHeight;
    });
  }
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return parseFloat(this.querySelector<HTMLElement>("[style*=height]")?.style.height ?? "0");
  });
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    value?: number | ScrollToOptions,
  ) {
    if (typeof value === "object" && value.top !== undefined) this.scrollTop = value.top;
  });
  return rowHeight;
}

it("keeps the first visible answer anchored when prepending a page in a measured viewport", async () => {
  const { db, mount, user } = setup();
  longInterview(db);
  const rowHeight = measureTranscript();
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Project history/ }));
  const log = await screen.findByRole("log");
  await waitFor(() => expect(log.scrollTop).toBe(27 * rowHeight));
  fireEvent.scroll(log);
  await screen.findByText("Answer 116");
  expect(within(log).getAllByRole("article").length).toBeLessThan(12);
  log.scrollTop = 15;
  fireEvent.scroll(log);
  await waitFor(() => expect(log.scrollTop).toBe(30 * rowHeight + 15));
  expect(screen.getByText("Answer 87")).toBeVisible();
  expect(within(log).getAllByRole("article").length).toBeLessThan(12);
});

it("receives the next reply after browsing backwards and returning to the newest page", async () => {
  const { db, client, mount, user } = setup();
  const id = longInterview(db);
  updateSession(db, id, { state: "waiting" });
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Project history/ }));
  await screen.findByText("Answer 116");
  await user.click(button("Earlier messages"));
  await screen.findByText("Answer 86");
  const saved = session(db, id);
  if (!saved) throw new Error("Missing interview");
  record(db, saved, "interviewer", "What did your team do next?");
  updateSession(db, id, { readyToFinish: true });
  await act(() => client.invalidateQueries({ queryKey: ["interviews", "detail", id] }));
  await screen.findByText("What did your team do next?");
  expect(screen.getAllByText("Answer 116")).toHaveLength(1);
  await user.click(button("Finish interview"));
  await screen.findByText("Interview complete");
  expect(after).not.toHaveBeenCalled();
});

it("loads older messages on demand, releases distant pages and reopens without replaying work", async () => {
  const { db, client, mount, user } = setup();
  const id = longInterview(db);
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Project history/ }));
  await screen.findByText("Answer 116");
  expect(screen.queryByText("Answer 1")).not.toBeInTheDocument();
  for (const target of [86, 56, 26]) {
    await user.click(button("Earlier messages"));
    await screen.findByText("Answer " + target);
  }
  expect(screen.queryByText("Answer 116")).not.toBeInTheDocument();
  const log = screen.getByRole("log");
  expect(within(log).getAllByRole("article").length).toBeLessThanOrEqual(90);
  await user.click(button("Later messages"));
  await screen.findByText("Answer 116");
  expect(within(log).getAllByText("Answer 86")).toHaveLength(1);
  await user.click(button("History"));
  await waitFor(() => expect(client.getQueryData(["interviews", id, "messages"])).toBeUndefined());
  expect(after).not.toHaveBeenCalled();
});

it("keeps the answer visible while expanding a completed run and separates older activity without timing", async () => {
  const { db, mount, user } = setup();
  const id = randomUUID();
  const entry = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    text: "Built the importer.",
  });
  acceptCommand(db, {
    id,
    action: "message",
    version: 0,
    text: "Project review",
    targetId: null,
    requestId: randomUUID(),
  });
  const row = session(db, id);
  if (!row) throw new Error("Missing session");
  record(db, row, "progress", "Read the project brief.");
  record(db, row, "interviewer", "An earlier discovery.");
  record(db, row, "progress", "Reviewed commits.");
  record(db, row, "interviewer", "The first answer.");
  record(db, row, "progress", "Research authorized.", { requestId: randomUUID() });
  record(db, row, "progress", "Found the importer.", {
    changes: [{ id: entry.id, label: "Importer" }],
  });
  record(db, row, "interviewer", "What changed for customers?", { durationMs: 132000 });
  updateSession(db, id, {
    state: "waiting",
    owner: null,
    leaseUntil: null,
    detail: null,
    task: null,
  });
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Project review/ }));
  const activity = await screen.findByRole("button", { name: "Worked for 2m 12s" });
  const answer = screen.getByText("What changed for customers?");
  expect(answer).toBeVisible();
  expect(activity).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("button", { name: "Importer" })).not.toBeInTheDocument();
  expect(screen.getByText("The first answer.")).toBeVisible();
  await user.click(activity);
  expect(await screen.findByRole("button", { name: "Importer" })).toBeVisible();
  expect(answer).toBeVisible();
  expect(button("Activity (3)")).toHaveAttribute("aria-expanded", "false");
  await user.click(activity);
  await user.click(button("Activity (3)"));
  expect(await screen.findByText("An earlier discovery.")).toBeVisible();
  expect(answer).toBeVisible();
  expect(after).not.toHaveBeenCalled();
});

it("waits for the candidate to open Sources after switching from History to Interview", async () => {
  const { mount, user } = setup();
  mount();
  const actions = await screen.findByRole("group", { name: "Profile actions" });
  expect(within(actions).getAllByRole("button")).toEqual([button("Add section")]);
  const controls = () => within(screen.getByRole("complementary", { name: "Profile interview" }));
  const sources = () => controls().getByRole("button", { name: "Sources" });
  expect(controls().getByRole("textbox", { name: "Interview message" })).not.toHaveFocus();
  expect(
    controls().getByRole("textbox", { name: "Interview message" }),
  ).toHaveAccessibleDescription(/Codex allowance.+OpenAI/u);
  expect(sources()).toHaveAttribute("aria-expanded", "false");
  await user.click(sources());
  expect(sources()).toHaveAttribute("aria-expanded", "true");
  await user.click(controls().getByRole("button", { name: "History" }));
  expect(await controls().findByText("No interviews yet")).toBeVisible();
  await user.click(controls().getByRole("button", { name: "Interview" }));
  expect(sources()).toHaveAttribute("aria-expanded", "false");
  expect(controls().getByRole("textbox", { name: "Interview message" })).toBeVisible();
  expect(after).not.toHaveBeenCalled();
});

it("sends selected sources and supported model options with a message after closing Sources", async () => {
  const included = randomUUID();
  const { mount, user, fetcher } = setup(false, [
    { id: included, kind: "social", label: "https://www.linkedin.com/in/sam/" },
    { id: randomUUID(), kind: "file", label: "Private CV.pdf" },
  ]);
  mount();
  await user.click(await screen.findByRole("button", { name: "Sources" }));
  await user.click(await screen.findByRole("checkbox", { name: "Include Private CV.pdf" }));
  await user.click(button("Sources"));
  await user.click(button("Model, default"));
  await user.click(await screen.findByRole("menuitemradio", { name: "Swift" }));
  await user.click(await screen.findByRole("button", { name: "Reasoning, High" }));
  const slider = await screen.findByRole("slider", { name: "Reasoning" });
  expect(slider).toHaveAttribute("aria-valuetext", "High");
  await waitFor(() => expect(slider).toHaveFocus());
  await user.keyboard("{ArrowRight}");
  expect(slider).toHaveAttribute("aria-valuetext", "Extra high");
  await user.keyboard("{ArrowRight}");
  expect(slider).toHaveAttribute("aria-valuetext", "Extra high");
  await user.keyboard("{Escape}");
  expect(button("Reasoning, Extra high")).toBeVisible();
  expect(after).not.toHaveBeenCalled();
  await user.type(
    screen.getByRole("textbox", { name: "Interview message" }),
    "Please check my LinkedIn profile.",
  );
  await user.click(button("Send"));
  await screen.findByText("Preparing a reply…");
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
    action: "message",
    sourceIds: [included],
    options: { model: "swift", reasoning: "xhigh" },
  });
  expect(after).toHaveBeenCalledTimes(1);
});

it("orders the reasoning scale, starts at the reported default and can return to it", async () => {
  const { client, mount, user } = setup();
  client.setQueryData(["codex-models"], {
    defaultModel: "atlas",
    models: [
      {
        id: "atlas",
        name: "Atlas",
        efforts: ["max", "high", "xhigh", "low", "medium"],
        defaultEffort: "medium",
      },
    ],
  });
  mount();
  await user.click(await screen.findByRole("button", { name: "Reasoning, default" }));
  const slider = await screen.findByRole("slider", { name: "Reasoning" });
  await waitFor(() => expect(slider).toHaveFocus());
  expect(slider).toHaveAttribute("aria-valuetext", "Medium");
  await user.keyboard("{ArrowRight}");
  expect(slider).toHaveAttribute("aria-valuetext", "High");
  await user.keyboard("{End}");
  expect(slider).toHaveAttribute("aria-valuetext", "Max");
  await user.keyboard("{Home}");
  expect(slider).toHaveAttribute("aria-valuetext", "Low");
  await user.click(button("Use default (Medium)"));
  expect(slider).toHaveAttribute("aria-valuetext", "Medium");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(button("Reasoning, default")).toHaveFocus());
  expect(after).not.toHaveBeenCalled();
});

it("loads reasoning from the composer and snaps a pointer drag to the nearest supported level", async () => {
  const { mount, user, fetcher } = setup();
  mount();
  const trigger = await screen.findByRole("button", { name: "Reasoning, default" });
  const catalog = deferred();
  fetcher.mockImplementationOnce(async () => {
    await catalog.promise;
    return Response.json({
      defaultModel: "atlas",
      models: [
        {
          id: "atlas",
          name: "Atlas",
          efforts: ["low", "medium", "high", "xhigh", "max"],
          defaultEffort: "medium",
        },
      ],
    });
  });
  trigger.focus();
  await user.keyboard("{Enter}");
  await screen.findByText("Loading reasoning levels…");
  catalog.resolve();
  const slider = await screen.findByRole("slider", { name: "Reasoning" });
  await waitFor(() => expect(slider).toHaveFocus());
  const track = slider.closest('[data-slot="slider-track"]');
  if (!track) throw new Error("Missing slider track");
  vi.spyOn(track, "getBoundingClientRect").mockImplementation(() => new DOMRect(10, 20, 200, 4));
  const pointer = {
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    clientY: 22,
    button: 0,
    buttons: 1,
  };
  fireEvent.pointerDown(track, { ...pointer, clientX: 60 });
  fireEvent.pointerMove(track, { ...pointer, clientX: 168 });
  fireEvent.pointerUp(track, { ...pointer, clientX: 168, buttons: 0 });
  expect(slider).toHaveAttribute("aria-valuetext", "Extra high");
  expect(button("Reasoning, Extra high")).toBeVisible();
  expect(after).not.toHaveBeenCalled();
});

it("includes connected source IDs when the candidate never opens Sources", async () => {
  const id = randomUUID();
  const { mount, user, fetcher } = setup(false, [{ id, kind: "file", label: "CV.pdf" }]);
  mount();
  await user.type(
    await screen.findByRole("textbox", { name: "Interview message" }),
    "Review my CV.{Enter}",
  );
  await screen.findByText("Preparing a reply…");
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ action: "message", sourceIds: [id] });
});

it("previews a distant request, jumps to its page and navigates back with the keyboard without replaying it", async () => {
  const { db, mount, user } = setup();
  const id = longInterview(db);
  const row = session(db, id);
  if (!row) throw new Error("Missing session");
  record(db, row, "candidate", "What was my contribution?", { requestId: randomUUID() });
  record(db, row, "interviewer", "You built the editor.");
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Project history/ }));
  await screen.findByText("You built the editor.");
  const first = button("Go to request 1");
  expect(button("Go to request 2")).toHaveAttribute("aria-current", "location");
  await user.hover(first);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent("Answer 116"));
  expect(screen.getByRole("tooltip")).toHaveTextContent("Project history");
  await user.click(first);
  const log = screen.getByRole("log");
  expect(await within(log).findByText("Project history")).toBeVisible();
  expect(within(log).queryByText("Answer 116")).not.toBeInTheDocument();
  expect(first).toHaveAttribute("aria-current", "location");
  first.focus();
  await user.keyboard("{ArrowDown}");
  expect(button("Go to request 2")).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(await within(log).findByText("You built the editor.")).toBeVisible();
  expect(after).not.toHaveBeenCalled();
});

it("starts evenly split and keeps one third of the width for each pane across view switches", async () => {
  const { mount, user } = setup();
  mount();
  const divider = await screen.findByRole("separator", { name: "Resize profile and interview" });
  const width = () => Number(divider.getAttribute("aria-valuenow"));
  await waitFor(() => expect(width()).toBe(50));
  divider.focus();
  await user.keyboard("{ArrowRight}");
  expect(width()).toBe(51);
  await user.keyboard("{End}");
  expect(width()).toBeCloseTo(200 / 3, 0);
  await user.keyboard("{Home}");
  expect(width()).toBeCloseTo(100 / 3, 0);
  await user.click(button("History"));
  const next = screen.getByRole("separator", { name: "Resize profile and interview" });
  expect(Number(next.getAttribute("aria-valuenow"))).toBeCloseTo(100 / 3, 0);
});

it("snaps a dragged divider near the center but still lets it move past the midpoint", async () => {
  const { mount } = setup();
  mount();
  const divider = await screen.findByRole("separator", { name: "Resize profile and interview" });
  const group = divider.parentElement;
  if (!group) throw new Error("Missing resize group");
  vi.spyOn(group, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, 1001, 600));
  vi.spyOn(divider, "getBoundingClientRect").mockImplementation(() => new DOMRect(500, 0, 1, 600));
  const panels = group.querySelectorAll<HTMLElement>('[data-slot="resizable-panel"]');
  panels.forEach((element, index) => {
    vi.spyOn(element, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(index * 501, 0, 500, 600),
    );
  });
  const pointer = (clientX: number) => ({
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    clientX,
    clientY: 100,
    button: 0,
    buttons: 1,
  });
  fireEvent.pointerDown(divider, pointer(500));
  fireEvent.pointerMove(divider, pointer(550));
  await waitFor(() => expect(divider).toHaveAttribute("aria-valuenow", "55"));
  fireEvent.pointerMove(divider, pointer(506));
  await waitFor(() => expect(divider).toHaveAttribute("aria-valuenow", "50"));
  fireEvent.pointerMove(divider, pointer(470));
  await waitFor(() => expect(divider).toHaveAttribute("aria-valuenow", "47"));
  fireEvent.pointerUp(divider, { ...pointer(470), buttons: 0 });
  expect(divider).toHaveAttribute("aria-valuenow", "47");
});

it("jumps within a measured transcript to a request that has scrolled out of the rendered rows", async () => {
  const { db, mount, user } = setup();
  const id = longInterview(db);
  const row = session(db, id);
  if (!row) throw new Error("Missing session");
  for (let turn = 1; turn <= 10; turn++) {
    record(db, row, "candidate", "Request number " + turn, { requestId: randomUUID() });
    record(db, row, "interviewer", "Answer for turn " + turn);
    record(db, row, "interviewer", "Follow-up for turn " + turn);
  }
  const height = measureTranscript();
  mount();
  await user.click(await screen.findByRole("button", { name: "History" }));
  await user.click(await screen.findByRole("button", { name: /Project history/ }));
  const log = await screen.findByRole("log");
  await waitFor(() => expect(log.scrollTop).toBe(27 * height));
  fireEvent.scroll(log);
  await within(log).findByText("Request number 10");
  expect(within(log).queryByText("Request number 3")).not.toBeInTheDocument();
  const marker = button("Go to request 4");
  await user.click(marker);
  await waitFor(() => expect(log.scrollTop).toBe(6 * height));
  fireEvent.scroll(log);
  await within(log).findByText("Request number 3");
  expect(marker).toHaveAttribute("aria-current", "location");
});

it("hides named models, clears an active choice and keeps the configured default available across visits", async () => {
  const { user, mount, client, fetcher } = setup();
  const view = mount();
  const settings = render(
    <QueryClientProvider client={client}>
      <ModelSettings />
    </QueryClientProvider>,
  );
  try {
    await user.click(await screen.findByRole("button", { name: "Model, default" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Swift" }));
    expect(await screen.findByRole("button", { name: "Reasoning, High" })).toBeVisible();
    await user.click(await screen.findByRole("checkbox", { name: "Swift" }));
    expect(button("Reasoning, default")).toBeVisible();
    await user.click(screen.getByRole("checkbox", { name: "Atlas" }));
    view.unmount();
    mount();
    await user.click(await screen.findByRole("button", { name: "Model, default" }));
    expect(await screen.findByRole("menuitemradio", { name: "Codex default" })).toBeVisible();
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(1);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("checkbox", { name: "Swift" }));
    await user.click(button("Model, default"));
    expect(await screen.findByRole("menuitemradio", { name: "Swift" })).toBeVisible();
    expect(fetcher.mock.calls.filter(([url]) => url === "/api/interviews/models")).toHaveLength(1);
  } finally {
    settings.unmount();
    act(() => setHiddenModels(new Set()));
  }
});

it("completes a source at the caret without sending, then scopes the request to that source", async () => {
  const included = randomUUID();
  const { mount, user, fetcher } = setup(false, [
    { id: randomUUID(), kind: "file", label: "Portfolio.pdf" },
    { id: included, kind: "social", label: "https://www.linkedin.com/in/sam/" },
  ]);
  mount();
  const message = await screen.findByRole("textbox", { name: "Interview message" });
  await user.type(message, "Review $link");
  const option = await screen.findByRole("option", {
    name: /LinkedIn.*linkedin.com\/in\/sam.*Social/,
  });
  expect(option).toBeVisible();
  expect(screen.getAllByRole("option")).toHaveLength(1);
  await user.keyboard("{Enter}");
  expect(message).toHaveValue("Review $linkedin:sam ");
  expect(after).not.toHaveBeenCalled();
  await user.keyboard("for promotions.{Enter}");
  await screen.findByText("Preparing a reply…");
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
    text: "Review $linkedin:sam for promotions.",
    sourceIds: [included],
  });
});

it("adds a repository to the open interview and keeps hidden projects out until restored", async () => {
  const { db, mount, user, client } = setup(false, [
    { id: randomUUID(), kind: "repository", label: "zeta/website" },
  ]);
  mount();
  await user.click(await screen.findByRole("button", { name: "Sources" }));
  const site = await screen.findByRole("checkbox", { name: /Include .*zeta\/website/ });
  await user.click(site);
  render(
    <QueryClientProvider client={client}>
      <ProfileSettings />
    </QueryClientProvider>,
  );
  const field = await screen.findByRole("textbox", { name: "Repository to add" });
  await user.type(field, "https://github.com/Acme/Dash/{Enter}");
  const selected = () => screen.queryByRole("checkbox", { name: /Include .*acme\/dash/ });
  await waitFor(() => expect(selected()).toBeChecked());
  expect(site).not.toBeChecked();
  expect(field).toHaveValue("");
  expect(after).not.toHaveBeenCalled();

  await user.type(field, "acme/dash{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent(/already in Sources/);
  await user.click(button("Hide acme/dash"));
  const hidden = await screen.findByRole("list", { name: /Hidden/ });
  const visible = screen.getByRole("list", { name: /Visible/ });
  expect(visible.compareDocumentPosition(hidden)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(within(visible).getByRole("button", { name: "Hide zeta/website" })).toBeVisible();
  const restore = within(hidden).getByRole("button", { name: "Restore acme/dash" });
  await waitFor(() => expect(selected()).not.toBeInTheDocument());
  await user.click(button("Add"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Restore this repository/);
  expect(readProfile(db).hiddenRepositories).toEqual(["acme/dash"]);
  await user.click(restore);
  await waitFor(() => expect(selected()).toBeChecked());
  expect(listSources(db)).toHaveLength(2);
  expect(after).not.toHaveBeenCalled();

  await user.type(screen.getByRole("textbox", { name: "Interview message" }), "Review $dash");
  await screen.findByRole("option", { name: /dash.*acme\/dash.*Repository/ });
  await user.keyboard("{Enter}{Enter}");
  await screen.findByText("Preparing a reply…");
  expect(after).toHaveBeenCalledTimes(1);
});

it("shows source details, inserts a repository and a file, and limits research to those selections", async () => {
  const repo = randomUUID();
  const file = randomUUID();
  const { mount, user, db } = setup(false, [
    { id: repo, kind: "repository", label: "acme/dash · @sam" },
    { id: file, kind: "file", label: "My CV.pdf" },
    { id: randomUUID(), kind: "website", label: "https://sam.example/work" },
  ]);
  mount();
  const message = await screen.findByRole("textbox", { name: "Interview message" });
  await user.type(message, "Compare $");
  const project = await screen.findByRole("option", {
    name: /dash.*acme\/dash · @sam.*Repository/,
  });
  expect(screen.getByRole("option", { name: /sam.example.*\/work.*Website/ })).toBeVisible();
  await user.click(project);
  expect(message).toHaveValue("Compare $github:acme/dash ");
  await user.keyboard("with $pdf");
  await screen.findByRole("option", { name: /My CV.pdf.*PDF document.*File/ });
  await user.keyboard("{Tab}");
  expect(message).toHaveValue("Compare $github:acme/dash with $file:My-CV.pdf ");
  expect(after).not.toHaveBeenCalled();
  await user.click(button("Sources"));
  await user.click(button("Research sources"));
  await screen.findByText("Reviewing sources…");
  const id = history(db)[0]?.id;
  if (!id) throw new Error("Missing investigation");
  expect(session(db, id)?.research).toMatchObject({ sources: [repo, file] });
});

it("adds a LinkedIn export to the draft for review without starting a request", async () => {
  const { mount, user, fetcher } = setup(false, [
    { id: randomUUID(), kind: "social", label: "https://linkedin.com/in/sam/" },
  ]);
  mount();
  await user.click(await screen.findByRole("button", { name: "Sources" }));
  await user.click(await screen.findByRole("button", { name: "Add copy" }));
  const file = document.querySelector<HTMLInputElement>("input[type=file]");
  if (!file) throw new Error("Missing file field");
  fireEvent.change(file, {
    target: { files: [new File(["Experience"], "LinkedIn profile.txt", { type: "text/plain" })] },
  });
  await user.click(await screen.findByRole("button", { name: "Connect source" }));
  const message = screen.getByRole("textbox", { name: "Interview message" });
  await waitFor(() =>
    expect(message).toHaveValue("Review my LinkedIn profile from $file:LinkedIn-profile.txt "),
  );
  expect(after).not.toHaveBeenCalled();
  await user.click(button("Send"));
  await screen.findByText("Preparing a reply…");
  const post = fetcher.mock.calls.find(
    ([path, init]) => path === "/api/interviews" && init?.method === "POST",
  );
  expect(JSON.parse(String(post?.[1]?.body)).sourceIds).toHaveLength(1);
});

it("dismisses source suggestions without losing the draft, and handles a bare dollar amount as ordinary text", async () => {
  const { mount, user, fetcher } = setup(false, [
    { id: randomUUID(), kind: "github", label: "@sam" },
  ]);
  mount();
  const message = await screen.findByRole("textbox", { name: "Interview message" });
  await user.type(message, "Saved $");
  await screen.findByRole("option", { name: /@sam.*github.com\/sam.*GitHub/ });
  await user.keyboard("{Escape}");
  expect(message).toHaveValue("Saved $");
  expect(message).toHaveFocus();
  await user.keyboard("200{Enter}");
  await screen.findByText("Preparing a reply…");
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body)).text).toBe("Saved $200");
});
