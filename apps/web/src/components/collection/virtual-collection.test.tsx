// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { Profiler } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { useCollectionTable } from "./use-collection-table";
import { VirtualCollection } from "./virtual-collection";

const rows = Array.from({ length: 200 }, (_, index) => ({
  id: String(index),
  title: `Row ${index}`,
}));
const columns: ColumnDef<DataTableFeatures, (typeof rows)[number]>[] = [
  {
    id: "title",
    accessorKey: "title",
    header: "Title",
    cell: ({ row }) => <Button>{row.original.title}</Button>,
  },
];

function Collection({
  layout,
  activeId,
}: {
  layout: "table" | "list" | "cards";
  activeId?: string;
}) {
  const table = useCollectionTable({
    data: rows,
    columns,
    storageKey: "virtual-test",
    query: { filters: [], sort: [], join: "and" },
    onQueryChange: () => {},
  });
  return (
    <div data-workspace-scroll>
      {layout === "table" ? (
        <DataTable table={table} activeRowId={activeId} aria-label="Rows" />
      ) : (
        <VirtualCollection
          items={rows}
          cards={layout === "cards"}
          estimateSize={44}
          label="Rows"
          activeId={activeId}
        >
          {(row) => (
            <article>
              <Button>{row.title}</Button>
            </article>
          )}
        </VirtualCollection>
      )}
    </div>
  );
}

function geometry(height = 220) {
  let width = 800;
  const observers = new Set<Observer>();
  class Observer implements ResizeObserver {
    readonly callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      observers.add(this);
    }
    observe() {}
    unobserve() {}
    disconnect() {
      observers.delete(this);
    }
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.hasAttribute("data-workspace-scroll") ? height : 44;
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.hasAttribute("data-workspace-scroll") ? height : 44;
  });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const scroll = this.closest<HTMLElement>("[data-workspace-scroll]");
    const top = this === scroll ? 0 : -(scroll?.scrollTop ?? 0);
    return {
      x: 0,
      y: top,
      top,
      bottom: top + 44,
      left: 0,
      right: width,
      width,
      height: 44,
      toJSON: () => ({}),
    };
  });
  HTMLElement.prototype.scrollTo = vi.fn<() => void>();
  return {
    resize(next: number, nextHeight = height) {
      width = next;
      height = nextHeight;
      act(() => {
        for (const observer of Array.from(observers)) observer.callback([], observer);
      });
    },
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(["table", "list", "cards"] as const)(
  "mounts a bounded, nonempty %s range from the first client commit and scales with the viewport",
  (layout) => {
    const viewport = geometry(460);
    const counts: number[] = [];
    const mounted = () => document.querySelectorAll("[data-virtual-key]").length;
    render(
      <Profiler id="collection" onRender={() => counts.push(mounted())}>
        <Collection layout={layout} activeId="199" />
      </Profiler>,
    );
    const settled = mounted();
    expect(Math.min(...counts)).toBeGreaterThan(0);
    expect(Math.max(...counts)).toBeLessThanOrEqual(settled);
    expect(settled).toBeLessThan(35);
    viewport.resize(800, 920);
    expect(mounted()).toBeGreaterThan(settled);
    expect(screen.getByRole("button", { name: "Row 199" })).toBeInTheDocument();
  },
);

it("keeps all rows in normal flow on the server and until a hidden scroller becomes measurable", () => {
  const viewport = geometry(0);
  const list = (
    <div data-workspace-scroll>
      <VirtualCollection items={rows} cards={false} estimateSize={44} label="Rows">
        {(row) => row.title}
      </VirtualCollection>
    </div>
  );
  const container = document.createElement("div");
  document.body.append(container);
  container.innerHTML = renderToString(list);
  const mounted = () => container.querySelectorAll("[data-virtual-key]").length;
  expect(mounted()).toBe(rows.length);
  const last = container.querySelector('[aria-posinset="200"]');
  render(list, { container, hydrate: true });
  expect(mounted()).toBe(rows.length);
  expect(last).toBeInTheDocument();
  expect(screen.getByRole("list")).not.toHaveAttribute("data-virtualized");
  viewport.resize(800, 460);
  expect(mounted()).toBeGreaterThan(0);
  expect(mounted()).toBeLessThan(20);
});

it("keeps focus when switching from an unmeasurable client container to a virtual range", () => {
  const viewport = geometry(0);
  render(<Collection layout="list" />);
  const last = screen.getByRole("button", { name: "Row 199" });
  act(() => last.focus());
  viewport.resize(800, 460);
  expect(last).toHaveFocus();
  expect(document.querySelectorAll("[data-virtual-key]").length).toBeLessThan(20);
});

it.each([
  { layout: "table", attribute: "aria-rowindex", position: "201" },
  { layout: "list", attribute: "aria-posinset", position: "200" },
  { layout: "cards", attribute: "aria-posinset", position: "200" },
] as const)(
  "virtualizes $layout rows in the workspace scroller and retains the focused and active items",
  async ({ layout, attribute, position }) => {
    geometry();
    const view = render(<Collection layout={layout} activeId="199" />);
    const mounted = () => screen.getAllByRole("button", { name: /^Row \d+$/u });
    await waitFor(() => expect(mounted().length).toBeLessThan(35));
    expect(screen.getByRole("button", { name: "Row 199" })).toBeInTheDocument();
    const first = screen.getByRole("button", { name: "Row 0" });
    act(() => first.focus());
    const scroll = first.closest<HTMLElement>("[data-workspace-scroll]");
    if (!scroll) throw new Error("Missing scroller.");
    act(() => {
      scroll.scrollTop = 2800;
      fireEvent.scroll(scroll);
    });
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Row 10" })).not.toBeInTheDocument(),
    );
    expect(
      mounted().some((button) => /Row (?:[4-9]\d|1\d\d)$/u.test(button.textContent ?? "")),
    ).toBe(true);
    expect(first).toHaveFocus();
    expect(screen.getByRole("button", { name: "Row 199" })).toBeInTheDocument();
    expect(mounted().length).toBeLessThan(40);
    expect(
      screen.getByRole("button", { name: "Row 199" }).closest(`[${attribute}]`),
    ).toHaveAttribute(attribute, position);
    view.rerender(<Collection layout={layout} />);
    const readerTarget = screen.getByRole("button", { name: "Row 199" });
    act(() => readerTarget.focus());
    expect(readerTarget).toHaveFocus();
  },
);

it("keeps responsive cards in ordered rows when the collection width changes", async () => {
  const viewport = geometry();
  render(<Collection layout="cards" />);
  const row = screen.getByRole("button", { name: "Row 0" }).closest("[data-index]");
  expect(row?.querySelectorAll("[data-virtual-key]")).toHaveLength(2);
  viewport.resize(1100);
  await waitFor(() =>
    expect(
      screen
        .getByRole("button", { name: "Row 0" })
        .closest("[data-index]")
        ?.querySelectorAll("[data-virtual-key]"),
    ).toHaveLength(3),
  );
  viewport.resize(600);
  await waitFor(() =>
    expect(
      screen
        .getByRole("button", { name: "Row 0" })
        .closest("[data-index]")
        ?.querySelectorAll("[data-virtual-key]"),
    ).toHaveLength(1),
  );
});
