"use client";

import type { ReactNode } from "react";
import { Skeleton, SkulletProvider } from "skullet/react";

const colors = { base: "var(--muted)", highlight: "var(--border)" };
const theme = { light: colors, dark: colors, animation: "pulse", radius: "4px" } as const;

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
      <SkulletProvider theme={theme}>
        <Skeleton loading>{children}</Skeleton>
      </SkulletProvider>
    </div>
  );
}
