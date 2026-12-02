"use client";

import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { cn } from "cn";
import { CheckIcon, MinusIcon } from "lucide-react";
import type { ComponentProps } from "react";

type CheckboxProps = ComponentProps<typeof CheckboxPrimitive>;

function Checkbox({
  className,
  checked,
  indeterminate,
  onCheckedChange,
  ...props
}: Omit<CheckboxProps, "onCheckedChange"> & {
  indeterminate?: boolean;
  onCheckedChange?: (
    checked: boolean,
    details: Parameters<NonNullable<CheckboxProps["onCheckedChange"]>>[1],
  ) => void;
}) {
  const state = indeterminate ? "indeterminate" : checked;

  return (
    <CheckboxPrimitive
      data-slot="checkbox"
      {...(state !== undefined && { checked: state })}
      {...(onCheckedChange && {
        onCheckedChange: (next, details) => onCheckedChange(next === true, details),
      })}
      className={cn(
        "peer relative flex size-4 shrink-0 items-center justify-center rounded-(--checkbox-radius) border border-muted-foreground/80 bg-transparent transition-shadow outline-none group-data-disabled/field:opacity-50 group-has-[:focus-visible]/field-label:ring-0 group-has-[:focus-visible]/field-label:data-unchecked:border-muted-foreground/80 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground data-indeterminate:border-primary data-indeterminate:bg-primary data-indeterminate:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary dark:data-checked:bg-primary dark:data-indeterminate:bg-primary",
        className,
      )}
      {...props}
    >
      <CheckboxIndicator className="grid place-content-center text-current transition-none [&>svg]:size-3.5">
        {({ indeterminate }) =>
          indeterminate ? <MinusIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />
        }
      </CheckboxIndicator>
    </CheckboxPrimitive>
  );
}

export { Checkbox };
