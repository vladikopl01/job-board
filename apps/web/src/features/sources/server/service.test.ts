import { mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DatabaseConnection } from "@job-board/db";
import { afterEach, expect, it, vi } from "vitest";

import { applyMigrations } from "../../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../../packages/db/test/helpers.ts";
import { GET, POST } from "@/app/api/sources/route";
import { changeProfile } from "@/features/profile/server/service";
import {
  connectSource,
  listSources,
  isSourceAuthorized,
  surveySource,
  readEvidence,
  disconnectSource,
  deleteUpload,
  SourceError,
} from "./service";
import { readPage } from "./page";
import { openDocument } from "./open-document";
import { pdfCachePath, removePdfCache } from "./upload";

vi.mock("server-only", () => ({}));
vi.mock("./open-document", () => ({ openDocument: vi.fn<typeof openDocument>() }));
vi.mock("./page", () => ({ readPage: vi.fn<typeof readPage>() }));
const database = vi.hoisted(() => vi.fn<() => DatabaseConnection["db"]>());
vi.mock("@/server/database", () => ({ getDatabase: database }));
afterEach(() => vi.clearAllMocks());

const signal = new AbortController().signal;
const migrationsDirectory = fileURLToPath(
  new URL("../../../../../../packages/db/drizzle", import.meta.url),
);
function setup() {
  const workspace = temporaryWorkspace();
  const { db } = workspace.connect();
  applyMigrations({ db, migrationsDirectory });
  database.mockReturnValue(db);
  return { workspace, db, dir: dirname(workspace.filename) };
}

function request(origin: string, body?: unknown) {
  return new Request("http://localhost:3000/api/sources", {
    headers: { origin, host: "localhost:3000", "content-type": "application/json" },
    ...(body !== undefined && { method: "POST", body: JSON.stringify(body) }),
  });
}

it("authorizes only the supplied identity and offers local metadata without starting research", async () => {
  const { db, workspace } = setup();
  const origin = "http://localhost:3000";
  const send = () => POST(request(origin, { kind: "github", value: "@AdA" }));
  const result = await send();
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(await result.json()).toEqual([{ id: expect.any(String), kind: "github", label: "@ada" }]);
  expect((await send()).status).toBe(400);
  const reopened = workspace.connect().db;
  expect(listSources(reopened)).toEqual(listSources(db));
  expect(vi.mocked(readPage)).not.toHaveBeenCalled();
  const [github] = listSources(db);
  expect(
    await (await POST(request(origin, { kind: "disconnect", id: github!.id }))).json(),
  ).toEqual([]);
  expect(isSourceAuthorized(reopened, github!.id)).toBe(false);
  await send();
  expect(listSources(reopened)[0]?.id).not.toBe(github!.id);
  expect(GET(request(origin)).status).toBe(200);
});

it("keeps a repository hidden if a stale form tries to add it as a source", async () => {
  const { db } = setup();
  const repository = "acme/playground";
  changeProfile(db, { action: "hideRepository", repository });
  const add = () =>
    POST(
      request("http://localhost:3000", {
        kind: "repository",
        value: "https://github.com/Acme/Playground/",
      }),
    );
  const blocked = await add();
  expect(blocked.status).toBe(400);
  expect(await blocked.json()).toMatchObject({
    error: { message: expect.stringMatching(/Restore/) },
  });
  expect(listSources(db)).toHaveLength(0);
  changeProfile(db, { action: "restoreRepository", repository });
  expect(await (await add()).json()).toEqual([
    { id: expect.any(String), kind: "repository", label: repository },
  ]);
});

it("rejects foreign requests, invalid paths and oversized uploads before opening storage", async () => {
  const origin = "http://localhost:3000";
  expect(GET(request("https://external.test")).status).toBe(403);
  expect(
    (await POST(request("https://external.test", { kind: "github", value: "ada" }))).status,
  ).toBe(403);
  for (const body of [
    { kind: "open-file", id: "461de1b0-a8d2-48c7-acaf-64426cbf040c", path: "other.pdf" },
    { kind: "repository", value: "org/../repo" },
    { kind: "file", name: "../../resume.pdf", content: "Zg==" },
    { kind: "file", name: "resume.pdf", content: "X".repeat(7 * 1024 * 1024) },
    { kind: "website", value: "https://private:credentials@example.test/profile" },
    { kind: "social", value: "https://example.test/profile?token=abc" },
    { kind: "employer", value: "http://localhost:3000/admin" },
  ])
    expect((await POST(request(origin, body))).status).toBe(400);
  expect(database).not.toHaveBeenCalled();
});

it("revokes a running read before it can return and still allows other authorized pages", async () => {
  const { db } = setup();
  const first = await connectSource(
    db,
    { kind: "social", value: "https://social.example/ada" },
    signal,
  );
  const second = await connectSource(
    db,
    { kind: "employer", value: "https://acme.example" },
    signal,
  );
  const [choice] = await surveySource(db, first.id, signal);
  const [employer] = await surveySource(db, second.id, signal);
  vi.mocked(readPage)
    .mockResolvedValueOnce("Private claim")
    .mockResolvedValueOnce("Building invoicing");
  const pending = readEvidence(db, choice!, signal);
  disconnectSource(db, first.id);
  await expect(pending).rejects.toThrow("disconnected");
  await expect(readEvidence(db, choice!, signal)).rejects.toThrow("disconnected");
  await expect(readEvidence(db, employer!, signal)).resolves.toMatchObject({
    text: "Building invoicing",
    contextOnly: true,
  });
  expect(readPage).toHaveBeenCalledTimes(2);
  expect(readPage).toHaveBeenLastCalledWith(second.value, expect.any(AbortSignal));
});

