// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";

import { QueryProvider } from "@/components/query-provider";
import * as tableViews from "@/components/ui/table";
import { setupCollectionControls } from "../../../test/collection-controls";
import { deferred } from "../../../test/deferred";
import { inboxApi, inboxJobs } from "../../../test/inbox-browser";
import { JobsClient } from "./jobs-client";
import * as links from "./posting-link";
import * as actions from "./read-state-controls";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function renderJobs(layout: string) {
  setupCollectionControls();
  render(
    <NuqsTestingAdapter hasMemory searchParams={`layout=${layout}`}>
      <QueryProvider>
        <JobsClient mode="inbox" />
      </QueryProvider>
    </NuqsTestingAdapter>,
  );
}

it("reserves the footer during initial loading without announcing an unconfirmed range", async () => {
  const api = inboxApi([]);
  const pending = deferred();
  api.state.listGate = pending.promise;
  renderJobs("table");
  const footer = document.querySelector("[data-collection-pagination]");
  expect(footer).toHaveAttribute("inert");
  expect(footer?.querySelector("output")).toBeEmptyDOMElement();
  expect(screen.queryByRole("navigation", { name: "Jobs pages" })).not.toBeInTheDocument();
  await act(async () => pending.resolve());
  expect(await screen.findByText("0–0 of 0 jobs")).toBeInTheDocument();
  expect(footer).not.toHaveAttribute("inert");
  expect(footer).toContainElement(screen.getByRole("navigation", { name: "Jobs pages" }));
});

it.each(["table", "cards", "list"])(
  "updates selection without rendering unrelated posting links or read actions in %s",
  async (layout) => {
    inboxApi(inboxJobs(3));
    const posting = vi.spyOn(links, "PostingLink");
    const action = vi.spyOn(actions, "ReadStateButton");
    const row = vi.spyOn(tableViews, "TableRow");
    renderJobs(layout);
    const user = userEvent.setup();
    await screen.findByRole("link", { name: "Role 1" });
    const table = layout === "table";
    if (!table) await user.click(screen.getByRole("button", { name: "Select" }));
    const first = screen.getByRole(table ? "checkbox" : "button", {
      name: "Select Role 1 at Example",
    });
    posting.mockClear();
    action.mockClear();
    row.mockClear();
    await user.click(first);
    expect(first).toHaveAttribute(table ? "aria-checked" : "aria-pressed", "true");
    expect(screen.getByText("1 selected")).toBeInTheDocument();
    expect(row.mock.calls.filter(([props]) => props.variant === "selectable")).toHaveLength(
      table ? 1 : 0,
    );
    for (const [props] of posting.mock.calls) expect(props.children).toBe("Role 1");
    expect(posting.mock.calls.length).toBeLessThanOrEqual(table ? 0 : 1);
    expect(action.mock.calls.length).toBeLessThanOrEqual(table ? 0 : 1);
  },
);

it.each(["table", "cards", "list"])(
  "keeps the submitted %s read button busy and focused without changing the confirmed page",
  async (layout) => {
    const api = inboxApi(inboxJobs(2));
    const write = deferred();
    api.state.writeGate = write.promise;
    renderJobs(layout);
    await screen.findByRole("link", { name: "Role 1" });
    const [first, second] = screen.getAllByRole("button", { name: "Mark read" });
    if (!first || !second) throw new Error("Missing read actions.");
    await userEvent.setup().click(first);
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute("aria-busy", "true");
    expect(first).toHaveAccessibleName("Mark read");
    expect(second).toHaveAttribute("aria-disabled", "true");
    expect(second).not.toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Saving read state…")).toBeInTheDocument();
    expect(screen.getByText("1–2 of 2 jobs")).toBeInTheDocument();
    await act(async () => write.resolve());
    await waitFor(() => expect(second).not.toHaveAttribute("aria-disabled", "true"));
    expect(screen.getByText("1–1 of 1 jobs")).toBeInTheDocument();
    const next =
      layout === "table"
        ? screen.getByRole("checkbox", { name: "Select Role 2 at Example" })
        : screen.getByRole("link", { name: "Role 2" });
    expect(next).toHaveFocus();
  },
);
