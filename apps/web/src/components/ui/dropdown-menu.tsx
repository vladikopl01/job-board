"use client";

import {
  createMenuController,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup as DropdownMenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemIndicator,
  MenuRadioGroup as DropdownMenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger as DropdownMenuTrigger,
} from "@ui-sdk/react/menu";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { CheckIcon, ChevronRightIcon } from "lucide-react";

import { useAnchoredPopup, usePopupMotionRef } from "@/components/ui/popup-motion";

const contentClassName =
  "max-h-(--available-height) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto overscroll-contain scroll-py-1 rounded-lg border-0 bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none";
const itemClassName =
  "relative flex min-h-7 cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs outline-hidden select-none data-highlighted:[&:is(:hover,:focus-visible)]:bg-accent data-highlighted:[&:is(:hover,:focus-visible)]:text-accent-foreground not-data-destructive:data-highlighted:[&:is(:hover,:focus-visible)]:**:text-accent-foreground data-inset:ps-7.5 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5";
const choiceClassName = "py-1.5 pe-8";
const indicatorClassName = "pointer-events-none absolute end-2 flex items-center justify-center";

function DropdownMenu({ modal = true, ...props }: ComponentProps<typeof Menu>) {
  const popup = useAnchoredPopup(props, createMenuController);
  return <Menu modal={modal} {...props} {...popup} />;
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ref,
  ...props
}: ComponentProps<typeof MenuContent> & { className?: string }) {
  const motionRef = usePopupMotionRef("anchored", ref);
  return (
    <MenuContent
      ref={motionRef}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={cn(
        contentClassName,
        "w-(--anchor-width) data-ending-style:overflow-hidden",
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: ComponentProps<typeof MenuGroupLabel> & { className?: string; inset?: boolean }) {
  return (
    <MenuGroupLabel
      data-inset={inset || undefined}
      className={cn("px-2 py-1.5 text-xs text-muted-foreground data-inset:ps-7.5", className)}
      {...props}
    />
  );
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  destructive,
  ...props
}: ComponentProps<typeof MenuItem> & {
  className?: string;
  inset?: boolean;
  variant?: "default" | "destructive";
}) {
  return (
    <MenuItem
      data-inset={inset || undefined}
      destructive={destructive ?? variant === "destructive"}
      className={cn(
        itemClassName,
        "group/menu-item text-xs/relaxed data-destructive:text-destructive data-destructive:*:[svg]:text-destructive data-destructive:data-highlighted:[&:is(:hover,:focus-visible)]:bg-destructive/10 data-destructive:data-highlighted:[&:is(:hover,:focus-visible)]:text-destructive dark:data-destructive:data-highlighted:[&:is(:hover,:focus-visible)]:bg-destructive/20",
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuSub(props: ComponentProps<typeof MenuSub>) {
  const popup = useAnchoredPopup(props, createMenuController);
  return <MenuSub {...props} {...popup} />;
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: ComponentProps<typeof MenuSubTrigger> & {
  className?: string;
  inset?: boolean;
  children?: ReactNode;
}) {
  return (
    <MenuSubTrigger
      data-inset={inset || undefined}
      className={cn(
        itemClassName,
        "data-open:bg-accent data-open:text-accent-foreground",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon aria-hidden="true" className="ms-auto rtl:rotate-180" />
    </MenuSubTrigger>
  );
}

function DropdownMenuSubContent({
  align = "start",
  sideOffset = 4,
  className,
  variant = "default",
  ref,
  ...props
}: ComponentProps<typeof MenuSubContent> & {
  className?: string;
  variant?: "default" | "context-menu";
}) {
  const motionRef = usePopupMotionRef("anchored", ref);
  return (
    <MenuSubContent
      ref={motionRef}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        contentClassName,
        "w-auto",
        variant === "context-menu" && "shadow-lg",
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  inset,
  ...props
}: ComponentProps<typeof MenuCheckboxItem> & {
  className?: string;
  children?: ReactNode;
  inset?: boolean;
}) {
  return (
    <MenuCheckboxItem
      data-inset={inset || undefined}
      className={cn(itemClassName, choiceClassName, className)}
      {...props}
    >
      {children}
      <MenuItemIndicator className={indicatorClassName}>
        <CheckIcon aria-hidden="true" />
      </MenuItemIndicator>
    </MenuCheckboxItem>
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  ...props
}: ComponentProps<typeof MenuRadioItem> & {
  className?: string;
  children?: ReactNode;
  inset?: boolean;
}) {
  return (
    <MenuRadioItem
      data-inset={inset || undefined}
      className={cn(itemClassName, choiceClassName, className)}
      {...props}
    >
      {children}
      <MenuItemIndicator className={indicatorClassName}>
        <CheckIcon aria-hidden="true" />
      </MenuItemIndicator>
    </MenuRadioItem>
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof MenuSeparator> & { className?: string }) {
  return <MenuSeparator className={cn("-mx-1 my-1 h-px bg-border/50", className)} {...props} />;
}

function DropdownMenuShortcut({
  className,
  ...props
}: ComponentProps<typeof MenuShortcut> & { className?: string }) {
  return (
    <MenuShortcut
      className={cn(
        "ms-auto text-2xs tracking-widest text-muted-foreground group-data-highlighted/menu-item:text-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
