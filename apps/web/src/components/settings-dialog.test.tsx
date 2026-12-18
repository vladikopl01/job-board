// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, it, vi } from "vitest";

import { refreshIntervalSchema, type RefreshInterval } from "@/features/refresh/schemas";

import { setupCollectionControls } from "../../test/collection-controls";
import { inboxApi } from "../../test/inbox-browser";
import { AppShell } from "./app-shell";
import { ThemeProvider } from "./theme-provider";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("light", "dark");
  document.documentElement.style.removeProperty("color-scheme");
  vi.unstubAllGlobals();
});

function systemPreference(dark = false, mobile = false) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const preference = {
    matches: dark,
    addListener: (listener: (event: { matches: boolean }) => void) => listeners.add(listener),
    removeListener: (listener: (event: { matches: boolean }) => void) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) =>
      query === "(prefers-color-scheme: dark)"
        ? preference
        : {
            matches: mobile && query === "(width < 48rem)",
            addEventListener: vi.fn<() => void>(),
            removeEventListener: vi.fn<() => void>(),
          },
    ),
  );
  return (matches: boolean) => {
    preference.matches = matches;
    for (const listener of Array.from(listeners)) listener({ matches });
  };
}

function settingsApi() {
  let interval: RefreshInterval = { amount: 1, unit: "days" };
  return vi.fn<(init?: RequestInit) => Response>((init) => {
    if (init?.method === "PUT") {
      interval = refreshIntervalSchema.parse(JSON.parse(String(init.body)));
    }
    return Response.json(interval);
  });
}

