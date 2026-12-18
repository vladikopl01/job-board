"use client";

import type { ReactNode } from "react";
import { Skeleton } from "skullet/react";

export function MeasuredSkeleton({
  label,
  children,
}: {
  label?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div data-slot="skeleton" className="min-w-0">
      {label ? (
        <output aria-label={label} className="sr-only">
          {label}…
        </output>
      ) : null}
      <Skeleton loading>{children}</Skeleton>
    </div>
  );
}
