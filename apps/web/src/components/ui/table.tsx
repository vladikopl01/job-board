"use client";

import * as React from "react";
import { cn } from "cn";

function Table({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"table"> & { variant?: "default" | "fixed" }) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn(
          "w-full caption-bottom text-xs",
          variant === "fixed" && "table-fixed border-separate border-spacing-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function TableHeader({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"thead"> & { variant?: "default" | "muted" | "sticky" }) {
  return (
    <thead
      data-slot="table-header"
      className={cn(
        "[&>tr>*]:border-b",
        variant === "muted" && "bg-muted",
        variant === "sticky" && "bg-background",
        className,
      )}
      {...props}
    />
  );
}

function TableBody({
  className,
  cellDividers = false,
  ...props
}: React.ComponentProps<"tbody"> & { cellDividers?: boolean }) {
  return (
    <tbody
      data-slot="table-body"
      className={cn(
        "[&_tr:last-child]:border-0",
        cellDividers && "[&>tr:not(:last-child)>td]:border-b",
        className,
      )}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)}
      {...props}
    />
  );
}

const tableRowVariants = {
  default: "",
  header: "hover:bg-transparent has-aria-expanded:bg-transparent",
  selectable: "data-[state=selected]:bg-row-selected",
};

function TableRow({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"tr"> & { variant?: keyof typeof tableRowVariants }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        variant !== "header" && "border-b",
        tableRowVariants[variant],
        className,
      )}
      {...props}
    />
  );
}

function TableHead({
  className,
  dropTarget = false,
  resizable = false,
  ...props
}: React.ComponentProps<"th"> & { dropTarget?: boolean; resizable?: boolean }) {
  return (
    <th
      data-slot="table-head"
      data-column-drop-target={dropTarget || undefined}
      className={cn(
        "h-10 px-2 text-start align-middle font-medium whitespace-nowrap text-foreground data-column-drop-target:outline-1 data-column-drop-target:-outline-offset-1 data-column-drop-target:outline-ring [&:has([role=checkbox])]:pr-0",
        resizable && "pe-3",
        className,
      )}
      {...props}
    />
  );
}

function TableCell({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"td"> & { variant?: "default" | "placeholder" }) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        variant === "placeholder" && "h-24 text-center",
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
