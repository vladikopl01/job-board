"use client";

import { cn } from "cn";
import type { ComponentProps, ReactElement } from "react";

function SelectableCard({
  className,
  children,
  highlighted = false,
  selectionControl,
  ...props
}: ComponentProps<"article"> & {
  highlighted?: boolean;
  selectionControl?: ReactElement | null;
}) {
  return (
    <article
      data-slot="selectable-card"
      className={cn(
        "group/selectable-card relative isolate flex h-full min-w-0 cursor-pointer flex-col rounded-xl border p-4 hover:bg-muted/50 has-[>[aria-pressed=true]]:border-primary has-[>[aria-pressed=true]]:ring-1 has-[>[aria-pressed=true]]:ring-primary [&_a]:scroll-mb-24 [&_button]:scroll-mb-24",
        highlighted && "border-primary ring-1 ring-primary",
        className,
      )}
      {...props}
    >
      {selectionControl}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-2",
          selectionControl && "pointer-events-none relative",
        )}
      >
        {children}
      </div>
    </article>
  );
}

function SelectableCardToggle({
  className,
  disabled,
  onClick,
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="selectable-card-toggle"
      aria-disabled={disabled || undefined}
      className={cn(
        "absolute inset-0 size-full cursor-pointer rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-ring",
        className,
      )}
      onClick={disabled ? undefined : onClick}
      {...props}
    />
  );
}

export { SelectableCard, SelectableCardToggle };
