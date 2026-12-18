import { z } from "zod";

// The subset supported by both Codex and the AI SDK's reasoning option.
export const reasoningEffort = z.enum(["none", "minimal", "low", "medium", "high", "xhigh", "max"]);
export const modelId = z
  .string()
  .max(128)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
export const modelOptions = z.strictObject({
  model: modelId.optional(),
  reasoning: reasoningEffort.optional(),
});
export type ModelOptions = z.infer<typeof modelOptions>;
export const modelCatalog = z.object({
  defaultModel: z.string().nullable(),
  models: z.array(
    z.object({
      id: modelId,
      name: z.string(),
      efforts: z.array(reasoningEffort),
      defaultEffort: reasoningEffort.nullable(),
    }),
  ),
});
