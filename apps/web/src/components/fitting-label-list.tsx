"use client";

import { cn } from "cn";
import { Fragment, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { TextTooltip } from "@/components/ui/tooltip";

export type ListLabel = { label: string; content?: ReactNode };

export function FittingLabelList({
  items,
  fallback,
  className,
}: {
  items: ListLabel[];
  fallback: string;
  className?: string;
}) {
  const label = useRef<HTMLSpanElement>(null);
  if (items.length > 1) return <MeasuredLabels items={items} className={className} />;

  const item = items[0];
  return (
    <TextTooltip
      text={item?.label}
      type="label"
      shouldOpen={() => !!label.current && label.current.scrollWidth > label.current.clientWidth}
    >
      <span
        ref={label}
        className={cn("block min-w-0 overflow-hidden whitespace-nowrap", className)}
        data-fit-label={item?.label ?? fallback}
      >
        {item?.content ?? item?.label ?? fallback}
      </span>
    </TextTooltip>
  );
}

function MeasuredLabels({
  items,
  className,
}: {
  items: ListLabel[];
  className?: string | undefined;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const [fitCount, setFitCount] = useState(items.length);
  const count = Math.min(fitCount, items.length);

  const update = useCallback(() => {
    const container = root.current;
    const metrics = measure.current;
    if (!container || !metrics) return;
    const availableWidth = container.getBoundingClientRect().width;
    if (!availableWidth) return;
    const [labels, suffixes] = Array.from(metrics.children);
    if (!labels || !suffixes) return;
    let labelsWidth = labels.getBoundingClientRect().width;
    let visible = labels.childElementCount;
    while (visible > 1) {
      const remaining = labels.childElementCount - visible;
      const suffixWidth = suffixes.children[remaining - 1]?.getBoundingClientRect().width ?? 0;
      if (labelsWidth + suffixWidth <= availableWidth) break;
      labelsWidth -= labels.children[visible - 1]?.getBoundingClientRect().width ?? 0;
      visible -= 1;
    }
    setFitCount(visible);
  }, []);

  // Reordering labels can change the fitting prefix without resizing the full list.
  useLayoutEffect(update, [items, update]);
  useLayoutEffect(() => {
    const container = root.current;
    const metrics = measure.current;
    if (!container || !metrics || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(container);
    observer.observe(metrics);
    return () => observer.disconnect();
  }, [update]);

  const suffixes = items.slice(1).map((_, index) => `, ${index + 1} more`);
  const suffix = suffixes[items.length - count - 1];
  const label = items.map((item) => item.label).join(", ");
  return (
    <span
      ref={root}
      className={cn("relative block min-w-0 overflow-hidden whitespace-nowrap", className)}
      data-fit-label={label}
    >
      <TextTooltip text={suffix ? label : undefined} type="label">
        <span className="block">
          {items.slice(0, count).map((item, index) => (
            <Fragment key={index}>
              {index > 0 ? ", " : null}
              {item.content ?? item.label}
            </Fragment>
          ))}
          {suffix}
        </span>
      </TextTooltip>
      <span
        ref={measure}
        aria-hidden="true"
        className="pointer-events-none invisible absolute start-0 top-0 inline-flex w-max whitespace-nowrap"
      >
        <span data-fit-items className="flex">
          {items.map((item, index) => (
            <span key={index}>
              {index > 0 ? ", " : null}
              {item.content ?? item.label}
            </span>
          ))}
        </span>
        <span className="flex">
          {suffixes.map((suffix) => (
            <span key={suffix}>{suffix}</span>
          ))}
        </span>
      </span>
    </span>
  );
}
