import { z } from "zod";
import { callAppServer } from "./app-server.ts";
import { modelCatalog, modelId, reasoningEffort } from "./options.ts";
import { CodexError } from "./runtime.ts";

const pageSchema = z.object({
  nextCursor: z.string().nullish(),
  data: z.array(
    z.object({
      model: z.string(),
      displayName: z.string(),
      hidden: z.boolean(),
      isDefault: z.boolean(),
      defaultReasoningEffort: z.string(),
      supportedReasoningEfforts: z.array(z.object({ reasoningEffort: z.string() })),
    }),
  ),
});

export async function readCodexModels(signal?: AbortSignal) {
  const models: z.infer<typeof modelCatalog>["models"] = [];
  let defaultModel: string | null = null;
  function page(cursor?: string) {
    return { method: "model/list", params: { includeHidden: false, limit: 100, cursor } };
  }
  await callAppServer(signal, page(), (id, result) => {
    const { data, nextCursor } = pageSchema.parse(result);
    for (const entry of data) {
      if (entry.hidden || !modelId.safeParse(entry.model).success) continue;
      const efforts = entry.supportedReasoningEfforts.flatMap((option) => {
        const effort = reasoningEffort.safeParse(option.reasoningEffort);
        return effort.success ? [effort.data] : [];
      });
      const defaultEffort =
        efforts.find((effort) => effort === entry.defaultReasoningEffort) ?? null;
      models.push({
        id: entry.model,
        name: entry.displayName || entry.model,
        efforts,
        defaultEffort,
      });
      if (entry.isDefault) defaultModel = entry.model;
    }
    if (nextCursor && id >= 10) throw new CodexError("invalid-response");
    return nextCursor ? page(nextCursor) : null;
  });
  if (!models.length) throw new CodexError("unavailable");
  return { models, defaultModel: process.env.JOB_BOARD_CODEX_MODEL?.trim() || defaultModel };
}
