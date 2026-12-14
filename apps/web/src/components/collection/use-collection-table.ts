"use client";

import {
  functionalUpdate,
  makeStateUpdater,
  useTable,
  type ColumnDef,
  type RowData,
  type RowSelectionState,
} from "@tanstack/react-table";
import { useEffect, useReducer } from "react";
import { z } from "zod";
import { useDirection } from "@/components/ui/direction";
import { dataTableFeatures, type DataTableFeatures } from "@/lib/data-table-features";
import { MAX_COLLECTION_SORTS, type CollectionQuery } from "./query-schema";

export type { CollectionQuery } from "./query-schema";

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
  const rowSelection: RowSelectionState = Object.fromEntries(selectedIds.map((id) => [id, true]));
  const hasSelectionColumn = columns.some((column) => column.id === "select");
  const hasActionsColumn = columns.some((column) => column.id === "actions");
  const table = useTable(
    {
      features: dataTableFeatures,
      data,
      columns,
      meta: { query, onQueryChange, restoredLayoutVersion },
      getRowId: (row) => row.id,
      manualFiltering: true,
      manualSorting: true,
      maxMultiSortColCount: MAX_COLLECTION_SORTS,
      columnResizeMode: "onChange",
      columnResizeDirection: dir,
      defaultColumn: { minSize: 80, maxSize: 800, enableColumnFilter: false },
      initialState: {
        columnVisibility: defaultColumnVisibility,
        columnPinning: {
          start: hasSelectionColumn ? ["select"] : [],
          end: hasActionsColumn ? ["actions"] : [],
        },
      },
      state: { sorting: query.sort, rowSelection },
      onSortingChange: (updater) => {
        const sort = functionalUpdate(updater, query.sort);
        if (sort !== query.sort) onQueryChange({ ...query, sort });
      },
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
        onSelectionChange?.(
          Object.entries(functionalUpdate(updater, rowSelection))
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
    let previous = store.get();
    const subscription = store.subscribe((state) => {
      if (state.columnResizing.isResizingColumn) return;
      if (
        state.columnVisibility === previous.columnVisibility &&
        state.columnOrder === previous.columnOrder &&
        state.columnPinning === previous.columnPinning &&
        state.columnSizing === previous.columnSizing
      )
        return;
      previous = state;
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
  return table;
}
