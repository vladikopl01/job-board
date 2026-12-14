"use client";

import { type ReactTable, type RowData, Subscribe } from "@tanstack/react-table";
import * as React from "react";

import type { DataTableFeatures } from "@/lib/data-table-features";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { InputGroupInput } from "@/components/ui/input-group";
import { SearchField } from "@/components/ui/search-field";
import { Separator } from "@/components/ui/separator";
import { useDirection } from "@/components/ui/direction";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Columns3Icon, PinOffIcon, RotateCcwIcon } from "lucide-react";

export function DataTableViewOptions<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
}) {
  const dir = useDirection();
  const id = React.useId();
  const [search, setSearch] = React.useState("");
  const columns = table.getAllColumns().filter((column) => column.accessorFn !== undefined);
  const term = search.trim().toLowerCase();
  const matchingColumns = columns.filter((column) =>
    (column.columnDef.meta?.label ?? column.id).toLowerCase().includes(term),
  );

  return (
    <Subscribe
      source={table.store}
      selector={({ columnVisibility, columnPinning }) => ({ columnVisibility, columnPinning })}
    >
      {({ columnVisibility, columnPinning }) => (
        <Popover
          onOpenChange={(open) => {
            if (!open) setSearch("");
          }}
        >
          <PopoverTrigger render={<Button aria-label="Customize columns" variant="outline" />}>
            <Columns3Icon aria-hidden="true" data-icon="inline-start" />
            Columns
          </PopoverTrigger>
          <PopoverContent
            aria-label="Columns"
            dir={dir}
            align="end"
            variant="compact"
            className="max-h-(--available-height) w-60 min-w-0 max-w-(--available-width) gap-2"
          >
            <Field variant="menu-search" className="shrink-0">
              <FieldLabel htmlFor={`${id}-search`} className="sr-only">
                Search columns
              </FieldLabel>
              <SearchField>
                <InputGroupInput
                  id={`${id}-search`}
                  placeholder="Search columns…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </SearchField>
            </Field>
            <div className="min-h-0 max-h-72 min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain">
              <FieldSet className="gap-0">
                <FieldLegend className="sr-only">Visible columns</FieldLegend>
                <FieldGroup className="gap-0.5">
                  {matchingColumns.map((column) => (
                    <Field
                      key={column.id}
                      orientation="horizontal"
                      variant="menu-option"
                      disabled={!column.getCanHide()}
                    >
                      <FieldLabel htmlFor={`${id}-${column.id}`} className="min-w-0 flex-1">
                        <span className="truncate">
                          {column.columnDef.meta?.label ?? column.id}
                        </span>
                      </FieldLabel>
                      <Checkbox
                        id={`${id}-${column.id}`}
                        checked={columnVisibility[column.id] !== false}
                        disabled={!column.getCanHide()}
                        className="shrink-0"
                        onCheckedChange={(checked) => column.toggleVisibility(checked)}
                      />
                    </Field>
                  ))}
                </FieldGroup>
                {matchingColumns.length === 0 ? (
                  <output className="p-2">No columns found.</output>
                ) : null}
              </FieldSet>
            </div>
            <Separator />
            <div className="flex shrink-0 flex-col gap-0.5 p-1">
              <Button
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  table.resetColumnVisibility();
                  table.resetColumnOrder();
                  table.resetColumnPinning();
                  table.resetColumnSizing();
                }}
              >
                <RotateCcwIcon aria-hidden="true" data-icon="inline-start" />
                Reset columns
              </Button>
              <Button
                variant="ghost"
                className="justify-start"
                disabled={
                  !(
                    columnPinning.start.some((id) => id !== "select") ||
                    columnPinning.end.some((id) => id !== "actions")
                  )
                }
                onClick={() => table.setColumnPinning({ start: [], end: [] })}
              >
                <PinOffIcon aria-hidden="true" data-icon="inline-start" />
                Unpin all columns
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </Subscribe>
  );
}
