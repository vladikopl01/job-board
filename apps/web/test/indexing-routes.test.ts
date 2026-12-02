import { boards, postings, refreshTasks } from "@job-board/db/schema";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  ashbyJob,
  leverJob,
  normalizedJob,
} from "../../../packages/job-boards/test/fixtures/postings.ts";
import { POST as registerBoard } from "../src/app/api/boards/route";
import { DELETE as deleteBoard, PATCH as patchBoard } from "../src/app/api/boards/[id]/route";
import { POST as manualRefresh } from "../src/app/api/boards/[id]/refresh/route";
import { GET as details } from "../src/app/api/jobs/[id]/route";
import { POST as replace } from "../src/app/api/jobs/[id]/replace/route";
import { GET as jobs } from "../src/app/api/jobs/route";
import { POST as readState } from "../src/app/api/jobs/read-state/route";
import { GET as countUnread } from "../src/app/api/jobs/unread-count/route";
import { GET as readInterval, PUT as saveInterval } from "../src/app/api/refresh-settings/route";
import { GET as status, POST as visit } from "../src/app/api/refreshes/route";
import { boardResponseSchema } from "../src/features/boards/schemas";
import { updateBoard } from "../src/features/boards/server/service";
import {
  jobResponseSchema,
  replacementResponseSchema,
  readStateResponseSchema,
} from "../src/features/jobs/schemas";
import { reconcileSnapshot } from "../src/features/jobs/server/reconcile";
import { refreshAcceptedSchema } from "../src/features/refresh/schemas";
import type { Database } from "../src/features/refresh/server/store";
import { beginRefresh, indexingStorage, initialTime } from "./indexing";

vi.mock("server-only", () => ({}));
const getDatabase = vi.hoisted(() => vi.fn<() => Database>());
const after = vi.hoisted(() => vi.fn<(callback: () => Promise<void>) => void>());
vi.mock("@/server/database", () => ({ getDatabase }));
vi.mock("next/server", () => ({ after }));
const providerFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  getDatabase.mockReset();
  after.mockReset();
  providerFetch.mockReset();
  vi.stubGlobal("fetch", providerFetch);
});
afterEach(() => vi.unstubAllGlobals());

function request(path: string, body = "{}", headers: Record<string, string> = {}) {
  return new Request(`http://127.0.0.1:3000${path}`, {
    method: "POST",
    body,
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "content-type": "application/json",
      ...headers,
    },
  });
}
function params(id: string) {
  return { params: Promise.resolve({ id }) };
}
function patchRequest(id: string, input: { displayName?: string; url: string }) {
  return new Request(request(`/api/boards/${id}`, JSON.stringify(input)), { method: "PATCH" });
}
function deleteRequest(id: string, body = "{}", headers: Record<string, string> = {}) {
  return new Request(request(`/api/boards/${id}`, body, headers), { method: "DELETE" });
}
function intervalRequest(input: unknown, headers?: Record<string, string>) {
  return new Request(request("/api/refresh-settings", JSON.stringify(input), headers), {
    method: "PUT",
  });
}
function storage() {
  const fixture = indexingStorage();
  getDatabase.mockReturnValue(fixture.db);
  return fixture;
}

it.each(["country", "region", "department"])(
  "rejects an invalid %s value before opening storage",
  (id) => {
    const filters = JSON.stringify([
      {
        id,
        filterId: "invalid-discovery",
        variant: "select",
        operator: "eq",
        value: "unsupported",
      },
    ]);
    const query = new URLSearchParams({ filters });
    expect(jobs(new Request(`http://localhost:3000/api/jobs?${query}`)).status).toBe(400);
    expect(getDatabase).not.toHaveBeenCalled();
    expect(providerFetch).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  },
);

it.each([
  ['{"ids":[],"read":true}', {}],
  ['{"ids":["bad"],"read":true}', {}],
  [JSON.stringify({ ids: Array.from({ length: 51 }, () => crypto.randomUUID()), read: true }), {}],
  [
    JSON.stringify({
      ids: ["11111111-1111-4111-8111-111111111111", "11111111-1111-4111-8111-111111111111"],
      read: true,
    }),
    {},
  ],
  [JSON.stringify({ ids: [crypto.randomUUID()], read: "yes" }), {}],
  [JSON.stringify({ ids: [crypto.randomUUID()], read: true, all: true }), {}],
  ["{", {}],
  ["{}", { origin: "https://attacker.test" }],
  ["{}", { "content-type": "text/plain" }],
])("rejects unsafe or unbounded read changes before opening storage: %s", async (body, headers) => {
  const result = await readState(request("/api/jobs/read-state", body, headers));
  expect(result.status).toBeGreaterThanOrEqual(400);
  expect(getDatabase).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
});

