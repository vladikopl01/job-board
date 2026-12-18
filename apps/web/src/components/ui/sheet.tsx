"use client";

import {
  DialogClose as SheetClose,
  DialogContent,
  DialogDescription as DialogPrimitiveDescription,
  DialogTitle as DialogPrimitiveTitle,
  DialogTrigger as SheetTrigger,
} from "@ui-sdk/react/dialog";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog as Sheet, DialogOverlay } from "@/components/ui/dialog";
import { usePopupMotionRef } from "@/components/ui/popup-motion";

function SheetContent({
  className,
  children,
  side = "right",
  size = "default",
  showCloseButton = true,
  variant = "default",
  ref,
  ...props
}: Omit<ComponentProps<typeof DialogContent>, "children"> & {
  children?: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  size?: "default" | "wide";
  showCloseButton?: boolean;
  variant?: "default" | "sidebar";
}) {
  const motionRef = usePopupMotionRef("sheet", ref);
  return (
    <>
      <DialogOverlay variant="sheet" />
      <DialogContent
        ref={motionRef}
        data-side={side}
        className={cn(
          "fixed flex flex-col bg-popover bg-clip-padding text-xs/relaxed text-popover-foreground shadow-lg data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:border-t data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:border-b data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
          variant === "sidebar" && "bg-sidebar text-sidebar-foreground",
          size === "wide" &&
            "overflow-clip overscroll-none data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-[min(46rem,calc(100vw-4rem))] data-[side=right]:sm:max-w-[min(46rem,calc(100vw-4rem))]",
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetClose
            render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}
          >
            <XIcon aria-hidden="true" />
            <span className="sr-only">Close</span>
          </SheetClose>
        )}
      </DialogContent>
    </>
  );
}

function SheetHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-6", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-6", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitiveTitle>) {
  return (
    <DialogPrimitiveTitle
      className={cn("font-heading text-sm font-medium text-foreground", className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitiveDescription>) {
  return (
    <DialogPrimitiveDescription
      className={cn("text-xs/relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
