"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SettingsOpenContext } from "@/components/settings-open-context";
import { SettingsDialog } from "@/components/settings-dialog";
import { AppSidebar } from "@/components/app-sidebar";
import { AppBreadcrumbs } from "@/components/app-breadcrumbs";
import { SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { RefreshNotice } from "@/features/refresh/refresh-provider";
import { WorkspaceHeaderActionsContext } from "@/components/workspace-header-actions";
import { WorkspaceFooterContext } from "@/components/workspace-footer";

function MobileSidebarTrigger() {
  const { isMobile } = useSidebar();
  return isMobile ? <SidebarTrigger /> : null;
}

export function AppShell({
  children,
  defaultSidebarOpen = true,
}: {
  children: ReactNode;
  defaultSidebarOpen?: boolean;
}) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      scroll.current?.scrollTo({ top: 0, left: 0, behavior: "instant" });
      main.current?.focus({ preventScroll: true });
    }
    previousPath.current = pathname;
  }, [pathname]);
  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen} layout="viewport">
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <AppSidebar onSettings={() => setSettingsOpen(true)} />
      <SidebarInset ref={main} id="main-content" tabIndex={-1} layout="viewport">
        <header className="relative flex min-h-14 shrink-0 items-center gap-3 px-4 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b after:border-border sm:px-6 lg:px-8">
          <MobileSidebarTrigger />
          <AppBreadcrumbs pathname={pathname} />
          <div ref={setActions} className="ms-auto min-w-0 empty:hidden" />
        </header>
        <WorkspaceFooterContext value={footer}>
          <div
            ref={scroll}
            data-workspace-scroll
            className={cn(
              "min-h-0 min-w-0 flex-1 p-4 sm:p-6 lg:p-8",
              pathname === "/profile"
                ? "flex flex-col overflow-clip overscroll-none [@media(height<32rem)]:py-2"
                : "overflow-y-auto",
            )}
          >
            <RefreshNotice />
            <WorkspaceHeaderActionsContext value={actions}>
              <SettingsOpenContext value={settingsOpen}>{children}</SettingsOpenContext>
            </WorkspaceHeaderActionsContext>
          </div>
          <div ref={setFooter} data-workspace-footer className="shrink-0 empty:hidden" />
        </WorkspaceFooterContext>
      </SidebarInset>
    </SidebarProvider>
  );
}
