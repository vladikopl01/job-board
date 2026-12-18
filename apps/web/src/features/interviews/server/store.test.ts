import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, it, vi } from "vitest";
import { applyMigrations } from "../../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../../packages/db/test/helpers.ts";
import {
  acceptCommand,
  details,
  history,
  owned,
  readMessages,
  readRequestPreview,
  requestSequences,
  record,
  updateSession,
  leaseMs,
} from "./store";

vi.mock("server-only", () => ({}));

function setup() {
  const workspace = temporaryWorkspace();
  const connection = workspace.connect();
  const { db } = connection;
  applyMigrations({
    db,
    migrationsDirectory: fileURLToPath(
      new URL("../../../../../../packages/db/drizzle", import.meta.url),
    ),
  });
  const first = {
    action: "message" as const,
    id: randomUUID(),
    requestId: randomUUID(),
    version: 0,
    targetId: null,
    text: "I built a catalog.",
  };
  const claim = acceptCommand(db, first);
  if (!claim) throw new Error("Missing claim.");
  return { workspace, connection, db, first, claim, id: first.id };
}

it("deduplicates across connections and exposes a lost turn for explicit retry after restart", () => {
  const { workspace, connection, first, claim, id } = setup();
  const other = workspace.connect();
  expect(acceptCommand(other.db, first)).toBeUndefined();
  expect(() => acceptCommand(other.db, { ...first, requestId: randomUUID() })).toThrow(/changed/);
  connection.close();
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now + leaseMs + 1);
  expect(owned(other.db, claim)).toBeUndefined();
  expect(history(other.db)).toMatchObject([{ state: "interrupted", version: 1 }]);
  expect(readMessages(other.db, { id }).messages.map((m) => m.text)).toEqual([first.text]);
  const retry = acceptCommand(other.db, {
    id,
    action: "retry",
    requestId: randomUUID(),
    version: 1,
  });
  expect(retry?.owner).not.toEqual(claim.owner);
  expect(owned(other.db, claim)).toBeUndefined();
  clock.mockRestore();
});

it("pages in both directions with byte limits while new messages arrive", () => {
  const { db, claim, id } = setup();
  const row = owned(db, claim);
  if (!row) throw new Error("Missing interview.");
  for (let i = 0; i < 8; i++) record(db, row, "interviewer", "家".repeat(2200) + i);
  const page = readMessages(db, { id }, 30, 15000);
  expect(page.messages).toHaveLength(2);
  if (!page.older) throw new Error("Missing cursor.");
  record(db, row, "candidate", "One last reply");
  const older = readMessages(db, { id, before: page.older }, 4);
  if (!older.newer) throw new Error("Missing next cursor.");
  expect(readMessages(db, { id, after: older.newer }).messages.map((m) => m.sequence)).toEqual([
    ...page.messages.map((m) => m.sequence),
    10,
  ]);
  expect(older.messages.map((m) => m.sequence)).toEqual([4, 5, 6, 7]);
  expect(readMessages(db, { id }).messages).toHaveLength(10);
});
it("only finishes on request and keeps prior topics separate", () => {
  const { db, id, first } = setup();
  updateSession(db, id, { readyToFinish: true, state: "waiting", owner: null, leaseUntil: null });
  expect(details(db, id).interview).toMatchObject({ state: "waiting", readyToFinish: true });
  acceptCommand(db, { action: "finish", id, version: 2 });
  expect(() => acceptCommand(db, { ...first, version: 3, requestId: randomUUID() })).toThrow(
    /ended/,
  );
  const second = { ...first, id: randomUUID(), text: "A new topic", requestId: randomUUID() };
  acceptCommand(db, second);
  expect(history(db)).toHaveLength(2);
  expect(readMessages(db, { id: second.id }).messages.map((m) => m.text)).toEqual([second.text]);
});

it("jumps to a request and limits its preview to the final answer in that interview", () => {
  const { db, id, claim, first } = setup();
  const row = owned(db, claim);
  if (!row) throw new Error("Missing interview.");
  record(db, row, "progress", "Reading sources");
  record(db, row, "interviewer", "An interim report");
  record(db, row, "interviewer", "The final answer");
  record(db, row, "candidate", "What about my other role?");
  record(db, row, "progress", "Still working");
  const [start, second] = requestSequences(db, id);
  if (!start || !second) throw new Error("Missing request markers");
  expect(readRequestPreview(db, id, start)).toEqual({
    request: first.text,
    reply: "The final answer",
  });
  expect(readRequestPreview(db, id, second)).toEqual({
    request: "What about my other role?",
    reply: null,
  });
  expect(() => readRequestPreview(db, randomUUID(), start)).toThrow(/no longer available/);
  expect(() => readRequestPreview(db, id, second + 1)).toThrow(/no longer available/);
  const target = readMessages(db, { id, at: second }, 1);
  expect(target.messages.map((m) => m.text)).toEqual(["What about my other role?"]);
  expect(target).toMatchObject({ older: second, newer: second });
});