it("keeps job GETs inert and only marks the concrete selected posting through the guarded POST", async () => {
  const { db, addBoard } = storage();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, addBoard().id),
    snapshot: { postings: [normalizedJob("one"), normalizedJob("two")] },
    now: initialTime,
  });
  const posting = db.select().from(postings).get();
  if (!posting) throw new Error("Missing fixture posting.");
  expect(await countUnread().json()).toEqual({ unreadCount: 2 });
  expect(await jobs(new Request("http://localhost:3000/api/jobs")).json()).toMatchObject({
    total: 2,
    jobs: expect.arrayContaining([
      expect.objectContaining({ id: posting.id, applyUrl: posting.applyUrl }),
    ]),
  });
  await details(
    new Request(`http://localhost:3000/api/jobs/${posting.id}`, {
      headers: { "next-router-prefetch": "1" },
    }),
    params(posting.id),
  );
  expect(
    db
      .select()
      .from(postings)
      .all()
      .every((job) => job.readAt === null),
  ).toBe(true);
  const result = await readState(
    request("/api/jobs/read-state", JSON.stringify({ ids: [posting.id], read: true })),
  );
  expect(result.status).toBe(200);
  expect(readStateResponseSchema.parse(await result.json()).postings).toEqual([
    { id: posting.id, readAt: expect.any(String) },
  ]);
  expect(await countUnread().json()).toEqual({ unreadCount: 1 });
  expect(await jobs(new Request("http://localhost:3000/api/jobs")).json()).toMatchObject({
    total: 1,
  });
  expect(await jobs(new Request("http://localhost:3000/api/jobs?view=open")).json()).toMatchObject({
    total: 2,
  });
  expect(
    await jobs(new Request("http://localhost:3000/api/jobs?view=open&readStatus=read")).json(),
  ).toMatchObject({
    total: 1,
    jobs: [{ id: posting.id }],
  });
  expect(
    await jobs(new Request("http://localhost:3000/api/jobs?view=open&readStatus=unread")).json(),
  ).toMatchObject({
    total: 1,
    jobs: [{ readAt: null }],
  });
  const missing = await readState(
    request(
      "/api/jobs/read-state",
      JSON.stringify({ ids: [posting.id, crypto.randomUUID()], read: false }),
    ),
  );
  expect(missing.status).toBe(404);
  expect(await countUnread().json()).toEqual({ unreadCount: 1 });
  expect(providerFetch).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
});

it("rejects an unknown read filter before opening storage", async () => {
  const result = jobs(new Request("http://localhost:3000/api/jobs?view=open&readStatus=unknown"));
  expect(result.status).toBe(400);
  expect(getDatabase).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
});

it.each(["boardId=invalid", `q=${"x".repeat(201)}`, "pageSize=11", "pageSize=51"])(
  "validates discovery before opening storage: %s",
  (query) => {
    const result = jobs(new Request(`http://localhost:3000/api/jobs?${query}`));
    expect(result.status).toBe(400);
    expect(getDatabase).not.toHaveBeenCalled();
    expect(providerFetch).not.toHaveBeenCalled();
  },
);

it("reports an unmigrated index for unread queries and mutations without scheduling provider work", async () => {
  getDatabase.mockImplementation(() => {
    throw new Error("no such column: postings.read_at");
  });
  const responses = [
    countUnread(),
    jobs(new Request("http://localhost:3000/api/jobs")),
    await readState(
      request("/api/jobs/read-state", JSON.stringify({ ids: [crypto.randomUUID()], read: true })),
    ),
  ];
  for (const response of responses) {
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ error: { code: "STORAGE_NOT_READY" } });
  }
  expect(providerFetch).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
});

