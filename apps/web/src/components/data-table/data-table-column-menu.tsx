"use client";

import type { Column, RowData } from "@tanstack/react-table";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowLeftToLineIcon,
  ArrowRightIcon,
  ArrowRightToLineIcon,
  ArrowUpIcon,
  ChevronsLeftRightIcon,
  Maximize2Icon,
  PinIcon,
  PinOffIcon,
  Repeat2Icon,
  Trash2Icon,
} from "lucide-react";
import type { RefObject } from "react";

import type { DataTableFeatures } from "@/lib/data-table-features";
import { useDirection } from "@/components/ui/direction";
import {
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import {
  fitColumnToData,
  fitTableToWindow,
  getColumnGroup,
  insertColumn,
  moveColumn,
  replaceColumn,
} from "./data-table-column-layout";

export function DataTableColumnMenu<TData extends RowData, TValue>({
  column,
  label,
  trigger,
  sorted,
}: {
  column: Column<DataTableFeatures, TData, TValue>;
  label: string;
  trigger: RefObject<HTMLElement | null>;
  sorted: boolean;
}) {
  const dir = useDirection();
  const pinned = column.getIsPinned();
  const group = getColumnGroup(column);
  const index = group.findIndex((item) => item.id === column.id);
  const left = dir === "rtl" ? 1 : -1;
  const right = dir === "rtl" ? -1 : 1;
  const hidden = column.table
    .getAllLeafColumns()
    .filter((item) => !item.getIsVisible() && item.getCanHide());
  return (
    <>
      <ContextMenuGroup>
        <ContextMenuLabel>{label}</ContextMenuLabel>
        {column.getCanSort() ? (
          <>
            <ContextMenuItem onSelect={() => column.toggleSorting(false)}>
              <ArrowUpIcon />
              Sort ascending
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => column.toggleSorting(true)}>
              <ArrowDownIcon />
              Sort descending
            </ContextMenuItem>
          </>
        ) : null}
      </ContextMenuGroup>
      <ContextMenuSeparator />
      <ContextMenuGroup>
        {(["before", "after"] as const).map((side) => (
          <ContextMenuSub key={side}>
            <ContextMenuSubTrigger disabled={!hidden.length}>
              {side === "before" ? <ArrowLeftToLineIcon /> : <ArrowRightToLineIcon />}
              Insert {side}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent dir={dir} aria-label={`Insert column ${side}`} className="w-44">
              <ContextMenuGroup>
                {hidden.map((item) => (
                  <ContextMenuItem
                    key={item.id}
                    onSelect={() => insertColumn(column, item.id, side)}
                  >
                    {item.columnDef.meta?.label ?? item.id}
                  </ContextMenuItem>
                ))}
              </ContextMenuGroup>
            </ContextMenuSubContent>
          </ContextMenuSub>
        ))}
        <ContextMenuSub>
          <ContextMenuSubTrigger disabled={!hidden.length || !column.getCanHide()}>
            <Repeat2Icon />
            Change column
          </ContextMenuSubTrigger>
          <ContextMenuSubContent dir={dir} aria-label="Change column" className="w-44">
            <ContextMenuGroup>
              {hidden.map((item) => (
                <ContextMenuItem key={item.id} onSelect={() => replaceColumn(column, item.id)}>
                  {item.columnDef.meta?.label ?? item.id}
                </ContextMenuItem>
              ))}
            </ContextMenuGroup>
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuItem disabled={!group[index + left]} onSelect={() => moveColumn(column, left)}>
          <ArrowLeftIcon />
          Move left
        </ContextMenuItem>
        <ContextMenuItem
          disabled={!group[index + right]}
          onSelect={() => moveColumn(column, right)}
        >
          <ArrowRightIcon />
          Move right
        </ContextMenuItem>
        {column.getCanPin() ? (
          <ContextMenuItem onSelect={() => column.pin(pinned ? false : "start")}>
            {pinned ? <PinOffIcon /> : <PinIcon />}
            {pinned ? "Unpin column" : "Pin column"}
          </ContextMenuItem>
        ) : null}
      </ContextMenuGroup>
      {column.getCanResize() ? (
        <>
          <ContextMenuSeparator />
          <ContextMenuGroup>
            <ContextMenuItem onSelect={() => fitColumnToData(column, trigger.current)}>
              <ChevronsLeftRightIcon />
              Fit column to data
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => fitTableToWindow(column, trigger.current)}>
              <Maximize2Icon />
              Fit table to window
            </ContextMenuItem>
          </ContextMenuGroup>
        </>
      ) : null}
      {((column.getCanSort() && sorted) || column.getCanHide()) && (
        <>
          <ContextMenuSeparator />
          <ContextMenuGroup>
            {column.getCanSort() && sorted ? (
              <ContextMenuItem variant="destructive" onSelect={() => column.clearSorting()}>
                Remove sort
              </ContextMenuItem>
            ) : null}
            {column.getCanHide() ? (
              <ContextMenuItem
                variant="destructive"
                onSelect={() => column.toggleVisibility(false)}
              >
                <Trash2Icon />
                Remove column
              </ContextMenuItem>
            ) : null}
          </ContextMenuGroup>
        </>
      )}
    </>
  );
}
