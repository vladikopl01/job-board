import { z } from "zod";

import { callAppServer } from "./app-server.ts";
import { CodexError } from "./runtime.ts";

const identity = z.object({
  userId: z.string().nullish(),
  account: z.object({
    type: z.literal("chatgpt"),
    email: z.string().nullish(),
    workspaceName: z.string().nullish(),
  }),
});

const windowSchema = z.object({
  usedPercent: z.number().min(0).max(100),
  windowDurationMins: z.int().positive().nullish(),
  resetsAt: z.int().positive().max(8_640_000_000_000).nullish(),
});
const bucket = z.object({
  normalModelSlug: z.string().nullish(),
  primary: windowSchema.nullish(),
  secondary: windowSchema.nullish(),
  rateLimitReachedType: z.string().nullish(),
  spendControlReached: z.boolean().nullish(),
});
const response = z.object({
  rateLimits: bucket,
  rateLimitsByLimitId: z.record(z.string(), bucket).nullish(),
  ordinaryUsageAllowed: z.boolean().nullish(),
});

function limits(input: unknown, model?: string) {
  const result = response.parse(input);

  // Avoid applying unrelated products' quotas to this model.
  const buckets = result.rateLimitsByLimitId;
  const selected =
    model && buckets
      ? (buckets[model] ?? Object.values(buckets).find((entry) => entry.normalModelSlug === model))
      : undefined;
  const rateLimits = selected ?? buckets?.codex ?? result.rateLimits;
  const blocked =
    result.ordinaryUsageAllowed === false ||
    Boolean(rateLimits.rateLimitReachedType || rateLimits.spendControlReached);
  const windows = [rateLimits.primary, rateLimits.secondary].flatMap((window, index) => {
    if (!window) return [];
    const resetsAt = window.resetsAt ? window.resetsAt * 1000 : null;
    return [
      {
        label: index === 0 ? "Primary" : "Secondary",
        minutes: window.windowDurationMins ?? null,
        remaining: 100 - window.usedPercent,
        resetsAt,
      },
    ];
  });
  if (windows.some((window) => window.resetsAt && window.resetsAt <= Date.now()))
    return { windows: [], exhausted: blocked };
  return { windows, exhausted: blocked || windows.some((window) => window.remaining === 0) };
}

export type CodexUsage = ReturnType<typeof limits>;

function accountKey(input: unknown) {
  const { userId, account } = identity.parse(input);
  if (!userId && !account.email) throw new CodexError("unavailable");
  return JSON.stringify([userId, account.email, account.workspaceName]);
}

export async function readCodexUsage(
  signal?: AbortSignal,
  model = process.env.JOB_BOARD_CODEX_MODEL?.trim(),
): Promise<CodexUsage> {
  const accountRead = { method: "account/read", params: { refreshToken: false } };
  let account = "";
  let usage: CodexUsage | undefined;
  try {
    await callAppServer(signal, accountRead, (id, result) => {
      if (id === 1) {
        account = accountKey(result);
        return { method: "account/rateLimits/read" };
      }
      if (id === 2) {
        usage = limits(result, model);
        return accountRead;
      }
      if (account !== accountKey(result)) throw new CodexError("unavailable");
      return null;
    });
    if (usage) return usage;
  } catch {
    // Limit checks may be unavailable even when Codex can answer an explicit request.
  }
  return { windows: [], exhausted: false };
}
