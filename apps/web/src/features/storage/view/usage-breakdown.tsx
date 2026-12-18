import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";

import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { SegmentedBar, SegmentedBarGroup, SegmentedBarPart } from "@/components/ui/segmented-bar";
import {
  createTooltipController,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { ToggleButton } from "@/components/ui/toggle";

import { canRemove, labels, share, size, type Category, type Segment } from "./storage";

const accents = {
  jobs: "text-blue-600 dark:text-blue-400",
  profile: "text-teal-600 dark:text-teal-400",
  interviews: "text-violet-600 dark:text-violet-400",
  uploads: "text-amber-600 dark:text-amber-400",
  cache: "text-muted-foreground",
};

function fill(category: Category, index: number) {
  return {
    backgroundColor: `color-mix(in oklch, currentColor ${100 - index * 8}%, var(--popover))`,
    ...(category === "cache" && {
      backgroundImage:
        "repeating-linear-gradient(120deg, transparent 0 3px, var(--popover) 3px 4px)",
    }),
  };
}

function clippedLabel(event: Event | undefined) {
  const target = event?.target;
  const label =
    target instanceof Element ? target.closest<HTMLElement>("[data-slot=tooltip-trigger]") : null;
  return !!label?.textContent?.trim() && label.scrollWidth > label.clientWidth;
}

export function UsageBreakdown({
  category,
  depth,
  segments,
  active,
  onHover,
  onFocusRow,
  rows,
  bytes,
  selected,
  pending,
  search,
  onClearSearch,
  onSelect,
  onManage,
  onOther,
  manageId,
  children,
}: {
  category: Category | null;
  depth: number;
  segments: Segment[];
  active: Segment | null | undefined;
  onHover: (part: Segment | null) => void;
  onFocusRow: (part: Segment | null) => void;
  rows: Segment[];
  bytes: number;
  selected: Set<string>;
  pending: boolean;
  search: string;
  onClearSearch: () => void;
  onSelect: (id: string, checked: boolean) => void;
  onManage: (key: Category) => void;
  onOther: () => void;
  manageId: string;
  children: ReactNode;
}) {
  const [precise, setPrecise] = useState<string | null>(null);
  const [segmentTip] = useState(createTooltipController<Segment>);
  const [labelTip] = useState(createTooltipController<string>);
  const list = useRef<HTMLElement>(null);
  const previousDepth = useRef(depth);
  useLayoutEffect(() => {
    const direction = Math.sign(depth - previousDepth.current);
    previousDepth.current = depth;
    const viewport = list.current;
    if (!viewport || !direction || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      return;
    const offset = direction * (getComputedStyle(viewport).direction === "rtl" ? -12 : 12);
    const slide = viewport.animate?.(
      [
        { transform: "translateX(" + offset + "px)", opacity: 0.4 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
    return () => slide?.cancel();
  }, [depth]);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [rows]);
  function previewSegment(part: Segment) {
    onHover(part);
    const viewport = list.current;
    if (!viewport || viewport.scrollHeight <= viewport.clientHeight) return;
    const index = rows.findIndex((row) => row.id === part.id);
    // Reveal the matching row only inside a bounded list. Moving the whole panel would lose hover.
    viewport.querySelectorAll("li")[index]?.scrollIntoView({ block: "nearest" });
  }
  function describe(part: Segment) {
    return part.label + " · " + size(part) + " · " + share(part.bytes, bytes);
  }
  const visible = segments.filter((part) => part.bytes > 0);
  const highlighted = active && visible.find((part) => part.id === active.id);
  const scope = category ? labels[category] : "Storage categories";
  return (
    <>
      <SegmentedBar aria-label={scope + " by estimated size"} onPointerLeave={() => onHover(null)}>
        {Object.keys(accents).map((key) => {
          const parts = visible.filter((part) => part.category === key);
          const sum = parts.reduce((total, part) => total + part.bytes, 0);
          return (
            <SegmentedBarGroup key={key} fraction={bytes ? sum / bytes : 0}>
              {parts.map((part) => (
                <TooltipTrigger
                  key={part.id}
                  controller={segmentTip}
                  payload={part}
                  render={
                    <SegmentedBarPart
                      fraction={part.bytes / sum}
                      first={part === visible[0]}
                      last={part === visible.at(-1)}
                      role="graphics-symbol"
                      aria-label={describe(part)}
                      state={highlighted === part ? "highlighted" : highlighted ? "dimmed" : "idle"}
                      className={accents[part.category]}
                      style={fill(part.category, category ? segments.indexOf(part) : 0)}
                    />
                  }
                />
              ))}
            </SegmentedBarGroup>
          );
        })}
      </SegmentedBar>
      <Tooltip
        controller={segmentTip}
        dismissOnScroll={false}
        onPayloadChange={(payload) => {
          const part = visible.find((part) => part === payload);
          if (part) previewSegment(part);
        }}
        onOpenChange={(open, details) => {
          if (!open && details.reason === "escape-key") onHover(null);
        }}
      >
        <TooltipContent<Segment>>{({ payload }) => payload && describe(payload)}</TooltipContent>
      </Tooltip>
      {children}
      <ScrollArea
        render={<section ref={list} aria-label={scope} />}
        className="min-h-24 [@container(height<20rem)]:flex-none"
      >
        <ul aria-label={scope} className="pe-2">
          {rows.map((row) => {
            const item = category && row.items.length === 1 ? row.items[0] : undefined;
            const selectable = item && canRemove(item);
            const Content = selectable ? "label" : "span";
            const index = category ? segments.findIndex((part) => part.id === row.id) : 0;
            const percent = row.incomplete && !row.bytes ? "—" : share(row.bytes, bytes);
            const cache = !category && row.category === "cache" && row.bytes > 0;
            const linked = active === row || (active === highlighted && highlighted?.id === row.id);
            const description = `${cache ? "Rebuildable, " : ""}${size(row)}, ${percent}`;
            const highlight = {
              onFocus: (event: FocusEvent<HTMLElement>) => {
                // Returning by mouse restores tab order without pinning a preview.
                if (!event.currentTarget.matches(":focus-visible")) return;
                onHover(null);
                onFocusRow(row);
              },
              onBlur: () => onFocusRow(null),
            };
            const content = (
              <Content className="flex min-w-0 flex-1 items-center gap-1.5 text-start whitespace-nowrap @sm:gap-2">
                <span className="flex items-center gap-2">
                  {selectable && (
                    <Checkbox
                      {...highlight}
                      aria-label={`Select ${item.label}`}
                      aria-description={description}
                      checked={selected.has(item.id)}
                      disabled={pending}
                      onCheckedChange={(checked) => onSelect(item.id, checked)}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 shrink-0 rounded-sm", accents[row.category])}
                    style={fill(row.category, index)}
                  />
                </span>
                <TooltipTrigger
                  controller={labelTip}
                  payload={row.label}
                  render={<span className="min-w-0 truncate font-medium" />}
                >
                  {row.label}
                  {row.id === "other" && !item && (
                    <span className="ms-1 font-normal text-muted-foreground-strong tabular-nums">
                      ({row.items.length})
                    </span>
                  )}
                  {cache && (
                    <span className="ms-2 font-normal text-muted-foreground-strong @max-sm:sr-only">
                      Rebuildable
                    </span>
                  )}
                </TooltipTrigger>
                <span className="ms-auto flex shrink-0 items-center gap-1 font-normal tabular-nums @sm:gap-2">
                  {item && !selectable && item.bytes !== null ? (
                    <ToggleButton
                      {...highlight}
                      variant="ghost"
                      className="-ms-2 min-w-0"
                      aria-label={`Show ${item.label} in bytes`}
                      aria-description={description}
                      pressed={precise === item.id}
                      onPressedChange={(pressed) => setPrecise(pressed ? item.id : null)}
                    >
                      <span className="whitespace-normal wrap-anywhere">
                        {precise === item.id ? `${item.bytes.toLocaleString("en")} B` : size(row)}
                      </span>
                    </ToggleButton>
                  ) : (
                    <span>{size(row)}</span>
                  )}
                  <span className="w-10 text-end text-muted-foreground-strong @sm:w-12">
                    {percent}
                  </span>
                </span>
              </Content>
            );
            return (
              <li
                key={item ? `record-${item.id}` : row.id}
                data-highlighted={linked || undefined}
                onPointerEnter={() => onHover(row)}
                onPointerLeave={() => onHover(null)}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-md",
                  item && "px-2 hover:bg-muted/50 data-highlighted:bg-muted/50",
                  item && selected.has(item.id) && "bg-row-selected",
                )}
              >
                {item ? (
                  content
                ) : (
                  <Button
                    {...highlight}
                    id={category ? undefined : `${manageId}-${row.category}`}
                    variant="ghost"
                    size="list-row"
                    data-highlighted={linked || undefined}
                    className="w-full @max-sm:gap-1"
                    aria-label={category ? "Explore Other" : `Manage ${row.label}`}
                    aria-description={description}
                    onClick={() => (category ? onOther() : onManage(row.category))}
                  >
                    {content}
                    <ChevronRightIcon
                      aria-hidden="true"
                      className="text-muted-foreground rtl:rotate-180"
                    />
                  </Button>
                )}
              </li>
            );
          })}
          {!rows.length && (
            <li>
              {search ? (
                <Empty size="compact">
                  <EmptyHeader>
                    <EmptyTitle>No results for “{search}”</EmptyTitle>
                  </EmptyHeader>
                  <Button variant="outline" onClick={onClearSearch}>
                    Clear search
                  </Button>
                </Empty>
              ) : (
                <Empty size="inline">
                  {category
                    ? "No items remain in this category."
                    : "This workspace has no stored data yet."}
                </Empty>
              )}
            </li>
          )}
        </ul>
      </ScrollArea>
      <Tooltip
        controller={labelTip}
        type="label"
        onOpenChange={(open, details) => {
          if (open && !clippedLabel(details.event)) details.cancel();
        }}
        onPayloadChange={(_, details) => {
          // A second trigger can take over an already open tooltip without an open event.
          if (labelTip.isOpen() && !clippedLabel(details.event)) labelTip.close();
        }}
      >
        <TooltipContent<string>>{({ payload }) => payload}</TooltipContent>
      </Tooltip>
    </>
  );
}
