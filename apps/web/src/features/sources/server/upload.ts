import "server-only";

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { findWorkspaceRoot } from "@job-board/db/paths";
import { z } from "zod";

import { maxUploadBytes } from "../schemas";
import { evidenceText, SourceError } from "./types";

async function pdfText(data: Buffer, signal: AbortSignal) {
  const web = join(findWorkspaceRoot(), "apps", "web");
  const reader = await realpath(
    join(/* turbopackIgnore: true */ web, "node_modules", "pdfjs-dist"),
  );
  const worker = join(web, "src", "features", "sources", "server", "pdf-text.ts");
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      process.execPath,
      [
        "--permission",
        "--allow-fs-read=" + reader,
        "--max-old-space-size=128",
        "--disallow-code-generation-from-strings",
        worker,
        pathToFileURL(join(reader, "legacy", "build", "pdf.mjs")).href,
      ],
      {
        signal,
        timeout: 10_000,
        maxBuffer: 128 * 1024,
        env: { NODE_ENV: process.env.NODE_ENV },
        windowsHide: true,
      },
      (error, stdout) => {
        if (error || !stdout.trim()) {
          reject(
            new SourceError(
              "Couldn’t extract text from the PDF. Use an unlocked PDF with selectable text or a plain text file.",
            ),
          );
        } else {
          resolve(stdout);
        }
      },
    );
    // The child can reject a corrupt document or be stopped before it drains stdin.
    child.stdin?.on("error", () => {}).end(data);
  });
}

async function extract(name: string, data: Buffer, signal: AbortSignal) {
  if (data.length < 1 || data.length > maxUploadBytes) {
    throw new SourceError("Choose a non-empty file up to 5 MB.");
  }
  if (/\.pdf$/i.test(name)) {
    if (data.toString("ascii", 0, 5) !== "%PDF-") throw new SourceError("Choose a valid PDF.");
    return evidenceText(await pdfText(data, signal));
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    if (!text.includes("\0") && !text.startsWith("%PDF-")) return evidenceText(text);
  } catch {
    // Invalid text and binary files have the same recovery path.
  }
  throw new SourceError("Choose a plain UTF-8 text or Markdown file.");
}

async function localPath(root: string, parts: string[], id: string, create: boolean) {
  if (!z.uuid().safeParse(id).success) throw new SourceError("Unknown upload.");
  let directory = root;
  for (const part of parts) {
    directory = join(directory, part);
    if (create) await mkdir(directory, { recursive: true, mode: 0o700 });
    if (!(await lstat(directory)).isDirectory())
      throw new SourceError("Check the local data directory.");
  }
  return join(directory, id);
}

export function pdfCachePath(dataDirectory: string, id: string, create = false) {
  return localPath(dataDirectory, ["cache", "pdf-text"], id, create);
}

export async function removePdfCache(dataDirectory: string, id: string) {
  try {
    const path = await pdfCachePath(dataDirectory, id);
    if (!(await lstat(path)).isFile()) throw new SourceError("Check the PDF cache.");
    await rm(path, { force: true });
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }
}

const digest = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");

async function readVerified(path: string, maxBytes: number, hash: string, signal?: AbortSignal) {
  const unreadable = new SourceError(
    "The original file changed or is unreadable. Upload it again.",
  );
  if (!(await lstat(path)).isFile()) throw unreadable;
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxBytes || stat.nlink !== 1) throw unreadable;
    const data = await file.readFile(signal ? { signal } : undefined);
    if (digest(data) !== hash) throw unreadable;
    return data;
  } finally {
    await file.close();
  }
}

export async function verifyOriginal(
  dataDirectory: string,
  id: string,
  value: string,
  signal?: AbortSignal,
) {
  const path = await localPath(dataDirectory, ["uploads"], id, false);
  return readVerified(path, maxUploadBytes, value.split(".")[0] ?? "", signal);
}

async function cachePdf(dataDirectory: string, id: string, text: string, active: () => boolean) {
  try {
    const path = await pdfCachePath(dataDirectory, id, true);
    if (!active()) return;
    await removePdfCache(dataDirectory, id);
    if (!active()) return;
    await writeFile(path, text, { mode: 0o600, flag: "wx" });
    if (!active()) await removePdfCache(dataDirectory, id);
  } catch {
    // The verified original remains usable even with a missing or unwritable cache.
  }
}

export async function saveUpload(
  dataDirectory: string,
  id: string,
  name: string,
  content: string,
  signal: AbortSignal,
) {
  const data = Buffer.from(content, "base64");
  const text = await extract(name, data, signal);
  const path = await localPath(dataDirectory, ["uploads"], id, true);
  signal.throwIfAborted();
  try {
    await writeFile(path, data, { mode: 0o600, flag: "wx" });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code !== "EEXIST")
      await rm(path, { force: true });
    throw error;
  }
  if (!/\.pdf$/i.test(name)) return digest(data);
  await cachePdf(dataDirectory, id, text, () => !signal.aborted);
  // Keep the expected digest alongside the original's in SQLite, independent of the cache.
  return digest(data) + "." + digest(text);
}

export async function readUpload(
  dataDirectory: string,
  id: string,
  name: string,
  hash: string,
  signal: AbortSignal,
  active: () => boolean,
) {
  const [, cached] = hash.split(".");
  const data = await verifyOriginal(dataDirectory, id, hash, signal);
  if (!active()) throw new SourceError("This source was disconnected.");
  if (cached) {
    try {
      const cache = await pdfCachePath(dataDirectory, id);
      return (await readVerified(cache, 96_000, cached, signal)).toString("utf8");
    } catch {
      signal.throwIfAborted();
      if (!active()) throw new SourceError("This source was disconnected.");
    }
  }
  const text = await extract(name, data, signal);
  if (cached && digest(text) === cached) await cachePdf(dataDirectory, id, text, active);
  return text;
}

export async function removeUpload(dataDirectory: string, id: string) {
  await rm(await localPath(dataDirectory, ["uploads"], id, false), { force: true });
}
