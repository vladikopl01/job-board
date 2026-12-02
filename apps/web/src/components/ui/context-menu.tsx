"use client";

import { Menu as ContextMenu, MenuContextTrigger } from "@ui-sdk/react/menu";
import type { ComponentProps } from "react";
import { cn } from "cn";

import { DropdownMenuContent, DropdownMenuSubContent } from "@/components/ui/dropdown-menu";

function ContextMenuTrigger({
  className,
  ...props
}: ComponentProps<typeof MenuContextTrigger> & { className?: string }) {
  return <MenuContextTrigger className={cn("select-none", className)} {...props} />;
}

function ContextMenuContent({
  className,
  alignOffset = 4,
  side = "right",
  sideOffset = 0,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      className={cn("w-auto", className)}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  );
}

function ContextMenuSubContent({
  alignOffset = 4,
  ...props
}: ComponentProps<typeof DropdownMenuSubContent>) {
  return <DropdownMenuSubContent alignOffset={alignOffset} {...props} />;
}

export { ContextMenu, ContextMenuContent, ContextMenuSubContent, ContextMenuTrigger };
export {
  DropdownMenuCheckboxItem as ContextMenuCheckboxItem,
  DropdownMenuGroup as ContextMenuGroup,
  DropdownMenuItem as ContextMenuItem,
  DropdownMenuLabel as ContextMenuLabel,
  DropdownMenuRadioGroup as ContextMenuRadioGroup,
  DropdownMenuRadioItem as ContextMenuRadioItem,
  DropdownMenuSeparator as ContextMenuSeparator,
  DropdownMenuShortcut as ContextMenuShortcut,
  DropdownMenuSub as ContextMenuSub,
  DropdownMenuSubTrigger as ContextMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
