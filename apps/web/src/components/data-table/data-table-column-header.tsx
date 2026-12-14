"use client";

import { type Column, type RowData, Subscribe } from "@tanstack/react-table";
import { useDraggable } from "@dnd-kit/core";
import { cn } from "cn";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, EllipsisIcon, PinIcon } from "lucide-react";
import { useRef, type ComponentProps } from "react";

import type { DataTableFeatures } from "@/lib/data-table-features";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { useDirection } from "@/components/ui/direction";
import { DropdownMenu, DropdownMenuContent } from "@/components/ui/dropdown-menu";
import {
  TableColumnHeaderButton,
  TableColumnMenuTrigger,
} from "@/components/ui/table-column-controls";
import { DataTableColumnMenu } from "./data-table-column-menu";
import { getColumnGroup } from "./data-table-column-layout";

interface DataTableColumnHeaderProps<TData extends RowData, TValue> extends ComponentProps<
  typeof TableColumnHeaderButton
> {
  column: Column<DataTableFeatures, TData, TValue>;
  label: string;
}

export function DataTableColumnHeader<TData extends RowData, TValue>(
  props: DataTableColumnHeaderProps<TData, TValue>,
) {
  const { column } = props;
  return (
    <Subscribe
      source={column.table.store}
      selector={(state) => ({
        sort: column.getCanSort() ? state.sorting.find((item) => item.id === column.id) : undefined,
        pinning: state.columnPinning,
        order: state.columnOrder,
        visibility: state.columnVisibility,
      })}
    >
      {({ sort }) => <ColumnHeader {...props} sort={sort} />}
    </Subscribe>
  );
}

function ColumnHeader<TData extends RowData, TValue>({
  column,
  label,
  sort,
  onKeyDown,
  ...props
}: DataTableColumnHeaderProps<TData, TValue> & { sort: { desc: boolean } | undefined }) {
  const dir = useDirection();
  const trigger = useRef<HTMLDivElement>(null);
  const canSort = column.getCanSort();
  const pinned = column.getIsPinned();
  const canDrag = !!column.accessorFn && getColumnGroup(column).length > 1;
  const { isDragging, listeners, setNodeRef } = useDraggable({
    id: column.id,
    data: { pinned },
    disabled: !canDrag,
  });
  const SortIcon = sort ? (sort.desc ? ArrowDownIcon : ArrowUpIcon) : ArrowUpDownIcon;
  const menuLabel = `${label} column options`;
  const menu = (
    <DataTableColumnMenu column={column} label={label} trigger={trigger} sorted={!!sort} />
  );

  return (
    <ContextMenu>
      <div className="group/column-header flex items-center">
        <ContextMenuTrigger
          ref={trigger}
          aria-label={`${label} context menu`}
          className="min-w-0 flex-1"
        >
          <TableColumnHeaderButton
            aria-label={label}
            aria-description={`${pinned ? "Pinned column. " : ""}${canSort ? "Click to sort. " : ""}${canDrag ? "Drag the label to reorder. " : ""}Right-click or press Shift+F10 for column options.`}
            onClick={(event) => {
              if (canSort) column.toggleSorting(undefined, event.shiftKey);
            }}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              if (
                event.defaultPrevented ||
                (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))
              )
                return;

              event.preventDefault();
              // Dispatch from the focused button so the context menu anchors to it.
              event.currentTarget.dispatchEvent(
                new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
              );
            }}
            {...props}
          >
            <span
              ref={setNodeRef}
              className={cn(
                "min-w-0 overflow-hidden whitespace-nowrap",
                canDrag && "cursor-grab touch-pan-y",
                isDragging && "opacity-50",
              )}
              {...listeners}
            >
              {label}
            </span>
            {pinned || canSort ? (
              <span className="ms-auto flex shrink-0 items-center gap-1.5 text-muted-foreground">
                {pinned ? (
                  <PinIcon
                    aria-hidden="true"
                    data-column-pin
                    className="size-3"
                    fill="currentColor"
                  />
                ) : null}
                {canSort ? (
                  <SortIcon
                    aria-hidden="true"
                    data-sort-direction={sort ? (sort.desc ? "desc" : "asc") : "none"}
                    className={cn(
                      "size-3",
                      !sort &&
                        "text-muted-foreground/70 group-hover/table-header:block group-focus-within/column-header:block [@media(hover:hover)]:hidden",
                    )}
                  />
                ) : null}
              </span>
            ) : null}
          </TableColumnHeaderButton>
        </ContextMenuTrigger>
        <DropdownMenu>
          <TableColumnMenuTrigger aria-label={menuLabel}>
            <EllipsisIcon aria-hidden="true" />
          </TableColumnMenuTrigger>
          <DropdownMenuContent dir={dir} align="end" aria-label={menuLabel} className="w-52">
            {menu}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ContextMenuContent dir={dir} aria-label={menuLabel} className="w-52">
        {menu}
      </ContextMenuContent>
    </ContextMenu>
  );
}
