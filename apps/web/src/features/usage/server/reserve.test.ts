import { fileURLToPath } from "node:url";
import type { DatabaseConnection } from "@job-board/db";
import type { CodexUsage } from "@job-board/ai-codex";
import { expect, it, vi } from "vitest";

import { GET as usage } from "@/app/api/usage/route";
import { GET, PUT } from "@/app/api/usage/reserve/route";
import { applyMigrations } from "../../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../../packages/db/test/helpers.ts";
import { checkResearchReserve, researchPauseReason } from "./reserve";

vi.mock("server-only", () => ({}));
const getDatabase = vi.hoisted(() => vi.fn<() => DatabaseConnection["db"]>());
const readCodexUsage = vi.hoisted(() => vi.fn<() => Promise<CodexUsage>>());
vi.mock("@/server/database", () => ({ getDatabase }));
vi.mock("@job-board/ai-codex", () => ({ readCodexUsage }));

const migrationsDirectory = fileURLToPath(
  new URL("../../../../../../packages/db/drizzle", import.meta.url),
);
const url = "http://localhost:3000/api/usage/reserve";
const headers = {
  origin: "http://localhost:3000",
  host: "localhost:3000",
  "content-type": "application/json",
};
const load = () => GET(new Request(url, { headers }));
const save = (reserve: unknown) =>
  PUT(new Request(url, { method: "PUT", headers, body: JSON.stringify({ reserve }) }));

const windows = [
  { label: "Primary", remaining: 70, minutes: 300, resetsAt: null },
  { label: "Secondary", remaining: 20, minutes: 10080, resetsAt: null },
];

it("enforces one threshold across every window and permits uncertainty only while disabled", () => {
  expect(researchPauseReason({ windows, exhausted: false }, 20)).toContain("7-day limit");
  expect(researchPauseReason({ windows, exhausted: false }, 21)).toContain("20% left");
  expect(researchPauseReason({ windows, exhausted: false }, 19)).toBeNull();
  expect(researchPauseReason({ windows: [], exhausted: false }, 20)).toContain("Usage unavailable");
  expect(researchPauseReason({ windows: [], exhausted: false }, null)).toBeNull();
  expect(researchPauseReason({ windows, exhausted: true }, null)).toContain("limit reached");
  expect(
    researchPauseReason(
      {
        windows: [{ label: "Primary", remaining: 0, minutes: null, resetsAt: 1 }],
        exhausted: true,
      },
      null,
    ),
  ).toContain("limit reached");
});

it("persists only confirmed valid reserves, uses the latest value and preserves it on a failed write", async () => {
  const workspace = temporaryWorkspace();
  const first = workspace.connect();
  applyMigrations({ db: first.db, migrationsDirectory });
  getDatabase.mockReturnValue(first.db);
  expect(await load().json()).toEqual({ reserve: null });
  expect((await save(20)).status).toBe(200);
  first.close();
  const connection = workspace.connect();
  getDatabase.mockReturnValue(connection.db);
  expect(await load().json()).toEqual({ reserve: 20 });
  expect((await save(101)).status).toBe(400);
  expect((await save(19.5)).status).toBe(400);
  readCodexUsage.mockResolvedValue({ windows, exhausted: false });
  expect(await checkResearchReserve(connection.db)).toContain("20% left");
  connection.db.$client.pragma("query_only=ON");
  expect((await save(null)).status).toBe(500);
  expect(await load().json()).toEqual({ reserve: 20 });
  connection.db.$client.pragma("query_only=OFF");
  expect((await save(null)).status).toBe(200);
  expect(await checkResearchReserve(connection.db)).toBeNull();
});

it("guards account reads and reserve changes before spending or accessing SQLite", async () => {
  readCodexUsage.mockClear().mockResolvedValue({ windows, exhausted: false });
  getDatabase.mockClear();
  const other = { ...headers, origin: "https://example.invalid" };
  expect((await usage(new Request(url, { headers: other }))).status).toBe(403);
  expect(GET(new Request(url, { headers: other })).status).toBe(403);
  expect((await PUT(new Request(url, { method: "PUT", headers: other }))).status).toBe(403);
  expect(getDatabase).not.toHaveBeenCalled();
  expect(readCodexUsage).not.toHaveBeenCalled();
  const result = await usage(new Request(url, { headers }));
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(await result.json()).toEqual({ windows, exhausted: false });
});
