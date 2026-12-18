"use client";

import { useQuery } from "@tanstack/react-query";
import { Meter, MeterLabel, MeterTrack, MeterIndicator } from "@ui-sdk/react/meter";
import { GaugeIcon, RefreshCwIcon } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

import { LocalDateText } from "@/components/local-date-text";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { localRequest } from "@/features/jobs/api";

import { remainingText, usageSchema, windowLabel } from "./schemas";

function UsageValue({ value }: { value: string | null }) {
  const label = useRef<HTMLSpanElement>(null);
  const previous = useRef<{ width: number; pending: boolean } | null>(null);
  useLayoutEffect(() => {
    const element = label.current;
    if (!element) return;
    const from = previous.current;
    const width = element.offsetWidth;
    previous.current = { width, pending: value === null };
    if (!from?.width || !width || !element.animate) return;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const reveal = from.pending || value === null;
    if (!reveal && (reduced || from.width === width)) return;
    const animation = element.animate(
      {
        ...(!reduced && from.width !== width && { width: [from.width + "px", width + "px"] }),
        ...(reveal && { opacity: [0.35, 1] }),
        ...(reveal && !reduced && { filter: ["blur(2px)", "blur(0px)"] }),
      },
      { duration: reduced ? 120 : 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
    return () => animation.cancel();
  }, [value]);

  return (
    <span
      ref={label}
      aria-hidden="true"
      className="inline-grid min-w-0 place-content-center tabular-nums"
    >
      {value ?? (
        <span
          data-measure={remainingText(88) + " left"}
          className="inline-grid items-center before:invisible before:col-start-1 before:row-start-1 before:content-[attr(data-measure)]"
        >
          <Skeleton variant="inline" className="col-start-1 row-start-1 h-3 w-full" />
        </span>
      )}
    </span>
  );
}

export function UsagePopover({
  compact = false,
  model,
}: {
  compact?: boolean;
  model?: string | undefined;
}) {
  const usage = useQuery({
    queryKey: model ? ["agent-usage", model] : ["agent-usage"],
    queryFn: ({ signal }) =>
      localRequest(
        usageSchema,
        model ? "/api/usage?model=" + encodeURIComponent(model) : "/api/usage",
        { signal },
      ),
    retry: false,
    gcTime: 0,
  });
  const windows = usage.isError ? [] : (usage.data?.windows ?? []);
  const lowest = windows.length
    ? Math.min(...windows.map((window) => window.remaining))
    : undefined;
  const remaining = lowest === undefined ? null : remainingText(lowest) + " left";
  const value =
    lowest === undefined
      ? compact
        ? "Usage"
        : "—"
      : (lowest > 0 && lowest < 1 ? "<" + remainingText(1) : remainingText(Math.floor(lowest))) +
        " left";
  return (
    <Popover
      onOpenChange={(open) => {
        if (open && !usage.isFetching) void usage.refetch();
      }}
    >
      <PopoverTrigger
        aria-label={remaining ? "Usage " + remaining : "Usage"}
        aria-busy={usage.isFetching}
        render={<Button type="button" variant="muted-ghost" />}
      >
        <GaugeIcon aria-hidden="true" data-icon="inline-start" />
        {!compact && <span aria-hidden="true">Usage</span>}
        <UsageValue value={usage.isPending ? null : value} />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-(--available-height) max-w-[calc(100vw-2rem)] gap-3"
      >
        <div className="-ms-1 -me-2 grid min-h-0 gap-4 overflow-y-auto overscroll-none ps-1 pe-2 leading-relaxed">
          <PopoverHeader>
            <PopoverTitle>Codex usage</PopoverTitle>
            <PopoverDescription>
              Interviews, research and other Codex activity share this allowance.
            </PopoverDescription>
          </PopoverHeader>
          {windows.map((window) => (
            <Meter key={window.label} value={window.remaining} className="grid min-w-0 gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <MeterLabel className="wrap-anywhere">{windowLabel(window)}</MeterLabel>
                <span className="font-semibold tabular-nums">
                  {remainingText(window.remaining)} left
                </span>
              </div>
              <MeterTrack className="h-1.5 overflow-hidden rounded-full bg-muted">
                <MeterIndicator className="h-full rounded-full bg-primary" />
              </MeterTrack>
              {window.resetsAt && (
                <span className="text-muted-foreground tabular-nums">
                  Resets{" "}
                  <time dateTime={new Date(window.resetsAt).toISOString()}>
                    <LocalDateText value={window.resetsAt} medium />
                  </time>
                </span>
              )}
            </Meter>
          ))}
          {usage.data?.exhausted && !usage.isError && (
            <output>Codex usage limit reached. Resume research after your allowance resets.</output>
          )}
          {usage.isPending ? (
            <>
              <output className="sr-only">Checking allowance…</output>
              {["primary", "secondary"].map((window) => (
                <div
                  key={window}
                  className="grid grid-rows-[1lh_auto_1lh] items-center gap-1.5"
                  aria-hidden="true"
                >
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-14" />
                  </div>
                  <Skeleton variant="round" className="h-1.5" />
                  <Skeleton className="h-3 w-40" />
                </div>
              ))}
            </>
          ) : (
            !windows.length && (
              <div className="space-y-1">
                <output className="font-medium">Usage unavailable</output>
                {!usage.data?.exhausted && (
                  <p className="text-muted-foreground">
                    Check your Codex sign-in and refresh to try again.
                  </p>
                )}
              </div>
            )
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          aria-busy={usage.isFetching}
          disabled={usage.isFetching}
          focusableWhenDisabled
          dimWhenDisabled
          onClick={() => void usage.refetch()}
        >
          <RefreshCwIcon
            aria-hidden="true"
            data-icon="inline-start"
            className={usage.isFetching ? "motion-safe:animate-spin" : undefined}
          />
          Refresh
        </Button>
      </PopoverContent>
    </Popover>
  );
}
