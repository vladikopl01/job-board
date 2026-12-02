"use client";

import {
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
  MenuSub as DropdownMenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger as DropdownMenuTrigger,
} from "@ui-sdk/react/menu";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { CheckIcon, ChevronRightIcon } from "lucide-react";

const contentClassName =
  "max-h-(--available-height) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg border-0 bg-popover p-1 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none transition-[opacity,scale,translate] duration-100 data-[side=bottom]:data-starting-style:-translate-y-2 data-[side=left]:data-starting-style:translate-x-2 data-[side=right]:data-starting-style:-translate-x-2 data-[side=top]:data-starting-style:translate-y-2 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";
const itemClassName =
  "relative flex min-h-7 cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-inset:ps-7.5 data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5";
const choiceClassName = "py-1.5 pe-8";
const indicatorClassName =
  "pointer-events-none absolute start-auto end-2 flex items-center justify-center";

function DropdownMenu({ modal = true, ...props }: ComponentProps<typeof Menu>) {
  return <Menu modal={modal} {...props} />;
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ...props
}: ComponentProps<typeof MenuContent> & { className?: string }) {
  return (
    <MenuContent
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={cn(contentClassName, "w-(--anchor-width)", className)}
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
        "group/menu-item text-xs/relaxed data-destructive:text-destructive data-destructive:data-highlighted:bg-destructive/10 dark:data-destructive:data-highlighted:bg-destructive/20",
        className,
      )}
      {...props}
    />
  );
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
  alignOffset = -3,
  sideOffset = 0,
  className,
  ...props
}: ComponentProps<typeof MenuSubContent> & { className?: string }) {
  return (
    <MenuSubContent
      align={align}
      alignOffset={alignOffset}
      sideOffset={sideOffset}
      className={cn(contentClassName, "w-auto", className)}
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
