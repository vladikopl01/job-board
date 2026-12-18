import "server-only";

import { readCodexUsage } from "@job-board/ai-codex";
import type { DatabaseConnection } from "@job-board/db";
import { agentSettings } from "@job-board/db/schema";
import { eq } from "drizzle-orm";
import { remainingText, windowLabel, type Usage } from "../schemas";

type Database = DatabaseConnection["db"];

export function loadReserve(db: Database) {
  return db.select().from(agentSettings).where(eq(agentSettings.id, 1)).get()?.reserve ?? null;
}

export function researchPauseReason(usage: Usage, reserve: number | null) {
  const lowest = usage.windows.toSorted((a, b) => a.remaining - b.remaining)[0];
  if (usage.exhausted || lowest?.remaining === 0) {
    const reset =
      lowest?.remaining === 0 && lowest.resetsAt
        ? " Resets " + new Date(lowest.resetsAt).toLocaleString() + "."
        : "";
    return "Codex usage limit reached." + reset;
  }
  if (reserve === null) return null;
  if (!lowest) return "Usage unavailable. Check your allowance before resuming research.";
  if (lowest.remaining <= reserve)
    return (
      windowLabel(lowest) +
      " reached the reserve with " +
      remainingText(lowest.remaining) +
      " left."
    );
  return null;
}

export async function checkResearchReserve(
  db: Database,
  signal?: AbortSignal,
  model?: string,
): Promise<string | null> {
  const usage = await readCodexUsage(signal, model);
  signal?.throwIfAborted();
  // The candidate may have adjusted the reserve in another tab during the account read.
  return researchPauseReason(usage, loadReserve(db));
}