it.each([
  { provider: "Ashby", url: "https://jobs.ashbyhq.com/example", requests: 1 },
  { provider: "Lever", url: "https://jobs.lever.co/example", requests: 2 },
])(
  "indexes a newly registered $provider board after responding without a manual refresh",
  async ({ url, requests }) => {
    const { db } = storage();
    providerFetch.mockImplementation(async (input) => {
      const target = new URL(String(input));
      return Response.json(
        target.hostname === "api.ashbyhq.com"
          ? { apiVersion: "1", jobs: [ashbyJob()] }
          : target.searchParams.get("skip") === "0"
            ? [leverJob()]
            : [],
      );
    });
    const response = await registerBoard(
      request("/api/boards", JSON.stringify({ displayName: "Example", url })),
    );
    expect(response.status).toBe(201);
    const { board } = boardResponseSchema.parse(await response.json());
    expect(db.select().from(refreshTasks).all()).toMatchObject([
      { boardId: board.id, state: "queued", requestSource: "manual" },
    ]);
    expect(after).toHaveBeenCalledTimes(1);
    expect(providerFetch).not.toHaveBeenCalled();

    const duplicate = await registerBoard(
      request("/api/boards", JSON.stringify({ displayName: "Another name", url })),
    );
    expect(duplicate.status).toBe(409);
    expect(db.select().from(refreshTasks).all()).toHaveLength(1);
    expect(after).toHaveBeenCalledTimes(1);

    const callback = after.mock.calls[0]?.[0];
    if (!callback) throw new Error("Missing post-response indexing callback.");
    await callback();
    expect(providerFetch).toHaveBeenCalledTimes(requests);
    expect(db.select().from(refreshTasks).get()).toMatchObject({
      boardId: board.id,
      state: "succeeded",
      newCount: 1,
    });
    expect(db.select().from(postings).get()?.boardId).toBe(board.id);
    expect(db.select().from(boards).get()?.lastSuccessfulRefreshAt).not.toBeNull();
  },
);

it("retains an offline registration and reports its first indexing failure for manual retry", async () => {
  const { db } = storage();
  providerFetch.mockRejectedValue(new TypeError("Offline"));
  const response = await registerBoard(
    request(
      "/api/boards",
      JSON.stringify({ displayName: "Example", url: "https://jobs.ashbyhq.com/example" }),
    ),
  );
  expect(response.status).toBe(201);
  const { board } = boardResponseSchema.parse(await response.json());
  const callback = after.mock.calls[0]?.[0];
  if (!callback) throw new Error("Missing post-response indexing callback.");
  await callback();
  expect(db.select().from(boards).get()).toMatchObject({
    id: board.id,
    lastSuccessfulRefreshAt: null,
  });
  expect(db.select().from(postings).all()).toEqual([]);
  expect(db.select().from(refreshTasks).get()).toMatchObject({
    boardId: board.id,
    state: "failed",
    errorCode: "TRANSPORT",
  });
  expect(providerFetch).toHaveBeenCalledTimes(1);
  expect(
    (await manualRefresh(request(`/api/boards/${board.id}/refresh`), params(board.id))).status,
  ).toBe(202);
});

it("starts indexing a changed source on the same page and preserves the previous index in History", async () => {
  const { db, addBoard } = storage();
  const original = addBoard();
  const initialClaim = beginRefresh(db, original.id);
  reconcileSnapshot({
    db,
    claim: initialClaim,
    snapshot: { postings: [normalizedJob()] },
    now: initialTime,
  });
  db.update(postings).set({ readAt: initialTime }).where(eq(postings.boardId, original.id)).run();
  const posting = db.select().from(postings).get();
  if (!posting) throw new Error("Missing fixture posting.");
  const staleClaim = beginRefresh(db, original.id);
  providerFetch.mockImplementation(async (input) => {
    const target = new URL(String(input));
    return Response.json(target.searchParams.get("skip") === "0" ? [leverJob()] : []);
  });

  const response = await patchBoard(
    patchRequest(original.id, {
      displayName: "Updated company",
      url: " https://JOBS.LEVER.CO/%6eew-board/?tracking=ignored ",
    }),
    params(original.id),
  );
  expect(response.status).toBe(200);
  const { board } = boardResponseSchema.parse(await response.json());
  expect(board).toMatchObject({
    id: original.id,
    createdAt: original.createdAt,
    displayName: "Updated company",
    canonicalUrl: "https://jobs.lever.co/new-board",
    provider: "lever",
    sourceHost: "jobs.lever.co",
    boardKey: "new-board",
    archivedAt: null,
    lastSuccessfulRefreshAt: null,
    refreshGeneration: original.refreshGeneration + 1,
  });
  const previous = db
    .select()
    .from(boards)
    .where(eq(boards.canonicalUrl, original.canonicalUrl))
    .get();
  if (!previous) throw new Error("Previous source was not retained.");
  expect(previous).toMatchObject({
    displayName: original.displayName,
    provider: original.provider,
    archivedAt: board.updatedAt,
    lastSuccessfulRefreshAt: initialTime,
  });
  const oldJob = await details(
    new Request(`http://localhost:3000/api/jobs/${posting.id}`),
    params(posting.id),
  );
  expect(jobResponseSchema.parse(await oldJob.json()).posting).toMatchObject({
    id: posting.id,
    boardId: previous.id,
    company: original.displayName,
    provider: original.provider,
    canonicalUrl: original.canonicalUrl,
    readAt: initialTime,
  });
  expect(db.select().from(refreshTasks).orderBy(refreshTasks.sequence).all()).toMatchObject([
    { boardId: previous.id, id: initialClaim.taskId, state: "succeeded" },
    { boardId: previous.id, id: staleClaim.taskId, state: "cancelled", ownerToken: null },
    { boardId: original.id, state: "queued" },
  ]);
  expect(
    reconcileSnapshot({
      db,
      claim: staleClaim,
      snapshot: { postings: [normalizedJob("stale")] },
      now: initialTime,
    }),
  ).toBe(false);
  expect(providerFetch).not.toHaveBeenCalled();
  expect(after).toHaveBeenCalledTimes(1);

  const refresh = after.mock.calls[0]?.[0];
  if (!refresh) throw new Error("Missing post-response refresh callback.");
  await refresh();
  expect(providerFetch.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
    "/v0/postings/new-board",
    "/v0/postings/new-board",
  ]);
  expect(db.select().from(postings).where(eq(postings.boardId, original.id)).all()).toMatchObject([
    { externalReference: posting.externalReference, readAt: null },
  ]);
  expect(db.select().from(postings).where(eq(postings.id, posting.id)).get()).toEqual({
    ...posting,
    boardId: previous.id,
  });
});

