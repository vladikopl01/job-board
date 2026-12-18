// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, it, vi } from "vitest";

import { deferred } from "../../../test/deferred";
import { UsagePopover } from "./usage-popover";
import { UsageSettings } from "./usage-settings";

const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate);
  else Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

const limits = [
  { label: "Primary", remaining: 28, minutes: 300, resetsAt: 4102444800000 },
  { label: "Secondary", remaining: 64, minutes: 10080, resetsAt: null },
];

function setup(windows = limits, firstRead?: Promise<void>) {
  let reserve: number | null = null;
  let fail = false;
  const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async (url, init) => {
      if (url === "/api/usage") {
        await firstRead;
        return Response.json({ windows, exhausted: false });
      }
      if (url !== "/api/usage/reserve") throw new Error("Unexpected request");
      if (init?.method === "PUT") {
        if (fail) return Response.json({}, { status: 500 });
        reserve = JSON.parse(String(init.body)).reserve;
      }
      return Response.json({ reserve });
    },
  );
  vi.stubGlobal("fetch", fetcher);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <UsageSettings />
    </QueryClientProvider>,
  );
  return {
    user: userEvent.setup(),
    fetcher,
    setFailure: (value: boolean) => {
      fail = value;
    },
  };
}

it("keeps the previous allowance readable and blocks duplicate refreshes until new limits arrive", async () => {
  const first = deferred();
  const { user, fetcher } = setup(limits, first.promise);
  const trigger = screen.getByRole("button", { name: "Usage", busy: true });
  await user.click(trigger);
  const panel = await screen.findByRole("dialog", { name: "Codex usage" });
  expect(within(panel).queryByRole("meter")).not.toBeInTheDocument();
  expect(screen.queryByText("Usage unavailable")).not.toBeInTheDocument();
  first.resolve();
  await within(panel).findByText("28% left");

  const refresh = within(panel).getByRole("button", { name: "Refresh" });
  const next = deferred();
  fetcher.mockImplementationOnce(async () => {
    await next.promise;
    return Response.json({ windows: [{ ...limits[0], remaining: 17 }], exhausted: false });
  });
  await user.click(refresh);
  await waitFor(() => expect(refresh).toHaveAttribute("aria-busy", "true"));
  expect(refresh).toHaveAttribute("aria-disabled", "true");
  expect(trigger).toHaveAccessibleName("Usage 28% left");
  expect(within(panel).getByText("28% left")).toBeVisible();
  const calls = fetcher.mock.calls.length;
  await user.click(refresh);
  expect(fetcher).toHaveBeenCalledTimes(calls);
  next.resolve();
  await within(panel).findByText("17% left");
  expect(trigger).toHaveAccessibleName("Usage 17% left");
  expect(refresh).not.toHaveAttribute("aria-busy", "true");
});

it.each([false, true])(
  "fits the gauge to its loaded value with reduced motion set to %s",
  async (reduced) => {
    const first = deferred();
    const width = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(48);
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    const animations = new Map<HTMLElement, PropertyIndexedKeyframes>();
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(this: HTMLElement, frames: PropertyIndexedKeyframes) {
        animations.set(this, frames);
        return { cancel: vi.fn<() => void>() };
      },
    });
    setup([{ label: "Primary", remaining: 7, minutes: 300, resetsAt: null }], first.promise);
    const gauge = screen.getByRole("button", { name: "Usage", busy: true });
    width.mockReturnValue(41);
    first.resolve();
    await waitFor(() => expect(gauge).toHaveAccessibleName("Usage 7% left"));
    const frames = [...animations].find(([node]) => gauge.contains(node))?.[1];
    expect(frames?.opacity).toBeDefined();
    expect(frames?.width).toEqual(reduced ? undefined : ["48px", "41px"]);
    expect(Array.isArray(frames?.filter)).toBe(!reduced);
  },
);

