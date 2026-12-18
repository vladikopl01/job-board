import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import type { DatabaseConnection } from "@job-board/db";
import { beforeEach, expect, it, vi } from "vitest";

import { interviewSuggestions } from "@job-board/db/schema";
import { acceptCommand, history } from "@/features/interviews/server/store";
import { connectSource, listSources } from "@/features/sources/server/service";
import { GET, POST } from "@/app/api/profile/route";
import { applyMigrations } from "../../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../../packages/db/test/helpers.ts";
import { profileSchema } from "../schemas";
import {
  changeProfile,
  ProfileConflict,
  readProfile,
  readRepositories,
  selectProfileFacts,
  writeAgentFact,
} from "./service";

vi.mock("server-only", () => ({}));
const getDatabase = vi.hoisted(() => vi.fn<() => DatabaseConnection["db"]>());
vi.mock("@/server/database", () => ({ getDatabase }));
beforeEach(() => getDatabase.mockReset());

function storage() {
  const workspace = temporaryWorkspace();
  const connection = workspace.connect();
  const db = connection.db;
  applyMigrations({
    db,
    migrationsDirectory: fileURLToPath(
      new URL("../../../../../../packages/db/drizzle", import.meta.url),
    ),
  });
  getDatabase.mockReturnValue(db);
  return { workspace, connection, db };
}

function required<T>(entry: T | undefined) {
  if (!entry) throw new Error("Missing saved entry.");
  return entry;
}

it("retains a cross-field timeline and selects maintained facts without dropping team credit or other experience", () => {
  const { workspace, connection, db } = storage();
  const section = required(
    changeProfile(db, { action: "addSection", title: "Work experience" }).sections[0],
  );
  const employer = required(
    changeProfile(db, { action: "addGroup", title: "Northwind", sectionId: section.id }).groups[0],
  );
  const first = {
    action: "add",
    sectionId: section.id,
    groupId: employer.id,
    text: "Restaurant manager",
    startDate: "2015",
    endDate: "2019-03",
  };
  const manager = required(changeProfile(db, first).statements[0]);
  const detail = {
    action: "add",
    sectionId: section.id,
    groupId: employer.id,
    startDate: null,
    endDate: null,
  };
  changeProfile(db, { ...detail, parentId: manager.id, text: "Trained three new managers." });
  const role = required(
    changeProfile(db, {
      ...first,
      text: "Systems engineer",
      startDate: "2019-04-01",
      endDate: "Present",
    }).statements.at(-1),
  );
  const credit = "Wrote the Rust client. A colleague built the service.";
  const work = required(
    changeProfile(db, { ...detail, parentId: role.id, text: credit }).statements.at(-1),
  );
  writeAgentFact(db, { action: "add", section: "Research", text: "Studied number theory." });
  writeAgentFact(db, {
    action: "add",
    section: "GitHub",
    group: "example/bridge",
    text: "Improved the docs.",
  });
  connection.close();
  const reopened = workspace.connect().db;
  const profile = profileSchema.parse(readProfile(reopened));
  expect(profile.statements).toHaveLength(6);
  expect(profile.statements[0]).toMatchObject({
    text: first.text,
    startDate: first.startDate,
    endDate: first.endDate,
    groupId: employer.id,
  });
  expect(selectProfileFacts(reopened, { statementIds: [role.id, work.id] })).toEqual([
    expect.objectContaining({
      group: "Northwind",
      text: role.text,
      startDate: "2019-04-01",
      endDate: "Present",
    }),
    expect.objectContaining({ text: credit, parentId: role.id }),
  ]);
  expect(selectProfileFacts(reopened, { sectionIds: [section.id] })).toHaveLength(4);
  expect(selectProfileFacts(reopened, {})).toEqual([]);
  expect(selectProfileFacts(reopened)).toHaveLength(6);
});

it("checks revisions before updating, moving or restoring facts and rolls back a stale agent write", () => {
  const { db } = storage();
  const fact = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    text: "Implemented offline search.",
  });
  const edit = {
    action: "edit",
    id: fact.id,
    revision: fact.revision,
    startDate: null,
    endDate: null,
    text: "Designed offline search.",
  };
  const corrected = changeProfile(db, edit);
  expect(corrected.lastCorrectionRevision).toBe(corrected.revision);
  expect(() => changeProfile(db, edit)).toThrow(ProfileConflict);
  expect(() =>
    writeAgentFact(db, { action: "move", id: fact.id, revision: fact.revision, section: "Skills" }),
  ).toThrow(ProfileConflict);
  expect(readProfile(db)).toEqual(corrected);
  const moved = writeAgentFact(db, {
    action: "move",
    id: fact.id,
    revision: corrected.revision,
    section: "Design",
    group: "Search",
  });
  expect(moved.text).toBe(edit.text);
  expect(() => changeProfile(db, { ...edit, revision: corrected.revision })).toThrow(
    ProfileConflict,
  );
  changeProfile(db, { action: "delete", id: fact.id, revision: moved.revision });
  expect(selectProfileFacts(db)).toEqual([]);
  expect(() =>
    writeAgentFact(db, { action: "edit", id: fact.id, revision: moved.revision, text: fact.text }),
  ).toThrow(ProfileConflict);
  expect(readProfile(db).lastCorrectionRevision).toBeGreaterThan(moved.revision);
});

