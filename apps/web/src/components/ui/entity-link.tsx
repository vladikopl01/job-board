"use client";

import { cn } from "cn";
import Link from "next/link";
import { useRef, type ComponentProps, type RefObject } from "react";

import { buttonVariants } from "@/components/ui/button";
import { TextTooltip } from "@/components/ui/tooltip";

const linkClasses = {
  text: "rounded-sm font-medium outline-ring focus-visible:outline-2 focus-visible:outline-offset-4",
  inline:
    "pointer-events-auto relative z-10 max-w-full rounded-sm px-1 py-0.5 text-foreground outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2",
  heading: "pointer-events-auto outline-none",
  table: buttonVariants({
    variant: "ghost",
    className:
      "max-w-full transition-none group-hover/cell:bg-muted active:not-aria-[haspopup]:translate-y-0 dark:group-hover/cell:bg-muted/50",
  }),
};

export function EntityLink({
  children,
  className,
  tooltip,
  variant = "text",
  stretch = false,
  overflowRef,
  ...props
}: ComponentProps<typeof Link> & {
  tooltip?: string | undefined;
  variant?: keyof typeof linkClasses;
  stretch?: boolean;
  overflowRef?: RefObject<HTMLElement | null> | undefined;
}) {
  const label = useRef<HTMLSpanElement>(null);
  const overflow = variant === "table" ? label : overflowRef;
  return (
    <TextTooltip
      text={overflow ? tooltip : undefined}
      shouldOpen={() => {
        const element = overflow?.current;
        return !!element && element.scrollWidth > element.clientWidth;
      }}
    >
      <Link
        prefetch={false}
        {...props}
        data-slot="entity-link"
        className={cn(
          "no-underline",
          linkClasses[variant],
          variant === "heading" &&
            (stretch
              ? "after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
              : "relative z-10 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"),
          className,
        )}
      >
        {variant === "table" ? (
          <span ref={label} className="min-w-0 overflow-hidden whitespace-nowrap">
            {children}
          </span>
        ) : (
          children
        )}
      </Link>
    </TextTooltip>
  );
}
