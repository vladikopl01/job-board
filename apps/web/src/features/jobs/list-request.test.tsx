// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";

import type { CollectionFilterItem } from "@/components/collection/query-schema";
import { QueryProvider } from "@/components/query-provider";
import { setupCollectionControls } from "../../../test/collection-controls";
import { inboxApi, inboxJobs } from "../../../test/inbox-browser";
import { boardId } from "../../../test/job-fixtures";
import { availabilityFilter } from "./collection-schema";
import { JobsClient } from "./jobs-client";
import { jobListRequest } from "./list-request";
import { jobListInputSchema } from "./schemas";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const read: CollectionFilterItem = {
  id: "readStatus",
  variant: "select",
  filterId: "read",
  operator: "eq",
  value: "read",
};
const title: CollectionFilterItem = {
  id: "title",
  variant: "text",
  filterId: "title",
  operator: "iLike",
  value: "first",
};

it("ignores editor-only variations while retaining repeated conditions, meaningful joins and ordered sorts", () => {
  const second = { ...title, filterId: "again", value: "second" };
  const options = {
    ...read,
    id: "provider",
    operator: "inArray",
    value: ["ashby", "lever"],
  } satisfies CollectionFilterItem;
  const empty = {
    ...title,
    filterId: "empty",
    operator: "isEmpty",
    value: "",
  } satisfies CollectionFilterItem;
  const request = (
    filters: CollectionFilterItem[],
    join: "and" | "or" = "and",
    sort = [
      { id: "title", desc: false },
      { id: "company", desc: true },
    ],
  ) =>
    jobListRequest({ view: "all", q: "", boardId: "", page: 1, pageSize: 50, filters, join, sort });
  const active = [title, second, options, empty];
  const canonical = request(active);
  expect(
    request([
      { ...options, value: ["lever", "ashby"] },
      { ...empty, value: "ignored" },
      { ...read, disabled: true, filterId: "paused" },
      { ...title, value: "", filterId: "draft" },
      second,
      { ...title, filterId: "echo", disabled: false },
    ]),
  ).toEqual(canonical);
  const input = jobListInputSchema.parse(
    Object.fromEntries(new URL(canonical.url, "http://localhost").searchParams),
  );
  expect(input.filters).toHaveLength(4);
  expect(input.filters?.map(({ value }) => value)).toEqual(
    expect.arrayContaining(["first", "second"]),
  );
  expect(request([title], "or")).toEqual(request([title]));
  expect(request(active, "or")).not.toEqual(canonical);
  expect(request(active, "and", input.sort?.toReversed())).not.toEqual(canonical);
});

it.each(["inbox", "board"])(
  "excludes hidden rules from both the %s editor and results",
  async (scope) => {
    const api = inboxApi();
    const filters =
      scope === "inbox"
        ? [read, availabilityFilter("history")]
        : [{ ...read, id: "boardId", value: crypto.randomUUID() }];
    const params = new URLSearchParams({ filters: JSON.stringify(filters), layout: "list" });
    if (scope === "board") params.set("boardId", crypto.randomUUID());
    render(
      <NuqsTestingAdapter searchParams={params}>
        <QueryProvider>
          {scope === "board" ? <JobsClient boardId={boardId} /> : <JobsClient mode="inbox" />}
        </QueryProvider>
      </NuqsTestingAdapter>,
    );
    await screen.findByRole("link", { name: "Role 1" });
    expect(screen.getByRole("button", { name: "Filter" })).toBeVisible();
    const [url] =
      api.fetcher.mock.calls.find(([url]) => String(url).startsWith("/api/jobs?")) ?? [];
    const query = new URL(String(url), "http://localhost").searchParams;
    expect(query.has("filters")).toBe(false);
    expect(query.get("view")).toBe(scope === "board" ? "all" : "unread");
    expect(query.get("boardId")).toBe(scope === "board" ? boardId : null);
  },
);

it("keeps a legacy board scope outside an OR group", async () => {
  const [first, second, third] = inboxJobs(3);
  if (!first || !second || !third) throw new Error("Missing test postings.");
  inboxApi([first, { ...second, boardId: crypto.randomUUID() }, third]);
  const filters = [
    { ...title, value: first.title },
    { ...title, filterId: "other", value: second.title },
  ];
  const params = new URLSearchParams({
    boardId,
    layout: "list",
    join: "or",
    filters: JSON.stringify(filters),
  });
  render(
    <NuqsTestingAdapter searchParams={params}>
      <QueryProvider>
        <JobsClient />
      </QueryProvider>
    </NuqsTestingAdapter>,
  );
  await screen.findByRole("link", { name: first.title });
  expect(screen.queryByRole("link", { name: second.title })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: third.title })).not.toBeInTheDocument();
});

it("retains page and selection while editing an empty rule, then applies its first value immediately", async () => {
  setupCollectionControls();
  const api = inboxApi(inboxJobs(5));
  const updates = vi.fn<OnUrlUpdateFunction>();
  render(
    <NuqsTestingAdapter
      hasMemory
      searchParams={`?view=open&boardId=${boardId}&layout=list&page=2`}
      onUrlUpdate={updates}
    >
      <QueryProvider>
        <JobsClient />
      </QueryProvider>
    </NuqsTestingAdapter>,
  );
  const user = userEvent.setup();
  await screen.findByRole("link", { name: "Role 3" });
  await user.click(screen.getByRole("button", { name: "Select" }));
  await user.click(screen.getByRole("button", { name: "Select Role 3 at Example" }));
  await user.click(screen.getByRole("button", { name: "Filter 2" }));
  await user.click(screen.getByRole("button", { name: "Add filter" }));
  await user.click(await screen.findByRole("option", { name: "Job" }));
  const value = screen.getByRole("textbox", { name: "Job filter value" });
  await waitFor(() =>
    expect(updates.mock.lastCall?.[0].searchParams.get("filters")).toContain('"id":"title"'),
  );
  expect(updates.mock.lastCall?.[0].searchParams.get("page")).toBe("2");
  expect(screen.getByText("1 selected")).toBeVisible();
  const lists = () =>
    api.fetcher.mock.calls.filter(([url]) => String(url).startsWith("/api/jobs?"));
  expect(lists()).toHaveLength(1);
  await user.type(value, "5");
  await screen.findByRole("link", { name: "Role 5" });
  expect(screen.queryByText("1 selected")).not.toBeInTheDocument();
  expect(updates.mock.lastCall?.[0].searchParams.has("page")).toBe(false);
  expect(lists()).toHaveLength(2);
});
