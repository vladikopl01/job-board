import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import journal from "../drizzle/meta/_journal.json" with { type: "json" };
import { applyMigrations } from "../src/migrations.ts";
import {
  agentSettings,
  boardRefreshSettings,
  boards,
  interviews,
  interviewMessages,
  interviewSuggestions,
  hiddenRepositories,
  postings,
  profileSections,
  profileStatements,
  refreshTasks,
} from "../src/schema.ts";
import { temporaryWorkspace } from "./helpers.ts";

const migrationsDirectory = fileURLToPath(new URL("../drizzle", import.meta.url));
function priorSchema(root: string, count: number) {
  const previous = join(root, "previous");
  mkdirSync(join(previous, "meta"), { recursive: true });
  const entries = journal.entries.slice(0, count);
  for (const entry of entries) {
    const name = entry.tag + ".sql";
    copyFileSync(join(migrationsDirectory, name), join(previous, name));
  }
  writeFileSync(join(previous, "meta/_journal.json"), JSON.stringify({ ...journal, entries }));
  return previous;
}

it("preserves saved interviews without fabricating a run time when upgrading the original Profile schema", () => {
  const workspace = temporaryWorkspace();
  const { db } = workspace.connect();
  applyMigrations({ db, migrationsDirectory: priorSchema(workspace.root, 5) });
  db.insert(interviews).values({ id: "topic", topic: "Projects", updatedAt: 123 }).run();
  // This is the original message schema, before per-run timing was available.
  db.run(sql`INSERT INTO interview_messages (interview_id, role, text, profile_revision)
    VALUES ('topic','progress','Read the brief.',0), ('topic','interviewer','Who benefited?',0)`);
  db.insert(profileSections)
    .values({ id: "work", title: "Experience", position: 1, revision: 1 })
    .run();
  db.run(sql`INSERT INTO profile_statements (id, position,revision,section_id,text,manual)
    VALUES ('role',2,2,'work','Trained two managers',1)`);
  applyMigrations({ db, migrationsDirectory });
  expect(
    db.select().from(interviewMessages).orderBy(interviewMessages.sequence).all(),
  ).toMatchObject([
    { text: "Read the brief.", durationMs: null },
    { text: "Who benefited?", durationMs: null },
  ]);
  expect(db.select().from(profileStatements).all()).toMatchObject([
    { id: "role", parentId: null, sectionId: "work", text: "Trained two managers", manual: true },
  ]);
  expect(db.select().from(hiddenRepositories).all()).toEqual([]);
});

it("turns existing labels and descriptions into a tree without retargeting pending edits", () => {
  const workspace = temporaryWorkspace();
  const { db } = workspace.connect();
  applyMigrations({ db, migrationsDirectory: priorSchema(workspace.root, 8) });
  db.insert(profileSections)
    .values({ id: "work", title: "Experience", position: 1, revision: 1 })
    .run();
  db.run(sql`INSERT INTO profile_statements
    (id, position, revision, section_id, title, text, manual, parent_id, start_date)
    VALUES ('role',2,2,'work','Designer','Launched search',1,NULL,'2023-02'),
           ('child',3,3,'work',NULL,'Led testing',0,'role',NULL),
           ('other',4,4,'work','Research','',1,NULL,NULL),
           ('label',5,5,'work','Identical','Identical',1,NULL,NULL)`);
  db.insert(interviews).values({ id: "topic", topic: "Projects", updatedAt: 123 }).run();
  db.insert(interviewSuggestions)
    .values({
      id: "review",
      interviewId: "topic",
      description: "Correct detail",
      change: { action: "edit", id: "role", revision: 2, text: "Prototyped search" },
    })
    .run();
  applyMigrations({ db, migrationsDirectory });
  const rows = db.select().from(profileStatements).all();
  expect(rows).toHaveLength(5);
  const added = rows.find((row) => row.text === "Launched search");
  expect(added).toMatchObject({ parentId: "role", revision: 2, manual: true, startDate: null });
  expect(added?.id).toMatch(
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u,
  );
  expect(rows).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "role", text: "Designer", startDate: "2023-02" }),
      expect.objectContaining({ id: "child", text: "Led testing", parentId: "role" }),
      expect.objectContaining({ id: "other", text: "Research" }),
      expect.objectContaining({ id: "label", text: "Identical" }),
    ]),
  );
  expect(db.select().from(interviewSuggestions).get()?.change).toMatchObject({
    id: added?.id,
    text: "Prototyped search",
  });
});

it("preserves indexed and archived data on upgrade and allows the prior reader to open the unchanged job tables", () => {
  const workspace = temporaryWorkspace();
  const previous = priorSchema(workspace.root, 4);
  const connection = workspace.connect();
  const db = connection.db;
  applyMigrations({ db, migrationsDirectory: previous });
  const now = new Date().toISOString();
  const url = "https://jobs.ashbyhq.com/example";
  db.insert(boards)
    .values({
      id: "board",
      provider: "ashby",
      sourceHost: "jobs.ashbyhq.com",
      boardKey: "example",
      canonicalUrl: url,
      displayName: "Example",
      createdAt: now,
      updatedAt: now,
      archivedAt: now,
    })
    .run();
  db.insert(postings)
    .values({
      id: "job",
      boardId: "board",
      externalReference: "original",
      jobUrl: url,
      applyUrl: url,
      title: "Designer",
      descriptionPlain: "Original description",
      locations: [],
      workplaceType: "unknown",
      firstSeenAt: now,
      contentUpdatedAt: now,
      lastSeenAt: now,
      readAt: now,
      raw: { retained: true },
      contentHash: "hash",
    })
    .run();
  db.insert(refreshTasks)
    .values({
      id: "refresh",
      boardId: "board",
      createdAt: now,
      requestSource: "manual",
      state: "succeeded",
      phase: "finished",
      updatedCount: 4,
    })
    .run();
  db.insert(boardRefreshSettings).values({ id: 1, amount: 4, unit: "hours" }).run();
  function original(reader: typeof db) {
    return [
      reader.select().from(boards).all(),
      reader.select().from(postings).all(),
      reader.select().from(refreshTasks).all(),
      reader.select().from(boardRefreshSettings).all(),
    ];
  }
  const before = original(db);
  applyMigrations({ db, migrationsDirectory });
  expect(db.select().from(agentSettings).all()).toEqual([]);
  expect(db.select().from(interviews).all()).toEqual([]);
  db.insert(profileSections)
    .values({ id: "exp", title: "Work experience", position: 0, revision: 1 })
    .run();
  connection.close();
  const older = workspace.connect().db;
  expect(original(older)).toEqual(before);
  // An older migration ledger must refuse a downgrade without dropping newer profile data.
  expect(() => applyMigrations({ db: older, migrationsDirectory: previous })).toThrow(
    /missing or changed/,
  );
  applyMigrations({ db: older, migrationsDirectory });
  expect(older.select().from(profileSections).get()?.title).toBe("Work experience");
  expect(original(older)).toEqual(before);
});
