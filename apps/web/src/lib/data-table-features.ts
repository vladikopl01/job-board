import {
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  metaHelper,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
} from "@tanstack/react-table";
import type { ReactNode } from "react";
import type { CollectionQuery } from "@/components/collection/query-schema";

type SelectOption = { value: string; label: string };
export type DataTableColumnMeta = { label: string } & (
  | { variant?: "text" }
  | {
      variant: "select";
      options: SelectOption[];
      renderOption?: (option: SelectOption) => ReactNode;
    }
);

export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  rowSortingFeature,
  columnMeta: metaHelper<DataTableColumnMeta>(),
  tableMeta: metaHelper<{
    query: CollectionQuery;
    onQueryChange: (query: CollectionQuery) => void;
    restoredLayoutVersion: number;
  }>(),
});

export type DataTableFeatures = typeof dataTableFeatures;
