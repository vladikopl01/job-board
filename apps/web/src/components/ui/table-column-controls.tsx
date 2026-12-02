"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Menu } from "@base-ui/react/menu";
import { cn } from "cn";

function TableColumnHeaderButton({ className, ...props }: ButtonPrimitive.Props) {
  return (
    <ButtonPrimitive
      data-slot="table-column-header-button"
      className={cn(
        "inline-flex h-7 w-full min-w-0 shrink-0 items-center justify-start gap-1.5 rounded-md border border-transparent text-start text-xs/relaxed font-medium whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

function TableColumnMenuTrigger({ className, ...props }: Menu.Trigger.Props) {
  return (
    <Menu.Trigger
      data-slot="table-column-menu-trigger"
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-transparent text-muted-foreground outline-none group-hover/table-header:w-5 group-hover/table-header:opacity-100 group-focus-within/column-header:w-5 group-focus-within/column-header:opacity-100 hover:text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-expanded:w-5 aria-expanded:text-foreground aria-expanded:opacity-100 [@media(hover:hover)]:w-0 [@media(hover:hover)]:opacity-0 [&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

function TableColumnResizeHandle({ className, ...props }: ButtonPrimitive.Props) {
  return (
    <ButtonPrimitive
      type="button"
      data-slot="data-table-resize-handle"
      className={cn(
        "absolute inset-y-0 end-0 z-10 h-full w-3 cursor-col-resize touch-none outline-none before:absolute before:inset-y-2.5 before:end-0 before:border-e before:border-border hover:before:border-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring data-resizing:before:border-e-2 data-resizing:before:border-ring",
        className,
      )}
      {...props}
    />
  );
}

export { TableColumnHeaderButton, TableColumnMenuTrigger, TableColumnResizeHandle };
