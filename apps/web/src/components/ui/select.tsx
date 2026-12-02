"use client";

import {
  createSelectController,
  Select as SelectPrimitive,
  SelectContent as SelectPrimitiveContent,
  SelectGroup as SelectPrimitiveGroup,
  SelectGroupLabel,
  SelectItem as SelectPrimitiveItem,
  SelectItemIndicator,
  SelectItemText,
  type SelectProps,
  SelectSeparator as SelectPrimitiveSeparator,
  SelectTrigger as SelectPrimitiveTrigger,
  SelectValue as SelectPrimitiveValue,
} from "@ui-sdk/react/select";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cn } from "cn";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";

import { useAnchoredPopup, usePopupMotionRef } from "@/components/ui/popup-motion";

function Select<T = string, Multiple extends boolean | undefined = false>(
  props: SelectProps<T, Multiple>,
) {
  const popup = useAnchoredPopup(props, createSelectController<T, Multiple>);
  return <SelectPrimitive<T, Multiple> {...props} {...popup} />;
}

function SelectGroup({
  className,
  ...props
}: ComponentProps<typeof SelectPrimitiveGroup> & { className?: string }) {
  return <SelectPrimitiveGroup className={cn("scroll-my-1 p-1", className)} {...props} />;
}

function SelectValue({
  className,
  truncate = false,
  ...props
}: ComponentProps<typeof SelectPrimitiveValue> & { className?: string; truncate?: boolean }) {
  return (
    <SelectPrimitiveValue
      className={cn("flex flex-1 text-start", truncate && "truncate", className)}
      {...props}
    />
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: ComponentProps<typeof SelectPrimitiveTrigger> & {
  className?: string;
  children?: ReactNode;
  size?: "sm" | "default";
}) {
  return (
    <SelectPrimitiveTrigger
      data-size={size}
      className={cn(
        "flex w-fit min-w-0 items-center justify-between gap-1.5 rounded-md border border-input bg-input/20 px-2 py-1.5 text-xs/relaxed whitespace-nowrap transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=default]:h-7 data-[size=sm]:h-6 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronDownIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
    </SelectPrimitiveTrigger>
  );
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  ref,
  ...props
}: ComponentProps<typeof SelectPrimitiveContent> & { className?: string }) {
  const motionRef = usePopupMotionRef("anchored", ref, !alignItemWithTrigger);
  return (
    <SelectPrimitiveContent
      ref={motionRef}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      alignItemWithTrigger={alignItemWithTrigger}
      className={cn(
        "max-h-(--available-height) w-(--anchor-width) min-w-32 overflow-x-hidden overflow-y-auto overscroll-contain rounded-lg border-0 bg-popover p-0 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden [@media(hover:hover)]:has-data-[slot=select-scroll-up-button]:scroll-pt-5.5 [@media(hover:hover)]:has-data-[slot=select-scroll-down-button]:scroll-pb-5.5",
        !alignItemWithTrigger && "origin-(--transform-origin)",
        className,
      )}
      {...props}
    >
      {children === undefined
        ? undefined
        : (state) => (
            <SelectScrollArrows>
              {typeof children === "function" ? children(state) : children}
            </SelectScrollArrows>
          )}
    </SelectPrimitiveContent>
  );
}

function SelectScrollArrows({ children }: { children: ReactNode }) {
  const items = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef<number | null>(null);
  const [edges, setEdges] = useState({ up: false, down: false });

  const stopScrolling = useCallback(() => {
    if (scrollTimer.current === null) return;
    window.clearInterval(scrollTimer.current);
    scrollTimer.current = null;
  }, []);

  function startScrolling(direction: -1 | 1) {
    const viewport = items.current?.parentElement;
    if (!viewport || scrollTimer.current !== null) return;
    scrollTimer.current = window.setInterval(() => {
      const previous = viewport.scrollTop;
      viewport.scrollTop += direction * 28;
      if (viewport.scrollTop === previous) stopScrolling();
    }, 40);
  }

  useEffect(() => {
    const content = items.current;
    const viewport = content?.parentElement;
    if (!content || !viewport) return;

    const update = () => {
      const up = viewport.scrollTop > 1;
      const down = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop > 1;
      setEdges((current) => (current.up === up && current.down === down ? current : { up, down }));
    };

    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
    observer?.observe(viewport);
    observer?.observe(content);
    viewport.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer?.disconnect();
      viewport.removeEventListener("scroll", update);
      stopScrolling();
    };
  }, [stopScrolling]);

  return (
    <>
      {edges.up && (
        <SelectScrollArrow
          direction="up"
          onScroll={() => startScrolling(-1)}
          onStop={stopScrolling}
        />
      )}
      <div ref={items}>{children}</div>
      {edges.down && (
        <SelectScrollArrow
          direction="down"
          onScroll={() => startScrolling(1)}
          onStop={stopScrolling}
        />
      )}
    </>
  );
}

function SelectScrollArrow({
  direction,
  onScroll,
  onStop,
}: {
  direction: "up" | "down";
  onScroll: () => void;
  onStop: () => void;
}) {
  const up = direction === "up";
  const Chevron = up ? ChevronUpIcon : ChevronDownIcon;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "sticky z-10 hidden h-0 [@media(hover:hover)]:block",
        up ? "top-0" : "bottom-0",
      )}
    >
      <div
        data-slot={`select-scroll-${direction}-button`}
        className={cn(
          "absolute inset-x-0 flex cursor-default items-center justify-center bg-popover py-1",
          up ? "top-0" : "bottom-0",
        )}
        onPointerMove={(event) => {
          if (event.pointerType !== "touch") onScroll();
        }}
        onPointerLeave={onStop}
      >
        <Chevron className="size-3.5" />
      </div>
    </div>
  );
}

function SelectLabel({
  className,
  ...props
}: ComponentProps<typeof SelectGroupLabel> & { className?: string }) {
  return (
    <SelectGroupLabel
      className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

function SelectItem<T>({
  className,
  children,
  lowercase = false,
  indicatorSpace = "default",
  ...props
}: ComponentProps<typeof SelectPrimitiveItem<T>> & {
  className?: string;
  children?: ReactNode;
  lowercase?: boolean;
  indicatorSpace?: "default" | "wide";
}) {
  return (
    <SelectPrimitiveItem
      className={cn(
        "relative flex min-h-7 w-full cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs/relaxed outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
        lowercase && "lowercase",
        indicatorSpace === "wide" && "pe-8",
        className,
      )}
      {...props}
    >
      <SelectItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
        {children}
      </SelectItemText>
      <SelectItemIndicator className="pointer-events-none absolute end-2 flex items-center justify-center">
        <CheckIcon aria-hidden="true" />
      </SelectItemIndicator>
    </SelectPrimitiveItem>
  );
}

function SelectSeparator({
  className,
  ...props
}: ComponentProps<typeof SelectPrimitiveSeparator> & { className?: string }) {
  return (
    <SelectPrimitiveSeparator
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border/50", className)}
      {...props}
    />
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
