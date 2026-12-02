"use client";

import {
  type Cell,
  type Column,
  type ColumnPinningPosition,
  FlexRender,
  type Header,
  type ReactTable,
  type Row,
  type RowData,
  Subscribe,
  type TableState,
} from "@tanstack/react-table";
import { cn } from "cn";
import * as React from "react";
import { useMergedRefs } from "@base-ui/utils/useMergedRefs";
import { useDroppable } from "@dnd-kit/core";

import type { DataTableFeatures } from "@/lib/data-table-features";
import { useCollectionVirtualizer } from "@/components/collection/use-collection-virtualizer";

import {
  getAriaSort,
  getColumnPinningStyle,
  getColumnSizingStyle,
  getVisibleSelectedRows,
} from "@/lib/data-table-utils";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { fitColumnsToWidth } from "./data-table-column-layout";
import { DataTableColumnDrag } from "./data-table-column-drag";
import { useDirection } from "@/components/ui/direction";
import { TableColumnResizeHandle } from "@/components/ui/table-column-controls";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type DataTableInstance<TData extends RowData> = ReactTable<DataTableFeatures, TData, unknown> & {
  restoredLayoutVersion?: number;
};

interface DataTableProps<TData extends RowData> extends React.ComponentProps<"div"> {
  table: DataTableInstance<TData>;
  actionBar?: React.ReactNode;
  stickyHeader?: boolean;
  pagination?: React.ReactNode;
  getRowProps?: ((row: TData) => React.ComponentProps<"tr">) | undefined;
  activeRowId?: string | null | undefined;
}

export function DataTable<TData extends RowData>({
  table,
  actionBar,
  stickyHeader = false,
  pagination,
  getRowProps,
  activeRowId,
  children,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: DataTableProps<TData>) {
  const dir = useDirection();

  return (
    <div
      data-slot="data-table"
      dir={dir}
      className={cn("flex w-full flex-col gap-2.5 overflow-auto", className)}
      {...props}
    >
      {children}
      <DataTableColumnDrag table={table}>
        <div
          className={cn(
            "isolate rounded-md border",
            stickyHeader
              ? "min-h-0 scroll-pt-10 overflow-auto [&:has(thead>tr:nth-child(2))]:scroll-pt-20 [&:has(thead>tr:nth-child(3))]:scroll-pt-30 [&>[data-slot=table-container]]:overflow-visible"
              : "overflow-hidden",
          )}
        >
          <DataTableLayout table={table} aria-label={ariaLabel} aria-labelledby={ariaLabelledBy}>
            <DataTableHeader table={table} stickyHeader={stickyHeader} />
            <DataTableBody table={table} getRowProps={getRowProps} activeRowId={activeRowId} />
          </DataTableLayout>
        </div>
      </DataTableColumnDrag>
      <div className="flex flex-col gap-2.5">
        {pagination === undefined ? <DataTablePagination table={table} /> : pagination}
        {actionBar ? <DataTableActionBar table={table} actionBar={actionBar} /> : null}
      </div>
    </div>
  );
}

interface DataTableLayoutProps<TData extends RowData> extends Pick<
  React.ComponentProps<"table">,
  "aria-label" | "aria-labelledby"
> {
  table: DataTableInstance<TData>;
  children: React.ReactNode;
}

function DataTableLayout<TData extends RowData>({
  table,
  children,
  ...props
}: DataTableLayoutProps<TData>) {
  return (
    <table.Subscribe selector={selectLayoutState}>
      {({ columnVisibility }) => (
        <DataTableSizedLayout table={table} columnVisibility={columnVisibility} {...props}>
          {children}
        </DataTableSizedLayout>
      )}
    </table.Subscribe>
  );
}

function DataTableSizedLayout<TData extends RowData>({
  table,
  columnVisibility,
  children,
  ...props
}: DataTableLayoutProps<TData> & {
  columnVisibility: TableState<DataTableFeatures>["columnVisibility"];
}) {
  const ref = React.useRef<HTMLTableElement>(null);
  const { store, restoredLayoutVersion } = table;
  const fitColumns = React.useEffectEvent((width: number) => fitColumnsToWidth(table, width));
  // Refit restored/changed columns; ordinary row updates retain manual sizes.
  React.useLayoutEffect(() => {
    const viewport = ref.current?.parentElement;
    if (!viewport) return;
    let previousWidth = 0;
    function fit() {
      const width = viewport?.clientWidth ?? 0;
      if (!width || width === previousWidth) return;
      previousWidth = width;
      fitColumns(width);
    }
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [store, columnVisibility, restoredLayoutVersion]);

  return (
    <Table
      ref={ref}
      variant="fixed"
      style={getColumnSizingStyle(table)}
      aria-rowcount={table.getRowModel().rows.length + table.getHeaderGroups().length}
      {...props}
    >
      {children}
    </Table>
  );
}

interface DataTableHeaderProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>;
  stickyHeader: boolean;
}

function DataTableHeader<TData extends RowData>({
  table,
  stickyHeader,
}: DataTableHeaderProps<TData>) {
  return (
    <table.Subscribe selector={selectHeaderState}>
      {() => (
        <TableHeader
          variant="muted"
          className={cn("group/table-header", stickyHeader && "sticky top-0 z-30")}
        >
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} variant="header">
              {headerGroup.headers.map((header) => (
                <DataTableHeadCell
                  key={header.id}
                  header={header}
                  pinned={header.column.getIsPinned()}
                />
              ))}
            </TableRow>
          ))}
        </TableHeader>
      )}
    </table.Subscribe>
  );
}

