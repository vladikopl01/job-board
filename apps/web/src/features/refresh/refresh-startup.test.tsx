// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import { deferred } from "../../../test/deferred";
import { boardId, fixtureTime, postingId as taskId } from "../../../test/job-fixtures";
import { refreshesQueryKey, useRefreshBoards } from "./queries";
import {
  RefreshNotice,
  RefreshProvider,
  useBoardRefreshStatus,
  useRefreshAllActivity,
} from "./refresh-provider";
import type { RefreshSummary } from "./schemas";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const accepted = { results: [{ kind: "accepted", boardId, taskId }] };

function summary(state: RefreshSummary["state"], id = taskId): RefreshSummary {
  const pending = state === "running" || state === "queued";
  const counts = { newCount: 0, updatedCount: 0, unavailableCount: 0, cachedCount: 2 };
  return {
    id,
    boardId,
    state,
    phase: pending ? "fetching" : "finished",
    createdAt: fixtureTime,
    startedAt: fixtureTime,
    finishedAt: pending ? null : fixtureTime,
    ...counts,
    lastSuccessfulResult: state === "succeeded" ? { id, finishedAt: fixtureTime, ...counts } : null,
    errorCode: null,
    errorMessage: null,
    retryAt: null,
  };
}

function mount(
  get: () => Promise<RefreshSummary[]>,
  post: () => Promise<Response>,
  {
    strict = false,
    loadJobs = async () => [],
  }: { strict?: boolean; loadJobs?: () => Promise<string[]> } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 0 } },
  });
  const boards = vi.fn<() => Promise<string[]>>(async () => []);
  const jobs = vi.fn<() => Promise<string[]>>(loadJobs);
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    if (url !== "/api/refreshes") throw new Error(`Unexpected request to ${url}`);
    if (init?.method === "POST") return post();
    return Response.json({ refreshes: await get() });
  });
  vi.stubGlobal("fetch", fetcher);

  function Batch() {
    const refresh = useRefreshBoards();
    return (
      <Button aria-busy={useRefreshAllActivity()} onClick={() => refresh.mutate("manual")}>
        Refresh all
      </Button>
    );
  }
  function Data() {
    useQuery({ queryKey: ["boards"], queryFn: boards });
    useQuery({ queryKey: ["jobs", "list"], queryFn: jobs });
    return <span>{useBoardRefreshStatus(boardId)?.state ?? "empty"}</span>;
  }
  function tree(onBoards: boolean) {
    const app = (
      <QueryClientProvider client={client}>
        <RefreshProvider>
          <RefreshNotice />
          <Data />
          {onBoards ? <Batch /> : null}
        </RefreshProvider>
      </QueryClientProvider>
    );
    return strict ? <StrictMode>{app}</StrictMode> : app;
  }
  const rendered = render(tree(true));
  return {
    boards,
    jobs,
    client,
    navigate: (onBoards: boolean) => rendered.rerender(tree(onBoards)),
    gets: () => fetcher.mock.calls.filter(([, init]) => !init?.method && !init?.signal?.aborted),
    poll: () =>
      act(async () => {
        await client.invalidateQueries({ queryKey: refreshesQueryKey });
      }),
  };
}

it.each(["empty", "deferred", "error"])(
  "leaves historical results alone after %s scheduling in Strict Mode",
  async (outcome) => {
    const post = vi.fn<() => Promise<Response>>(async () =>
      outcome === "error"
        ? Response.json(
            { error: { code: "STORAGE_ERROR", message: "Scheduling failed" } },
            { status: 500 },
          )
        : Response.json({
            results: outcome === "empty" ? [] : [{ kind: "deferred", boardId, retryAt: null }],
          }),
    );
    const visit = mount(async () => [summary("succeeded")], post, { strict: true });
    await screen.findByText("succeeded");
    if (outcome === "error") await screen.findByText("Scheduling failed");
    await screen.findByRole("button", { name: "Refresh all", busy: false });
    expect(post).toHaveBeenCalledTimes(1);
    expect(visit.gets()).toHaveLength(1);
    expect(visit.jobs).toHaveBeenCalledTimes(1);
    expect(visit.boards).toHaveBeenCalledTimes(1);
  },
);

it("recognizes a fast success already in the first status response exactly once", async () => {
  const scheduling = deferred();
  const visit = mount(
    async () => [summary("succeeded")],
    async () => {
      await scheduling.promise;
      return Response.json(accepted);
    },
  );
  await screen.findByText("succeeded");
  expect(visit.jobs).toHaveBeenCalledTimes(1);
  await act(async () => scheduling.resolve());
  await waitFor(() => expect(visit.jobs).toHaveBeenCalledTimes(2));
  expect(visit.gets()).toHaveLength(1);
  await visit.poll();
  expect(visit.jobs).toHaveBeenCalledTimes(2);
  expect(visit.boards).toHaveBeenCalledTimes(2);
});

it("replaces initial status and jobs reads that predate a fast commit", async () => {
  const slow = deferred();
  const get = vi
    .fn<() => Promise<RefreshSummary[]>>(async () => [summary("succeeded")])
    .mockImplementationOnce(async () => {
      await slow.promise;
      return [];
    });
  const loadJobs = vi
    .fn<() => Promise<string[]>>(async () => ["updated"])
    .mockImplementationOnce(async () => {
      await slow.promise;
      return ["stale"];
    });
  const visit = mount(get, async () => Response.json(accepted), { loadJobs });
  await screen.findByText("succeeded");
  await waitFor(() => expect(visit.boards).toHaveBeenCalledTimes(2));
  await act(async () => slow.resolve());
  expect(visit.client.getQueryData(["jobs", "list"])).toEqual(["updated"]);
  expect(screen.getByText("succeeded")).toBeVisible();
});

it("keeps a coalesced batch active through navigation, then retires it independently of later single refreshes", async () => {
  let task = summary("running");
  const post = vi
    .fn<() => Promise<Response>>(async () => Response.json(accepted))
    .mockImplementationOnce(async () => Response.json({ results: [] }));
  const visit = mount(async () => [task], post);
  await screen.findByText("running");
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: "Refresh all", busy: false }));
  await screen.findByRole("button", { name: "Refresh all", busy: true });
  visit.navigate(false);
  await waitFor(() =>
    expect(
      visit.client.getMutationCache().find({
        predicate: (mutation) => mutation.state.variables === "manual",
      }),
    ).toBeUndefined(),
  );
  visit.navigate(true);
  expect(screen.getByRole("button", { name: "Refresh all", busy: true })).toBeVisible();
  expect(visit.gets()).toHaveLength(1);
  task = summary("succeeded");
  await visit.poll();
  await screen.findByRole("button", { name: "Refresh all", busy: false });
  await waitFor(() => expect(visit.boards).toHaveBeenCalledTimes(2));
  const nextId = crypto.randomUUID();
  for (const state of ["running", "failed"] as const) {
    task = { ...summary(state, nextId), lastSuccessfulResult: task.lastSuccessfulResult };
    await visit.poll();
    await screen.findByText(state);
    expect(screen.getByRole("button", { name: "Refresh all", busy: false })).toBeVisible();
  }
  expect(visit.jobs).toHaveBeenCalledTimes(2);
  expect(visit.boards).toHaveBeenCalledTimes(2);
  expect(post).toHaveBeenCalledTimes(2);
});
