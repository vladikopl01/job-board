"use client";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { cn } from "cn";
import { ActivityIcon, ChevronRightIcon, LoaderCircleIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "./button";

export function TraceLine({
  running = false,
  children,
}: {
  running?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      data-slot="trace-line"
      className="flex min-w-0 items-start gap-2 text-start text-xs/relaxed text-muted-foreground"
    >
      <span data-slot="trace-icon" aria-hidden="true" className="flex h-lh shrink-0 items-center">
        {running ? (
          <LoaderCircleIcon className="size-3.5 motion-safe:animate-spin" />
        ) : (
          <ActivityIcon className="size-3.5" />
        )}
      </span>
      <span data-slot="trace-title" className="min-w-0 whitespace-normal wrap-anywhere">
        {children}
      </span>
    </span>
  );
}

export function Trace({
  summary,
  children,
  className,
  ...props
}: ComponentProps<"div"> & { summary: ReactNode }) {
  return (
    <div
      data-slot="trace"
      className={cn("flex w-full min-w-0 flex-col gap-1.5 py-2", className)}
      {...props}
    >
      {children ? (
        <Collapsible>
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                variant="muted-ghost"
                size="content"
                className="-ms-2 max-w-full"
              />
            }
          >
            {summary}
            <ChevronRightIcon
              aria-hidden="true"
              className="motion-safe:transition-transform motion-safe:duration-150 group-aria-expanded/button:rotate-90 rtl:-scale-x-100"
            />
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <div className="ms-1.5 mt-1 flex min-w-0 flex-col gap-1.5 border-s ps-3 text-xs/relaxed text-muted-foreground">
              {children}
            </div>
          </CollapsiblePanel>
        </Collapsible>
      ) : (
        summary
      )}
    </div>
  );
}
