import {
  partialMatchKey,
  queryOptions,
  skipToken,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import type { z } from "zod";

import { jsonMutation, localRequest } from "./api";
import type { jobListRequest } from "./list-request";
import {
  jobResponseSchema,
  jobListResponseSchema,
  readStateResponseSchema,
  unreadCountSchema,
  type JobListItem,
  type ReadStateInput,
} from "./schemas";

const listsKey = ["jobs", "list"] as const;
const readFilteredListsKey = [...listsKey, { readFiltered: true }];
const unreadCountKey = ["jobs", "unread-count"];
const readStateMutationKey = ["jobs", "read-state"];

export function jobDetailQuery(id: string | undefined) {
  return queryOptions({
    queryKey: ["jobs", "detail", id],
    queryFn: id
      ? ({ signal }) => localRequest(jobResponseSchema, `/api/jobs/${id}`, { signal })
      : skipToken,
  });
}

export function useJobList(request: ReturnType<typeof jobListRequest>, reading: boolean) {
  const { view, boardId, url } = request;
  return useQuery({
    queryKey: [...listsKey, request],
    queryFn: ({ signal }) => localRequest(jobListResponseSchema, url, { signal }),
    // Freeze membership during a review. Successful writes still patch the row labels.
    enabled: (query) => !reading || query.state.data === undefined,
    placeholderData: (previous, previousQuery) =>
      previous?.jobs.length &&
      previousQuery &&
      partialMatchKey(previousQuery.queryKey, [...listsKey, { view, boardId }])
        ? previous
        : undefined,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: unreadCountKey,
    queryFn: ({ signal }) => localRequest(unreadCountSchema, "/api/jobs/unread-count", { signal }),
  });
}

export function useReadStatePending() {
  return useIsMutating({ mutationKey: readStateMutationKey }) > 0;
}

export function useSetReadState() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: readStateMutationKey,
    scope: { id: "job-read-state" },
    mutationFn: (input: ReadStateInput) =>
      localRequest(readStateResponseSchema, "/api/jobs/read-state", {
        ...jsonMutation(),
        body: JSON.stringify(input),
      }),
    onSettled: async (result, _error, { ids }) => {
      const confirmed = new Map(result?.postings.map(({ id, readAt }) => [id, readAt]));
      function patch<T extends JobListItem>(job: T) {
        const readAt = confirmed.get(job.id);
        return readAt === undefined || readAt === job.readAt ? job : { ...job, readAt };
      }

      async function reconcile<T>(queryKey: QueryKey, update?: (data: T) => T) {
        const state = client.getQueryState<T>(queryKey);
        if (!state) return;
        const filters = { queryKey, exact: true };
        const fetching = state.fetchStatus !== "idle";
        if (fetching) await client.cancelQueries(filters);
        if (result && update) {
          // A read receipt doesn't make the rest of the posting or list fresher.
          client.setQueryData<T>(queryKey, (data) => data && update(data), {
            updatedAt: state.dataUpdatedAt,
          });
        }
        if (
          !result ||
          !update ||
          fetching ||
          state.isInvalidated ||
          partialMatchKey(queryKey, readFilteredListsKey)
        )
          await client.invalidateQueries(filters);
      }

      const updates = [reconcile(unreadCountKey)];
      for (const id of ids) {
        updates.push(
          reconcile<z.infer<typeof jobResponseSchema>>(
            jobDetailQuery(id).queryKey,
            ({ posting }) => ({
              posting: patch(posting),
            }),
          ),
        );
      }
      const targets = new Set(ids);
      type List = z.infer<typeof jobListResponseSchema>;
      for (const [key, list] of client.getQueriesData<List>({ queryKey: listsKey })) {
        if (list?.jobs.some(({ id }) => targets.has(id))) {
          updates.push(reconcile<List>(key, (data) => ({ ...data, jobs: data.jobs.map(patch) })));
        } else if (
          partialMatchKey(key, readFilteredListsKey) ||
          client.getQueryState(key)?.fetchStatus === "fetching"
        ) {
          // A matching row can enter a filtered page even when it wasn't in the old results.
          updates.push(reconcile(key));
        }
      }
      await Promise.all(updates);
    },
  });
}
