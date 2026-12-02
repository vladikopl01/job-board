"use client";

import {
  Select,
  SelectContent as SelectPrimitiveContent,
  SelectGroup as SelectPrimitiveGroup,
  SelectGroupLabel,
  SelectItem as SelectPrimitiveItem,
  SelectItemIndicator,
  SelectItemText,
  SelectSeparator as SelectPrimitiveSeparator,
  SelectTrigger as SelectPrimitiveTrigger,
  SelectValue as SelectPrimitiveValue,
} from "@ui-sdk/react/select";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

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
  side = "bottom",
  sideOffset = 4,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  ...props
}: ComponentProps<typeof SelectPrimitiveContent> & { className?: string }) {
  return (
    <SelectPrimitiveContent
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      alignItemWithTrigger={alignItemWithTrigger}
      className={cn(
        "max-h-(--available-height) w-(--anchor-width) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg border-0 bg-popover p-0 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-[opacity,scale,translate] duration-100 data-[side=bottom]:data-starting-style:-translate-y-2 data-[side=left]:data-starting-style:translate-x-2 data-[side=right]:data-starting-style:-translate-x-2 data-[side=top]:data-starting-style:translate-y-2 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
        alignItemWithTrigger && "transition-none",
        className,
      )}
      {...props}
    />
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
        "relative flex min-h-7 w-full cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs/relaxed outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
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
