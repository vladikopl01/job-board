import * as React from "react";
import { Textarea as TextareaPrimitive } from "@ui-sdk/react/textarea";
import { cn } from "cn";

function Textarea({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TextareaPrimitive> & {
  variant?: "default" | "embedded" | "inline";
}) {
  return (
    <TextareaPrimitive
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full resize-none rounded-md border border-input bg-input/20 px-2 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-xs/relaxed dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        variant === "inline" &&
          "min-h-7 border-0 bg-transparent px-1 py-0.5 text-sm/relaxed whitespace-pre-wrap wrap-anywhere focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring md:text-sm/relaxed dark:bg-transparent",
        variant === "embedded"
          ? cn(
              "flex-1 resize-none overscroll-none rounded-none border-0 bg-transparent py-2 shadow-none ring-0 focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent",
              className,
            )
          : className,
      )}
      {...props}
    />
  );
}

export { Textarea };
