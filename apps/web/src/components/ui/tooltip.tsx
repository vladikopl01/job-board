"use client";

import {
  Tooltip as TooltipPrimitive,
  TooltipArrow,
  TooltipContent as TooltipPrimitiveContent,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip";
import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";

const TooltipDelay = createContext(0);

function TooltipProvider({ delay = 0, children }: { delay?: number; children?: ReactNode }) {
  return <TooltipDelay value={delay}>{children}</TooltipDelay>;
}

function Tooltip({ delay, ...props }: ComponentProps<typeof TooltipPrimitive>) {
  const defaultDelay = useContext(TooltipDelay);
  return <TooltipPrimitive delay={delay ?? defaultDelay} {...props} />;
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: Omit<ComponentProps<typeof TooltipPrimitiveContent>, "children"> & { children?: ReactNode }) {
  return (
    <TooltipPrimitiveContent
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background transition-[opacity,scale,translate] duration-100 data-[side=bottom]:data-starting-style:-translate-y-2 data-[side=left]:data-starting-style:translate-x-2 data-[side=right]:data-starting-style:-translate-x-2 data-[side=top]:data-starting-style:translate-y-2 has-data-[slot=kbd]:pr-1.5 data-instant:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
        className,
      )}
      {...props}
    >
      {children}
      <TooltipArrow className="pointer-events-none size-2 rotate-45 rounded-(--tooltip-arrow-radius) bg-foreground" />
    </TooltipPrimitiveContent>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