it("treats an equivalent URL as a name change with no new refresh", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  const refresh = beginRefresh(db, board.id);
  const response = await patchBoard(
    patchRequest(board.id, { displayName: "Example jobs", url: `${board.canonicalUrl}/?ref=test` }),
    params(board.id),
  );
  expect(response.status).toBe(200);
  const saved = boardResponseSchema.parse(await response.json()).board;
  expect(saved).toEqual({ ...board, displayName: "Example jobs", updatedAt: saved.updatedAt });
  expect(db.select().from(boards).all()).toEqual([saved]);
  expect(db.select().from(refreshTasks).all()).toMatchObject([
    { id: refresh.taskId, state: "running" },
  ]);
  expect(after).not.toHaveBeenCalled();
});

it("rejects changing a source to a duplicate and rejects source edits on an archived board", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  const existing = addBoard("https://jobs.lever.co/existing");
  const input = { displayName: "Update", url: `${existing.canonicalUrl}/?ref=test` };
  for (const archived of [false, true]) {
    if (archived) updateBoard({ id: existing.id, input: { archived: true } });
    const response = await patchBoard(patchRequest(board.id, input), params(board.id));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: { code: "DUPLICATE_BOARD", existingBoard: { id: existing.id, archived } },
    });
  }
  expect(db.select().from(boards).where(eq(boards.id, board.id)).get()).toEqual(board);
  const { board: archived } = updateBoard({ id: board.id, input: { archived: true } });
  const rejected = await patchBoard(
    patchRequest(board.id, { url: "https://jobs.lever.co/unused" }),
    params(board.id),
  );
  expect(rejected.status).toBe(409);
  expect(await rejected.json()).toMatchObject({ error: { code: "BOARD_ARCHIVED" } });
  expect(db.select().from(boards).where(eq(boards.id, board.id)).get()).toEqual(archived);
  expect(after).not.toHaveBeenCalled();
});

it("rolls a source change back when its refresh cannot be queued", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, board.id),
    snapshot: { postings: [normalizedJob()] },
    now: initialTime,
  });
  beginRefresh(db, board.id);
  const saved = db.select().from(boards).all();
  const savedPostings = db.select().from(postings).all();
  const savedTasks = db.select().from(refreshTasks).all();
  db.$client.exec(`
    CREATE TRIGGER reject_source_refresh BEFORE INSERT ON board_refresh_tasks
    BEGIN SELECT RAISE(ABORT, 'Cannot queue refresh'); END;
  `);
  const response = await patchBoard(
    patchRequest(board.id, { displayName: "Update", url: "https://jobs.lever.co/unused" }),
    params(board.id),
  );
  expect(response.status).toBe(500);
  expect(db.select().from(boards).all()).toEqual(saved);
  expect(db.select().from(postings).all()).toEqual(savedPostings);
  expect(db.select().from(refreshTasks).all()).toEqual(savedTasks);
  expect(after).not.toHaveBeenCalled();
});

