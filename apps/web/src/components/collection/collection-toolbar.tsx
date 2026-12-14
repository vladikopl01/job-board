"use client";

import type { ReactTable, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { DataTableFilterMenu } from "@/components/data-table/data-table-filter-menu";
import { DataTableSortMenu } from "@/components/data-table/data-table-sort-menu";
import { Button } from "@/components/ui/button";
import type { DataTableFeatures } from "@/lib/data-table-features";

export function CollectionToolbar<T extends RowData>({
  table,
  children,
  actions,
  filterTriggerId,
}: {
  table: ReactTable<DataTableFeatures, T, unknown>;
  children?: ReactNode;
  actions?: ReactNode;
  filterTriggerId?: string;
}) {
  const { meta } = table.options;
  if (!meta) throw new Error("CollectionToolbar requires a collection table.");
  const { query, onQueryChange } = meta;
  const columns = table.getAllColumns();
  const filterFields = columns
    .filter((column) => column.getCanFilter())
    .map((column) => ({
      id: column.id,
      ...(column.columnDef.meta ?? { label: column.id }),
    }));
  const sortFields = columns
    .filter((column) => column.getCanSort())
    .map((column) => ({
      id: column.id,
      label: column.columnDef.meta?.label ?? column.id,
    }));

  return (
    <div data-collection-toolbar className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="flex min-w-0 flex-auto flex-wrap items-center gap-2">
        {children}
        <DataTableFilterMenu
          fields={filterFields}
          triggerId={filterTriggerId}
          filters={query.filters}
          join={query.join}
          onChange={(filters, join) => onQueryChange({ ...query, filters, join })}
        />
        <DataTableSortMenu fields={sortFields} sorting={query.sort} onChange={table.setSorting} />
        {query.filters.length > 0 || query.sort.length > 0 ? (
          <Button
            variant="ghost"
            onClick={() => onQueryChange({ filters: [], sort: [], join: "and" })}
          >
            Clear
          </Button>
        ) : null}
      </div>
      {actions ? (
        <div className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
