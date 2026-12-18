"use client";

import { cn } from "cn";
import { ExternalLinkIcon } from "lucide-react";
import { useRef, type ComponentProps } from "react";

import { buttonVariants } from "@/components/ui/button";
import { TextTooltip } from "@/components/ui/tooltip";

export function ExternalLink({
  children,
  className,
  href,
  iconOnly = false,
  truncate = false,
  variant = "text",
  ...props
}: Omit<ComponentProps<"a">, "href" | "target" | "rel"> & {
  href: string;
  iconOnly?: boolean;
  truncate?: boolean;
  variant?: "text" | "source" | "repository" | "mention" | "default" | "outline" | "ghost";
}) {
  const label = useRef<HTMLSpanElement>(null);
  const isTextLink = variant === "text" || variant === "source" || variant === "repository";
  return (
    <TextTooltip
      text={truncate ? href : undefined}
      shouldOpen={() => !!label.current && label.current.scrollWidth > label.current.clientWidth}
    >
      <a
        {...props}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-slot="external-link"
        className={cn(
          "no-underline",
          isTextLink
            ? "rounded-sm wrap-anywhere text-primary outline-ring focus-visible:outline-2 focus-visible:outline-offset-4"
            : variant === "mention"
              ? buttonVariants({ variant: "secondary", size: "mention" })
              : buttonVariants({ variant, size: iconOnly ? "icon" : "default" }),
          variant === "source" && "text-sm",
          variant === "repository" && "group/link text-foreground",
          truncate && variant !== "mention" && "flex min-w-0 items-center gap-1.5",
          className,
        )}
      >
        {iconOnly ? null : (
          <>
            <span
              ref={label}
              className={cn(
                variant === "repository"
                  ? "underline-offset-4 group-hover/link:underline"
                  : isTextLink && "underline underline-offset-4",
                truncate && "min-w-0 overflow-hidden whitespace-nowrap",
                truncate && (variant === "repository" || variant === "mention") && "text-ellipsis",
              )}
            >
              {children}
            </span>{" "}
          </>
        )}
        <ExternalLinkIcon
          aria-hidden="true"
          data-icon={iconOnly ? undefined : "inline-end"}
          className="inline size-3.5 shrink-0"
        />
        {props["aria-label"] ? null : <span className="sr-only"> (opens in a new tab)</span>}
      </a>
    </TextTooltip>
  );
}