it.each([
  {
    body: '{"displayName":"Example","url":"https://jobs.ashbyhq.com/example"}',
    headers: { origin: "https://attacker.test" },
  },
  { body: "{", headers: {} },
  { body: '{"displayName":"Example","url":"https://unsupported.test/example"}', headers: {} },
  { body: '{"displayName":"","url":"https://jobs.ashbyhq.com/example"}', headers: {} },
])("does not save or queue a rejected registration: $body $headers", async ({ body, headers }) => {
  const response = await registerBoard(request("/api/boards", body, headers));
  expect(response.status).toBeGreaterThanOrEqual(400);
  expect(getDatabase).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();
});

it("persists and coalesces accepted work before the awaited after callback executes", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  const first = await manualRefresh(request(`/api/boards/${board.id}/refresh`), params(board.id));
  const second = await manualRefresh(request(`/api/boards/${board.id}/refresh`), params(board.id));
  expect(first.status).toBe(202);
  expect(await second.json()).toEqual(await first.json());
  expect(db.select().from(refreshTasks).all()).toHaveLength(1);
  expect(db.select().from(refreshTasks).get()?.state).toBe("queued");
  expect(after).toHaveBeenCalledTimes(2);
  expect(providerFetch).not.toHaveBeenCalled();
  after.mockClear();
  expect(status().status).toBe(200);
  const result = jobs(new Request("http://localhost:3000/api/jobs"));
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(after).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();
});

it.each([
  ["{}", { origin: "https://attacker.test" }],
  ["{}", { host: "attacker.test:3000", origin: "http://attacker.test:3000" }],
  ["{}", { "content-type": "text/plain" }],
  ["{", {}],
  ['{"url":"http://localhost/private"}', {}],
  ['{"boardIds":[]}', {}],
  ['{"boardIds":["invalid"]}', {}],
  [JSON.stringify({ boardIds: Array.from({ length: 51 }, () => crypto.randomUUID()) }), {}],
  [
    '{"boardIds":["11111111-1111-4111-8111-111111111111","11111111-1111-4111-8111-111111111111"]}',
    {},
  ],
])("rejects unsafe refresh mutations before database access: %s %j", async (body, headers) => {
  const response = await visit(request("/api/refreshes", body, headers));
  expect(response.status).toBeGreaterThanOrEqual(400);
  expect(getDatabase).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();
});

it("rejects malformed and missing/archived board targets without scheduling", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  db.update(boards).set({ archivedAt: initialTime }).where(eq(boards.id, board.id)).run();
  expect((await manualRefresh(request("/api/boards/bad/refresh"), params("bad"))).status).toBe(400);
  expect(
    (await manualRefresh(request(`/api/boards/${board.id}/refresh`), params(board.id))).status,
  ).toBe(409);
  expect(
    (await manualRefresh(request("/api/boards/missing/refresh"), params(crypto.randomUUID())))
      .status,
  ).toBe(404);
  expect(db.select().from(refreshTasks).all()).toEqual([]);
  expect(after).not.toHaveBeenCalled();
});

it("validates board deletion before opening storage", async () => {
  const id = crypto.randomUUID();
  expect((await deleteBoard(deleteRequest("invalid"), params("invalid"))).status).toBe(400);
  expect((await deleteBoard(deleteRequest(id, "{"), params(id))).status).toBe(400);
  expect((await deleteBoard(deleteRequest(id, '{"archived":true}'), params(id))).status).toBe(400);
  expect(
    (await deleteBoard(deleteRequest(id, "{}", { origin: "https://other.test" }), params(id)))
      .status,
  ).toBe(403);
  expect(
    (await deleteBoard(deleteRequest(id, "{}", { "content-type": "text/plain" }), params(id)))
      .status,
  ).toBe(415);
  expect(getDatabase).not.toHaveBeenCalled();
});

