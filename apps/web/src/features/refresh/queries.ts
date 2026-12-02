import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { jsonMutation, localRequest } from "@/features/jobs/api";

import {
  refreshAcceptedSchema,
  refreshBatchSchema,
  refreshIntervalSchema,
  type RefreshInterval,
} from "./schemas";

export const refreshesQueryKey = ["refreshes"];
export const refreshAllMutationKey = [...refreshesQueryKey, "all"];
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

export function useRefreshBoards() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: refreshAllMutationKey,
    // Keep batch task identities across navigation, including long-running queues.
    gcTime: Infinity,
    mutationFn: (source: "app-visit" | "manual") => requestRefreshes(source),
    onSuccess: () => client.invalidateQueries({ queryKey: refreshesQueryKey }),
  });
}

export function useRefreshSelectedBoards() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: [...refreshesQueryKey, "selected"],
    mutationFn: (ids: string[]) => requestRefreshes("manual", ids),
    onSuccess: () => client.invalidateQueries({ queryKey: refreshesQueryKey }),
  });
}

export function useRefreshBoard() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: [...refreshesQueryKey, "board"],
    mutationFn: (id: string) =>
      localRequest(refreshAcceptedSchema, `/api/boards/${id}/refresh`, jsonMutation()),
    onSuccess: () => client.invalidateQueries({ queryKey: refreshesQueryKey }),
  });
}
