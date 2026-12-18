import { existsSync } from "node:fs";
import type { SpawnOptions } from "node:child_process";
import { fileURLToPath } from "node:url";
import { generateText, Output, streamText } from "ai";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

import { codexModel, readCodexModels, readCodexUsage } from "../src/index.ts";

vi.mock("server-only", () => ({}));
const fixture = vi.hoisted(() => ({
  mode: "normal",
  launches: [] as { args: string[]; options: SpawnOptions }[],
}));
vi.mock("node:child_process", async (importOriginal) => {
  const { spawn } = await importOriginal<typeof import("node:child_process")>();
  return {
    spawn: (_command: string, args: string[], options: SpawnOptions) => {
      fixture.launches.push({ args, options });
      if (fixture.mode === "missing-cli")
        return spawn("/missing/job-board-test-codex", args, options);
      return spawn(
        process.execPath,
        [fileURLToPath(new URL("./fixture.mjs", import.meta.url)), fixture.mode, ...args],
        options,
      );
    },
  };
});

beforeEach(() => {
  vi.stubEnv("JOB_BOARD_CODEX_PATH", undefined);
  vi.stubEnv("JOB_BOARD_CODEX_MODEL", undefined);
  vi.stubEnv("CODEX_HOME", "/fixture/auth");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  fixture.mode = "normal";
  fixture.launches.length = 0;
});

function request() {
  return {
    model: codexModel(),
    system: "Separate system instructions",
    prompt: "candidate text",
    maxRetries: 0,
    output: Output.object({ schema: z.object({ answer: z.string() }) }),
  };
}

it("delivers validated structured output through AI SDK Core and only reports actual usage", async () => {
  vi.stubEnv("OPENAI_API_KEY", "fixture-secret");
  vi.stubEnv("JOB_BOARD_CODEX_MODEL", "chosen-model");
  const reply = await generateText(request());
  expect(reply.output).toEqual({ answer: "Question" });
  expect(reply.usage).toMatchObject({ inputTokens: 12, outputTokens: 8 });
  const launch = fixture.launches[0]!;
  expect(launch.args).toEqual(
    expect.arrayContaining([
      "--ephemeral",
      "--ignore-user-config",
      "--ignore-rules",
      "--model",
      "chosen-model",
      "permissions.job_board.network.enabled=false",
      "features.shell_tool=false",
      "features.skip_host_skill_discovery=true",
      "features.apps=false",
      "features.hooks=false",
      "features.plugins=false",
      "project_doc_max_bytes=0",
      "--output-schema",
    ]),
  );
  expect(launch.options.cwd).not.toBe(process.cwd());
  expect(launch.options.env?.HOME).toBe(launch.options.cwd);
  expect(launch.options.env?.OPENAI_API_KEY).toBeUndefined();
  expect(existsSync(String(launch.options.cwd))).toBe(false);
});

it("waits for the structured reply when Codex reports a startup warning as an error item", async () => {
  fixture.mode = "startup-warning";
  const reply = await generateText(request());
  expect(reply.output).toEqual({ answer: "Question" });
  expect(fixture.launches).toHaveLength(1);
});

it("provides one genuine completed response through the streaming interface", async () => {
  const stream = streamText({ model: codexModel(), prompt: "candidate text", maxRetries: 0 });
  const chunks = [];
  for await (const chunk of stream.textStream) chunks.push(chunk);
  expect(chunks).toEqual(["Question"]);
});

it.each([
  ["missing-cli", "configuration"],
  ["exhausted", "exhausted"],
  ["warning-failed", "exhausted"],
  ["auth", "configuration"],
  ["invalid", "invalid-response"],
  ["truncated", "invalid-response"],
  ["tool", "invalid-response"],
])("handles %s without returning partial content or echoing private input", async (mode, code) => {
  fixture.mode = mode;
  await expect(generateText(request())).rejects.toMatchObject({
    code,
    message: expect.not.stringContaining("candidate text"),
  });
  expect(fixture.launches).toHaveLength(1);
});

it.each(["timeout", "cancelled"])(
  "stops a running process and removes its temporary files on %s",
  async (code) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fixture.mode = "stalled";
    const controller = new AbortController();
    const result = codexModel().doGenerate({
      prompt: [{ role: "user", content: [{ type: "text", text: "candidate text" }] }],
      abortSignal: controller.signal,
    });
    await vi.waitFor(() => expect(fixture.launches).toHaveLength(1));
    if (code === "cancelled") controller.abort();
    else vi.advanceTimersByTime(120_000);
    await expect(result).rejects.toMatchObject({ code });
    expect(existsSync(String(fixture.launches[0]!.options.cwd))).toBe(false);
  },
);

it("fails unsupported settings without spending", async () => {
  await expect(generateText({ ...request(), temperature: 1 })).rejects.toMatchObject({
    code: "unsupported",
  });
  expect(fixture.launches).toHaveLength(0);
});

it("reads only account limits for the active identity and keeps reset times nullable", async () => {
  const usage = await readCodexUsage();
  expect(usage).toEqual({
    exhausted: false,
    windows: [
      { label: "Primary", minutes: 300, remaining: 28, resetsAt: 4102444800000 },
      { label: "Secondary", minutes: 10080, remaining: 64, resetsAt: null },
    ],
  });
  expect(fixture.launches.map((launch) => launch.args[0])).toEqual(["app-server"]);
  fixture.mode = "exhausted";
  expect((await readCodexUsage()).exhausted).toBe(true);
  fixture.mode = "expired-block";
  expect(await readCodexUsage()).toEqual({ windows: [], exhausted: true });
});

it("uses the applicable quota when the selected Codex model has its own limit", async () => {
  vi.stubEnv("JOB_BOARD_CODEX_MODEL", "selected-model");
  expect((await readCodexUsage()).windows).toEqual([
    { label: "Primary", minutes: null, remaining: 7, resetsAt: null },
  ]);
});

it.each(["changed", "key", "missing", "stale", "missing-cli"])(
  "treats %s account information as unavailable",
  async (mode) => {
    fixture.mode = mode;
    expect(await readCodexUsage()).toEqual({ windows: [], exhausted: false });
  },
);

it("lists visible local models across pages and honors per-request model and effort overrides", async () => {
  vi.stubEnv("JOB_BOARD_CODEX_MODEL", "standard");
  expect(await readCodexModels()).toEqual({
    defaultModel: "standard",
    models: [
      { id: "standard", name: "Standard", efforts: ["high"], defaultEffort: "high" },
      { id: "selected-model", name: "Selected model", efforts: ["high"], defaultEffort: "high" },
    ],
  });
  expect((await readCodexUsage(undefined, "selected-model")).windows[0]?.remaining).toBe(7);
  await generateText({ ...request(), model: codexModel("selected-model"), reasoning: "high" });
  const args = fixture.launches.at(-1)?.args ?? [];
  expect(args[args.indexOf("--model") + 1]).toBe("selected-model");
  expect(args).toContain('model_reasoning_effort="high"');
  expect(codexModel().modelId).toBe("standard");
});
