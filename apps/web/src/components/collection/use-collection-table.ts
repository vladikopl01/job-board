"use client";

import {
  functionalUpdate,
  makeStateUpdater,
  useTable,
  type ColumnDef,
  type RowData,
  type RowSelectionState,
} from "@tanstack/react-table";
import { useEffect, useReducer, useRef } from "react";
import { z } from "zod";
import { useDirection } from "@/components/ui/direction";
import { dataTableFeatures, type DataTableFeatures } from "@/lib/data-table-features";
import { normalizeColumnFilter, getFilterVariant } from "@/lib/data-table-utils";
import {
  collectionFiltersSchema,
  collectionSortsSchema,
  type CollectionFilterItem,
  type CollectionSort,
} from "./query-schema";

export type CollectionQuery = {
  filters: CollectionFilterItem[];
  sort: CollectionSort[];
  join: "and" | "or";
};
const layoutSchema = z.object({
  columnVisibility: z.record(z.string().max(50), z.boolean()),
  columnOrder: z.array(z.string().max(50)).max(30),
  columnPinning: z.object({ start: z.array(z.string()).max(30), end: z.array(z.string()).max(30) }),
  // Older layouts can contain raw drag widths. TanStack clamps them to each column's limits.
  columnSizing: z.record(z.string().max(50), z.number().nonnegative()),
});
const defaultColumnVisibility = {
  boardId: false,
  firstSeenAt: false,
  createdAt: false,
  country: false,
  region: false,
  department: false,
};

export function useCollectionTable<T extends RowData & { id: string }>({
  data,
  columns,
  query,
  onQueryChange,
  storageKey,
  selectedIds = [],
  onSelectionChange,
}: {
  data: T[];
  columns: ColumnDef<DataTableFeatures, T>[];
  query: CollectionQuery;
  onQueryChange: (query: CollectionQuery) => void;
  storageKey: string;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
}) {
  const dir = useDirection();
  const [restoredLayoutVersion, publishRestoredLayout] = useReducer(
    (version: number) => version + 1,
    0,
  );
  const pending = useRef({ base: query, next: query });
  function currentQuery() {
    if (pending.current.base !== query) pending.current = { base: query, next: query };
    return pending.current.next;
  }
  function commit(change: Partial<CollectionQuery>) {
    pending.current.next = { ...currentQuery(), ...change };
    onQueryChange(pending.current.next);
  }
  const hasSelectionColumn = columns.some((column) => column.id === "select");
  const hasActionsColumn = columns.some((column) => column.id === "actions");
  const table = useTable(
    {
      features: dataTableFeatures,
      data,
      columns,
      getRowId: (row) => row.id,
      manualFiltering: true,
      manualSorting: true,
      manualPagination: true,
      enableGlobalFilter: false,
      maxMultiSortColCount: 5,
      columnResizeMode: "onChange",
      columnResizeDirection: dir,
      defaultColumn: { minSize: 80, maxSize: 800 },
      initialState: {
        columnVisibility: defaultColumnVisibility,
        columnPinning: {
          start: hasSelectionColumn ? ["select"] : [],
          end: hasActionsColumn ? ["actions"] : [],
        },
      },
      state: {
        columnFilters: query.filters,
        sorting: query.sort,
        joinOperator: query.join,
        rowSelection: Object.fromEntries(selectedIds.map((id) => [id, true])),
      },
      onColumnFiltersChange: (updater) => {
        const next = functionalUpdate(updater, currentQuery().filters).map((filter) =>
          normalizeColumnFilter(
            filter,
            getFilterVariant(columns.find((column) => column.id === filter.id)?.meta),
          ),
        );
        const parsed = collectionFiltersSchema.safeParse(next);
        if (parsed.success) commit({ filters: parsed.data });
      },
      onSortingChange: (updater) => {
        const next = collectionSortsSchema.safeParse(
          functionalUpdate(updater, currentQuery().sort),
        );
        if (next.success) commit({ sort: next.data });
      },
      onJoinOperatorChange: (updater) =>
        commit({ join: functionalUpdate(updater, currentQuery().join) }),
      onColumnPinningChange: (updater): void => {
        makeStateUpdater(
          "columnPinning",
          table,
        )((previous) => {
          const pinning = functionalUpdate(updater, previous);
          if (pinning === previous) return pinning;
          // Restored layouts and public pinning controls also keep the fixed columns at the edges.
          const userColumn = (id: string) => id !== "select" && id !== "actions";
          return {
            start: [...(hasSelectionColumn ? ["select"] : []), ...pinning.start.filter(userColumn)],
            end: [...pinning.end.filter(userColumn), ...(hasActionsColumn ? ["actions"] : [])],
          };
        });
      },
      onRowSelectionChange: (updater) => {
        const current: RowSelectionState = Object.fromEntries(selectedIds.map((id) => [id, true]));
        onSelectionChange?.(
          Object.entries(functionalUpdate(updater, current))
            .filter(([, selected]) => selected)
            .map(([id]) => id),
        );
      },
    },
    // Controls subscribe to their own slices without rerendering the collection root.
    () => ({}),
  );
  const {
    store,
    getAllLeafColumns,
    setColumnVisibility,
    setColumnOrder,
    setColumnPinning,
    setColumnSizing,
  } = table;
  const storedKey = `job-board:columns:${storageKey}`;
  useEffect(() => {
    try {
      const value = localStorage.getItem(storedKey);
      const layout = value ? layoutSchema.safeParse(JSON.parse(value)) : null;
      if (layout?.success) {
        const { columnOrder, columnVisibility } = layout.data;
        setColumnVisibility({ ...defaultColumnVisibility, ...columnVisibility });
        setColumnOrder(columnOrder);
        setColumnPinning(layout.data.columnPinning);
        setColumnSizing(layout.data.columnSizing);
        // Publish once so mounted tables fit restored widths even if visibility is unchanged.
        publishRestoredLayout();
      }
    } catch {
      /* A blocked or full browser store leaves the default columns usable. */
    }
    let previous = "";
    const subscription = store.subscribe((state) => {
      if (state.columnResizing.isResizingColumn) return;
      // The drag can extend past the limits. Persist the widths the table actually renders.
      const columnSizing = Object.fromEntries(
        getAllLeafColumns()
          .filter((column) => Object.hasOwn(state.columnSizing, column.id))
          .map((column) => [column.id, column.getSize()]),
      );
      const value = JSON.stringify({
        columnVisibility: state.columnVisibility,
        columnOrder: state.columnOrder,
        columnPinning: state.columnPinning,
        columnSizing,
      });
      if (value === previous) return;
      previous = value;
      try {
        localStorage.setItem(storedKey, value);
      } catch {
        /* Column customization still works for this session. */
      }
    });
    return () => subscription.unsubscribe();
  }, [
    storedKey,
    store,
    getAllLeafColumns,
    setColumnVisibility,
    setColumnOrder,
    setColumnPinning,
    setColumnSizing,
  ]);
  return { ...table, restoredLayoutVersion };
}
