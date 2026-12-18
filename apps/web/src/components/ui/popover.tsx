"use client";

import {
  createPopoverController,
  Popover as PopoverPrimitive,
  PopoverContent as PopoverPrimitiveContent,
  PopoverDescription as PopoverPrimitiveDescription,
  PopoverTitle as PopoverPrimitiveTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

import { useAnchoredPopup, usePopupMotionRef } from "@/components/ui/popup-motion";

function Popover(props: ComponentProps<typeof PopoverPrimitive>) {
  const popup = useAnchoredPopup(props, createPopoverController);
  return <PopoverPrimitive {...props} {...popup} />;
}

function PopoverContent({
  className,
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  variant = "default",
  ref,
  ...props
}: Omit<ComponentProps<typeof PopoverPrimitiveContent>, "children"> & {
  children?: ReactNode;
  variant?: "default" | "flush" | "compact" | "scrollable";
}) {
  const motionRef = usePopupMotionRef("anchored", ref);
  return (
    <PopoverPrimitiveContent
      ref={motionRef}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={cn(
        "flex w-72 origin-(--transform-origin) flex-col gap-4 rounded-lg bg-popover p-2.5 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden",
        variant === "flush" && "p-0",
        variant === "scrollable" && "max-h-(--available-height) overflow-y-auto overscroll-contain",
        variant === "compact" && "overflow-hidden p-1",
        className,
      )}
      {...props}
    />
  );
}

function PopoverHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-xs", className)}
      {...props}
    />
  );
}

function PopoverTitle({ className, ...props }: ComponentProps<typeof PopoverPrimitiveTitle>) {
  return <PopoverPrimitiveTitle className={cn("text-sm font-medium", className)} {...props} />;
}

function PopoverDescription({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitiveDescription>) {
  return (
    <PopoverPrimitiveDescription className={cn("text-muted-foreground", className)} {...props} />
  );
}

export { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger };
