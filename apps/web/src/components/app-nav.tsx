"use client";

import {
  BriefcaseBusinessIcon,
  ContactRoundIcon,
  InboxIcon,
  LayoutDashboardIcon,
  PanelsTopLeftIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { UnreadCount, UnreadCountRetry } from "@/features/jobs/unread-count";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/inbox", label: "Inbox", icon: InboxIcon },
  { href: "/jobs", label: "Jobs", icon: BriefcaseBusinessIcon },
  { href: "/boards", label: "Boards", icon: PanelsTopLeftIcon },
  { href: "/profile", label: "Profile", icon: ContactRoundIcon },
];

export function AppNav() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarGroup variant="navigation">
      <SidebarGroupContent>
        <nav aria-label="Main navigation">
          <SidebarMenu className="gap-1">
            {links.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    isActive={active}
                    tooltip={label}
                    variant="navigation"
                    render={
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        onNavigate={() => setOpenMobile(false)}
                      />
                    }
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                    {href === "/inbox" ? (
                      <span className="ms-auto shrink-0">
                        <UnreadCount />
                      </span>
                    ) : null}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </nav>
        <div className="mt-2 group-data-[collapsible=icon]:hidden">
          <UnreadCountRetry />
        </div>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
