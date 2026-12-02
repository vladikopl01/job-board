import { cn } from "cn";
import Link from "next/link";
import type { ComponentProps } from "react";

import { buttonVariants } from "@/components/ui/button";

export function DataTableEntityLink({
  children,
  className,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link
      prefetch={false}
      {...props}
      data-slot="data-table-entity-link"
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "max-w-full no-underline transition-none group-hover/cell:bg-muted active:not-aria-[haspopup]:translate-y-0 dark:group-hover/cell:bg-muted/50",
        className,
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
    </Link>
  );
}
