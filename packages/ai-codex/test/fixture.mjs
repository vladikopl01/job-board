import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const [, , mode, command, ...args] = process.argv;
const emit = (value) => process.stdout.write(JSON.stringify(value) + "\n");
const stdin = createInterface({ input: process.stdin });

if (command === "exec") {
  let prompt = "";
  for await (const line of stdin) prompt += line;
  assert.ok(prompt.includes("candidate text"));
  assert.ok(!args.some((arg) => arg.includes("candidate text")));
  if (mode === "stalled") await new Promise((resolve) => setTimeout(resolve, 30000));
  if (mode === "startup-warning" || mode === "warning-failed") {
    emit({ type: "thread.started", thread_id: "fixture" });
    emit({
      type: "item.completed",
      item: {
        id: "item_0",
        type: "error",
        message: "Under-development features enabled: skip_host_skill_discovery.",
      },
    });
    if (mode === "warning-failed")
      emit({ type: "turn.failed", error: { message: "usage_limit_reached — candidate text" } });
  }
  if (mode === "tool")
    emit({ type: "item.started", item: { type: "command_execution", command: "unexpected" } });
  if (mode === "exhausted")
    emit({ type: "turn.failed", error: { message: "usage_limit_reached — candidate text" } });
  if (mode === "auth") emit({ type: "error", message: "Please sign in again" });
  const schema = args.indexOf("--output-schema");
  if (schema !== -1) {
    assert.ok(JSON.parse(readFileSync(args[schema + 1], "utf8")).properties.answer);
    const key = "model_instructions_file=";
    const file = JSON.parse(args.find((arg) => arg.startsWith(key)).slice(key.length));
    assert.equal(readFileSync(file, "utf8"), "Separate system instructions");
    assert.ok(!prompt.includes("Separate system instructions"));
    assert.ok(!args.some((arg) => arg.includes("Separate system instructions")));
  }
  emit({ type: "turn.started" });
  emit({
    type: "item.completed",
    item: {
      type: "agent_message",
      text:
        mode === "invalid"
          ? "{"
          : schema === -1
            ? "Question"
            : JSON.stringify({ answer: "Question" }),
    },
  });
  if (mode !== "truncated")
    emit({
      type: "turn.completed",
      usage: { input_tokens: 12, output_tokens: 8, cached_input_tokens: 2 },
    });
} else {
  assert.equal(command, "app-server");
  for await (const line of stdin) {
    const { id, method, params } = JSON.parse(line);
    if (method === "initialized") continue;
    if (method === "initialize") {
      emit({ id, result: { userAgent: "fixture" } });
      emit({ method: "initialized", params: {} });
    } else if (method === "model/list") {
      const first = !params.cursor;
      if (!first) assert.equal(params.cursor, "next");
      const model = {
        model: first ? "standard" : "selected-model",
        displayName: first ? "Standard" : "Selected model",
        isDefault: first,
        hidden: false,
        supportedReasoningEfforts: [
          { reasoningEffort: "high" },
          { reasoningEffort: "future-level" },
        ],
        defaultReasoningEffort: "high",
      };
      emit({
        id,
        result: {
          data: [model, { ...model, model: "hidden", hidden: true }],
          nextCursor: first ? "next" : null,
        },
      });
    } else if (method === "account/read") {
      const userId = id === 3 && mode === "changed" ? "different" : "user";
      emit({
        id,
        result: {
          userId,
          account: {
            type: mode === "key" ? "apiKey" : "chatgpt",
            email: "private@example.invalid",
          },
        },
      });
    } else {
      assert.equal(method, "account/rateLimits/read");
      emit({
        id,
        result: {
          ordinaryUsageAllowed: !["exhausted", "expired-block"].includes(mode),
          rateLimitsByLimitId: {
            specialty: { normalModelSlug: "selected-model", primary: { usedPercent: 93 } },
          },
          rateLimits:
            mode === "missing"
              ? {}
              : {
                  primary: {
                    usedPercent: 72,
                    windowDurationMins: 300,
                    resetsAt: ["stale", "expired-block"].includes(mode) ? 1 : 4102444800,
                  },
                  secondary: { usedPercent: 36, windowDurationMins: 10080 },
                },
        },
      });
    }
  }
}
