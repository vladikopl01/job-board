"use client";

import { Separator as SeparatorPrimitive } from "@ui-sdk/react/separator";
import { cn } from "cn";
import type { ComponentProps } from "react";

function Separator({
  className,
  orientation = "horizontal",
  variant = "default",
  ...props
}: ComponentProps<typeof SeparatorPrimitive> & { variant?: "default" | "sidebar" }) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        orientation === "vertical" ? "w-px self-stretch" : "h-px w-full",
        variant === "sidebar" && "mx-2 w-auto bg-sidebar-border",
        className,
      )}
      {...props}
    />
  );
}

export { Separator };
