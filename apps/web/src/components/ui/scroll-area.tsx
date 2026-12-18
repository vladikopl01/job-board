"use client";

import {
  ScrollArea as ScrollAreaPrimitive,
  ScrollAreaContent,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import styles from "./scroll-area.module.css";

export function ScrollArea({
  children,
  stickToEnd = false,
  centerContent = false,
  className = "",
  ...props
}: Omit<ComponentProps<typeof ScrollAreaViewport>, "children" | "className"> & {
  stickToEnd?: boolean;
  centerContent?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ScrollAreaPrimitive
      stickToEnd={stickToEnd}
      className={cn(styles.edges, "flex min-h-0 min-w-0 flex-1 flex-col overflow-clip", className)}
    >
      <ScrollAreaViewport
        className="relative min-h-0 min-w-0 flex-auto scroll-py-4 overflow-x-hidden overflow-y-auto outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2"
        {...props}
      >
        <ScrollAreaContent
          className={cn(centerContent && "flex min-h-full flex-col justify-center")}
        >
          {children}
        </ScrollAreaContent>
      </ScrollAreaViewport>
    </ScrollAreaPrimitive>
  );
}
