import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import { jsonMutation, localRequest } from "@/features/jobs/api";

import {
  refreshAcceptedSchema,
  refreshBatchSchema,
  refreshIntervalSchema,
  type RefreshBatch,
  type RefreshInterval,
  type RefreshSummary,
} from "./schemas";

export const refreshesQueryKey = ["refreshes"];
export const refreshAllMutationKey = [...refreshesQueryKey, "all"];
export const acceptedRefreshesKey = ["accepted-refreshes"];
export type AcceptedRefreshes = Record<string, "all" | "individual">;
const refreshSettingsQueryKey = ["refresh-settings"];
const refreshSettingsPath = "/api/refresh-settings";

export function useRefreshInterval() {
  return useQuery({
    queryKey: refreshSettingsQueryKey,
    queryFn: ({ signal }) => localRequest(refreshIntervalSchema, refreshSettingsPath, { signal }),
  });
}

export function useSaveRefreshInterval() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (interval: RefreshInterval) =>
      localRequest(refreshIntervalSchema, refreshSettingsPath, {
        ...jsonMutation(),
        method: "PUT",
        body: JSON.stringify(interval),
      }),
    onSuccess: async (interval) => {
      await client.cancelQueries({ queryKey: refreshSettingsQueryKey });
      client.setQueryData(refreshSettingsQueryKey, interval);
    },
  });
}

function requestRefreshes(source: "app-visit" | "manual", boardIds?: string[]) {
  return localRequest(refreshBatchSchema, "/api/refreshes", {
    ...jsonMutation(),
    body: JSON.stringify({ source, boardIds }),
  });
}

export function acceptedIds(batch: RefreshBatch) {
  return batch.results.flatMap((result) => (result.kind === "accepted" ? [result.taskId] : []));
}

export async function revalidateAfterRefresh(client: QueryClient, queryKey: QueryKey) {
  // Invalidation alone reuses a pending first read, which may predate the commit.
  await client.cancelQueries({ queryKey, type: "active", fetchStatus: "fetching" });
  await client.invalidateQueries({ queryKey });
}

async function observeAccepted(
  client: QueryClient,
  ids: string[],
  scope: AcceptedRefreshes[string],
) {
  if (!ids.length) return;
  const cached = client.getQueryData<{ refreshes: RefreshSummary[] }>(refreshesQueryKey);
  const known = new Set(cached?.refreshes.map((task) => task.id));
  if (!ids.every((id) => known.has(id))) await revalidateAfterRefresh(client, refreshesQueryKey);
  client.setQueryData<AcceptedRefreshes>(acceptedRefreshesKey, (previous) => {
    const next = { ...previous };
    for (const id of ids) {
      if (next[id] !== "all") next[id] = scope;
    }
    return next;
  });
}

export function useRefreshBoards() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: refreshAllMutationKey,
    mutationFn: (source: "app-visit" | "manual") => requestRefreshes(source),
    onSuccess: (batch) => observeAccepted(client, acceptedIds(batch), "all"),
  });
}

export function useRefreshSelectedBoards() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: [...refreshesQueryKey, "selected"],
    mutationFn: (ids: string[]) => requestRefreshes("manual", ids),
    onSuccess: (batch) => observeAccepted(client, acceptedIds(batch), "individual"),
  });
}

export function useRefreshBoard() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: [...refreshesQueryKey, "board"],
    mutationFn: (id: string) =>
      localRequest(refreshAcceptedSchema, `/api/boards/${id}/refresh`, jsonMutation()),
    onSuccess: ({ taskId }) => observeAccepted(client, [taskId], "individual"),
  });
}
