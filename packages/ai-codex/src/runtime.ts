import "server-only";

import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { createInterface } from "node:readline";

const messages = {
  configuration: "Check your Codex installation, model and sign-in, then retry.",
  exhausted: "Codex usage limit reached. Check Usage for the next reset.",
  timeout: "Codex took too long to respond. Retry when you’re ready.",
  cancelled: "The Codex request was cancelled.",
  "invalid-response": "Codex returned an incomplete or invalid reply. Try again.",
  unsupported: "This action requires a capability unavailable in the local Codex provider.",
  unavailable: "Codex is unavailable. Check your connection and try again.",
};

export class CodexError extends Error {
  readonly code: keyof typeof messages;
  constructor(code: keyof typeof messages) {
    super(messages[code]);
    this.name = "CodexError";
    this.code = code;
  }
}

// The CLI still owns sign-in. Never inherit provider keys, model routing or a parent agent session.
function environment(directory: string) {
  const env: NodeJS.ProcessEnv = {
    HOME: directory,
    NODE_ENV: "production",
    USERPROFILE: directory,
    // Both the user's Codex home and the CLI live outside the application bundle.
    CODEX_HOME: resolve(
      /* turbopackIgnore: true */ process.env.CODEX_HOME || join(homedir(), ".codex"),
    ),
  };
  for (const key of ["PATH", "SystemRoot", "WINDIR", "PATHEXT", "TEMP", "TMP", "TMPDIR"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  return env;
}

const configuration = [
  'model_provider="openai"',
  'approval_policy="never"',
  'history.persistence="none"',
  "project_doc_max_bytes=0",
  'web_search="disabled"',
  "features.skip_host_skill_discovery=true",
  "skills.include_instructions=false",
  "include_apps_instructions=false",
  "include_collaboration_mode_instructions=false",
  "agents.enabled=false",
  "mcp_servers={}",
  'mcp_oauth_credentials_store="disabled"',
  ...[
    "shell_tool",
    "unified_exec",
    "shell_snapshot",
    "code_mode",
    "hooks",
    "apps",
    "plugins",
    "memories",
    "computer_use",
    "browser_use",
    "browser_use_external",
    "image_generation",
    "goals",
  ].map((feature) => "features." + feature + "=false"),
];

type Protocol = {
  command: "exec" | "app-server";
  args: string[];
  schema?: unknown;
  instructions?: string;
  signal: AbortSignal | undefined;
  timeout: number;
  start: (input: NodeJS.WritableStream) => void;
  receive: (event: unknown, input: NodeJS.WritableStream) => void;
};

export async function runCodex(protocol: Protocol) {
  const executable = process.env.JOB_BOARD_CODEX_PATH;
  if (executable && !isAbsolute(executable)) throw new CodexError("configuration");
  if (protocol.signal?.aborted) throw new CodexError("cancelled");
  const directory = await mkdtemp(join(tmpdir(), "job-board-codex-"));
  try {
    const args = [protocol.command, "--strict-config", ...configuration.flatMap((c) => ["-c", c])];
    if (protocol.schema) {
      const file = join(directory, "output.json");
      await writeFile(file, JSON.stringify(protocol.schema), { mode: 0o600 });
      args.push("--output-schema", file);
    }
    if (protocol.instructions) {
      const file = join(directory, "instructions.md");
      await writeFile(file, protocol.instructions, { mode: 0o600 });
      args.push("-c", "model_instructions_file=" + JSON.stringify(file));
    }
    if (protocol.signal?.aborted) throw new CodexError("cancelled");
    const child = spawn(
      /* turbopackIgnore: true */ executable || "codex",
      [...args, ...protocol.args],
      {
        cwd: directory,
        env: environment(directory),
        windowsHide: true,
        detached: process.platform !== "win32",
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    let failure: CodexError | undefined;
    const stop = (error: CodexError) => {
      if (failure) return;
      failure = error;
      if (child.pid && process.platform !== "win32") {
        try {
          // npm's launcher can spawn a native child which inherits the pipe.
          process.kill(-child.pid, "SIGKILL");
          return;
        } catch {
          // The process may already be closing.
        }
      }
      child.kill("SIGKILL");
    };
    const closed = new Promise<number | null>((resolve) => {
      child.once("error", () => stop(new CodexError("configuration")));
      child.stdin.on("error", () => stop(new CodexError("configuration")));
      child.once("close", resolve);
    });
    const abort = () => stop(new CodexError("cancelled"));
    const deadline = setTimeout(() => stop(new CodexError("timeout")), protocol.timeout);
    protocol.signal?.addEventListener("abort", abort, { once: true });
    let bytes = 0;
    child.stdout.on("data", (chunk: Buffer) => {
      bytes += chunk.byteLength;
      if (bytes > 2 * 1024 * 1024) stop(new CodexError("invalid-response"));
    });
    const lines = createInterface({ input: child.stdout });
    try {
      protocol.start(child.stdin);
      for await (const line of lines) {
        if (failure) break;
        if (line.trim()) protocol.receive(JSON.parse(line), child.stdin);
      }
    } catch (error) {
      stop(error instanceof CodexError ? error : new CodexError("invalid-response"));
    }
    const code = await closed;
    clearTimeout(deadline);
    protocol.signal?.removeEventListener("abort", abort);
    if (failure) throw failure;
    if (code !== 0) throw new CodexError(bytes === 0 ? "configuration" : "unavailable");
  } catch (error) {
    throw error instanceof CodexError ? error : new CodexError("unavailable");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
