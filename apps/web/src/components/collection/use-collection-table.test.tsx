// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { Subscribe, type ColumnDef } from "@tanstack/react-table";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import Link from "next/link";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { setupCollectionControls } from "../../../test/collection-controls";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { handleCollectionRowClick } from "./row-navigation";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { z } from "zod";
import { collectionFiltersSchema, collectionSortsSchema, joinOperatorSchema } from "./query-schema";
import { CollectionToolbar } from "./collection-toolbar";
import { useCollectionTable, type CollectionQuery } from "./use-collection-table";

const rows = [{ id: "one", title: "Engineer", provider: "ashby" }];

function columnLabels(headers: HTMLElement[]) {
  return headers.map((header) =>
    within(header).getAllByRole("button")[0]?.getAttribute("aria-label"),
  );
}

const columns: ColumnDef<DataTableFeatures, (typeof rows)[number]>[] = [
  {
    id: "title",
    accessorKey: "title",
    enableHiding: false,
    enableColumnFilter: true,
    meta: { label: "Title", variant: "text" },
    header: ({ column }) => <DataTableColumnHeader column={column} label="Title" />,
  },
  {
    id: "provider",
    accessorKey: "provider",
    enableColumnFilter: true,
    meta: {
      label: "Provider",
      variant: "select",
      options: [
        { value: "ashby", label: "Ashby" },
        { value: "lever", label: "Lever" },
        { value: "other", label: "Other provider" },
      ],
    },
    header: ({ column }) => <DataTableColumnHeader column={column} label="Provider" />,
  },
];
function Collection({
  columnDefinitions = columns,
  initialQuery = { filters: [], sort: [], join: "and" },
  onQueryChange,
  onSelect,
}: {
  columnDefinitions?: typeof columns;
  initialQuery?: CollectionQuery;
  onQueryChange?: (query: CollectionQuery) => void;
  onSelect?: (() => void) | undefined;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const table = useCollectionTable({
    data: rows,
    columns: columnDefinitions,
    query,
    onQueryChange: (next) => {
      onQueryChange?.(next);
      setQuery(next);
    },
    selectedIds,
    onSelectionChange: setSelectedIds,
    storageKey: "test",
  });
  return (
    <>
      <CollectionToolbar table={table} actions={<DataTableViewOptions table={table} />} />
      <output aria-label="Collection query">{JSON.stringify(query)}</output>
      <DataTable
        table={table}
        aria-label="Results"
        getRowProps={() => ({ onClick: (event) => handleCollectionRowClick(event, onSelect) })}
      />
    </>
  );
}
function query() {
  return z
    .object({
      filters: collectionFiltersSchema,
      sort: collectionSortsSchema,
      join: joinOperatorSchema,
    })
    .parse(JSON.parse(screen.getByLabelText("Collection query").textContent ?? "{}"));
}

async function columnOptions(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.pointer({
    keys: "[MouseRight]",
    target: within(screen.getByRole("table")).getByRole("button", { name: label }),
  });
  return screen.findByRole("menu", { name: `${label} column options` });
}
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it("opens row whitespace while preserving nested links, controls and menu actions", async () => {
  setupCollectionControls();
  const opened = vi.fn<() => void>();
  const source = vi.fn<() => void>();
  const read = vi.fn<() => void>();
  const archive = vi.fn<() => void>();
  const select = vi.fn<() => void>();
  const definitions = columns.map((column) => ({
    ...column,
    cell:
      column.id === "title"
        ? () => (
            <Link
              href="/boards/one"
              data-row-link
              onClick={(event) => {
                event.preventDefault();
                opened();
              }}
            >
              Engineer
            </Link>
          )
        : () => (
            <>
              <a
                href="https://example.com"
                onClick={(event) => {
                  event.preventDefault();
                  source();
                }}
              >
                Source
              </a>
              <Button onClick={read}>Mark read</Button>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button />}>Actions</DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={archive}>Archive</DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ),
  }));
  const view = render(<Collection columnDefinitions={definitions} />);
  const user = userEvent.setup();
  const row = screen.getByRole("link", { name: "Engineer" }).closest("tr");
  if (!row) throw new Error("Missing result row.");
  const cell = within(row).getAllByRole("cell")[0];
  if (!cell) throw new Error("Missing result cell.");
  await user.click(cell);
  expect(opened).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("link", { name: "Source" }));
  await user.click(screen.getByRole("button", { name: "Mark read" }));
  await user.click(screen.getByRole("button", { name: "Actions" }));
  await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
  expect(source).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledTimes(1);
  expect(archive).toHaveBeenCalledTimes(1);
  expect(opened).toHaveBeenCalledTimes(1);
  view.rerender(<Collection columnDefinitions={definitions} onSelect={select} />);
  await user.click(cell);
  expect(select).toHaveBeenCalledTimes(1);
  expect(opened).toHaveBeenCalledTimes(1);
  await user.keyboard("{Control>}");
  await user.click(cell);
  await user.keyboard("{/Control}");
  expect(select).toHaveBeenCalledTimes(1);
});

