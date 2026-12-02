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
import { AppSidebar } from "./app-sidebar";
import { ThemeProvider } from "./theme-provider";
import { SidebarProvider } from "./ui/sidebar";
import { TooltipProvider } from "./ui/tooltip";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("light", "dark");
  document.documentElement.style.removeProperty("color-scheme");
  vi.unstubAllGlobals();
});

function systemPreference(dark = false) {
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
            matches: false,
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
  const fetchLocal: typeof fetch = async (input, init) =>
    input === "/api/refresh-settings" ? refreshSettings(init) : fetcher(input, init);
  vi.stubGlobal("fetch", fetchLocal);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <SidebarProvider defaultOpen={defaultOpen}>
            <AppSidebar />
          </SidebarProvider>
        </TooltipProvider>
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
  await userEvent.setup().click(screen.getByRole("button", { name: "Settings" }));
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
