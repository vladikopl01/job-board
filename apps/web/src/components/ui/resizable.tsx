"use client";

import {
  Resizable as Group,
  ResizablePanel as Panel,
  ResizableHandle as Handle,
} from "@ui-sdk/react/resizable";
import { cn } from "cn";
import type { ComponentProps } from "react";

export function ResizablePanelGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return (
    <Group
      data-slot="resizable-panel-group"
      className={cn("flex min-h-0 min-w-0 data-[orientation=vertical]:flex-col", className)}
      {...props}
    />
  );
}

export function ResizablePanel({ className, ...props }: ComponentProps<typeof Panel>) {
  return (
    <Panel data-slot="resizable-panel" className={cn("min-h-0 min-w-0", className)} {...props} />
  );
}

export function ResizableHandle({ className, ...props }: ComponentProps<typeof Handle>) {
  return (
    <Handle
      data-slot="resizable-handle"
      className={cn(
        "relative flex w-px shrink-0 items-center justify-center bg-border text-muted-foreground/50 after:absolute after:inset-y-0 after:w-3 focus-visible:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden data-hovering:text-muted-foreground data-dragging:text-foreground motion-safe:transition-colors motion-safe:duration-150 aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:inset-x-0 aria-[orientation=horizontal]:after:h-3 aria-[orientation=horizontal]:after:w-full [&[aria-orientation=horizontal]>div]:rotate-90",
        className,
      )}
      {...props}
    >
      <div aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-current" />
    </Handle>
  );
}