it("deletes an archived board's retained data and lets the same source be added again", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  const other = addBoard("https://jobs.ashbyhq.com/other");
  const retained = normalizedJob("retained");
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, board.id),
    snapshot: { postings: [retained, normalizedJob("missing")] },
    now: initialTime,
  });
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, board.id),
    snapshot: { postings: [retained] },
    now: initialTime,
  });
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, other.id),
    snapshot: { postings: [normalizedJob("other")] },
    now: initialTime,
  });
  const staleClaim = beginRefresh(db, board.id);
  updateBoard({ id: board.id, input: { archived: true } });
  const storedPostings = db.select().from(postings).where(eq(postings.boardId, board.id)).all();
  expect(storedPostings).toHaveLength(2);

  const result = await deleteBoard(deleteRequest(board.id), params(board.id));
  expect(result.status).toBe(204);
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(db.select({ id: boards.id }).from(boards).all()).toEqual([{ id: other.id }]);
  expect(db.select().from(postings).all()).toMatchObject([{ boardId: other.id }]);
  expect(db.select().from(refreshTasks).all()).toMatchObject([{ boardId: other.id }]);
  for (const posting of storedPostings) {
    const source = new Request(`http://localhost:3000/api/jobs/${posting.id}`);
    expect((await details(source, params(posting.id))).status).toBe(404);
  }
  expect(
    reconcileSnapshot({
      db,
      claim: staleClaim,
      snapshot: { postings: [retained] },
      now: initialTime,
    }),
  ).toBe(false);
  expect((await deleteBoard(deleteRequest(board.id), params(board.id))).status).toBe(404);
  expect(providerFetch).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();

  const added = await registerBoard(
    request(
      "/api/boards",
      JSON.stringify({ displayName: board.displayName, url: board.canonicalUrl }),
    ),
  );
  expect(added.status).toBe(201);
  const replacement = boardResponseSchema.parse(await added.json()).board;
  expect(replacement.id).not.toBe(board.id);
  expect(
    db.select().from(refreshTasks).where(eq(refreshTasks.boardId, replacement.id)).all(),
  ).toMatchObject([{ state: "queued" }]);
});

it("rejects a delete after Restore and rolls back every row on a storage failure", async () => {
  const { db, addBoard } = storage();
  const { id } = addBoard();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, id),
    snapshot: { postings: [normalizedJob()] },
    now: initialTime,
  });
  updateBoard({ id, input: { archived: true } });
  const { board: restored } = updateBoard({ id, input: { archived: false } });
  const storedPostings = db.select().from(postings).all();
  const storedTasks = db.select().from(refreshTasks).all();

  const rejected = await deleteBoard(deleteRequest(id), params(id));
  expect(rejected.status).toBe(409);
  expect(await rejected.json()).toMatchObject({ error: { code: "BOARD_NOT_ARCHIVED" } });
  expect(db.select().from(boards).all()).toEqual([restored]);
  expect(db.select().from(postings).all()).toEqual(storedPostings);
  expect(db.select().from(refreshTasks).all()).toEqual(storedTasks);

  const { board: archived } = updateBoard({ id, input: { archived: true } });
  db.$client.exec(`
    CREATE TRIGGER reject_board_delete BEFORE DELETE ON boards
    BEGIN SELECT RAISE(ABORT, 'Cannot delete board'); END;
  `);
  const failed = await deleteBoard(deleteRequest(id), params(id));
  expect(failed.status).toBe(500);
  expect(db.select().from(boards).all()).toEqual([archived]);
  expect(db.select().from(postings).all()).toEqual(storedPostings);
  expect(db.select().from(refreshTasks).all()).toEqual(storedTasks);
});

it("schedules only active boards and reports empty visits accurately", async () => {
  const { db, addBoard } = storage();
  expect(await (await visit(request("/api/refreshes"))).json()).toEqual({ results: [] });
  const active = addBoard();
  const archived = addBoard("https://jobs.lever.co/archived");
  db.update(boards).set({ archivedAt: initialTime }).where(eq(boards.id, archived.id)).run();
  const response = await visit(request("/api/refreshes", JSON.stringify({ source: "manual" })));
  expect(response.status).toBe(202);
  expect(await response.json()).toEqual({
    results: [{ kind: "accepted", boardId: active.id, taskId: expect.any(String) }],
  });
  expect(db.select().from(refreshTasks).get()?.requestSource).toBe("manual");
  expect(providerFetch).not.toHaveBeenCalled();
});

