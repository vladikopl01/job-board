import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { JobDetail, JobListItem } from "@/features/jobs/schemas";

import {
  BoardApiError,
  boardErrorMessage,
  createBoard,
  deleteBoard,
  suggestBoardName,
  updateBoard,
} from "./api";
import type { Board } from "./schemas";

export const boardsQueryKey = ["boards"];

export function useBoardNameSuggestion({
  canonicalUrl,
  enabled,
}: {
  canonicalUrl: string;
  enabled: boolean;
}) {
  const [settledUrl, setSettledUrl] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettledUrl(canonicalUrl), 400);
    return () => clearTimeout(timer);
  }, [canonicalUrl]);

  return useQuery({
    queryKey: ["board-name", canonicalUrl],
    queryFn: ({ signal }) => suggestBoardName({ url: canonicalUrl, signal }),
    enabled: enabled && Boolean(canonicalUrl) && canonicalUrl === settledUrl,
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

async function saveConfirmedBoards(client: QueryClient, boards: Board[]) {
  await client.cancelQueries({ queryKey: boardsQueryKey });
  const ids = new Set(boards.map((board) => board.id));
  client.setQueryData<Board[]>(boardsQueryKey, (current) =>
    current
      ?.filter((item) => !ids.has(item.id))
      .concat(boards)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)),
  );
  await invalidateBoardData(client);
}

async function invalidateBoardData(client: QueryClient) {
  await client.invalidateQueries({ queryKey: boardsQueryKey });
  await Promise.all([
    client.invalidateQueries({ queryKey: ["jobs"] }),
    client.invalidateQueries({ queryKey: ["refreshes"] }),
  ]);
}

export function useCreateBoard() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createBoard,
    networkMode: "always",
    retry: false,
    onSuccess: (board) => saveConfirmedBoards(client, [board]),
    onError: async (error) => {
      if (error instanceof BoardApiError && error.detail.code === "DUPLICATE_BOARD") {
        await client.invalidateQueries({ queryKey: boardsQueryKey });
      }
    },
  });
}

export function useUpdateBoard() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateBoard,
    networkMode: "always",
    retry: false,
    onMutate: ({ id, input }) => {
      if (input.url === undefined) return;
      return client.getQueryData<Board[]>(boardsQueryKey)?.find((board) => board.id === id)
        ?.canonicalUrl;
    },
    onSuccess: async (board, _, previousUrl) => {
      if (previousUrl && previousUrl !== board.canonicalUrl) {
        await client.cancelQueries({ queryKey: ["jobs"] });
        removeCachedBoardJobs(client, board.id);
      }
      await saveConfirmedBoards(client, [board]);
    },
  });
}

export function useSetSelectedBoardsArchived() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async ({ ids, archived }: { ids: string[]; archived: boolean }) => {
      const results = await Promise.allSettled(
        ids.map((id) => updateBoard({ id, input: { archived } })),
      );
      return {
        updated: results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])),
        errors: results.flatMap((result) =>
          result.status === "rejected" ? [boardErrorMessage(result.reason)] : [],
        ),
      };
    },
    onSuccess: ({ updated }) => saveConfirmedBoards(client, updated),
  });
}

export function useDeleteBoard() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteBoard,
    networkMode: "always",
    retry: false,
    onSuccess: async (_, id) => {
      await Promise.all([
        client.cancelQueries({ queryKey: boardsQueryKey }),
        client.cancelQueries({ queryKey: ["jobs"] }),
      ]);
      client.setQueryData<Board[]>(boardsQueryKey, (current) =>
        current?.filter((board) => board.id !== id),
      );
      removeCachedBoardJobs(client, id);
      await invalidateBoardData(client);
    },
  });
}

function removeCachedBoardJobs(client: QueryClient, id: string) {
  for (const [queryKey, data] of client.getQueriesData<{ posting: JobDetail }>({
    queryKey: ["jobs", "detail"],
  })) {
    if (data?.posting.boardId === id) client.removeQueries({ queryKey, exact: true });
  }
  // An open reader can keep a cached list frozen through invalidation.
  for (const [queryKey, data] of client.getQueriesData<{ jobs: JobListItem[] }>({
    queryKey: ["jobs", "list"],
  })) {
    if (data?.jobs.some((job) => job.boardId === id)) {
      client.removeQueries({ queryKey, exact: true });
    }
  }
}
