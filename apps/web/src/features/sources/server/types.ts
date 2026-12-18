import type { profileSources } from "@job-board/db/schema";

export type Source = typeof profileSources.$inferSelect;
export type ResearchChoice = { sourceId: string; key: string; label: string; reason: string };
export type SourceEvidence = {
  key: string;
  text: string;
  attribution: string;
  activity?: { key: string; text: string; date: number | null }[];
  contextOnly?: boolean;
  warning?: string;
};

export class SourceError extends Error {}

export function evidenceText(text: string) {
  const clean = text
    .replace(
      /-----BEGIN [^\n-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n-]*PRIVATE KEY-----|$)/gi,
      "[redacted]",
    )
    .replace(
      /\b(?:(?:gh[pousr]|github_pat)_[a-z\d_]{20,}|sk-[a-z\d_-]{20,}|Bearer [^\s]+)/gi,
      "[redacted]",
    )
    .replace(/\s+/gu, " ")
    .trim();
  if (!clean)
    throw new SourceError("No readable text in this source. Try another file or a public page.");
  return clean.slice(0, 24_000);
}
