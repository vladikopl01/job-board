"use client";

import { useShortcutHint } from "@ui-sdk/react/shortcuts";
import { SettingsIcon } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";

import { AppNav } from "@/components/app-nav";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function AppSidebar({ onSettings }: { onSettings: () => void }) {
  const { isMobile, open, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && !open;
  const shortcut = useShortcutHint("mod+b");
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader variant="brand">
        <Link
          ref={(link) => {
            if (link && collapsed && document.activeElement === link) trigger.current?.focus();
          }}
          href="/dashboard"
          onNavigate={() => setOpenMobile(false)}
          aria-hidden={collapsed || undefined}
          tabIndex={collapsed ? -1 : undefined}
          className="ms-2 me-auto truncate rounded-sm text-sm font-semibold tracking-tight outline-ring focus-visible:outline-2 focus-visible:outline-offset-4 group-data-[collapsible=icon]:pointer-events-none"
        >
          Job board
        </Link>
        {isMobile ? (
          <SidebarTrigger aria-label="Close sidebar" />
        ) : (
          <Tooltip>
            <TooltipTrigger render={<SidebarTrigger ref={trigger} />} />
            <TooltipContent side="right">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
              <kbd className="font-sans opacity-75">{shortcut.text}</kbd>
            </TooltipContent>
          </Tooltip>
        )}
      </SidebarHeader>
      <SidebarContent>
        <AppNav />
      </SidebarContent>
      <SidebarFooter>
        <p aria-hidden={collapsed || undefined} className="px-2 text-xs text-muted-foreground">
          Local workspace
        </p>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              data-settings-trigger=""
              aria-haspopup="dialog"
              tooltip="Settings"
              variant="navigation"
              onClick={() => {
                setOpenMobile(false);
                onSettings();
              }}
            >
              <SettingsIcon aria-hidden="true" />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