it("atomically moves a section's groups and standalone statements, retaining unrelated entries", () => {
  const { db } = storage();
  const work = writeAgentFact(db, {
    action: "add",
    section: "Work",
    group: "Studio",
    text: "Designed tools.",
  });
  const project = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    group: "Colors",
    text: "Added contrast checks.",
  });
  const ungrouped = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    text: "Built a test rig.",
  });
  const before = readProfile(db);
  const remove = {
    action: "removeSection",
    id: project.sectionId,
    revision: before.revision,
    destination: work.sectionId,
  };
  expect(() => changeProfile(db, { ...remove, revision: before.revision - 1 })).toThrow(
    ProfileConflict,
  );
  db.$client.exec(
    "CREATE TRIGGER reject_remove BEFORE DELETE ON profile_sections BEGIN SELECT RAISE(ABORT, 'Rejected'); END;",
  );
  expect(() => changeProfile(db, remove)).toThrow(/Rejected|Failed query/u);
  expect(readProfile(db)).toEqual(before);
  db.$client.exec("DROP TRIGGER reject_remove");
  const after = changeProfile(db, remove);
  expect(after.statements).toEqual([
    work,
    expect.objectContaining({
      id: project.id,
      sectionId: work.sectionId,
      groupId: project.groupId,
    }),
    expect.objectContaining({ id: ungrouped.id, sectionId: work.sectionId, groupId: null }),
  ]);
  expect(after.groups.map((group) => group.sectionId)).toEqual([work.sectionId, work.sectionId]);
  expect(after.sections).toHaveLength(1);
});

it("refuses a cross-section group and prevents a stale removal from deleting a newly discovered statement", () => {
  const { db } = storage();
  const work = writeAgentFact(db, { action: "add", section: "Work", text: "Designed tools." });
  const repo = writeAgentFact(db, {
    action: "add",
    section: "GitHub",
    group: "example/docs",
    text: "Updated the guide.",
  });
  const removal = {
    action: "removeSection",
    id: repo.sectionId,
    revision: repo.revision,
    destination: null,
  };
  expect(() =>
    changeProfile(db, {
      action: "move",
      id: work.id,
      revision: work.revision,
      sectionId: work.sectionId,
      groupId: repo.groupId,
    }),
  ).toThrow(ProfileConflict);
  const newFact = writeAgentFact(db, {
    action: "add",
    section: "GitHub",
    text: "Reviewed changes.",
  });
  expect(() => changeProfile(db, removal)).toThrow(ProfileConflict);
  const profile = changeProfile(db, { ...removal, revision: newFact.revision });
  expect(profile.statements).toEqual([work]);
  expect(profile.groups).toEqual([]);
});

