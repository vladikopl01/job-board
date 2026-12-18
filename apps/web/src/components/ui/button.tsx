import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps, MouseEventHandler } from "react";

const defaultButtonSize =
  "h-7 gap-1 px-2 text-xs/relaxed has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5";

const ghostButtonClasses =
  "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground data-highlighted:bg-muted data-highlighted:text-foreground dark:hover:bg-muted/50 dark:data-highlighted:bg-muted/50";

const buttonStyles = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-xs/relaxed font-medium whitespace-nowrap no-underline transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        outline:
          "border-border hover:bg-input/50 hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:bg-input/30",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost: ghostButtonClasses,
        sidebar:
          "rounded-[calc(var(--radius-sm)+2px)] transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:not-aria-[haspopup]:translate-y-0",
        "destructive-ghost": `${ghostButtonClasses} text-destructive hover:text-destructive`,
        "muted-ghost": `${ghostButtonClasses} text-muted-foreground`,
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        marker: "border-0 rounded-sm focus-visible:ring-inset",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: defaultButtonSize,
        mention:
          "h-6 max-w-full min-w-0 gap-1 px-1.5 align-middle text-xs [&_svg:not([class*='size-'])]:size-3.5",
        marker: "h-3 w-8 justify-start ps-1 pointer-coarse:h-7",
        "responsive-icon": `${defaultButtonSize} max-sm:size-7 max-sm:gap-0 max-sm:px-0 max-sm:has-data-[icon=inline-start]:pl-0 max-sm:[&>span]:sr-only @max-[21rem]/actions:size-7 @max-[21rem]/actions:gap-0 @max-[21rem]/actions:px-0 @max-[21rem]/actions:has-data-[icon=inline-start]:pl-0 @max-[21rem]/actions:[&>span]:sr-only`,
        "list-row":
          "min-h-11 min-w-0 justify-start gap-3 px-2 [&_svg:not([class*='size-'])]:size-3.5",
        breadcrumb: "h-7 border-0 px-0 text-xs/relaxed",
        content:
          "min-h-7 min-w-0 justify-between gap-2 px-2 [&_svg:not([class*='size-'])]:size-3.5",
        xs: "h-5 gap-1 rounded-sm px-2 text-2xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-2.5",
        sm: "h-6 gap-1 px-2 text-xs/relaxed has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        lg: "h-8 gap-1 px-2.5 text-xs/relaxed has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-4",
        icon: "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-xs": "size-5 rounded-sm [&_svg:not([class*='size-'])]:size-2.5",
        "icon-sm": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-lg": "size-8 [&_svg:not([class*='size-'])]:size-4",
      },
      dimWhenDisabled: {
        true: "aria-disabled:opacity-50",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

// Links and toggle triggers also use these variants without rendering Button.
function buttonVariants(props?: Parameters<typeof buttonStyles>[0]) {
  return cn(buttonStyles(props));
}

type ButtonProps = Omit<ComponentProps<typeof ButtonPrimitive>, "disabled" | "onClick"> &
  VariantProps<typeof buttonVariants> & {
    disabled?: boolean | undefined;
    onClick?: MouseEventHandler<HTMLElement>;
  };

function Button({
  className,
  variant = "default",
  size = "default",
  dimWhenDisabled,
  disabled = false,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      disabled={disabled}
      className={buttonVariants({ variant, size, dimWhenDisabled, className })}
      {...props}
    />
  );
}

export { Button, buttonVariants };
