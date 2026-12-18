"use client";

import { SkeletonBox } from "skullet/react";
import { renderElement, type PartProps } from "@ui-sdk/react/primitive";
import { cn } from "cn";

export function Skeleton({
  className,
  render,
  variant = "default",
  ...props
}: PartProps<"span"> & { variant?: "default" | "round" | "inline" }) {
  return renderElement(
    "span",
    {
      "data-slot": "skeleton",
      "aria-hidden": true,
      className: cn(
        "flex rounded-md",
        variant === "round" && "rounded-full",
        variant === "inline" && "[--skullet-base:var(--border)]",
        className,
      ),
      ...props,
      children: <SkeletonBox width="100%" height="100%" radius="inherit" />,
    },
    render,
  );
}
