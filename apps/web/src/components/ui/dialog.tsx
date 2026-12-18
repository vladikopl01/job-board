"use client";

import {
  Dialog as DialogPrimitive,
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
import { usePopupMotion, usePopupMotionRef } from "@/components/ui/popup-motion";

function Dialog(props: ComponentProps<typeof DialogPrimitive>) {
  const motion = usePopupMotion(props);
  return <DialogPrimitive {...props} {...motion} />;
}

function DialogOverlay({
  className,
  variant = "default",
  ref,
  ...props
}: ComponentProps<typeof DialogBackdrop> & { variant?: "default" | "sheet" }) {
  const motionRef = usePopupMotionRef(variant === "sheet" ? "sheet-backdrop" : "backdrop", ref);
  return (
    <DialogBackdrop
      ref={motionRef}
      className={cn(
        "fixed inset-0 bg-black/80 supports-backdrop-filter:backdrop-blur-xs",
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
  variant = "scrollable",
  ref,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitiveContent>, "children"> & {
  children?: ReactNode;
  showCloseButton?: boolean;
  variant?: "scrollable" | "split";
}) {
  const motionRef = usePopupMotionRef("dialog", ref);
  return (
    <>
      <DialogOverlay />
      <DialogPrimitiveContent
        ref={motionRef}
        className={cn(
          "fixed inset-0 m-auto grid h-fit w-full max-w-[calc(100%-2rem)] gap-4 rounded-xl bg-popover p-4 text-xs/relaxed text-popover-foreground ring-1 ring-foreground/10 outline-none data-[presentation=sheet]:inset-auto data-[presentation=sheet]:m-0 sm:max-w-sm",
          variant === "scrollable" && "max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-none",
          variant === "split" &&
            "h-[min(32rem,calc(100dvh-2rem))] w-[calc(100%-2rem)] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-0 overflow-clip overscroll-none p-0 sm:max-w-3xl",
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
