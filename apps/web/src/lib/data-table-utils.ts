import type { Column, RowData, SortingState, Table } from "@tanstack/react-table";
import type { DataTableFeatures } from "@/lib/data-table-features";

export function getAriaSort(
  sorting: SortingState,
  columnId: string,
): React.AriaAttributes["aria-sort"] {
  const sort = sorting[0];
  if (sort?.id !== columnId) return undefined;
  return sort.desc ? "descending" : "ascending";
}

export function getColumnPinningStyle<TData extends RowData>(
  column: Column<DataTableFeatures, TData>,
  isPinned = column.getIsPinned(),
): React.CSSProperties {
  return {
    insetInlineStart:
      isPinned === "start" ? `var(${getColumnVar(column.id, "offset")})` : undefined,
    insetInlineEnd: isPinned === "end" ? `var(${getColumnVar(column.id, "offset")})` : undefined,
    position: isPinned ? "sticky" : undefined,
    width: `var(${getColumnVar(column.id, "size")})`,
    zIndex: isPinned ? 20 : undefined,
  };
}

export function getColumnSizingStyle<TData extends RowData>(
  table: Table<DataTableFeatures, TData>,
): React.CSSProperties {
  const style: Record<string, string> = {
    width: `${table.getTotalSize()}px`,
  };

  for (const header of table.getFlatHeaders()) {
    style[getColumnVar(header.column.id, "size")] = `${header.getSize()}px`;
  }

  for (const { column } of table.getLeafHeaders()) {
    const isPinned = column.getIsPinned();
    if (!isPinned) continue;

    const offset = isPinned === "start" ? column.getStart("start") : column.getAfter("end");
    style[getColumnVar(column.id, "offset")] = `${offset}px`;
  }

  return style;
}

function getColumnVar(columnId: string, property: "size" | "offset") {
  const name = columnId.replace(
    /[^a-zA-Z0-9-]/g,
    (char) => `_${char.codePointAt(0)?.toString(16)}_`,
  );
  return `--column-${name}-${property}`;
}