it("keeps the compact gauge focused as a model's allowance loads and distinguishes a fraction from zero", async () => {
  const first = deferred();
  const fetcher = vi.fn<typeof fetch>(async () => {
    await first.promise;
    return Response.json({ windows: [{ ...limits[0], remaining: 0.5 }], exhausted: false });
  });
  vi.stubGlobal("fetch", fetcher);
  const client = new QueryClient();
  const gauge = (model: string) => (
    <QueryClientProvider client={client}>
      <UsagePopover compact model={model} />
    </QueryClientProvider>
  );
  const view = render(gauge("atlas"));
  const trigger = screen.getByRole("button", { name: "Usage", busy: true });
  trigger.focus();
  expect(trigger).toHaveTextContent(/^$/);
  first.resolve();
  await waitFor(() => expect(trigger).toHaveTextContent(/^<1% left$/));
  expect(trigger).toHaveAccessibleName("Usage 0.5% left");
  expect(trigger).toHaveFocus();
  for (const remaining of [100, 0]) {
    fetcher.mockResolvedValueOnce(
      Response.json({ windows: [{ ...limits[0], remaining }], exhausted: remaining === 0 }),
    );
    view.rerender(gauge("model-" + remaining));
    await waitFor(() => expect(trigger).toHaveAccessibleName("Usage " + remaining + "% left"));
    expect(trigger.textContent).toBe(remaining + "% left");
    expect(trigger).toHaveFocus();
  }
});

it("explains the reserve in an info tip without changing the saved setting", async () => {
  const { user, fetcher } = setup();
  const info = await screen.findByRole("button", { name: "About the usage reserve" });
  const toggle = screen.getByRole("checkbox", { name: "Reserve usage for applications" });
  await user.click(info);
  expect(await screen.findByRole("tooltip")).toHaveTextContent(/You can still send messages/);
  expect(toggle).not.toBeChecked();
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
});

it("shows the lowest allowance, each window and known resets, then restores focus on Escape", async () => {
  const { user } = setup();
  const trigger = await screen.findByRole("button", { name: "Usage 28% left" });
  trigger.focus();
  await user.keyboard("{Enter}");
  const panel = await screen.findByRole("dialog", { name: "Codex usage" });
  expect(within(panel).getByRole("meter", { name: "5-hour limit" })).toHaveAttribute(
    "aria-valuenow",
    "28",
  );
  expect(within(panel).getByRole("meter", { name: "7-day limit" })).toHaveAttribute(
    "aria-valuenow",
    "64",
  );
  expect(within(panel).getAllByText(/Resets/)).toHaveLength(1);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("keeps unavailable usage distinct from zero remaining and offers a new check", async () => {
  const { user, fetcher } = setup([]);
  await user.click(screen.getByRole("button", { name: "Usage" }));
  await screen.findByText("Usage unavailable");
  expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  expect(screen.queryByText(/% left|Resets/)).not.toBeInTheDocument();
  const before = fetcher.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(fetcher.mock.calls.length).toBeGreaterThan(before));
});

it("makes the optional reserve editable by keyboard and preserves the saved value across errors", async () => {
  const agent = createAgent();
  const { user, setFailure, fetcher } = setup();
  const toggle = await screen.findByRole("checkbox", { name: "Reserve usage for applications" });
  expect(toggle).not.toBeChecked();
  expect(toggle).toHaveAccessibleDescription(/Pause background research/);
  toggle.focus();
  await user.keyboard(" ");
  const amount = screen.getByRole("spinbutton", { name: "Reserve percentage" });
  const save = screen.getByRole("button", { name: "Save reserve" });
  expect(agent.snapshot().map((item) => item.label)).toEqual(
    expect.arrayContaining([
      "Reserve usage for applications",
      "Reserve percentage",
      "Save reserve",
    ]),
  );
  await user.clear(amount);
  expect(save).toHaveAttribute("aria-disabled", "true");
  expect(amount).toHaveAccessibleDescription(/whole number from 0 to 100/);
  await user.keyboard("30");
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
  await user.tab();
  expect(save).toHaveFocus();
  await user.keyboard("{Enter}");
  await screen.findByText("Reserve saved.");
  expect(amount).toHaveValue(30);
  await waitFor(() => expect(toggle).toHaveFocus());
  setFailure(true);
  await user.click(toggle);
  await user.click(screen.getByRole("button", { name: "Save reserve" }));
  await screen.findByText("Couldn’t save. The reserve is still 30%.");
  setFailure(false);
  await user.click(screen.getByRole("button", { name: "Save reserve" }));
  await screen.findByText("Reserve turned off.");
  expect(toggle).not.toBeChecked();
  await waitFor(() => expect(toggle).toHaveFocus());
});
