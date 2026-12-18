"use client";

import { useDndContext } from "@dnd-kit/core";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { cn } from "cn";
import { ArrowDownUp, ListFilter } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { AppBadge } from "@/components/app-badge";
import { Button } from "@/components/ui/button";
import { useDirection } from "@/components/ui/direction";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const menus = {
  filter: {
    Icon: ListFilter,
    label: "Filter",
    key: "f",
    title: "Filters",
    emptyTitle: "No filters applied",
    description: "filters to refine your rows.",
    width: "w-160",
    container: "@container/filter",
  },
  sort: {
    Icon: ArrowDownUp,
    label: "Sort",
    key: "s",
    title: "Sort by",
    emptyTitle: "No sorting applied",
    description: "sorting to organize your rows.",
    width: "w-96",
    container: "@container/sort",
  },
};

function canUseShortcut() {
  const target = document.activeElement;
  return !(
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select, [contenteditable=true]"))
  );
}

export function DataTableRuleMenu({
  kind,
  count,
  triggerId,
  onDelete,
  children,
}: {
  kind: keyof typeof menus;
  count: number;
  triggerId?: string | undefined;
  onDelete: () => void;
  children: ReactNode;
}) {
  const dir = useDirection();
  const labelId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  const { active } = useDndContext();
  const { Icon, key, label, title, emptyTitle, description, width, container } = menus[kind];
  const toggle = () => setOpen((open) => !open);
  useShortcut(`ctrl+shift+${key}`, toggle, { when: canUseShortcut });
  useShortcut(`meta+shift+${key}`, toggle, { when: canUseShortcut });

  return (
    <Popover
      open={open}
      onOpenChange={(open, details) => {
        if (!open && details.reason === "escape-key" && active) {
          details.cancel();
          return;
        }
        setOpen(open);
      }}
    >
      <PopoverTrigger
        id={triggerId}
        aria-keyshortcuts={`Control+Shift+${key.toUpperCase()} Meta+Shift+${key.toUpperCase()}`}
        render={
          <Button
            variant="outline"
            onKeyDown={(event) => {
              if (count && (event.key === "Backspace" || event.key === "Delete")) {
                event.preventDefault();
                onDelete();
              }
            }}
          />
        }
      >
        <Icon className="text-muted-foreground" />
        {label}{" "}
        {count > 0 && (
          <AppBadge variant="counter" className="tabular-nums">
            {count}
          </AppBadge>
        )}
      </PopoverTrigger>
      <PopoverContent
        variant="scrollable"
        align="start"
        dir={dir}
        aria-describedby={descriptionId}
        aria-labelledby={labelId}
        className={cn("max-w-(--available-width)", count ? width : "w-72")}
      >
        <div className={cn("flex min-h-0 min-w-0 flex-col gap-3", container)}>
          <div className="flex flex-col gap-1">
            <h4 id={labelId} className="leading-none font-medium">
              {count ? title : emptyTitle}
            </h4>
            <p
              id={descriptionId}
              className={cn("text-xs text-muted-foreground", count > 0 && "sr-only")}
            >
              {count ? "Modify" : "Add"} {description}
            </p>
          </div>
          {children}
        </div>
      </PopoverContent>
    </Popover>
  );
}
