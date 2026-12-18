// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { BoardDetailsClient } from "@/features/boards/board-details-client";
import { DashboardClient } from "@/features/dashboard/dashboard-client";
import { JobDetailsClient } from "@/features/jobs/job-details-client";
import { JobsClient } from "@/features/jobs/jobs-client";
import { JobVisitProvider } from "@/features/jobs/job-visit-provider";
import { jobListInputSchema } from "@/features/jobs/schemas";

import { setupCollectionControls } from "../../test/collection-controls";
import { inboxApi, inboxJobs } from "../../test/inbox-browser";
import { boardFixture, fixtureTime } from "../../test/job-fixtures";
import { AppShell } from "./app-shell";

const route = vi.hoisted(() => ({ pathname: "/inbox" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn<() => void>() }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function workspace(content: ReactNode, mobile = false) {
  setupCollectionControls();
  const listeners = new Set<() => void>();
  const resize = (narrow: boolean) => {
    mobile = narrow;
    act(() => listeners.forEach((listener) => listener()));
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: mobile && query === "(width < 48rem)",
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  const tree = (children: ReactNode) => (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={client}>
        <JobVisitProvider>{children}</JobVisitProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  );
  const view = render(tree(content));
  return { resize, rerender: (children: ReactNode) => view.rerender(tree(children)) };
}

it("keeps inset navigation, active destinations, and keyboard focus across route changes", async () => {
  const api = inboxApi();
  route.pathname = "/inbox";
  const view = workspace(
    <AppShell>
      <h1>Daily review</h1>
    </AppShell>,
  );
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(within(nav).getAllByRole("link")).toHaveLength(5);
  const profile = within(nav).getByRole("link", { name: "Profile" });
  expect(profile).toHaveAttribute("href", "/profile");
  expect(within(nav).getByRole("link", { name: /Inbox/u })).toHaveAttribute("aria-current", "page");
  await screen.findByLabelText("3 unread jobs");
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: "Toggle Sidebar", expanded: true });
  expect(trigger.closest('[data-slot="sidebar-header"]')).toContainElement(
    screen.getByRole("link", { name: "Job board" }),
  );
  await user.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole("link", { name: "Job board" })).not.toBeInTheDocument();
  expect(within(nav).getByRole("link", { name: "Profile" })).toBe(profile);
  expect(document.querySelector('[data-slot="sidebar"]')).toHaveAttribute(
    "data-state",
    "collapsed",
  );
  expect(document.cookie).toContain("sidebar_state=false");
  route.pathname = "/profile";
  view.rerender(
    <AppShell>
      <p>My experience</p>
    </AppShell>,
  );
  expect(profile).toHaveAttribute("aria-current", "page");
  expect(within(screen.getByRole("main")).getByText("Profile")).toBeVisible();
  expect(within(nav).getByRole("link", { name: /Inbox/u })).not.toHaveAttribute("aria-current");
  await user.keyboard("{Control>}b{/Control}");
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(document.cookie).toContain("sidebar_state=true");
  await user.keyboard("{Meta>}b{/Meta}");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(document.cookie).toContain("sidebar_state=false");
  route.pathname = `/boards/${boardFixture.id}`;
  view.rerender(
    <AppShell>
      <h1>Company details</h1>
    </AppShell>,
  );
  expect(within(nav).getByRole("link", { name: "Boards" })).toHaveAttribute("aria-current", "page");
  expect(within(nav).getByRole("link", { name: /Inbox/u })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("main")).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
  expect(document.querySelector('[data-slot="sidebar"]')).toHaveAttribute("data-state", "expanded");
  expect(document.cookie).toContain("sidebar_state=true");
  expect(api.writes()).toHaveLength(0);
});

it("keeps the rail operable through repeated toggles and skips the hidden brand on Tab", async () => {
  const agent = createAgent();
  inboxApi([]);
  route.pathname = "/dashboard";
  workspace(
    <AppShell defaultSidebarOpen={false}>
      <h1>Overview</h1>
    </AppShell>,
  );
  const user = userEvent.setup();
  const toggle = screen.getByRole("button", { name: "Toggle Sidebar", expanded: false });
  const dashboard = screen.getByRole("link", { name: "Dashboard" });
  const shell = toggle.closest('[data-slot="sidebar-wrapper"]');
  expect(toggle).toHaveAttribute("aria-keyshortcuts", "Control+B Meta+B");
  expect(shell).not.toHaveAttribute("data-sidebar-motion");
  await user.dblClick(toggle);
  expect(shell).toHaveAttribute("data-sidebar-motion", "pointer");
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  await user.tab();
  expect(dashboard).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Dashboard");
  await user.tab({ shift: true });
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Expand sidebar");
  await user.keyboard("{Enter}");
  expect(shell).not.toHaveAttribute("data-sidebar-motion");
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  await user.tab({ shift: true });
  const brand = screen.getByRole("link", { name: "Job board" });
  expect(brand).toHaveFocus();
  await user.tab();
  expect(toggle).toHaveFocus();
  await user.tab({ shift: true });
  expect(brand).toHaveFocus();
  await user.keyboard("{Control>}b{/Control}");
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  await act(async () => {
    const result = await agent.act({ steps: [{ ref: "Toggle Sidebar", action: "press" }] });
    expect(result.ok).toBe(true);
  });
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(dashboard).toHaveAttribute("aria-current", "page");
});

