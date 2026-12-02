"use client";

import {
  closestCenter,
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers";
import type { RowData, Table } from "@tanstack/react-table";
import { useId, useState, type ReactNode } from "react";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { reorderColumn } from "./data-table-column-layout";

export function DataTableColumnDrag<TData extends RowData>({
  table,
  children,
}: {
  table: Table<DataTableFeatures, TData>;
  children: ReactNode;
}) {
  const id = useId();
  const [label, setLabel] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  );

  return (
    <DndContext
      id={id}
      sensors={sensors}
      modifiers={[restrictToHorizontalAxis]}
      collisionDetection={(args) =>
        closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter(
            (item) => item.data.current?.pinned === args.active.data.current?.pinned,
          ),
        })
      }
      onDragStart={({ active }) => {
        const column = table.getColumn(String(active.id));
        setLabel(column?.columnDef.meta?.label ?? String(active.id));
      }}
      onDragEnd={({ active, over }) => {
        const column = table.getColumn(String(active.id));
        if (column && over) reorderColumn(column, String(over.id));
        setLabel(null);
      }}
      onDragCancel={() => setLabel(null)}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {label ? (
          <div className="w-fit cursor-grabbing rounded-md border bg-popover px-2 py-1 text-xs font-medium shadow-sm">
            {label}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
