import { readFile, stat } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { openDocument } from "./open-document";

vi.mock("server-only", () => ({}));
const launch = vi.hoisted(() =>
  vi.fn<(cmd: string, args: string[], options: { env?: NodeJS.ProcessEnv }) => Promise<void>>(),
);
vi.mock("node:child_process", () => ({
  execFile: Object.assign(vi.fn(), { [Symbol.for("nodejs.util.promisify.custom")]: launch }),
}));

const signal = new AbortController().signal;
const bytes = Buffer.from("My CV");
function openedFile() {
  const [, args, options] = launch.mock.calls[0]!;
  return options.env?.JOB_BOARD_DOCUMENT ?? args.at(-1)!;
}

afterEach(() => {
  vi.useRealTimers();
  launch.mockReset();
});

it("gives the viewer a temporary read-only document with a safe filename", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  await openDocument("Jane's resume.MD", bytes, signal);
  const path = openedFile();
  expect(basename(path)).toBe("document.md");
  expect(await readFile(path)).toEqual(bytes);
  expect((await stat(path)).mode & 0o222).toBe(0);
  await vi.advanceTimersByTimeAsync(60_000);
  vi.useRealTimers();
  await vi.waitFor(async () =>
    expect(stat(dirname(path))).rejects.toMatchObject({ code: "ENOENT" }),
  );
});

it("removes the copy immediately if the viewer fails to launch", async () => {
  launch.mockRejectedValueOnce(new Error("No viewer"));
  await expect(openDocument("resume.txt", bytes, signal)).rejects.toThrow("Check your default app");
  await expect(stat(dirname(openedFile()))).rejects.toMatchObject({ code: "ENOENT" });
});
