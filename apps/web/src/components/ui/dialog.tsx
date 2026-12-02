"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent as DialogPrimitiveContent,
  DialogDescription as DialogPrimitiveDescription,
  DialogTitle as DialogPrimitiveTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

function DialogOverlay({
  className,
  variant = "default",
  ...props
}: ComponentProps<typeof DialogBackdrop> & { variant?: "default" | "sheet" }) {
  return (
    <DialogBackdrop
      className={cn(
        "bg-black/80 transition-opacity data-starting-style:opacity-0 data-ending-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
        variant === "sheet" ? "duration-150" : "duration-100",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  variant = "default",
  ...props
}: Omit<ComponentProps<typeof DialogPrimitiveContent>, "children"> & {
  children?: ReactNode;
  showCloseButton?: boolean;
  variant?: "default" | "scrollable";
}) {
  return (
    <>
      <DialogOverlay />
      <DialogPrimitiveContent
        className={cn(
          "grid w-full max-w-[calc(100%-2rem)] gap-4 overflow-visible rounded-xl border-0 bg-popover p-4 text-xs/relaxed text-popover-foreground shadow-none ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 sm:max-w-sm",
          variant === "scrollable" && "overflow-y-auto",
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogClose
            render={<Button variant="ghost" className="absolute top-2 right-2" size="icon-sm" />}
          >
            <XIcon aria-hidden="true" />
            <span className="sr-only">Close</span>
          </DialogClose>
        )}
      </DialogPrimitiveContent>
    </>
  );
}

function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="dialog-header" className={cn("flex flex-col gap-1", className)} {...props} />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    >
      {children}
      {showCloseButton && <DialogClose render={<Button variant="outline" />}>Close</DialogClose>}
    </div>
  );
}

function DialogTitle({
  className,
  wrap = "normal",
  ...props
}: ComponentProps<typeof DialogPrimitiveTitle> & { wrap?: "normal" | "anywhere" }) {
  return (
    <DialogPrimitiveTitle
      className={cn(
        "font-heading text-sm font-medium",
        wrap === "anywhere" && "wrap-anywhere",
        className,
      )}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitiveDescription>) {
  return (
    <DialogPrimitiveDescription
      className={cn(
        "text-xs/relaxed text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
};
