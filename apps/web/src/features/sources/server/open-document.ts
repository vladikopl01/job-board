import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { SourceError } from "./types";

const launch = promisify(execFile);

// Originals are extensionless and integrity-checked. Give the desktop app a
// read-only copy with a recognized extension, never a path from the request.
export async function openDocument(name: string, bytes: Buffer, signal: AbortSignal) {
  const extension = extname(name).toLowerCase();
  if (![".pdf", ".md", ".txt"].includes(extension)) throw new SourceError("Unsupported file type.");
  const directory = await mkdtemp(join(tmpdir(), "job-board-"));
  const file = join(directory, "document" + extension);
  const cleanup = async () => {
    await rm(file, { force: true }).catch(() => {});
    await rmdir(directory).catch(() => {});
  };
  try {
    await writeFile(file, bytes, { mode: 0o400, flag: "wx", signal });
    signal.throwIfAborted();
    const options = { signal, timeout: 15000, windowsHide: true };
    if (process.platform === "win32") {
      await launch(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "Invoke-Item -LiteralPath $env:JOB_BOARD_DOCUMENT -ErrorAction Stop",
        ],
        { ...options, env: { ...process.env, JOB_BOARD_DOCUMENT: file } },
      );
    } else {
      await launch(process.platform === "darwin" ? "/usr/bin/open" : "xdg-open", [file], options);
    }
    // Launchers return before the viewer has necessarily read the file.
    setTimeout(() => void cleanup(), 60_000).unref();
  } catch {
    await cleanup();
    throw new SourceError("Couldn’t open the file. Check your default app and try again.");
  }
}