it("cycles header sort icons and opens column options from the ellipsis and keyboard", async () => {
  setupCollectionControls();
  render(<Collection />);
  const user = userEvent.setup();
  const title = within(screen.getByRole("table")).getByRole("button", { name: "Title" });
  expect(title.querySelector("[data-sort-direction=none]")).toBeInTheDocument();
  await user.click(title);
  expect(query().sort).toEqual([{ id: "title", desc: false }]);
  expect(localStorage.getItem("job-board:columns:test")).toBeNull();
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(title.closest("th")).toHaveAttribute("aria-sort", "ascending");
  expect(title.querySelector("[data-sort-direction=asc]")).toBeInTheDocument();
  expect(title.querySelector("[data-sort-direction=none]")).not.toBeInTheDocument();
  await user.click(title);
  expect(query().sort).toEqual([{ id: "title", desc: true }]);
  expect(title.querySelector("[data-sort-direction=desc]")).toBeInTheDocument();
  await user.keyboard("{Shift>}");
  await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Provider" }));
  await user.keyboard("{/Shift}");
  expect(query().sort).toEqual([
    { id: "title", desc: true },
    { id: "provider", desc: false },
  ]);
  const options = screen.getByRole("button", { name: "Provider column options" });
  await user.click(options);
  expect(await screen.findByRole("menu", { name: "Provider column options" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Provider column options" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await user.click(screen.getByRole("menuitem", { name: "Remove sort" }));
  expect(query().sort).toEqual([{ id: "title", desc: true }]);
  title.focus();
  await user.keyboard("{Shift>}{F10}{/Shift}");
  await user.click(await screen.findByRole("menuitem", { name: "Sort ascending" }));
  expect(query().sort).toEqual([{ id: "title", desc: false }]);
});

it("drags a header separator and saves the clamped width when released", () => {
  setupCollectionControls();
  const view = render(<Collection />);
  const table = screen.getByRole("table");
  const handle = screen.getByRole("button", { name: "Resize Provider column, 150 pixels" });

  fireEvent.mouseDown(handle, { button: 0, clientX: 300 });
  fireEvent.mouseMove(document, { clientX: 360 });
  expect(handle).toHaveAttribute("data-resizing", "true");
  expect(table.style.getPropertyValue("--column-provider-size")).toBe("210px");
  expect(table.style.getPropertyValue("--column-title-size")).toBe("150px");
  expect(localStorage.getItem("job-board:columns:test")).toBeNull();

  fireEvent.mouseUp(document, { clientX: 1800 });
  expect(handle).not.toHaveAttribute("data-resizing");
  expect(table.style.getPropertyValue("--column-provider-size")).toBe("800px");
  view.unmount();
  render(<Collection />);
  expect(screen.getByRole("button", { name: "Resize Provider column, 800 pixels" })).toBeVisible();
});

it("drags the header label to reorder columns and still sorts with an ordinary click", async () => {
  setupCollectionControls();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const left = this.closest("th")?.dataset.columnId === "provider" ? 150 : 0;
    return new DOMRect(left, 0, 150, 40);
  });
  render(<Collection />);
  const table = screen.getByRole("table");
  const title = within(table).getByRole("button", { name: "Title" });
  const label = within(title).getByText("Title");
  await userEvent.setup().click(title);
  const sorting = query().sort;
  expect(sorting[0]?.id).toBe("title");
  fireEvent.mouseDown(label, { button: 0, clientX: 75, clientY: 20 });
  fireEvent.mouseMove(document, { clientX: 85, clientY: 20 });
  await waitFor(() => expect(label).toHaveClass("opacity-50"));
  fireEvent.mouseMove(document, { clientX: 235, clientY: 20 });
  const provider = within(table).getByRole("columnheader", { name: /^Provider/u });
  await waitFor(() => expect(provider).toHaveAttribute("data-column-drop-target"));
  vi.useFakeTimers();
  try {
    fireEvent.mouseUp(document, { clientX: 235, clientY: 20 });
    // Finish dnd-kit's post-drop click suppression before the next test.
    act(() => vi.runOnlyPendingTimers());
  } finally {
    vi.useRealTimers();
  }
  expect(
    within(table)
      .getAllByRole("columnheader")
      .map((header) => header.dataset.columnId),
  ).toEqual(["provider", "title"]);
  expect(query().sort).toEqual(sorting);
});

it("replaces a pinned column in place and disables replacement when all columns are visible", async () => {
  setupCollectionControls();
  render(
    <Collection
      columnDefinitions={[
        ...columns,
        {
          id: "country",
          accessorKey: "title",
          meta: { label: "Country" },
          header: ({ column }) => <DataTableColumnHeader column={column} label="Country" />,
        },
      ]}
    />,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Provider column options" }));
  const menu = await screen.findByRole("menu", { name: "Provider column options" });
  await user.click(within(menu).getByRole("menuitem", { name: "Pin column" }));
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Provider column options" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(menu).not.toBeInTheDocument();
  });
  const pinnedTrigger = await screen.findByRole("button", { name: "Provider column options" });
  expect(pinnedTrigger.closest("th")).toHaveAttribute("data-pinned", "start");
  await user.click(pinnedTrigger);
  (await screen.findByRole("menuitem", { name: "Change column" })).focus();
  await user.keyboard("{ArrowRight}");
  await user.click(await screen.findByRole("menuitem", { name: "Country" }));
  const table = screen.getByRole("table");
  const [country, title] = within(table).getAllByRole("columnheader");
  expect(country).toHaveTextContent("Country");
  expect(country).toHaveAttribute("data-pinned", "start");
  expect(title).toHaveTextContent("Title");
  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  await user.click(screen.getByRole("checkbox", { name: "Provider" }));
  await user.keyboard("{Escape}");
  await columnOptions(user, "Country");
  expect(screen.getByRole("menuitem", { name: "Change column" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

it("inserts beside pinned columns, fits the available width and resets column customization", async () => {
  setupCollectionControls();
  render(
    <>
      {/* JSDOM needs the submenu padding to calculate the first item's alignment. */}
      <style>{'[aria-label="Insert column after"] {padding: 4px; border: 0}'}</style>
      <Collection
        columnDefinitions={[
          ...columns,
          {
            id: "createdAt",
            accessorKey: "title",
            meta: { label: "Added" },
            header: ({ column }) => <DataTableColumnHeader column={column} label="Added" />,
          },
        ]}
      />
    </>,
  );
  const user = userEvent.setup();
  await columnOptions(user, "Provider");
  await user.click(screen.getByRole("menuitem", { name: "Pin column" }));
  const header = within(screen.getByRole("table"))
    .getByRole("button", { name: "Provider" })
    .closest("th");
  expect(header).toHaveAttribute("data-pinned", "start");
  expect(header?.querySelector("[data-column-pin]")).toBeInTheDocument();
  expect(header).toHaveClass("after:end-0");
  await columnOptions(user, "Provider");
  const insertAfter = screen.getByRole("menuitem", { name: "Insert after" });
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(800);
  vi.spyOn(insertAfter, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 160, 192, 28));
  insertAfter.focus();
  await user.keyboard("{ArrowRight}");
  const firstOption = await screen.findByRole("menuitem", { name: "Added" });
  expect(firstOption.closest('[role="menu"]')).toHaveStyle({ left: "296px", top: "156px" });
  await waitFor(() => expect(firstOption).toHaveFocus());
  await user.keyboard("{Enter}");
  const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
  expect(columnLabels(headers)).toEqual(["Provider", "Added", "Title"]);
  expect(headers[1]).toHaveAttribute("data-pinned", "start");
  expect(headers[1]).toHaveClass("after:end-0");
  expect(headers[0]).not.toHaveClass("after:end-0");
  const viewport = screen.getByRole("table").closest("[data-slot=table-container]");
  if (!viewport) throw new Error("Missing table scroller.");
  Object.defineProperty(viewport, "clientWidth", { configurable: true, value: 600 });
  await columnOptions(user, "Provider");
  await user.click(screen.getByRole("menuitem", { name: "Fit table to window" }));
  for (const label of ["Provider", "Added", "Title"])
    expect(
      screen.getByRole("button", { name: `Resize ${label} column, 200 pixels` }),
    ).toBeInTheDocument();
  Object.defineProperty(viewport, "clientWidth", { configurable: true, value: 120 });
  await columnOptions(user, "Provider");
  await user.click(screen.getByRole("menuitem", { name: "Fit table to window" }));
  expect(
    screen.getByRole("button", { name: "Resize Title column, 80 pixels" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  await user.click(screen.getByRole("button", { name: "Unpin all columns" }));
  expect(screen.getByRole("button", { name: "Unpin all columns" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Reset columns" }));
  await user.keyboard("{Escape}");
  expect(columnLabels(within(screen.getByRole("table")).getAllByRole("columnheader"))).toEqual([
    "Title",
    "Provider",
  ]);
  expect(
    screen.getByRole("button", { name: "Resize Title column, 80 pixels" }),
  ).toBeInTheDocument();
});

it("searches column checkboxes and changes visibility with the keyboard", async () => {
  setupCollectionControls();
  render(<Collection />);
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: "Customize columns" });
  await user.click(trigger);
  expect(screen.getByRole("checkbox", { name: "Title" })).toHaveAttribute("aria-disabled", "true");
  await user.type(screen.getByRole("textbox", { name: "Search columns" }), "Provider");
  expect(screen.queryByRole("checkbox", { name: "Title" })).not.toBeInTheDocument();
  await user.tab();
  expect(screen.getByRole("checkbox", { name: "Provider" })).toHaveFocus();
  await user.keyboard(" ");
  expect(screen.getByRole("checkbox", { name: "Provider" })).not.toBeChecked();
  expect(screen.queryByRole("columnheader", { name: /^Provider/u })).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("chooses fields before adding rules, supports condition state, and clears filters and sorts together", async () => {
  setupCollectionControls();
  render(<Collection />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Filter" }));
  const addFilter = screen.getByRole("button", { name: "Add filter" });
  expect(addFilter).toHaveClass("bg-primary");
  await user.click(addFilter);
  expect(query().filters).toEqual([]);
  const search = screen.getByRole("combobox", { name: "Search filter fields" });
  expect(search).toHaveFocus();
  const picker = search.closest<HTMLElement>('[data-slot="combobox-content"]');
  if (!picker) throw new Error("Missing filter picker.");
  const empty = within(picker).getByRole("status");
  expect(empty).not.toHaveAttribute("data-empty");
  expect(empty).not.toHaveClass("py-6");
  await user.type(search, "unmatched");
  expect(empty).toHaveAttribute("data-empty");
  expect(screen.getByText("No fields found.")).toBeVisible();
  expect(search).not.toHaveAttribute("aria-activedescendant");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(addFilter).toHaveFocus());
  await user.keyboard("{Enter}");
  const reopenedSearch = screen.getByRole("combobox", { name: "Search filter fields" });
  expect(reopenedSearch).toHaveValue("");
  await user.type(reopenedSearch, "Title");
  expect(screen.queryByRole("option", { name: "Provider" })).not.toBeInTheDocument();
  expect(reopenedSearch).toHaveAttribute(
    "aria-activedescendant",
    screen.getByRole("option", { name: "Title" }).id,
  );
  await user.keyboard("{Enter}");
  const titleValue = screen.getByRole("textbox", { name: "Title filter value" });
  await user.type(titleValue, "platform");
  await user.click(screen.getByRole("button", { name: "Disable Title filter" }));
  expect(query().filters[0]).toMatchObject({ value: "platform", disabled: true });
  expect(titleValue.closest("li")).toHaveAttribute("data-disabled");
  expect(titleValue).toBeDisabled();
  expect(screen.getByRole("button", { name: "Filter field" })).toBeDisabled();
  expect(screen.getByRole("combobox", { name: "Title filter operator" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Remove Title filter" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Reorder Title filter" })).toBeEnabled();
  const enableTitleFilter = screen.getByRole("button", { name: "Enable Title filter" });
  expect(enableTitleFilter).toBeEnabled();
  await user.click(enableTitleFilter);
  expect(titleValue).toBeEnabled();
  expect(titleValue).toHaveValue("platform");
  expect(screen.getByRole("button", { name: "Reset filters" })).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Add filter" }));
  await user.click(await screen.findByRole("option", { name: "Provider" }));
  await user.click(screen.getByRole("button", { name: "Provider filter value" }));
  await user.click(await screen.findByRole("option", { name: "Lever" }));
  await user.click(screen.getByRole("combobox", { name: "Select join operator" }));
  await user.click(await screen.findByRole("option", { name: "or" }));
  expect(query()).toMatchObject({
    join: "or",
    filters: [
      { id: "title", value: "platform", disabled: false },
      { id: "provider", value: "lever" },
    ],
  });
  await user.click(screen.getByRole("button", { name: "Disable Title filter" }));
  expect(screen.queryByRole("combobox", { name: "Select join operator" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Enable Title filter" }));
  expect(screen.getByRole("combobox", { name: "Select join operator" })).toHaveTextContent("or");
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Sort" }));
  const addSort = screen.getByRole("button", { name: "Add sort" });
  expect(addSort).toHaveClass("bg-primary");
  await user.click(addSort);
  expect(query().sort).toEqual([]);
  await user.type(screen.getByRole("combobox", { name: "Search sort fields" }), "Title");
  await user.click(screen.getByRole("option", { name: "Title" }));
  expect(screen.getByRole("button", { name: "Reset sort" })).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Add sort" }));
  expect(screen.queryByRole("option", { name: "Title" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("option", { name: "Provider" }));
  await user.click(screen.getByRole("combobox", { name: "Provider sort direction" }));
  await user.click(await screen.findByRole("option", { name: "Desc" }));
  // JSDOM has no layout; the actual keyboard sensor needs distinct row rectangles.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const row = this.closest("li");
    const index = row?.parentElement ? Array.from(row.parentElement.children).indexOf(row) : 0;
    return new DOMRect(
      0,
      row ? index * 48 : parseFloat(this.style.top) || 0,
      500,
      this.tagName === "UL" ? 400 : 40,
    );
  });
  screen.getByRole("button", { name: "Reorder Provider sort" }).focus();
  await user.keyboard(" ");
  await user.keyboard("{ArrowUp}");
  await screen.findByText(/Sortable item "Provider sort".*position 1 of 2/u);
  await user.keyboard(" ");
  await waitFor(() => expect(query().sort[0]?.id).toBe("provider"));
  expect(query().sort).toEqual([
    { id: "provider", desc: true },
    { id: "title", desc: false },
  ]);
  const reorder = screen.getByRole("button", { name: "Reorder Title sort" });
  reorder.focus();
  await user.keyboard(" ");
  await waitFor(() => expect(reorder).toHaveAttribute("data-dragging"));
  await user.keyboard("{Escape}");
  expect(reorder).not.toHaveAttribute("data-dragging");
  expect(screen.getByRole("button", { name: "Reset sort" })).toBeVisible();
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(query()).toEqual({ filters: [], sort: [], join: "and" });
});

it.each(["Reset filters", "Clear"])("applies %s in one query update", async (action) => {
  setupCollectionControls();
  const onQueryChange = vi.fn<(query: CollectionQuery) => void>();
  const sort = [{ id: "provider", desc: true }];
  const initialQuery: CollectionQuery = {
    filters: [
      { id: "title", variant: "text", filterId: "first", operator: "iLike", value: "Senior" },
      { id: "title", variant: "text", filterId: "second", operator: "iLike", value: "Staff" },
    ],
    join: "or",
    sort,
  };
  render(<Collection initialQuery={initialQuery} onQueryChange={onQueryChange} />);
  const user = userEvent.setup();
  if (action === "Reset filters")
    await user.click(screen.getByRole("button", { name: "Filter 2" }));
  await user.click(screen.getByRole("button", { name: action }));
  expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({
    filters: [],
    join: "and",
    sort: action === "Clear" ? [] : sort,
  });
});

it("keeps repeated filters independent when editing a draft and removing a paused rule", async () => {
  setupCollectionControls();
  render(<Collection />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Filter" }));
  async function addTitle() {
    await user.click(screen.getByRole("button", { name: "Add filter" }));
    await user.click(screen.getByRole("option", { name: "Title" }));
  }
  await addTitle();
  const [draft] = query().filters;
  expect(draft).toMatchObject({ id: "title", operator: "iLike", value: "" });
  await user.click(screen.getByRole("button", { name: "Disable Title filter" }));
  await addTitle();
  const second = screen.getAllByRole("textbox", { name: "Title filter value" })[1];
  if (!second) throw new Error("Missing second title filter.");
  await user.type(second, "Staff");
  const [firstRule, secondRule] = query().filters;
  expect(firstRule).toEqual({ ...draft, disabled: true });
  expect(secondRule).toMatchObject({ id: "title", value: "Staff" });
  expect(secondRule?.filterId).not.toBe(draft?.filterId);
  const paused = screen.getByRole("button", { name: "Enable Title filter" }).closest("li");
  if (!paused) throw new Error("Missing paused filter.");
  await user.click(within(paused).getByRole("button", { name: "Remove Title filter" }));
  expect(query().filters).toEqual([secondRule]);
  expect(screen.getByRole("button", { name: "Add filter" })).toHaveFocus();
});

it("toggles Filter and Sort with shortcuts while leaving editable fields alone", async () => {
  setupCollectionControls();
  render(<Collection />);
  const user = userEvent.setup();
  const filter = screen.getByRole("button", { name: "Filter" });
  const sort = screen.getByRole("button", { name: "Sort" });
  const filterKeys = "{Control>}{Shift>}f{/Shift}{/Control}";
  const sortKeys = "{Meta>}{Shift>}s{/Shift}{/Meta}";
  await user.keyboard(filterKeys);
  expect(filter).toHaveAttribute("aria-expanded", "true");
  await user.click(screen.getByRole("button", { name: "Add filter" }));
  const search = screen.getByRole("combobox", { name: "Search filter fields" });
  await user.type(search, "Title");
  expect(fireEvent.keyDown(search, { ctrlKey: true, shiftKey: true, key: "F" })).toBe(true);
  expect(fireEvent.keyDown(search, { metaKey: true, shiftKey: true, key: "S" })).toBe(true);
  expect(search).toHaveFocus();
  expect(search).toHaveValue("Title");
  expect(sort).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("{Escape}");
  await user.keyboard(filterKeys);
  expect(filter).toHaveAttribute("aria-expanded", "false");
  await user.keyboard(sortKeys);
  expect(sort).toHaveAttribute("aria-expanded", "true");
  await user.keyboard(sortKeys);
  expect(sort).toHaveAttribute("aria-expanded", "false");
});

it("exposes text filter edits and reset through the UI SDK", async () => {
  setupCollectionControls();
  const agent = createAgent();
  render(
    <Collection
      initialQuery={{
        filters: [
          { id: "title", variant: "text", filterId: "draft", operator: "iLike", value: "" },
        ],
        sort: [],
        join: "and",
      }}
    />,
  );
  await userEvent.setup().click(screen.getByRole("button", { name: "Filter 1" }));
  const controls = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  for (const control of controls) expect(control.label).toBeTruthy();
  expect(controls.map((control) => control.label)).toEqual(
    expect.arrayContaining(["Title filter value", "Reset filters"]),
  );
  const result = await agent.act({
    steps: [{ ref: "Title filter value", action: "setValue", args: ["Engineer"] }],
  });
  expect(result).toMatchObject({ ok: true });
  expect(query().filters[0]?.value).toBe("Engineer");
  const reset = await agent.act({ steps: [{ ref: "Reset filters", action: "press" }] });
  expect(reset).toMatchObject({ ok: true });
  expect(query().filters).toEqual([]);
});

it("shows the labels of all selected filter options", async () => {
  setupCollectionControls();
  render(<Collection />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Filter" }));
  await user.click(screen.getByRole("button", { name: "Add filter" }));
  await user.click(await screen.findByRole("option", { name: "Provider" }));
  await user.click(screen.getByRole("combobox", { name: "Provider filter operator" }));
  await user.click(await screen.findByRole("option", { name: /is any of/iu }));
  const trigger = screen.getByRole("button", { name: "Provider filter values" });
  await user.click(trigger);
  const options = ["Ashby", "Lever", "Other provider"];
  for (const label of options) await user.click(await screen.findByRole("option", { name: label }));
  await user.keyboard("{Escape}");
  for (const label of options) expect(within(trigger).getByText(label)).toBeVisible();
});

it("preserves the rule identity and adapts its value when changing operators and fields", async () => {
  setupCollectionControls();
  render(
    <Collection
      initialQuery={{
        filters: [
          {
            filterId: "source",
            id: "provider",
            variant: "select",
            operator: "notInArray",
            value: ["lever", "ashby"],
          },
        ],
        sort: [],
        join: "and",
      }}
    />,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Filter 1" }));
  const operator = screen.getByRole("combobox", { name: "Provider filter operator" });
  await user.click(operator);
  await user.click(screen.getByRole("option", { name: /^is not$/iu }));
  expect(query().filters[0]).toMatchObject({ filterId: "source", operator: "ne", value: "lever" });
  await user.click(operator);
  await user.click(screen.getByRole("option", { name: /^is empty$/iu }));
  expect(query().filters[0]).toMatchObject({ filterId: "source", operator: "isEmpty", value: "" });
  await user.click(screen.getByRole("button", { name: "Filter field" }));
  await user.click(screen.getByRole("option", { name: "Title" }));
  expect(query().filters).toEqual([
    { filterId: "source", id: "title", variant: "text", operator: "iLike", value: "" },
  ]);
  expect(screen.getByRole("textbox", { name: "Title filter value" })).toHaveValue("");
});

it("keeps column visibility, width, order and pinning after remounting", async () => {
  setupCollectionControls();
  const view = render(<Collection />);
  const user = userEvent.setup();
  screen.getByRole("button", { name: "Resize Provider column, 150 pixels" }).focus();
  await user.keyboard("{ArrowRight}");
  await user.pointer({
    keys: "[MouseRight]",
    target: within(screen.getByRole("table")).getByRole("button", { name: "Provider" }),
  });
  await user.click(await screen.findByRole("menuitem", { name: "Move left" }));
  within(screen.getByRole("table")).getByRole("button", { name: "Provider" }).focus();
  await user.keyboard("{Shift>}{F10}{/Shift}");
  await user.click(await screen.findByRole("menuitem", { name: "Pin column" }));
  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  await user.click(await screen.findByRole("checkbox", { name: "Provider" }));
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("columnheader", { name: /^Provider/u })).not.toBeInTheDocument(),
  );
  const saved = JSON.parse(localStorage.getItem("job-board:columns:test") ?? "{}");
  expect(saved).toMatchObject({
    columnVisibility: { provider: false },
    columnSizing: { provider: 166 },
    columnOrder: ["provider", "title"],
    columnPinning: { start: ["provider"] },
  });
  view.unmount();
  render(<Collection />);
  expect(screen.queryByRole("columnheader", { name: /^Provider/u })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  await user.click(await screen.findByRole("checkbox", { name: "Provider" }));
  await user.keyboard("{Escape}");
  const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
  expect(headers[0]).toHaveTextContent("Provider");
});

it("keeps the selection column ahead of restored and newly pinned columns", async () => {
  setupCollectionControls();
  localStorage.setItem(
    "job-board:columns:test",
    JSON.stringify({
      columnVisibility: {},
      columnOrder: ["title", "select", "provider"],
      columnPinning: { start: ["provider"], end: [] },
      columnSizing: {},
    }),
  );
  render(
    <Collection
      columnDefinitions={[
        {
          id: "select",
          header: "Select",
          size: 32,
          minSize: 32,
          maxSize: 32,
          enablePinning: false,
          enableResizing: false,
        },
        ...columns,
      ]}
    />,
  );
  const table = screen.getByRole("table", { name: "Results" });
  function expectColumnOrder(ids: string[]) {
    for (const role of ["columnheader", "cell"] as const) {
      expect(
        within(table)
          .getAllByRole(role)
          .map((cell) => cell.dataset.columnId),
      ).toEqual(ids);
    }
  }
  expectColumnOrder(["select", "provider", "title"]);
  expect(table.style.getPropertyValue("--column-select-offset")).toBe("0px");
  expect(table.style.getPropertyValue("--column-provider-offset")).toBe("32px");

  const user = userEvent.setup();
  const providerMenu = await columnOptions(user, "Provider");
  expect(within(providerMenu).getByRole("menuitem", { name: "Move left" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await user.keyboard("{Escape}");
  const titleMenu = await columnOptions(user, "Title");
  await user.click(within(titleMenu).getByRole("menuitem", { name: "Pin column" }));
  expectColumnOrder(["select", "provider", "title"]);
  expect(table.style.getPropertyValue("--column-title-offset")).toBe("182px");

  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  const unpin = screen.getByRole("button", { name: "Unpin all columns" });
  await user.click(unpin);
  expectColumnOrder(["select", "title", "provider"]);
  expect(unpin).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Reset columns" }));
  expectColumnOrder(["select", "title", "provider"]);
  expect(within(table).getByRole("columnheader", { name: "Select" })).toHaveAttribute(
    "data-pinned",
    "start",
  );
});

it("restores legacy column widths within their limits and keeps new optional columns hidden", async () => {
  setupCollectionControls();
  localStorage.setItem(
    "job-board:columns:test",
    JSON.stringify({
      columnVisibility: { provider: false },
      columnOrder: ["title", "provider"],
      columnPinning: { start: [], end: [] },
      columnSizing: { title: 0 },
    }),
  );
  render(
    <Collection
      columnDefinitions={[
        ...columns,
        { id: "country", accessorKey: "title", meta: { label: "Country" }, header: "Country" },
      ]}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Resize Title column, 80 pixels" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: /^Provider/u })).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: "Country" })).not.toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  const country = screen.getByRole("checkbox", { name: "Country" });
  expect(country).not.toBeChecked();
  await user.click(country);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("columnheader", { name: "Country" })).toBeInTheDocument();
});

it("fits restored columns to viewport changes and visibility while retaining fixed controls and minimum widths", async () => {
  setupCollectionControls();
  let width = 800;
  const observers = new Set<Observer>();
  class Observer implements ResizeObserver {
    readonly elements = new Set<Element>();
    readonly callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      observers.add(this);
    }
    observe(element: Element) {
      this.elements.add(element);
    }
    unobserve(element: Element) {
      this.elements.delete(element);
    }
    disconnect() {
      observers.delete(this);
    }
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.dataset.slot === "table-container" ? width : 0;
  });
  const resize = (next: number) => {
    width = next;
    act(() => {
      for (const observer of Array.from(observers)) {
        if (
          [...observer.elements].some(
            (element) => element.getAttribute("data-slot") === "table-container",
          )
        )
          observer.callback([], observer);
      }
    });
  };
  const definitions: typeof columns = [
    {
      id: "select",
      header: "Select",
      size: 32,
      minSize: 32,
      maxSize: 32,
      enableResizing: false,
      cell: ({ row }) => (
        <Subscribe source={row.table.atoms.rowSelection} selector={(state) => state[row.id]}>
          {(selected) => (
            <Checkbox
              aria-label="Select row"
              checked={selected === true}
              onCheckedChange={(checked) => row.toggleSelected(checked)}
            />
          )}
        </Subscribe>
      ),
    },
    ...columns,
    { id: "actions", header: "Actions", size: 80, minSize: 80, maxSize: 80, enableResizing: false },
  ];
  localStorage.setItem(
    "job-board:columns:test",
    JSON.stringify({
      columnVisibility: {},
      columnOrder: [],
      columnPinning: { start: ["provider"], end: [] },
      columnSizing: { title: 400, provider: 200 },
    }),
  );
  const view = render(<Collection columnDefinitions={definitions} />);
  const table = screen.getByRole("table");
  expect(table.style.width).toBe("800px");
  expect(
    screen.getByRole("button", { name: "Resize Title column, 459 pixels" }),
  ).toBeInTheDocument();
  expect(table.style.getPropertyValue("--column-select-size")).toBe("32px");
  expect(table.style.getPropertyValue("--column-actions-size")).toBe("80px");
  const title = screen.getByRole("button", { name: "Title" });
  const provider = screen.getByRole("button", { name: "Provider" });
  expect(provider.closest("th")).toHaveAttribute("data-pinned", "start");
  const user = userEvent.setup();
  screen.getByRole("button", { name: "Resize Title column, 459 pixels" }).focus();
  await user.keyboard("{ArrowRight}");
  expect(table.style.width).toBe("816px");
  const checkbox = within(table).getByRole("checkbox", { name: "Select row" });
  await user.click(checkbox);
  expect(checkbox).toBeChecked();
  expect(table.style.width).toBe("816px");
  screen.getByRole("button", { name: "Resize Title column, 475 pixels" }).focus();
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  await user.click(checkbox);
  expect(checkbox).not.toBeChecked();
  expect(table.style.width).toBe("784px");
  resize(800);
  expect(table.style.width).toBe("784px");
  resize(1000);
  expect(table.style.width).toBe("1000px");
  expect(title).toBeInTheDocument();
  expect(provider).toBeInTheDocument();
  resize(180);
  expect(table.style.width).toBe("272px");
  resize(800);
  await user.click(screen.getByRole("button", { name: "Customize columns" }));
  await user.click(screen.getByRole("checkbox", { name: "Provider" }));
  await user.keyboard("{Escape}");
  expect(table.style.width).toBe("800px");
  expect(
    screen.getByRole("button", { name: "Resize Title column, 688 pixels" }),
  ).toBeInTheDocument();
  view.unmount();
  render(<Collection columnDefinitions={definitions} />);
  expect(screen.getByRole("table").style.width).toBe("800px");
  expect(screen.queryByRole("columnheader", { name: /^Provider/u })).not.toBeInTheDocument();
});

it("restores valid layouts with more than five pinned columns", async () => {
  setupCollectionControls();
  const additionalColumns = Array.from({ length: 6 }, (_, index) => {
    const label = `Property ${index + 1}`;
    return {
      id: label,
      accessorFn: (row) => row.title,
      meta: { label },
      header: ({ column }) => <DataTableColumnHeader column={column} label={label} />,
    } satisfies (typeof columns)[number];
  });
  const columnDefinitions = [...columns, ...additionalColumns];
  const view = render(<Collection columnDefinitions={columnDefinitions} />);
  const user = userEvent.setup();
  for (const column of additionalColumns) {
    await user.pointer({
      keys: "[MouseRight]",
      target: within(screen.getByRole("table")).getByRole("button", { name: column.id }),
    });
    await user.click(await screen.findByRole("menuitem", { name: "Pin column" }));
  }
  screen.getByRole("button", { name: "Resize Provider column, 150 pixels" }).focus();
  await user.keyboard("{ArrowRight}");
  view.unmount();
  render(<Collection columnDefinitions={columnDefinitions} />);
  const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
  expect(columnLabels(headers.slice(0, 6))).toEqual(additionalColumns.map((column) => column.id));
  expect(
    screen.getByRole("button", { name: "Resize Provider column, 166 pixels" }),
  ).toBeInTheDocument();
});
