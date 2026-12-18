"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SkulletProvider } from "skullet/react";
import { AppShell } from "@/components/app-shell";
import { QueryProvider } from "@/components/query-provider";
import { RefreshProvider } from "@/features/refresh/refresh-provider";
import { JobVisitProvider } from "@/features/jobs/job-visit-provider";

const colors = { base: "var(--muted)", highlight: "var(--border)" };
const theme = { light: colors, dark: colors, animation: "pulse", radius: "4px" } as const;

export function WorkspaceProviders({
  children,
  defaultSidebarOpen = true,
}: {
  children: ReactNode;
  defaultSidebarOpen?: boolean;
}) {
  const pathname = usePathname();
  // Fixture routes share fonts and tokens without mounting queries or app-visit refreshes.
  return (
    <SkulletProvider theme={theme}>
      {pathname.startsWith("/dev/") ? (
        children
      ) : (
        <QueryProvider>
          <JobVisitProvider>
            <RefreshProvider>
              <AppShell defaultSidebarOpen={defaultSidebarOpen}>{children}</AppShell>
            </RefreshProvider>
          </JobVisitProvider>
        </QueryProvider>
      )}
    </SkulletProvider>
  );
}