interface DataTableHeadCellProps<TData extends RowData> {
  header: Header<DataTableFeatures, TData>;
  pinned: ColumnPinningPosition;
}

function DataTableHeadCell<TData extends RowData>({
  header,
  pinned,
}: DataTableHeadCellProps<TData>) {
  const canResize = !header.isPlaceholder && header.column.getCanResize();
  const { active, isOver, setNodeRef } = useDroppable({
    id: header.column.id,
    data: { pinned },
    disabled: header.isPlaceholder || header.subHeaders.length > 0 || !header.column.accessorFn,
  });
  return (
    <Subscribe
      source={header.column.table.atoms.sorting}
      selector={(sorting) =>
        header.column.getCanSort() ? getAriaSort(sorting, header.column.id) : undefined
      }
    >
      {(ariaSort) => (
        <TableHead
          ref={setNodeRef}
          data-column-id={header.column.id}
          data-pinned={pinned || undefined}
          dropTarget={isOver && active?.id !== header.column.id}
          resizable={canResize}
          aria-sort={ariaSort}
          colSpan={header.colSpan}
          className={cn("relative", getCellClassName(header.column, true))}
          style={getColumnPinningStyle(header.column, pinned)}
        >
          {header.isPlaceholder ? null : <FlexRender header={header} />}
          {canResize ? <ColumnResizeHandle header={header} /> : null}
        </TableHead>
      )}
    </Subscribe>
  );
}

function ColumnResizeHandle<TData extends RowData>({
  header,
}: {
  header: Header<DataTableFeatures, TData>;
}) {
  const { column } = header;
  const dir = useDirection();
  const resize = header.getResizeHandler();

  return (
    <Subscribe
      source={column.table.store}
      selector={(state) => ({
        width: state.columnSizing[column.id],
        resizing: state.columnResizing.isResizingColumn === column.id,
      })}
    >
      {({ resizing }) => (
        <TableColumnResizeHandle
          data-resizing={resizing || undefined}
          aria-label={`Resize ${column.columnDef.meta?.label ?? column.id} column, ${column.getSize()} pixels`}
          aria-description="Use the left and right arrow keys to resize."
          onMouseDown={(event) => {
            if (event.button === 0) resize(event);
          }}
          onTouchStart={resize}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const grows = event.key === (dir === "rtl" ? "ArrowLeft" : "ArrowRight");
            const size = Math.max(
              column.columnDef.minSize ?? 80,
              Math.min(column.columnDef.maxSize ?? 800, column.getSize() + (grows ? 16 : -16)),
            );
            column.table.setColumnSizing((previous) => ({
              ...previous,
              [column.id]: size,
            }));
          }}
        />
      )}
    </Subscribe>
  );
}

function getCellClassName<TData extends RowData>(
  column: Column<DataTableFeatures, TData>,
  isHeader = false,
) {
  const pinned = column.getIsPinned();
  const boundary =
    pinned === "start"
      ? column.id !== "select" && column.table.getStartVisibleLeafColumns().at(-1)?.id === column.id
      : pinned === "end" && column.table.getEndVisibleLeafColumns()[0]?.id === column.id;
  return cn(
    "overflow-hidden",
    pinned &&
      (isHeader
        ? "bg-muted"
        : "bg-background transition-colors group-hover/row:bg-[color-mix(in_srgb,var(--muted)_50%,var(--background))] group-has-aria-expanded/row:bg-[color-mix(in_srgb,var(--muted)_50%,var(--background))] group-data-[state=selected]/row:bg-row-selected"),
    boundary &&
      "after:pointer-events-none after:absolute after:inset-y-0 after:w-px after:bg-border",
    boundary && (pinned === "start" ? "after:end-0" : "after:start-0"),
  );
}

interface DataTableBodyProps<TData extends RowData> {
  getRowProps?: ((row: TData) => React.ComponentProps<"tr">) | undefined;
  table: ReactTable<DataTableFeatures, TData, unknown>;
  activeRowId?: string | null | undefined;
}