function workspace(defaultOpen = true, refreshSettings = settingsApi()) {
  setupCollectionControls();
  const { fetcher } = inboxApi([]);
  const fetchLocal: typeof fetch = async (input, init) => {
    if (input === "/api/refresh-settings") return refreshSettings(init);
    if (input === "/api/profile?view=repositories")
      return Response.json([
        {
          name: "example/sandbox",
          hidden: true,
          groups: 1,
          statements: 1,
          suggestions: 0,
          connections: 0,
          review: "a".repeat(64),
        },
        {
          name: "example/work",
          hidden: false,
          groups: 1,
          statements: 2,
          suggestions: 0,
          connections: 1,
          review: "b".repeat(64),
        },
      ]);
    if (input === "/api/interviews/models")
      return Response.json({
        defaultModel: "atlas",
        models: [{ id: "atlas", name: "Atlas", efforts: ["low"], defaultEffort: "low" }],
      });
    if (input === "/api/usage/reserve") return Response.json({ reserve: null });
    if (input === "/api/usage") return Response.json({ windows: [], exhausted: false });
    if (input === "/api/storage") {
      return Response.json({
        items: [{ id: "cv", category: "uploads", label: "CV.pdf", bytes: 1024 }],
        estimated: true,
      });
    }
    return fetcher(input, init);
  };
  vi.stubGlobal("fetch", vi.fn(fetchLocal));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <AppShell defaultSidebarOpen={defaultOpen}>
          <h1>Daily review</h1>
        </AppShell>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

it("applies light and dark choices and restores the saved appearance on a later visit", async () => {
  systemPreference();
  const view = workspace();
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: "Settings" });
  expect(trigger.closest('[data-slot="sidebar-footer"]')).toBeInTheDocument();
  await user.click(trigger);
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  const dark = within(settings).getByRole("button", { name: "Dark" });
  await user.click(dark);
  expect(document.documentElement).toHaveClass("dark");
  expect(document.documentElement.style.colorScheme).toBe("dark");
  expect(localStorage.getItem("job-board:theme:v1")).toBe("dark");
  await user.click(dark);
  expect(dark).toHaveAttribute("aria-pressed", "true");
  await user.click(within(settings).getByRole("button", { name: "Light" }));
  expect(document.documentElement).toHaveClass("light");
  expect(document.documentElement).not.toHaveClass("dark");
  await user.click(dark);
  view.unmount();
  workspace();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  const restored = await screen.findByRole("dialog", { name: "Settings" });
  expect(within(restored).getByRole("button", { name: "Dark" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(document.documentElement).toHaveClass("dark");
});

it("follows OS appearance changes only while System is selected", async () => {
  const setSystemDark = systemPreference(true);
  workspace();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  const system = within(settings).getByRole("button", { name: "System" });
  expect(system).toHaveAttribute("aria-pressed", "true");
  expect(document.documentElement).toHaveClass("dark");
  act(() => setSystemDark(false));
  expect(document.documentElement).toHaveClass("light");
  await user.click(within(settings).getByRole("button", { name: "Dark" }));
  act(() => setSystemDark(true));
  act(() => setSystemDark(false));
  expect(document.documentElement).toHaveClass("dark");
  await user.click(system);
  expect(document.documentElement).toHaveClass("light");
  expect(localStorage.getItem("job-board:theme:v1")).toBe("system");
});

it("keeps settings usable by keyboard in the collapsed sidebar and restores focus on Escape", async () => {
  systemPreference();
  workspace(false);
  const user = userEvent.setup();
  expect(document.querySelector('[data-slot="sidebar"]')).toHaveAttribute(
    "data-state",
    "collapsed",
  );
  const trigger = screen.getByRole("button", { name: "Settings" });
  trigger.focus();
  await user.keyboard("{Enter}");
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  within(settings).getByRole("button", { name: "System" }).focus();
  await user.keyboard("{ArrowLeft}");
  expect(within(settings).getByRole("button", { name: "Dark" })).toHaveFocus();
  await user.keyboard(" ");
  expect(document.documentElement).toHaveClass("dark");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("switches sections inside one modal with the keyboard and loads data on activation", async () => {
  systemPreference();
  workspace(false);
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: "Settings" });
  trigger.focus();
  await user.keyboard("{Enter}");
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  const list = within(settings).getByRole("tablist", { name: "Settings sections" });
  expect(list).toHaveAttribute("aria-orientation", "vertical");
  const general = within(list).getByRole("tab", { name: "General", selected: true });
  await waitFor(() => expect(general).toHaveFocus());
  const requested = () => vi.mocked(fetch).mock.calls.map(([url]) => url);
  await user.keyboard("{ArrowDown}");
  const profile = within(list).getByRole("tab", { name: "Profile" });
  expect(profile).toHaveFocus();
  expect(requested()).not.toContain("/api/profile?view=repositories");
  await user.keyboard("{Enter}");
  const panel = await within(settings).findByRole("tabpanel", { name: "Profile" });
  const restore = await within(panel).findByRole("button", { name: "Restore example/sandbox" });
  expect(restore).toBeVisible();
  expect(within(panel).getByRole("link", { name: /example\/sandbox/ })).toHaveAttribute(
    "href",
    "https://github.com/example/sandbox",
  );
  expect(within(panel).getByRole("button", { name: "Hide example/work" })).toBeVisible();
  await user.click(within(panel).getByRole("button", { name: "Delete example/work" }));
  const review = await screen.findByRole("dialog", { name: /Delete example\/work/ });
  expect(review).toHaveTextContent("1 profile group, 2 statements, and 1 direct connection");
  await user.click(within(review).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(review).not.toBeInTheDocument());
  await user.click(general);
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(within(list).getByRole("tab", { name: "Agent usage" })).toHaveFocus();
  expect(general).toHaveAttribute("aria-selected", "true");
  expect(requested()).not.toContain("/api/usage");
  expect(requested()).not.toContain("/api/usage/reserve");
  await user.keyboard("{Enter}");
  const usage = await within(settings).findByRole("tabpanel", { name: "Agent usage" });
  await within(usage).findByRole("checkbox", { name: "Reserve usage for applications" });
  expect(requested()).toContain("/api/usage");
  expect(requested()).not.toContain("/api/storage");
  await user.keyboard("{ArrowDown} ");
  const models = await within(settings).findByRole("tabpanel", { name: "Models" });
  expect(await within(models).findByRole("checkbox", { name: "Atlas" })).toBeChecked();
  await user.keyboard("{ArrowDown} ");
  const storage = await within(settings).findByRole("tabpanel", { name: "Storage" });
  expect(await within(storage).findByRole("heading", { name: /All storage.*1 KB/u })).toBeVisible();
  expect(screen.getAllByRole("dialog")).toEqual([settings]);
  expect(within(settings).getAllByRole("tabpanel")).toEqual([storage]);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("keeps unsaved changes while switching sections and resets drafts on dismissal", async () => {
  systemPreference();
  workspace();
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: "Settings" });
  await user.click(trigger);
  const interval = await screen.findByRole("spinbutton", { name: "Refresh interval value" });
  await user.clear(interval);
  await user.type(interval, "8");
  const usage = screen.getByRole("tab", { name: "Agent usage" });
  await user.click(usage);
  await user.click(await screen.findByRole("checkbox", { name: "Reserve usage for applications" }));
  const reserve = screen.getByRole("spinbutton", { name: "Reserve percentage" });
  await user.clear(reserve);
  await user.type(reserve, "35");
  await user.click(screen.getByRole("tab", { name: "General" }));
  expect(screen.getByRole("spinbutton", { name: "Refresh interval value" })).toHaveValue(8);
  await user.click(usage);
  expect(screen.getByRole("spinbutton", { name: "Reserve percentage" })).toHaveValue(35);
  await user.click(screen.getByRole("button", { name: "Close settings" }));
  await waitFor(() => expect(trigger).toHaveFocus());
  await user.click(trigger);
  expect(await screen.findByRole("spinbutton", { name: "Refresh interval value" })).toHaveValue(1);
});

it("retains the Storage category, search and selection when visiting another section", async () => {
  systemPreference();
  workspace();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  const storage = await screen.findByRole("tab", { name: "Storage" });
  await user.click(storage);
  await user.click(await screen.findByRole("button", { name: "Manage Uploaded files" }));
  await user.type(screen.getByRole("searchbox", { name: "Search all uploaded files" }), "CV");
  await user.click(screen.getByRole("checkbox", { name: "Select CV.pdf" }));
  await user.click(screen.getByRole("tab", { name: "General" }));
  await user.click(storage);
  expect(screen.getByRole("searchbox", { name: "Search all uploaded files" })).toHaveValue("CV");
  expect(screen.getByRole("checkbox", { name: "Select CV.pdf" })).toBeChecked();
  const review = screen.getByRole("button", { name: "Review deletion" });
  await user.click(review);
  const confirmation = await screen.findByRole("dialog", { name: /Delete 1 upload/u });
  await user.keyboard("{Escape}");
  await waitFor(() => expect(confirmation).not.toBeInTheDocument());
  expect(review).toHaveFocus();
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeVisible();
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => url === "/api/storage")).toHaveLength(1);
});