const host = "localhost:3000";
const origin = "http://localhost:3000";
function request(body: unknown, from = origin) {
  return new Request(origin + "/api/profile", {
    method: "POST",
    headers: { host, origin: from, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
it("rejects foreign sites before accessing private storage and validates changes at the API boundary", async () => {
  const foreign = "https://example.com";
  expect(
    GET(new Request(origin + "/api/profile", { headers: { host, origin: foreign } })).status,
  ).toBe(403);
  expect((await POST(request({ action: "addSection", title: "Hello" }, foreign))).status).toBe(403);
  expect(getDatabase).not.toHaveBeenCalled();
  const { db } = storage();
  const fact = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    text: "Created the site.",
  });
  const edit = {
    action: "edit",
    id: fact.id,
    revision: fact.revision,
    text: "Changed",
    startDate: "2022",
    endDate: "2018",
  };
  expect((await POST(request(edit))).status).toBe(400);
  const updated = await POST(request({ ...edit, endDate: "2025" }));
  expect(updated.status).toBe(200);
  expect((await POST(request({ ...edit, endDate: "2025" }))).status).toBe(409);
  const response = GET(new Request(origin + "/api/profile", { headers: { host } }));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(profileSchema.parse(await response.json()).statements[0]?.text).toBe("Changed");
});

it("keeps a hidden repository's original statements through a restart and restores them on request", () => {
  const { db, connection, workspace } = storage();
  const project = {
    action: "add",
    section: "GitHub",
    group: "Example/Sandbox",
    text: "Tried out reusable patterns.",
  } as const;
  const entry = writeAgentFact(db, project);
  const visible = writeAgentFact(db, {
    ...project,
    group: "example/library",
    text: "Published a library.",
  });
  changeProfile(db, {
    action: "hideRepository",
    repository: "https://github.com/Example/Sandbox/",
  });
  connection.close();
  const reopened = workspace.connect().db;
  expect(readProfile(reopened).hiddenRepositories).toEqual(["example/sandbox"]);
  expect(selectProfileFacts(reopened)).toMatchObject([{ id: visible.id }]);
  expect(selectProfileFacts(reopened, { statementIds: [entry.id] })).toEqual([]);
  expect(() => writeAgentFact(reopened, project)).toThrow(ProfileConflict);
  expect(() =>
    writeAgentFact(reopened, {
      action: "edit",
      id: entry.id,
      revision: entry.revision,
      text: "Updated.",
    }),
  ).toThrow(ProfileConflict);
  changeProfile(reopened, { action: "restoreRepository", repository: "example/sandbox" });
  expect(selectProfileFacts(reopened, { statementIds: [entry.id] })).toMatchObject([
    { id: entry.id, text: project.text },
  ]);
});

it("moves an entire branch together, prevents cycles and promotes children when a parent is deleted", () => {
  const { db, connection, workspace } = storage();
  const root = writeAgentFact(db, {
    action: "add",
    section: "Experience",
    group: "Northwind",
    text: "Engineer",
  });
  const destination = writeAgentFact(db, {
    action: "add",
    section: "Projects",
    group: "Open source",
    text: "Import tools",
  });
  const location = { sectionId: root.sectionId, groupId: root.groupId };
  const add = { action: "add", ...location, startDate: null, endDate: null };
  const child = required(
    changeProfile(db, { ...add, parentId: root.id, text: "Built a parser" }).statements.at(-1),
  );
  const leaf = required(
    changeProfile(db, { ...add, parentId: child.id, text: "Added a streaming mode" }).statements.at(
      -1,
    ),
  );
  const move = { action: "move", id: root.id, revision: root.revision, ...location };
  const before = readProfile(db);
  expect(() => changeProfile(db, { ...move, parentId: leaf.id })).toThrow(ProfileConflict);
  expect(() => changeProfile(db, { ...move, parentId: destination.id })).toThrow(ProfileConflict);
  expect(() =>
    changeProfile(db, { ...add, parentId: "de307c58-e46c-42d8-a376-899bcff53919", text: "Orphan" }),
  ).toThrow(ProfileConflict);
  expect(readProfile(db)).toEqual(before);
  const moved = changeProfile(db, {
    ...move,
    sectionId: destination.sectionId,
    groupId: destination.groupId,
    parentId: destination.id,
  });
  expect(
    moved.statements.filter(
      (s) => s.groupId === destination.groupId && s.sectionId === destination.sectionId,
    ),
  ).toHaveLength(4);
  expect(() =>
    writeAgentFact(db, {
      action: "add",
      section: "Experience",
      parent: { id: child.id, revision: child.revision },
      text: "Stale research",
    }),
  ).toThrow(ProfileConflict);
  changeProfile(db, { action: "delete", id: root.id, revision: moved.revision });
  connection.close();
  expect(selectProfileFacts(workspace.connect().db)).toMatchObject([
    { id: destination.id, parentId: null },
    { id: child.id, parentId: destination.id },
    { id: leaf.id, parentId: child.id },
  ]);
});

it("reviews local repository content together, checks for new connections and only deletes the exact repository", async () => {
  const { db } = storage();
  const controller = new AbortController();
  const add = (value: string) =>
    connectSource(db, { kind: "repository", value }, controller.signal);
  const statement = {
    action: "add",
    section: "GitHub",
    text: "Implemented the export.",
    title: "Developer",
  } as const;
  const project = writeAgentFact(db, { ...statement, group: "https://github.com/Test/Export" });
  const other = writeAgentFact(db, { ...statement, group: "test/export-docs" });
  const interviewId = randomUUID();
  acceptCommand(db, {
    id: interviewId,
    action: "message",
    text: "My projects",
    version: 0,
    targetId: null,
    requestId: randomUUID(),
  });
  db.insert(interviewSuggestions)
    .values(
      [project, other].map(({ id, revision }) => ({
        id: randomUUID(),
        interviewId,
        description: "Improved exports",
        change: { action: "edit", id, revision, text: "Improved exports" },
      })),
    )
    .run();
  changeProfile(db, { action: "hideRepository", repository: "test/export" });
  await add("test/connected");
  const initial = required(readRepositories(db).find((row) => row.name === "test/export"));
  expect(initial).toMatchObject({
    groups: 1,
    statements: 2,
    connections: 0,
    suggestions: 1,
    hidden: true,
  });
  await add("test/export");
  const remove = (review: string) =>
    changeProfile(db, { action: "deleteRepository", repository: "test/export", review });
  expect(() => remove(initial.review)).toThrow(ProfileConflict);
  const rows = readRepositories(db);
  expect(rows.map((row) => row.name)).toEqual([
    "test/connected",
    "test/export",
    "test/export-docs",
  ]);
  const reviewed = required(rows.find((row) => row.name === "test/export"));
  expect(reviewed.connections).toBe(1);
  const result = remove(reviewed.review);
  expect(result.hiddenRepositories).toEqual([]);
  expect(history(db)).toMatchObject([{ id: interviewId }]);
  expect(db.select().from(interviewSuggestions).all()).toMatchObject([
    { change: { id: other.id } },
  ]);
  expect(result.groups.map((group) => group.title)).toEqual(["test/export-docs"]);
  expect(result.statements).toHaveLength(2);
  expect(listSources(db).map((source) => source.label)).toEqual(["test/connected"]);
});
