import * as React from "react";
import { cn } from "cn";

const titleTextareaClassNames = {
  list: "text-lg leading-normal font-semibold whitespace-pre-wrap wrap-anywhere md:text-lg",
  card: "truncate text-lg leading-normal font-semibold md:text-lg",
  detail:
    "text-3xl leading-tight font-semibold tracking-tight whitespace-pre-wrap wrap-anywhere md:text-3xl",
};

function Textarea({
  className,
  variant = "default",
  titleSize = "list",
  ...props
}: React.ComponentProps<"textarea"> & {
  variant?: "default" | "embedded" | "title";
  titleSize?: keyof typeof titleTextareaClassNames;
}) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full resize-none rounded-md border border-input bg-input/20 px-2 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-xs/relaxed dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        variant === "embedded" &&
          "flex-1 resize-none rounded-none border-0 bg-transparent py-2 shadow-none ring-0 focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent",
        variant === "title" &&
          cn(
            "overflow-hidden rounded-sm border-0 bg-transparent p-0 shadow-none dark:bg-transparent",
            titleTextareaClassNames[titleSize],
          ),
        className,
      )}
      {...props}
    />
  );
}

export { Textarea, titleTextareaClassNames };
