"use client";

import {
  type Active,
  type Announcements,
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useDndContext,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { renderElement } from "@ui-sdk/react/primitive";
import { cn } from "cn";
import { GripVertical } from "lucide-react";
import { type ReactElement, type ReactNode, useId } from "react";
import { buttonVariants } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const modifiers = [restrictToVerticalAxis, restrictToParentElement];
const screenReaderInstructions = {
  draggable:
    "Press space or enter to pick up an item. Use the up and down arrow keys to move it. Press space or enter to drop it, or escape to cancel.",
};

function itemName(active: Active) {
  return String(active.data.current?.label ?? active.id);
}

export function Sortable<T>({
  value,
  getItemValue,
  onValueChange,
  children,
}: {
  value: T[];
  getItemValue: (item: T) => string;
  onValueChange: (items: T[]) => void;
  children: ReactNode;
}) {
  const id = useId();
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const items: UniqueIdentifier[] = value.map(getItemValue);
  const position = (id: UniqueIdentifier) => `position ${items.indexOf(id) + 1} of ${items.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Grabbed sortable item "${itemName(active)}" at ${position(active.id)}. Use arrow keys to move, space to drop.`,
    onDragOver: ({ active, over }) =>
      over
        ? `Sortable item "${itemName(active)}" moved to ${position(over.id)}.`
        : "Outside the list. Press escape to cancel.",
    onDragEnd: ({ active, over }) =>
      over
        ? `Sortable item "${itemName(active)}" dropped at ${position(over.id)}.`
        : "No changes were made.",
    onDragCancel: ({ active }) =>
      `Sorting cancelled. Sortable item "${itemName(active)}" returned to ${position(active.id)}.`,
  };

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={modifiers}
      accessibility={{ announcements, screenReaderInstructions }}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        const from = items.indexOf(active.id);
        const to = items.indexOf(over.id);
        if (from >= 0 && to >= 0) onValueChange(arrayMove(value, from, to));
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

export function SortableItem({
  id,
  value,
  label,
  render,
  children,
}: {
  id: string;
  value: string;
  label: string;
  render: ReactElement;
  children: ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: value, data: { label } });

  return renderElement(
    "li",
    {
      ref: setNodeRef,
      id,
      tabIndex: -1,
      "data-slot": "sortable-item",
      "data-dragging": isDragging || undefined,
      style: {
        transform: CSS.Translate.toString(transform),
        transition: reducedMotion ? "none" : transition,
      },
      className:
        "focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-hidden data-dragging:cursor-grabbing data-dragging:opacity-50",
      children: (
        <>
          {children}
          <ButtonPrimitive
            ref={setActivatorNodeRef}
            data-slot="sortable-item-handle"
            aria-label={`Reorder ${label}`}
            aria-controls={id}
            data-dragging={isDragging || undefined}
            className={cn(
              buttonVariants({ variant: "outline", size: "icon" }),
              "cursor-grab touch-none select-none data-dragging:cursor-grabbing",
            )}
            {...attributes}
            {...listeners}
          >
            <GripVertical />
          </ButtonPrimitive>
        </>
      ),
    },
    render,
  );
}

const dropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: "0.4" } } }),
};

export function SortableOverlay({ children }: { children: ReactNode }) {
  const { active } = useDndContext();
  const reducedMotion = useReducedMotion();

  // Keep the preview in the popup's top layer.
  return (
    <DragOverlay
      dropAnimation={reducedMotion ? null : dropAnimation}
      modifiers={modifiers}
      className="cursor-grabbing"
    >
      {active ? children : null}
    </DragOverlay>
  );
}