it("uses the saved interval on the next visit after reopening storage", async () => {
  const { db, addBoard, connection, workspace } = storage();
  const board = addBoard();
  const sevenHoursAgo = new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, board.id, sevenHoursAgo),
    snapshot: { postings: [] },
    now: sevenHoursAgo,
  });

  const defaultInterval = readInterval();
  expect(defaultInterval.headers.get("cache-control")).toBe("no-store");
  expect(await defaultInterval.json()).toEqual({ amount: 1, unit: "days" });
  expect(await (await visit(request("/api/refreshes"))).json()).toEqual({ results: [] });
  after.mockClear();

  for (const interval of [
    { amount: 2, unit: "days" },
    { amount: 6, unit: "hours" },
  ]) {
    const saved = await saveInterval(intervalRequest(interval));
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual(interval);
  }
  expect(db.select().from(refreshTasks).all()).toHaveLength(1);
  expect(after).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();

  connection.close();
  getDatabase.mockReturnValue(workspace.connect().db);
  expect(await readInterval().json()).toEqual({ amount: 6, unit: "hours" });
  expect(await (await visit(request("/api/refreshes"))).json()).toEqual({
    results: [{ kind: "accepted", boardId: board.id, taskId: expect.any(String) }],
  });
});

it("rejects invalid and cross-origin interval changes before writing", async () => {
  storage();
  const saved = { amount: 6, unit: "hours" };
  expect((await saveInterval(intervalRequest(saved))).status).toBe(200);
  getDatabase.mockClear();
  const invalidIntervals = [
    { unit: "hours" },
    { amount: 0, unit: "hours" },
    { amount: -1, unit: "hours" },
    { amount: 1.5, unit: "days" },
    { amount: 2, unit: "minutes" },
  ];
  for (const invalid of invalidIntervals) {
    expect((await saveInterval(intervalRequest(invalid))).status).toBe(400);
  }
  expect(
    (await saveInterval(intervalRequest(saved, { origin: "https://other.test" }))).status,
  ).toBe(403);
  expect(getDatabase).not.toHaveBeenCalled();
  expect(await readInterval().json()).toEqual(saved);
});

it("resumes previously queued work on open when no new refreshes are due", async () => {
  const { db, addBoard, connection, workspace } = storage();
  const recent = addBoard();
  const pending = addBoard("https://jobs.ashbyhq.com/pending");
  const now = new Date().toISOString();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, recent.id, now),
    snapshot: { postings: [] },
    now,
  });
  const prior = await manualRefresh(
    request(`/api/boards/${pending.id}/refresh`),
    params(pending.id),
  );
  const { taskId } = refreshAcceptedSchema.parse(await prior.json());
  after.mockClear();
  connection.close();
  const reopened = workspace.connect().db;
  getDatabase.mockReturnValue(reopened);
  providerFetch.mockResolvedValue(Response.json({ apiVersion: "1", jobs: [] }));

  const response = await visit(request("/api/refreshes"));
  expect(await response.json()).toEqual({
    results: [{ kind: "accepted", boardId: pending.id, taskId }],
  });
  const resume = after.mock.calls[0]?.[0];
  if (!resume) throw new Error("Missing post-response queue recovery.");
  await resume();
  expect(providerFetch).toHaveBeenCalledOnce();
  expect(reopened.select().from(refreshTasks).all()).toMatchObject([
    { boardId: recent.id, state: "succeeded" },
    { id: taskId, boardId: pending.id, state: "succeeded" },
  ]);
});

it("queues only selected active boards in a single refresh batch", async () => {
  const { db, addBoard } = storage();
  const selected = addBoard();
  addBoard("https://jobs.ashbyhq.com/unselected");
  const archived = addBoard("https://jobs.lever.co/archived");
  db.update(boards).set({ archivedAt: initialTime }).where(eq(boards.id, archived.id)).run();

  const response = await visit(
    request(
      "/api/refreshes",
      JSON.stringify({
        source: "manual",
        boardIds: [selected.id, archived.id, crypto.randomUUID()],
      }),
    ),
  );
  expect(response.status).toBe(202);
  expect(await response.json()).toEqual({
    results: [{ kind: "accepted", boardId: selected.id, taskId: expect.any(String) }],
  });
  expect(db.select().from(refreshTasks).all()).toMatchObject([
    { boardId: selected.id, requestSource: "manual", state: "queued" },
  ]);
  expect(after).toHaveBeenCalledOnce();
  expect(providerFetch).not.toHaveBeenCalled();
});