function DataTableBody<TData extends RowData>({
  table,
  getRowProps,
  activeRowId,
}: DataTableBodyProps<TData>) {
  const rows = table.getRowModel().rows;
  const collection = useCollectionVirtualizer<HTMLTableSectionElement, HTMLTableRowElement>({
    keys: rows.map((row) => row.id),
    estimateSize: 44,
    activeId: activeRowId,
  });

  if (!rows.length) {
    return (
      <Subscribe source={table.atoms.columnVisibility}>
        {() => (
          <TableBody ref={collection.ref}>
            <TableRow>
              <TableCell colSpan={table.getVisibleLeafColumns().length || 1} variant="placeholder">
                No results.
              </TableCell>
            </TableRow>
          </TableBody>
        )}
      </Subscribe>
    );
  }

  return (
    <Subscribe source={table.atoms.columnVisibility}>
      {() => {
        const colSpan = table.getVisibleLeafColumns().length || 1;
        const last = collection.items.at(-1);
        const bottom =
          collection.enabled && last
            ? collection.totalSize - last.end + collection.scrollMargin
            : 0;
        return (
          <TableBody
            ref={collection.ref}
            onFocusCapture={collection.onFocusCapture}
            data-virtualized={collection.enabled || undefined}
            cellDividers
          >
            {collection.items.map((item, index) => {
              const row = rows[item.index];
              if (!row) return null;
              const previousEnd = collection.items[index - 1]?.end ?? collection.scrollMargin;
              const before = collection.enabled ? item.start - previousEnd : 0;
              return (
                <React.Fragment key={row.id}>
                  {before > 0 ? <DataTableSpacer height={before} colSpan={colSpan} /> : null}
                  <DataTableRow
                    row={row}
                    getRowProps={getRowProps}
                    index={item.index}
                    measureElement={collection.enabled ? collection.measureElement : undefined}
                  />
                </React.Fragment>
              );
            })}
            {bottom > 0 ? <DataTableSpacer height={bottom} colSpan={colSpan} /> : null}
          </TableBody>
        );
      }}
    </Subscribe>
  );
}

function DataTableSpacer({ height, colSpan }: { height: number; colSpan: number }) {
  return (
    <tr aria-hidden="true">
      <td aria-hidden="true" colSpan={colSpan} style={{ height, padding: 0, border: 0 }} />
    </tr>
  );
}

interface DataTableActionBarProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>;
  actionBar: React.ReactNode;
}

function DataTableActionBar<TData extends RowData>({
  table,
  actionBar,
}: DataTableActionBarProps<TData>) {
  return (
    <table.Subscribe selector={() => getVisibleSelectedRows(table).length > 0}>
      {(hasVisibleSelectedRows) => (hasVisibleSelectedRows ? actionBar : null)}
    </table.Subscribe>
  );
}

interface DataTableRowProps<TData extends RowData> {
  getRowProps?: ((row: TData) => React.ComponentProps<"tr">) | undefined;
  row: Row<DataTableFeatures, TData>;
  index: number;
  measureElement?: ((element: HTMLTableRowElement | null) => void) | undefined;
}

const DataTableRow = React.memo(DataTableRowImpl) as typeof DataTableRowImpl;

function DataTableRowImpl<TData extends RowData>({
  row,
  getRowProps,
  index,
  measureElement,
}: DataTableRowProps<TData>) {
  const rowProps = getRowProps?.(row.original);
  const ref = useMergedRefs(rowProps?.ref, measureElement);
  return (
    <Subscribe
      source={row.table.store}
      selector={(state) => ({
        columnOrder: state.columnOrder,
        columnPinning: state.columnPinning,
        columnVisibility: state.columnVisibility,
        isSelected: state.rowSelection[row.id] === true,
      })}
    >
      {({ isSelected }) => (
        <TableRow
          {...rowProps}
          ref={ref}
          data-index={index}
          data-virtual-key={row.id}
          aria-rowindex={index + row.table.getHeaderGroups().length + 1}
          data-state={isSelected ? "selected" : undefined}
          variant="selectable"
          className={cn("group/row", rowProps?.className)}
        >
          {row.getVisibleCells().map((cell) => (
            <DataTableCell key={cell.id} cell={cell} pinned={cell.column.getIsPinned()} />
          ))}
        </TableRow>
      )}
    </Subscribe>
  );
}

interface DataTableCellProps<TData extends RowData> {
  cell: Cell<DataTableFeatures, TData>;
  pinned: ColumnPinningPosition;
}

const DataTableCell = React.memo(DataTableCellImpl) as typeof DataTableCellImpl;

function DataTableCellImpl<TData extends RowData>({ cell, pinned }: DataTableCellProps<TData>) {
  return (
    <TableCell
      data-column-id={cell.column.id}
      data-pinned={pinned || undefined}
      className={cn("group/cell", getCellClassName(cell.column))}
      style={getColumnPinningStyle(cell.column, pinned)}
    >
      <FlexRender cell={cell} />
    </TableCell>
  );
}

function selectLayoutState(state: TableState<DataTableFeatures>) {
  return {
    columnOrder: state.columnOrder,
    columnPinning: state.columnPinning,
    columnSizing: state.columnSizing,
    columnVisibility: state.columnVisibility,
  };
}

function selectHeaderState(state: TableState<DataTableFeatures>) {
  return {
    columnOrder: state.columnOrder,
    columnPinning: state.columnPinning,
    columnVisibility: state.columnVisibility,
  };
}
