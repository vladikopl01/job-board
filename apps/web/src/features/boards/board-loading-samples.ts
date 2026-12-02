import type { Board } from "./schemas";

const timestamp = "2026-01-12T09:00:00.000Z";

export const boardSample: Board = {
  id: "board-sample",
  displayName: "Example Company",
  provider: "ashby",
  sourceHost: "jobs.ashbyhq.com",
  boardKey: "example",
  canonicalUrl: "https://jobs.ashbyhq.com/example",
  createdAt: timestamp,
  updatedAt: timestamp,
  archivedAt: null,
  lastSuccessfulRefreshAt: timestamp,
  refreshGeneration: 1,
};

export function boardLoadingSamples(archived: boolean): Board[] {
  return ["Example Company", "Studio North", "Platform Research", "Design Group"].map(
    (displayName, index) => ({
      ...boardSample,
      id: `board-sample-${index}`,
      displayName,
      archivedAt: archived ? timestamp : null,
    }),
  );
}
