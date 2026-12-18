import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  boards,
  profileSources,
  refreshTasks,
  interviewMessages,
  interviewSuggestions,
} from "@job-board/db/schema";
import { expect, it, vi } from "vitest";
import { selectProfileFacts, writeAgentFact } from "@/features/profile/server/service";
import { acceptCommand, history, owned, readMessages } from "@/features/interviews/server/store";
import { applyMigrations } from "../../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../../packages/db/test/helpers.ts";
import { storageOverview, cleanup, cleanupSchema } from "./service";

vi.mock("server-only", () => ({}));
function setup() {
  const workspace = temporaryWorkspace();
  const directory = workspace.root;
  const { db } = workspace.connect();
  applyMigrations({
    db,
    migrationsDirectory: fileURLToPath(
      new URL("../../../../../../packages/db/drizzle", import.meta.url),
    ),
  });
  const start = (id: string) =>
    acceptCommand(db, {
      action: "message",
      id,
      requestId: randomUUID(),
      version: 0,
      targetId: null,
      text: "First topic",
    });
  const overview = async () => (await storageOverview(db, directory)).items;
  return { db, overview, directory, start };
}
it("sums UTF-8 data once per owner, independently of message count and number of statements", async () => {
  const { db, overview } = setup();
  expect(await overview()).toEqual([]);
  writeAgentFact(db, { action: "add", section: "Projects", text: "A" });
  const first = await overview();
  const section = first.find((item) => item.label === "Projects");
  if (!section?.bytes) throw new Error("Missing section.");
  const now = new Date().toISOString();
  db.insert(boards)
    .values({
      id: "board",
      provider: "ashby",
      sourceHost: "jobs.ashbyhq.com",
      boardKey: "acme",
      canonicalUrl: "https://jobs.ashbyhq.com/acme",
      displayName: "Acme",
      createdAt: now,
      updatedAt: now,
    })
    .run();
  db.insert(refreshTasks)
    .values({
      id: "t",
      boardId: "board",
      state: "succeeded",
      phase: "finished",
      requestSource: "manual",
      createdAt: now,
    })
    .run();
  const second = await overview();
  const before = second.find((item) => item.category === "jobs")?.bytes ?? 0;
  db.update(boards).set({ displayName: "Acme東京" }).run();
  db.insert(refreshTasks)
    .values({
      id: "u",
      boardId: "board",
      state: "succeeded",
      phase: "finished",
      requestSource: "manual",
      createdAt: now,
    })
    .run();
  const last = await overview();
  expect(last.filter((item) => item.category === "jobs")).toHaveLength(1);
  expect(last.find((item) => item.category === "jobs")?.bytes).toBeGreaterThan(before + 6);
  expect(last.find((item) => item.label === "Projects")).toEqual(section);
  db.update(boards).set({ displayName: "Acme" }).run();
  const size = (await overview()).find((item) => item.category === "jobs")?.bytes ?? 0;
  expect(last.find((item) => item.category === "jobs")?.bytes).toBe(size + 6);
});

it("removes only reviewed conversations and revokes an outstanding claim without losing facts", async () => {
  const { db, overview, start, directory } = setup();
  const a = randomUUID(),
    b = randomUUID(),
    c = randomUUID();
  const claim = start(a);
  if (!claim) throw new Error("Expected claim");
  start(b);
  start(c);
  db.insert(interviewSuggestions)
    .values({ id: randomUUID(), interviewId: a, description: "Check this", change: {} })
    .run();
  writeAgentFact(db, { action: "add", section: "Projects", text: "I wrote the importer." });
  const items = await overview();
  expect(items.filter((item) => item.category === "interviews")).toHaveLength(3);
  expect(await cleanup(db, { action: "delete-interviews", ids: [a, b] }, directory)).toBe(true);
  expect(owned(db, claim)).toBeUndefined();
  expect(history(db).map((item) => item.id)).toEqual([c]);
  expect(db.select().from(interviewSuggestions).all()).toHaveLength(0);
  expect(db.select().from(interviewMessages).all()).toHaveLength(1);
  expect(readMessages(db, { id: c }).messages[0]?.text).toBe("First topic");
  expect(selectProfileFacts(db)).toMatchObject([{ text: "I wrote the importer." }]);
});

it("protects originals and reports partial cleanup when a rebuildable file has lost its source", async () => {
  const { db, overview, directory, start } = setup();
  const id = randomUUID(),
    missing = randomUUID();
  const cache = join(directory, "cache", "pdf-text");
  const uploads = join(directory, "uploads");
  mkdirSync(cache, { recursive: true });
  mkdirSync(uploads);
  for (const key of [id, missing]) {
    db.insert(profileSources)
      .values({
        id: key,
        label: "Résumé.pdf",
        kind: "file",
        value: createHash("sha256")
          .update(key === id ? "original" : "restored")
          .digest("hex"),
        createdAt: new Date().toISOString(),
      })
      .run();
    writeFileSync(join(cache, key), "extracted");
  }
  writeFileSync(join(uploads, id), "original");
  start(randomUUID());
  const before = await overview();
  expect(before.filter((item) => item.category === "uploads").map((i) => i.bytes)).toEqual(
    expect.arrayContaining([8, null]),
  );
  expect(before.find((i) => i.category === "cache" && i.id === missing)?.bytes).toBeNull();
  expect(cleanupSchema.safeParse({ action: "clear-cache", ids: ["../uploads"] }).success).toBe(
    false,
  );
  expect(await cleanup(db, { action: "clear-cache", ids: [id, missing] }, directory)).toBe(false);
  expect(existsSync(join(cache, id))).toBe(false);
  expect(readFileSync(join(uploads, id), "utf8")).toBe("original");
  expect((await overview()).filter((i) => i.category === "cache")).toMatchObject([
    { id: missing, bytes: null },
  ]);
  writeFileSync(join(uploads, missing), "corrupted");
  expect(await cleanup(db, { action: "clear-cache", ids: [missing] }, directory)).toBe(false);
  expect(readFileSync(join(cache, missing), "utf8")).toBe("extracted");
  writeFileSync(join(uploads, missing), "restored");
  expect(await cleanup(db, { action: "clear-cache", ids: [missing] }, directory)).toBe(true);
  expect((await overview()).filter((i) => i.category === "cache")).toEqual([]);
  expect(history(db)).toHaveLength(1);
  expect(await cleanup(db, { action: "delete-uploads", ids: [id] }, directory)).toBe(true);
  expect((await overview()).filter((i) => i.category === "uploads")).toMatchObject([
    { id: missing },
  ]);
});