it("replaces the mobile drawer with horizontal settings and returns focus to the workspace", async () => {
  systemPreference(false, true);
  workspace();
  const user = userEvent.setup();
  const menu = screen.getByRole("button", { name: "Toggle Sidebar" });
  await user.click(menu);
  const drawer = await screen.findByRole("dialog", { name: "Sidebar" });
  await user.click(within(drawer).getByRole("button", { name: "Settings" }));
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  const list = within(settings).getByRole("tablist", { name: "Settings sections" });
  await waitFor(() => expect(within(list).getByRole("tab", { name: "General" })).toHaveFocus());
  await user.keyboard("{ArrowRight}");
  expect(within(list).getByRole("tab", { name: "Profile" })).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(within(list).getByRole("tab", { name: "Agent usage" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(within(settings).getByRole("tabpanel", { name: "Agent usage" })).toBeVisible();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(menu).toHaveFocus());
  expect(menu).toHaveAttribute("aria-expanded", "false");
});

it("edits and saves the interval by keyboard and restores the saved value on a later visit", async () => {
  systemPreference();
  const api = settingsApi();
  const view = workspace(true, api);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  const about = within(settings).getByRole("button", { name: "About automatic refresh" });
  const description = "Minimum time since each board’s last refresh attempt.";
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  about.focus();
  await user.keyboard("{Enter}");
  const tip = await screen.findByRole("tooltip");
  expect(tip).toHaveTextContent(description);
  expect(about).toHaveAccessibleDescription(description);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  expect(about).toHaveFocus();
  expect(settings).toBeVisible();

  const amount = await screen.findByRole("spinbutton", { name: "Refresh interval value" });
  const unit = screen.getByRole("combobox", { name: "Refresh interval unit" });
  const save = screen.getByRole("button", { name: "Save" });
  const group = screen.getByRole("group", { name: "Refresh interval" });
  expect(group).toHaveAttribute("data-slot", "button-group");
  expect(group).toContainElement(amount);
  expect(group).toContainElement(unit);
  expect(amount).toHaveValue(1);
  expect(unit).toHaveTextContent("Day");
  await user.clear(amount);
  expect(amount).toHaveAttribute("aria-invalid", "true");
  expect(save).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("6");
  await user.tab();
  expect(unit).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(group).not.toContainElement(await screen.findByRole("option", { name: "Hours" }));
  await user.keyboard("{Home}{Enter}");
  expect(unit).toHaveTextContent("Hours");
  expect(unit).toHaveFocus();
  await user.tab();
  expect(save).toHaveFocus();
  await user.keyboard("{Enter}");
  await screen.findByText("Saved. Applies the next time you open the app.");
  expect(api.mock.calls.filter(([init]) => init?.method === "PUT")).toEqual([
    [expect.objectContaining({ body: JSON.stringify({ amount: 6, unit: "hours" }) })],
  ]);
  expect(save).toHaveFocus();

  view.unmount();
  workspace(true, api);
  await user.click(screen.getByRole("button", { name: "Settings" }));
  expect(await screen.findByRole("spinbutton", { name: "Refresh interval value" })).toHaveValue(6);
  expect(screen.getByRole("combobox", { name: "Refresh interval unit" })).toHaveTextContent(
    "Hours",
  );
});

it("exposes the refresh interval and save controls to the ui-sdk agent", async () => {
  const agent = createAgent();
  systemPreference();
  workspace();
  const opened = await agent.act({ steps: [{ ref: "Settings", action: "press" }] });
  if (!opened.ok) throw new Error(opened.error?.message ?? "The agent could not open Settings.");
  await screen.findByRole("spinbutton", { name: "Refresh interval value" });
  const labels = agent
    .snapshot()
    .filter((entry) => !entry.offPage)
    .map((entry) => entry.label);
  expect(labels).toEqual(
    expect.arrayContaining(["Refresh interval value", "Refresh interval unit", "Save"]),
  );
  const options = await agent.query({ within: "Refresh interval unit" });
  if (!Array.isArray(options)) throw new Error(options.error);
  const hours = options[0]?.items?.find(({ label }) => label === "Hours");
  if (!hours) throw new Error("Missing Hours option for refresh interval.");
  const result = await agent.act({
    steps: [
      { ref: "Refresh interval value", action: "setValue", args: ["2"] },
      { ref: "Refresh interval unit", action: "setValue", args: [hours.value] },
      { ref: "Save", action: "press" },
    ],
  });
  if (!result.ok)
    throw new Error(result.error?.message ?? "The agent could not save the interval.");
  await screen.findByText("Saved. Applies the next time you open the app.");
  expect(screen.getByRole("spinbutton", { name: "Refresh interval value" })).toHaveValue(2);
  expect(screen.getByRole("combobox", { name: "Refresh interval unit" })).toHaveTextContent(
    "Hours",
  );
});

it("restores the chosen calendar format when Settings reopens on a later visit", async () => {
  systemPreference();
  const page = workspace();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  const select = await screen.findByRole("combobox", { name: "Date format" });
  expect(select).toHaveTextContent("System");
  await user.click(select);
  await user.click(await screen.findByRole("option", { name: "14/02/2024" }));
  expect(select).toHaveTextContent("14/02/2024");
  page.unmount();
  workspace();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  expect(await screen.findByRole("combobox", { name: "Date format" })).toHaveTextContent(
    "14/02/2024",
  );
});