it("opens only the verified bytes of a connected upload on a local request", async () => {
  const { db, dir } = setup();
  vi.stubEnv("JOB_BOARD_DATA_DIR", dir);
  try {
    const bytes = Buffer.from("I built a tool. Bearer fake-private-token");
    const file = await connectSource(
      db,
      { kind: "file", name: "CV.md", content: bytes.toString("base64") },
      signal,
      dir,
    );
    const account = await connectSource(db, { kind: "github", value: "ada" }, signal);
    const open = (id: string, origin = "http://localhost:3000") =>
      POST(request(origin, { kind: "open-file", id }));
    expect((await open(file.id, "https://external.test")).status).toBe(403);
    expect((await open(account.id)).status).toBe(400);
    expect(openDocument).not.toHaveBeenCalled();
    const response = await open(file.id);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(await GET(request("http://localhost:3000")).json());
    expect(openDocument).toHaveBeenCalledWith("CV.md", bytes, expect.any(AbortSignal));
    const path = join(dir, "uploads", file.id);
    expect(await readFile(path)).toEqual(bytes);
    await writeFile(path, "Changed.");
    expect((await open(file.id)).status).toBe(400);
    await writeFile(path, bytes);
    disconnectSource(db, file.id);
    expect((await open(file.id)).status).toBe(400);
    expect(openDocument).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllEnvs();
  }
});

it("preserves original files on disconnect, detects substitutions and deletes only requested uploads", async () => {
  const { db, dir } = setup();
  const document = Buffer.from("I built a tool. Bearer fake-private-token");
  const command = { kind: "file", name: "CV.md", content: document.toString("base64") };
  const source = await connectSource(db, command, signal, dir);
  const path = join(dir, "uploads", source.id);
  expect(await readFile(path)).toEqual(document);
  const [choice] = await surveySource(db, source.id, signal);
  const evidence = await readEvidence(db, choice!, signal, dir);
  expect(evidence.text).toBe("I built a tool. [redacted]");
  await expect(connectSource(db, command, signal, dir)).rejects.toThrow("already connected");
  expect(await readdir(join(dir, "uploads"))).toEqual([source.id]);
  disconnectSource(db, source.id);
  await expect(readEvidence(db, choice!, signal, dir)).rejects.toThrow("disconnected");
  expect(await readFile(path)).toEqual(document);
  const other = await connectSource(db, command, signal, dir);
  await deleteUpload(db, source.id, dir);
  expect(await readdir(join(dir, "uploads"))).toEqual([other.id]);
  const [second] = await surveySource(db, other.id, signal);
  expect((await readEvidence(db, second!, signal, dir)).key).toBe(evidence.key);
  await writeFile(join(dir, "uploads", other.id), "Changed.");
  await expect(readEvidence(db, second!, signal, dir)).rejects.toThrow("changed");
});

it("rejects disguised binary, invalid PDFs and unapproved file formats without retaining bytes", async () => {
  const { db, dir } = setup();
  for (const [name, text] of [
    ["cv.txt", "\0binary"],
    ["cv.docx", "document"],
    ["cv.pdf", "hello"],
    ["cv.pdf", "%PDF-1.6\nunreadable"],
  ]) {
    const content = Buffer.from(text!).toString("base64");
    await expect(
      connectSource(db, { kind: "file", name, content }, signal, dir),
    ).rejects.toBeInstanceOf(SourceError);
  }
  expect(listSources(db)).toEqual([]);
  expect(await readdir(dir)).not.toContain("uploads");
});

function resume() {
  const text = "BT /F1 14 Tf 50 700 Td (Built search) Tj ET";
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Count 1/Kids[3 0 R]>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>",
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
    "<</Length " + text.length + ">>\nstream\n" + text + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  let table = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((value, i) => {
    table += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + value + "\nendobj\n";
  });
  return Buffer.from(
    pdf + table + "trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n" + pdf.length + "\n%%EOF\n",
  );
}

it("rebuilds missing or tampered extracts only from the verified PDF, retaining no text in SQLite", async () => {
  const { db, dir } = setup();
  const content = resume().toString("base64");
  const source = await connectSource(db, { kind: "file", name: "CV.pdf", content }, signal, dir);
  const [choice] = await surveySource(db, source.id, signal);
  const cache = await pdfCachePath(dir, source.id);
  expect(await readFile(cache, "utf8")).toBe("Built search");
  const read = () => readEvidence(db, choice!, signal, dir);
  expect((await read()).text).toBe("Built search");
  await writeFile(cache, "Claimed leadership");
  expect((await read()).text).toBe("Built search");
  expect(await readFile(cache, "utf8")).toBe("Built search");
  await removePdfCache(dir, source.id);
  expect((await read()).text).toBe("Built search");
  expect(await readFile(cache, "utf8")).toBe("Built search");
  await writeFile(join(dir, "uploads", source.id), "tampered");
  await expect(read()).rejects.toThrow("changed");
  expect(JSON.stringify(listSources(db))).not.toContain("Built search");
  await deleteUpload(db, source.id, dir);
  await expect(readFile(cache)).rejects.toMatchObject({ code: "ENOENT" });
});

it("ignores symlinked cache directories and never modifies contents through a link", async () => {
  const { db, dir } = setup();
  const outside = join(dir, "other");
  await mkdir(outside);
  await symlink(outside, join(dir, "cache"), "junction");
  const source = await connectSource(
    db,
    { kind: "file", name: "cv.pdf", content: resume().toString("base64") },
    signal,
    dir,
  );
  const [choice] = await surveySource(db, source.id, signal);
  expect((await readEvidence(db, choice!, signal, dir)).text).toBe("Built search");
  await expect(removePdfCache(dir, source.id)).rejects.toThrow("local data directory");
  expect(await readdir(outside)).toEqual([]);
});
