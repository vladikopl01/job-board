"use client";

import {
  createTooltipController,
  Tooltip as TooltipPrimitive,
  TooltipArrow,
  TooltipContent as TooltipPrimitiveContent,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip";
import type { ComponentProps, ReactElement } from "react";
import { cn } from "cn";

import { useAnchoredPopup, usePopupMotionRef } from "@/components/ui/popup-motion";

function Tooltip({
  delay = 300,
  dismissOnScroll = true,
  ...props
}: ComponentProps<typeof TooltipPrimitive> & { dismissOnScroll?: boolean }) {
  const popup = useAnchoredPopup(
    { ...props, dismissible: dismissOnScroll },
    createTooltipController,
  );
  return <TooltipPrimitive delay={delay} {...props} {...popup} />;
}

function TooltipContent<Payload = unknown>({
  className,
  variant = "default",
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ref,
  ...props
}: ComponentProps<typeof TooltipPrimitiveContent<Payload>> & { variant?: "default" | "preview" }) {
  const motionRef = usePopupMotionRef("tooltip", ref);
  return (
    <TooltipPrimitiveContent<Payload>
      ref={motionRef}
      render={<span />}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        variant === "preview"
          ? "inline-flex w-80 max-w-[min(calc(100vw-2rem),var(--available-width))] origin-(--transform-origin) flex-col gap-1 rounded-xl bg-popover p-3 text-sm/relaxed wrap-anywhere text-popover-foreground shadow-md ring-1 ring-foreground/10"
          : "inline-flex w-fit max-w-[min(var(--container-xs),var(--available-width))] origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs wrap-anywhere whitespace-normal text-background has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-10 **:data-[slot=kbd]:rounded-sm",
        className,
      )}
      {...props}
    >
      {(state) => (
        <>
          {typeof children === "function" ? children(state) : children}
          {variant === "default" && (
            <TooltipArrow
              render={<span />}
              className="pointer-events-none absolute size-2.5 rotate-45 rounded-(--tooltip-arrow-radius) bg-foreground data-[side=bottom]:-top-0.75 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-0.75"
            />
          )}
        </>
      )}
    </TooltipPrimitiveContent>
  );
}

function TextTooltip({
  text,
  children,
  shouldOpen,
  side = "top",
  type,
}: {
  text?: string | undefined;
  children: ReactElement;
  shouldOpen?: () => boolean;
  side?: ComponentProps<typeof TooltipContent>["side"];
  type?: ComponentProps<typeof Tooltip>["type"];
}) {
  if (!text) return children;
  return (
    <Tooltip
      {...(type && { type })}
      onOpenChange={(open, details) => {
        if (open && shouldOpen && !shouldOpen()) details.cancel();
      }}
    >
      <TooltipTrigger render={children} />
      <TooltipContent side={side}>{text}</TooltipContent>
    </Tooltip>
  );
}

export { createTooltipController, TextTooltip, Tooltip, TooltipTrigger, TooltipContent };