it("restores the desktop sidebar without replaying the toggle after a narrow layout", async () => {
  inboxApi([]);
  route.pathname = "/inbox";
  const { resize } = workspace(
    <AppShell defaultSidebarOpen={false}>
      <h1>Daily review</h1>
    </AppShell>,
  );
  const main = screen.getByRole("main");
  await userEvent.setup().click(screen.getByRole("button", { name: "Toggle Sidebar" }));
  resize(true);
  expect(
    within(main).getByRole("button", { name: "Toggle Sidebar", expanded: false }),
  ).toBeVisible();
  resize(false);
  const trigger = screen.getByRole("button", { name: "Toggle Sidebar", expanded: true });
  expect(trigger.closest('[data-slot="sidebar-header"]')).toBeInTheDocument();
  expect(trigger.closest('[data-slot="sidebar-wrapper"]')).not.toHaveAttribute(
    "data-sidebar-motion",
  );
  expect(screen.getByRole("main")).toBe(main);
  expect(document.cookie).toContain("sidebar_state=true");
});

it("closes the mobile navigation from the keyboard and returns focus to the sidebar trigger", async () => {
  inboxApi([]);
  route.pathname = "/inbox";
  workspace(
    <AppShell defaultSidebarOpen={false}>
      <h1>Daily review</h1>
    </AppShell>,
    true,
  );
  const user = userEvent.setup();
  const trigger = within(screen.getByRole("main")).getByRole("button", {
    name: "Toggle Sidebar",
    expanded: false,
  });
  const desktopPreference = document.cookie;
  expect(screen.queryByRole("navigation", { name: "Main navigation" })).not.toBeInTheDocument();

  await user.click(trigger);
  const drawer = await screen.findByRole("dialog", { name: "Sidebar" });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(within(drawer).getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  expect(within(drawer).getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
  await user.keyboard("{Escape}");

  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  await user.click(trigger);
  const reopened = await screen.findByRole("dialog", { name: "Sidebar" });
  await user.click(within(reopened).getByRole("button", { name: "Close sidebar" }));
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(document.cookie).toBe(desktopPreference);
});

it("places pagination and selection actions below the workspace scroller", async () => {
  const api = inboxApi();
  route.pathname = "/inbox";
  workspace(
    <AppShell>
      <JobsClient mode="inbox" />
    </AppShell>,
  );
  await screen.findByRole("link", { name: "Role 1" });
  const pager = screen.getByRole("navigation", { name: "Jobs pages" });
  const footer = pager.closest("[data-workspace-footer]");
  const scroller = document.querySelector("[data-workspace-scroll]");
  expect(footer).toContainElement(pager);
  expect(scroller).not.toContainElement(pager);
  const user = userEvent.setup();
  expect(screen.queryByRole("button", { name: "Select" })).not.toBeInTheDocument();
  expect(screen.queryByRole("toolbar", { name: "Selected jobs" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("checkbox", { name: "Select Role 1 at Example" }));
  const actions = screen.getByRole("toolbar", { name: "Selected jobs" });
  expect(footer).toContainElement(actions);
  expect(actions.parentElement).toBe(pager.closest("footer"));
  expect(within(actions).getByText("1 selected")).toBeInTheDocument();
  await user.click(within(actions).getByRole("button", { name: "Clear selection" }));
  expect(actions).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Select all jobs on this page" })).toHaveFocus();
  expect(screen.getByRole("navigation", { name: "Jobs pages" })).toBe(pager);
  expect(api.writes()).toHaveLength(0);
});

it("opens archived board details on retained history with management and board-scoped results", async () => {
  const api = inboxApi(inboxJobs(2).map((job) => ({ ...job, boardArchivedAt: fixtureTime })));
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>((input, init) =>
      input === "/api/boards"
        ? Promise.resolve(Response.json({ boards: [{ ...boardFixture, archivedAt: fixtureTime }] }))
        : api.fetcher(input, init),
    ),
  );
  route.pathname = `/boards/${boardFixture.id}`;
  workspace(
    <AppShell>
      <BoardDetailsClient id={boardFixture.id} />
    </AppShell>,
  );
  await screen.findByRole("heading", { level: 1, name: "Example" });
  expect(screen.getByRole("button", { name: "Restore Example" })).toBeEnabled();
  const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
  expect(screen.getAllByRole("navigation", { name: "breadcrumb" })).toHaveLength(1);
  expect(within(breadcrumb).getByRole("link", { name: "Boards" })).toHaveAttribute(
    "href",
    "/boards?view=archived",
  );
  expect(screen.getByRole("button", { name: /^Filter(?: \d+)?$/u })).toBeInTheDocument();
  await screen.findByRole("link", { name: "Role 1" });
  expect(screen.queryByRole("combobox", { name: "Board" })).not.toBeInTheDocument();
  const lists = api.fetcher.mock.calls.filter(([input]) => String(input).startsWith("/api/jobs?"));
  expect(lists).toHaveLength(1);
  const params = new URL(String(lists[0]?.[0]), "http://localhost").searchParams;
  expect(params.get("boardId")).toBe(boardFixture.id);
  const input = jobListInputSchema.parse(Object.fromEntries(params));
  expect(input.view).toBe("all");
  expect(input.filters).toContainEqual(
    expect.objectContaining({ id: "availability", operator: "eq", value: "history" }),
  );
  expect(api.writes()).toHaveLength(0);
});

it("uses one shell breadcrumb for posting details and a plain label for top-level destinations", async () => {
  const api = inboxApi(inboxJobs(1));
  const posting = api.state.jobs[0];
  if (!posting) throw new Error("Missing fixture posting.");
  route.pathname = "/jobs";
  const view = workspace(
    <AppShell>
      <h1>Jobs</h1>
    </AppShell>,
  );
  expect(screen.queryByRole("navigation", { name: "breadcrumb" })).not.toBeInTheDocument();
  expect(screen.queryByText("Workspace")).not.toBeInTheDocument();
  route.pathname = `/jobs/${posting.id}`;
  view.rerender(
    <AppShell>
      <JobDetailsClient id={posting.id} />
    </AppShell>,
  );
  await screen.findByRole("heading", { level: 1, name: posting.title });
  const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
  expect(screen.getAllByRole("navigation", { name: "breadcrumb" })).toHaveLength(1);
  expect(within(breadcrumb).getByRole("link", { name: "Jobs" })).toHaveAttribute("href", "/jobs");
  expect(within(breadcrumb).getByText(posting.title)).toHaveAttribute("aria-current", "page");
  expect(api.writes()).toHaveLength(1);
});

it("keeps Dashboard sources usable when the unread query fails and retries only that information", async () => {
  let failCount = true;
  const fetcher = vi.fn<typeof fetch>(async (input) => {
    if (input === "/api/boards") return Response.json({ boards: [boardFixture] });
    if (input === "/api/jobs/unread-count")
      return failCount
        ? Response.json(
            { error: { code: "STORAGE_ERROR", message: "Count unavailable." } },
            { status: 500 },
          )
        : Response.json({ unreadCount: 5 });
    if (input === "/api/refreshes")
      return Response.json({
        refreshes: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            boardId: boardFixture.id,
            state: "failed",
            phase: "finished",
            createdAt: fixtureTime,
            startedAt: fixtureTime,
            finishedAt: fixtureTime,
            newCount: null,
            updatedCount: null,
            unavailableCount: null,
            cachedCount: null,
            lastSuccessfulResult: null,
            errorCode: "PROVIDER_ERROR",
            errorMessage: "The provider is temporarily unavailable.",
            retryAt: null,
          },
        ],
      });
    throw new Error(`Unexpected overview request: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fetcher);
  workspace(<DashboardClient />);
  await screen.findByRole("button", { name: "Retry unread count" });
  expect(screen.getByRole("link", { name: "Example" })).toHaveAttribute(
    "href",
    `/boards/${boardFixture.id}`,
  );
  expect(screen.getByText("The provider is temporarily unavailable.")).toBeInTheDocument();
  expect(
    screen.queryByText("No refresh failures reported for your active boards."),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Previously read jobs" })).toHaveAttribute(
    "href",
    "/jobs?readStatus=read",
  );
  failCount = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry unread count" }));
  await screen.findByText("5");
  expect(fetcher.mock.calls.filter(([input]) => input === "/api/boards")).toHaveLength(1);
  expect(fetcher.mock.calls.every(([, init]) => !init?.method || init.method === "GET")).toBe(true);
});
