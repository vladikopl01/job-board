"use client";

import { skipToken, useIsMutating, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

import { RequestMessage } from "@/components/inline-command";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { indexErrorMessage, localRequest } from "@/features/jobs/api";

import {
  acceptedIds,
  acceptedRefreshesKey,
  refreshAllMutationKey,
  refreshesQueryKey,
  revalidateAfterRefresh,
  useRefreshBoards,
  type AcceptedRefreshes,
} from "./queries";
import {
  refreshesResponseSchema,
  refreshPending,
  type RefreshBatch,
  type RefreshSummary,
} from "./schemas";

const RefreshContext = createContext<RefreshSummary[]>([]);
const RefreshAllContext = createContext(false);
const RefreshNoticeContext = createContext<ReactNode>(null);
const noAccepted: AcceptedRefreshes = {};

export function RefreshNotice() {
  return useContext(RefreshNoticeContext);
}

export function useBoardRefreshStatus(boardId: string) {
  return useContext(RefreshContext).find((task) => task.boardId === boardId);
}

export function useRefreshBatchStatus(batch: RefreshBatch | undefined) {
  const refreshes = useContext(RefreshContext);
  if (!batch) return;
  const accepted = new Set(acceptedIds(batch));
  const tasks = refreshes.filter((task) => accepted.has(task.id));
  if (tasks.length !== accepted.size || tasks.some(refreshPending)) return;
  const deferred = batch.results.filter((result) => result.kind === "deferred");
  const succeeded = tasks.filter((task) => task.state === "succeeded").length;
  const retryAt = [...tasks, ...deferred]
    .flatMap((result) => (result.retryAt ? [result.retryAt] : []))
    .sort()[0];
  return { succeeded, failed: tasks.length - succeeded, deferred: deferred.length, retryAt };
}

export function useRefreshActivity() {
  const refreshes = useContext(RefreshContext);
  const scheduling = useIsMutating({ mutationKey: refreshesQueryKey });
  return scheduling > 0 || refreshes.some(refreshPending);
}

export function useRefreshAllActivity() {
  const pending = useContext(RefreshAllContext);
  const scheduling = useIsMutating({ mutationKey: refreshAllMutationKey });
  return scheduling > 0 || pending;
}

export function RefreshProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const started = useRef(false);
  const observed = useRef<Map<string, boolean> | null>(null);
  const { data: accepted = noAccepted } = useQuery<AcceptedRefreshes>({
    queryKey: acceptedRefreshesKey,
    queryFn: skipToken,
  });
  const tasks = useQuery({
    queryKey: refreshesQueryKey,
    queryFn: ({ signal }) => localRequest(refreshesResponseSchema, "/api/refreshes", { signal }),
    refetchInterval: (query) => (query.state.data?.refreshes.some(refreshPending) ? 1000 : false),
  });
  const { mutate: requestVisit, error, isPending } = useRefreshBoards();

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    requestVisit("app-visit");
  }, [requestVisit]);

  useEffect(() => {
    if (!tasks.data || tasks.isFetching || tasks.isError) return;
    const previous = observed.current;
    const committed = new Map<string, boolean>();
    const pending: AcceptedRefreshes = {};
    let changed = false;
    for (const task of tasks.data.refreshes) {
      const scope = accepted[task.id];
      if (scope && refreshPending(task)) pending[task.id] = scope;
      const id = task.state === "succeeded" ? task.id : task.lastSuccessfulResult?.id;
      if (!id) continue;
      // The first snapshot is historical unless a POST confirms that we just requested it.
      const handled = previous?.get(id);
      const fresh = accepted[id] !== undefined || (previous !== null && handled === undefined);
      if (fresh && !handled) changed = true;
      committed.set(id, fresh || Boolean(handled));
    }
    observed.current = committed;
    if (Object.keys(pending).length !== Object.keys(accepted).length)
      client.setQueryData<AcceptedRefreshes>(acceptedRefreshesKey, (current) =>
        current === accepted ? pending : undefined,
      );
    if (changed) {
      void revalidateAfterRefresh(client, ["boards"]);
      void revalidateAfterRefresh(client, ["jobs"]);
    }
  }, [client, tasks.data, tasks.isFetching, tasks.isError, accepted]);

  const notice =
    error || tasks.isError ? (
      <Alert variant="destructive" className="mb-5">
        <AlertDescription>
          {error ? (
            <RequestMessage>{indexErrorMessage(error)}</RequestMessage>
          ) : (
            "Refresh status is unavailable."
          )}
        </AlertDescription>
        <Button
          variant="outline"
          disabled={isPending || tasks.isFetching}
          onClick={() => (error ? requestVisit("app-visit") : void tasks.refetch())}
        >
          Try again
        </Button>
      </Alert>
    ) : null;
  return (
    <RefreshContext value={tasks.data?.refreshes ?? []}>
      <RefreshAllContext
        value={
          tasks.data?.refreshes.some(
            (task) => accepted[task.id] === "all" && refreshPending(task),
          ) ?? false
        }
      >
        <RefreshNoticeContext value={notice}>{children}</RefreshNoticeContext>
      </RefreshAllContext>
    </RefreshContext>
  );
}
