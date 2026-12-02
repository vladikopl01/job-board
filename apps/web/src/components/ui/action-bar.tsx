"use client";

import { Toolbar, ToolbarButton, ToolbarGroup } from "@ui-sdk/react/toolbar";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { buttonVariants, type Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

function ActionBar({ className, ...props }: ComponentProps<typeof Toolbar>) {
  return (
    <Toolbar
      className={cn(
        "workspace-gutter flex min-w-0 flex-wrap items-center gap-2 rounded-none border-0 border-b bg-transparent py-2",
        className,
      )}
      {...props}
    />
  );
}

function ActionBarSelectionCount({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="action-bar-selection-count"
      aria-live="polite"
      aria-atomic="true"
      className={cn("text-xs whitespace-nowrap text-muted-foreground tabular-nums", className)}
      {...props}
    />
  );
}

function ActionBarGroup({ className, ...props }: ComponentProps<typeof ToolbarGroup>) {
  return (
    <ToolbarGroup
      className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}
      {...props}
    />
  );
}

function ActionBarItem({
  className,
  variant = "outline",
  size = "default",
  focusableWhenDisabled = true,
  ...props
}: ComponentProps<typeof ToolbarButton> & Pick<ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <ToolbarButton
      focusableWhenDisabled={focusableWhenDisabled}
      className={cn(
        buttonVariants({ variant, size }),
        "max-w-full transition-none aria-disabled:opacity-50 active:not-aria-[haspopup]:translate-y-0",
        className,
      )}
      {...props}
    />
  );
}

function ActionBarSelectionClear(props: ComponentProps<typeof ActionBarItem>) {
  return (
    <ActionBarItem variant="ghost" size="icon" aria-label="Clear selection" {...props}>
      <XIcon aria-hidden="true" />
    </ActionBarItem>
  );
}

function ActionBarClose(props: ComponentProps<typeof ActionBarItem>) {
  return <ActionBarItem variant="ghost" {...props} />;
}

function ActionBarSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="action-bar-separator"
      orientation="vertical"
      aria-hidden="true"
      className={cn("hidden sm:block", className)}
      {...props}
    />
  );
}

export {
  ActionBar,
  ActionBarSelectionCount,
  ActionBarSelectionClear,
  ActionBarGroup,
  ActionBarItem,
  ActionBarClose,
  ActionBarSeparator,
};
