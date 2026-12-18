import { cn } from "cn";
import type { ComponentProps } from "react";

export function Message({
  align = "start",
  className,
  children,
  ...props
}: ComponentProps<"article"> & { align?: "start" | "end" }) {
  return (
    <article
      data-slot="message"
      data-align={align}
      className={cn(
        "group/message relative flex w-full min-w-0 gap-1.5 py-3 text-xs/relaxed data-[align=end]:flex-row-reverse",
        className,
      )}
      {...props}
    >
      <div
        data-slot="message-content"
        className="flex w-full min-w-0 flex-col gap-2 wrap-break-word group-data-[align=end]/message:items-end"
      >
        {children}
      </div>
    </article>
  );
}

export function Bubble({
  variant = "muted",
  className,
  children,
  ...props
}: ComponentProps<"div"> & { variant?: "muted" | "ghost" }) {
  return (
    <div
      data-slot="bubble"
      data-variant={variant}
      className={cn(
        "flex w-fit max-w-[80%] min-w-0 flex-col gap-1 data-[variant=ghost]:max-w-full",
        className,
      )}
      {...props}
    >
      <div
        data-slot="bubble-content"
        className={cn(
          "w-fit max-w-full min-w-0 rounded-lg border border-transparent px-2.5 py-1.5 text-sm/relaxed whitespace-pre-wrap wrap-anywhere",
          variant === "ghost" ? "rounded-none border-none p-0" : "bg-muted",
        )}
      >
        {children}
      </div>
    </div>
  );
}
