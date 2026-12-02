"use client";

import {
  createTooltipController,
  Tooltip as TooltipPrimitive,
  TooltipArrow,
  TooltipContent as TooltipPrimitiveContent,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip";
import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "cn";

import { useAnchoredPopup, usePopupMotionRef } from "@/components/ui/popup-motion";

const TooltipDelay = createContext(0);

function TooltipProvider({ delay = 0, children }: { delay?: number; children?: ReactNode }) {
  return <TooltipDelay value={delay}>{children}</TooltipDelay>;
}

function Tooltip({ delay, ...props }: ComponentProps<typeof TooltipPrimitive>) {
  const defaultDelay = useContext(TooltipDelay);
  const popup = useAnchoredPopup(props, createTooltipController);
  return <TooltipPrimitive delay={delay ?? defaultDelay} {...props} {...popup} />;
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ref,
  ...props
}: Omit<ComponentProps<typeof TooltipPrimitiveContent>, "children"> & { children?: ReactNode }) {
  const motionRef = usePopupMotionRef("tooltip", ref);
  return (
    <TooltipPrimitiveContent
      ref={motionRef}
      render={<span />}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        "inline-flex w-fit max-w-[min(var(--container-xs),var(--available-width))] origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs wrap-anywhere whitespace-normal text-background has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-10 **:data-[slot=kbd]:rounded-sm",
        className,
      )}
      {...props}
    >
      {children}
      <TooltipArrow
        render={<span />}
        className="pointer-events-none absolute size-2.5 rotate-45 rounded-(--tooltip-arrow-radius) bg-foreground data-[side=bottom]:-top-0.75 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-0.75"
      />
    </TooltipPrimitiveContent>
  );
}

function TextTooltip({
  text,
  children,
  shouldOpen,
  type,
}: {
  text?: string | undefined;
  children: ReactElement;
  shouldOpen?: () => boolean;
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
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

export { TextTooltip, Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
