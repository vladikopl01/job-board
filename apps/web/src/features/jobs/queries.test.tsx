// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { deferred } from "../../../test/deferred";
import { inboxApi, inboxJobs } from "../../../test/inbox-browser";
import { detailFixture, fixtureTime } from "../../../test/job-fixtures";
import { JobDetailsClient } from "./job-details-client";
import { JobVisitProvider } from "./job-visit-provider";
import { jobListRequest } from "./list-request";
import { jobDetailQuery, useJobList, useSetReadState, useUnreadCount } from "./queries";

vi.mock("next/navigation", () => ({ usePathname: () => "/jobs", useRouter: () => ({}) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function queryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
}

it.each([null, fixtureTime])(
  "waits for stale details before consuming a visit (server readAt %s)",
  async (readAt) => {
    const job = { ...detailFixture, readAt };
    const api = inboxApi([job]);
    const gate = deferred();
    api.state.detailGate = gate.promise;
    const client = queryClient();
    client.setQueryData(
      jobDetailQuery(job.id).queryKey,
      {
        posting: { ...job, readAt: readAt ? null : fixtureTime, title: "Cached" },
      },
      { updatedAt: 1 },
    );
    render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <JobVisitProvider postingId={job.id}>
            <JobDetailsClient id={job.id} />
          </JobVisitProvider>
        </QueryClientProvider>
      </StrictMode>,
    );
    expect(screen.getByRole("heading", { name: "Cached" })).toBeVisible();
    expect(api.writes()).toHaveLength(0);
    await act(async () => gate.resolve());
    await screen.findByRole("heading", { name: job.title });
    await waitFor(() => expect(screen.getByRole("button", { name: "Mark unread" })).toBeEnabled());
    const automatic = readAt ? 0 : 1;
    expect(api.writes()).toHaveLength(automatic);
    await userEvent.setup().click(screen.getByRole("button", { name: "Mark unread" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Mark read" })).toBeEnabled());
    expect(api.writes()).toHaveLength(automatic + 1);
    expect(
      api.fetcher.mock.calls.filter(
        ([url, init]) => url === `/api/jobs/${job.id}` && !init?.signal?.aborted,
      ),
    ).toHaveLength(1);
  },
);

it("patches confirmed rows, refreshes read-filtered membership and counts, and leaves other requests alone", async () => {
  const [job, other] = inboxJobs(2);
  if (!job || !other) throw new Error("Missing test postings.");
  const api = inboxApi([job, other]);
  const gate = deferred();
  api.state.detailGate = gate.promise;
  const client = queryClient();
  const updatedAt = Date.now() - 10_000;
  client.setQueryData(jobDetailQuery(job.id).queryKey, { posting: job }, { updatedAt });
  const list = {
    view: "all",
    boardId: "",
    page: 1,
    pageSize: 50,
    q: "",
    filters: [],
    sort: [],
    join: "and",
  } satisfies Parameters<typeof jobListRequest>[0];
  const all = jobListRequest(list);
  const filtered = jobListRequest({
    ...list,
    join: "or",
    filters: [
      { id: "readStatus", variant: "select", filterId: "read", operator: "ne", value: "unread" },
      { id: "title", variant: "text", filterId: "title", operator: "eq", value: other.title },
    ],
  });
  const { result } = renderHook(
    () => ({
      write: useSetReadState(),
      count: useUnreadCount(),
      all: useJobList(all, false),
      filtered: useJobList(filtered, false),
      job: useQuery(jobDetailQuery(job.id)),
      other: useQuery(jobDetailQuery(other.id)),
    }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  await waitFor(() => expect(result.current.filtered.data?.total).toBe(1));
  expect(result.current.count.data?.unreadCount).toBe(2);

  const change = { ids: [job.id], read: true };
  await act(async () => {
    await result.current.write.mutateAsync(change);
  });
  await waitFor(() => expect(result.current.filtered.data?.total).toBe(2));
  expect(result.current.count.data?.unreadCount).toBe(1);
  expect(result.current.all.data?.jobs[0]?.readAt).toBe(fixtureTime);
  expect(result.current.job.data?.posting.readAt).toBe(fixtureTime);
  expect(result.current.job.dataUpdatedAt).toBe(updatedAt);
  const calls = (path: string) => api.fetcher.mock.calls.filter(([url]) => url === path);
  expect(calls(all.url)).toHaveLength(1);
  expect(calls(filtered.url)).toHaveLength(2);
  expect(calls(`/api/jobs/${job.id}`)).toHaveLength(0);

  await act(async () => gate.resolve());
  await waitFor(() => expect(result.current.other.data?.posting.id).toBe(other.id));
  api.state.failWrites = true;
  await act(async () => {
    await expect(result.current.write.mutateAsync({ ...change, read: false })).rejects.toThrow(
      "Local storage",
    );
  });
  expect(calls(`/api/jobs/${other.id}`)).toHaveLength(1);
  expect(result.current.job.data?.posting.readAt).toBe(fixtureTime);
});