it("keeps local detail/query errors read-only and does not expose raw data or ownership", async () => {
  const { db, addBoard } = storage();
  const board = addBoard();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, board.id),
    snapshot: { postings: [normalizedJob()] },
    now: initialTime,
  });
  const posting = db.select().from(postings).get();
  if (!posting) throw new Error("Missing posting.");
  expect(jobs(new Request("http://localhost:3000/api/jobs?page=0")).status).toBe(400);
  expect(
    (await details(new Request("http://localhost:3000/api/jobs/bad"), params("bad"))).status,
  ).toBe(400);
  expect(
    (
      await details(
        new Request("http://localhost:3000/api/jobs/missing"),
        params(crypto.randomUUID()),
      )
    ).status,
  ).toBe(404);
  const result = await details(
    new Request(`http://localhost:3000/api/jobs/${posting.id}`),
    params(posting.id),
  );
  expect(await result.json()).not.toHaveProperty("posting.raw");
  const tasks = await status().json();
  expect(tasks).not.toHaveProperty("refreshes.0.ownerToken");
  expect(after).not.toHaveBeenCalled();
  expect(providerFetch).not.toHaveBeenCalled();
});

it("guards confirmed local replacements and returns conflicts for repeated old targets", async () => {
  const { db, addBoard } = storage();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, addBoard().id),
    snapshot: { postings: [normalizedJob()] },
    now: initialTime,
  });
  const original = db.select().from(postings).get();
  if (!original) throw new Error("Missing posting.");
  expect(
    (
      await replace(
        request(`/api/jobs/${original.id}/replace`, "{}", { origin: "https://attacker.test" }),
        params(original.id),
      )
    ).status,
  ).toBe(403);
  expect(db.select().from(postings).all()).toHaveLength(1);
  const saved = await replace(request(`/api/jobs/${original.id}/replace`), params(original.id));
  expect(saved.status).toBe(201);
  expect(replacementResponseSchema.parse(await saved.json()).id).not.toBe(original.id);
  expect(
    (await replace(request(`/api/jobs/${original.id}/replace`), params(original.id))).status,
  ).toBe(409);
  expect(db.select().from(postings).all()).toHaveLength(2);
  expect(providerFetch).not.toHaveBeenCalled();
});

it("returns formatted descriptions with safe links while removing active markup at the API boundary", async () => {
  const { db, addBoard } = storage();
  const html =
    '<h1 onclick="alert(1)" style="color:red">About us</h1><p>Build <strong>well</strong>.</p><a href="/values">Values</a><a href="jav&#x61;script:alert(1)">Unsafe</a><a href="https://user:secret@example.com">Credentials</a><script>alert(1)</script><img src="https://example.com/pixel"><iframe src="https://example.com">hidden</iframe><svg><a href="https://example.com">svg</a></svg>';
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, addBoard().id),
    snapshot: { postings: [normalizedJob("one", { descriptionHtml: html })] },
    now: initialTime,
  });
  const posting = db.select().from(postings).get();
  if (!posting) throw new Error("Missing posting.");
  const response = await details(
    new Request(`http://localhost:3000/api/jobs/${posting.id}`),
    params(posting.id),
  );
  const result = jobResponseSchema.parse(await response.json()).posting;
  expect(result.descriptionHtml).toContain("<h2>About us</h2><p>Build <strong>well</strong>.</p>");
  expect(result.descriptionHtml).toContain(
    '<a href="https://jobs.ashbyhq.com/values" target="_blank" rel="noopener noreferrer">Values</a>',
  );
  expect(result.descriptionHtml).toContain("<a>Unsafe</a><a>Credentials</a>");
  expect(result.descriptionHtml).not.toMatch(
    /script|onclick|style=|<img|<iframe|<svg|user:secret/u,
  );
  expect(db.select().from(postings).get()?.descriptionHtml).toBe(html);
  expect(providerFetch).not.toHaveBeenCalled();
});

it("restores Lever section titles from retained raw data without refreshing or modifying history", async () => {
  const { db, addBoard } = storage();
  const board = addBoard("https://jobs.lever.co/example");
  const raw = leverJob();
  reconcileSnapshot({
    db,
    claim: beginRefresh(db, board.id),
    snapshot: { postings: [normalizedJob("one", { raw, descriptionHtml: "<li>TypeScript</li>" })] },
    now: initialTime,
  });
  const posting = db.select().from(postings).get();
  if (!posting) throw new Error("Missing posting.");
  const response = await details(
    new Request(`http://localhost:3000/api/jobs/${posting.id}`),
    params(posting.id),
  );
  const result = jobResponseSchema.parse(await response.json()).posting;
  expect(result.descriptionHtml).toContain("<h2>Requirements</h2><ul><li>TypeScript</li></ul>");
  expect(result.descriptionHtml).toContain("EUR 80,000 per year");
  expect(db.select().from(postings).get()?.descriptionHtml).toBe("<li>TypeScript</li>");
  expect(providerFetch).not.toHaveBeenCalled();
});
