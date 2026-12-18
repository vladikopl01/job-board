import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4StreamPart,
  LanguageModelV4Usage,
} from "@ai-sdk/provider";
import { z } from "zod";

import { CodexError, runCodex } from "./runtime.ts";

const tokenCount = z.int().nonnegative().optional();
const messageItem = z.object({
  type: z.enum(["agent_message", "reasoning"]),
  text: z.string().optional(),
});
const turn = z.discriminatedUnion("type", [
  z.object({ type: z.literal(["thread.started", "turn.started"]) }),
  z.object({
    type: z.literal(["item.started", "item.updated"]),
    item: messageItem,
  }),
  z.object({
    type: z.literal("item.completed"),
    // Codex emits nonfatal startup warnings as completed error items. Only a
    // completed turn with an agent message can produce a reply.
    item: z.union([messageItem, z.object({ type: z.literal("error"), message: z.string() })]),
  }),
  z.object({
    type: z.literal("turn.completed"),
    usage: z
      .object({
        input_tokens: tokenCount,
        cached_input_tokens: tokenCount,
        cache_write_input_tokens: tokenCount,
        output_tokens: tokenCount,
        reasoning_output_tokens: tokenCount,
      })
      .nullish(),
  }),
  z.object({ type: z.literal("turn.failed"), error: z.object({ message: z.string() }) }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

function failure(message: string) {
  // CLI errors may echo source text. Only return locally written recovery instructions.
  if (/usage.?limit|quota|rate.?limit|too many requests/i.test(message))
    return new CodexError("exhausted");
  if (
    /sign.?in|log.?in|auth|model.*(invalid|unavailable|not found|not supported|does not exist)|401|403/i.test(
      message,
    )
  )
    return new CodexError("configuration");
  return new CodexError("unavailable");
}

function promptText(options: LanguageModelV4CallOptions) {
  if (
    options.tools?.length ||
    options.stopSequences?.length ||
    options.maxOutputTokens !== undefined ||
    options.topP !== undefined ||
    options.topK !== undefined ||
    options.temperature !== undefined ||
    options.frequencyPenalty !== undefined ||
    options.presencePenalty !== undefined ||
    options.seed !== undefined ||
    options.includeRawChunks ||
    (options.toolChoice && !["none", "auto"].includes(options.toolChoice.type))
  )
    throw new CodexError("unsupported");
  const instructions = [];
  const messages = [];
  for (const { role, content } of options.prompt) {
    if (role === "tool") throw new CodexError("unsupported");
    if (role === "system") {
      instructions.push(content);
      continue;
    }
    const text = content
      .map((part) => {
        if (part.type !== "text") throw new CodexError("unsupported");
        return part.text;
      })
      .join("\n");
    messages.push(role + ": " + text);
  }
  return { instructions: instructions.join("\n\n"), text: messages.join("\n\n") };
}

async function generate(model: string | undefined, options: LanguageModelV4CallOptions) {
  const prompt = promptText(options);
  const schema =
    options.responseFormat?.type === "json" ? options.responseFormat.schema : undefined;
  if (options.responseFormat?.type === "json" && !schema) throw new CodexError("unsupported");
  const args = [
    "--ephemeral",
    "--ignore-user-config",
    "--ignore-rules",
    "--skip-git-repo-check",
    "--json",
    "-c",
    'default_permissions="job_board"',
    "-c",
    'permissions.job_board.filesystem={":workspace_roots"="read"}',
    "-c",
    "permissions.job_board.network.enabled=false",
  ];
  if (model) args.push("--model", model);
  if (options.reasoning && options.reasoning !== "provider-default")
    args.push("-c", "model_reasoning_effort=" + JSON.stringify(options.reasoning));
  let text = "";
  let usage: LanguageModelV4Usage | undefined;
  await runCodex({
    command: "exec",
    args: [...args, "-"],
    schema,
    signal: options.abortSignal,
    timeout: 120_000,
    instructions: prompt.instructions,
    start: (input) => input.end(prompt.text),
    receive(data) {
      const event = turn.parse(data);
      if (event.type === "error") throw failure(event.message);
      if (event.type === "turn.failed") throw failure(event.error.message);
      if (usage) throw new CodexError("invalid-response");
      if (event.type === "item.completed" && event.item.type === "agent_message")
        text = event.item.text ?? "";
      if (event.type === "turn.completed") {
        const counts = event.usage;
        usage = {
          inputTokens: {
            total: counts?.input_tokens,
            cacheRead: counts?.cached_input_tokens,
            cacheWrite: counts?.cache_write_input_tokens,
            noCache: undefined,
          },
          outputTokens: {
            total: counts?.output_tokens,
            reasoning: counts?.reasoning_output_tokens,
            text: undefined,
          },
        };
      }
    },
  });
  if (!usage || !text.trim()) throw new CodexError("invalid-response");
  if (schema) {
    try {
      JSON.parse(text);
    } catch {
      throw new CodexError("invalid-response");
    }
  }
  return { text, usage, finishReason: { unified: "stop" as const, raw: "turn.completed" } };
}

export function codexModel(selectedModel?: string): LanguageModelV4 {
  const model = selectedModel || process.env.JOB_BOARD_CODEX_MODEL?.trim() || undefined;
  return {
    specificationVersion: "v4",
    provider: "local.codex",
    modelId: model ?? "codex-default",
    supportedUrls: {},
    async doGenerate(options) {
      const { text, ...result } = await generate(model, options);
      return { content: [{ type: "text", text }], warnings: [], ...result };
    },
    async doStream(options) {
      const { text, ...result } = await generate(model, options);
      const stream = new ReadableStream<LanguageModelV4StreamPart>({
        start(controller) {
          controller.enqueue({ type: "stream-start", warnings: [] });
          controller.enqueue({ type: "text-start", id: "reply" });
          controller.enqueue({ type: "text-delta", id: "reply", delta: text });
          controller.enqueue({ type: "text-end", id: "reply" });
          controller.enqueue({ type: "finish", ...result });
          controller.close();
        },
      });
      return { stream };
    },
  };
}
