"use client";

import { cn } from "cn";
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";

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
  if (items.length > 1) return <MeasuredLabels items={items} className={className} />;

  const item = items[0];
  return (
    <span className={cn("block min-w-0 truncate", className)} title={item?.label} data-fit-label>
      {item?.content ?? item?.label ?? fallback}
    </span>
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
  const [fit, setFit] = useState({ count: items.length, wrap: false });
  const count = Math.min(fit.count, items.length);

  useLayoutEffect(() => {
    const container = root.current;
    const metrics = measure.current;
    if (!container || !metrics) return;

    function update() {
      if (!container || !metrics) return;
      const width = container.getBoundingClientRect().width;
      if (!width) return;
      const [labels, suffixes] = Array.from(metrics.children);
      if (!labels || !suffixes) return;
      const widths = Array.from(labels.children, (label) => label.getBoundingClientRect().width);
      let used = widths.reduce((total, item) => total + item, 0);
      let visible = widths.length;
      let wrap = false;
      while (visible > 0) {
        const suffix = suffixes.children[widths.length - visible - 1];
        const required = used + (suffix?.getBoundingClientRect().width ?? 0);
        if (required <= width) break;
        if (visible === 1) {
          wrap = true;
          break;
        }
        used -= widths[--visible] ?? 0;
      }
      setFit((previous) =>
        previous.count === visible && previous.wrap === wrap ? previous : { count: visible, wrap },
      );
    }

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(container);
    observer.observe(metrics);
    return () => observer.disconnect();
  }, [items]);

  const remaining = items.length - count;
  const suffix = remaining > 0 ? `, ${remaining} more` : "";
  return (
    <span
      ref={root}
      className={cn(
        "relative block min-w-0",
        fit.wrap ? "overflow-hidden wrap-anywhere whitespace-normal" : "truncate",
        className,
      )}
      title={items.map((item) => item.label).join(", ")}
      data-fit-label
    >
      {items.slice(0, count).map((item, index) => (
        <Fragment key={index}>
          {index > 0 ? ", " : null}
          {item.content ?? item.label}
        </Fragment>
      ))}
      {suffix}
      <span
        ref={measure}
        aria-hidden="true"
        className="pointer-events-none invisible absolute start-0 top-0 inline-flex w-max whitespace-pre"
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
          {items.slice(1).map((_, index) => (
            <span key={index}>, {index + 1} more</span>
          ))}
        </span>
      </span>
    </span>
  );
}
