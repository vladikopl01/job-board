import * as React from "react";
import { Input as InputPrimitive } from "@ui-sdk/react/input";
import { cn } from "cn";

const inputVariantClasses = {
  default: "",
  embedded:
    "flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent",
  sidebar: "h-8 w-full border-input bg-muted/20 dark:bg-muted/30",
};

type InputProps = Omit<React.ComponentProps<typeof InputPrimitive>, "value" | "defaultValue"> & {
  value?: string | undefined;
  defaultValue?: string | undefined;
  variant?: keyof typeof inputVariantClasses;
  hideSearchCancel?: boolean;
};

function Input({
  className,
  value,
  defaultValue,
  variant = "default",
  hideSearchCancel = false,
  ...props
}: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      {...(value !== undefined && { value })}
      {...(defaultValue !== undefined && { defaultValue })}
      className={cn(
        "h-7 w-full min-w-0 rounded-md border border-input bg-input/20 px-2 py-0.5 text-sm transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-xs/relaxed file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-xs/relaxed dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        variant !== "default" || hideSearchCancel
          ? cn(
              inputVariantClasses[variant],
              hideSearchCancel && "[&::-webkit-search-cancel-button]:appearance-none",
              className,
            )
          : className,
      )}
      {...props}
    />
  );
}

export { Input };
