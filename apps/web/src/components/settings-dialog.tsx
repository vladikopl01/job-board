"use client";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { cn } from "cn";
import {
  BoxIcon,
  ContactRoundIcon,
  GaugeIcon,
  HardDriveIcon,
  MonitorIcon,
  MoonIcon,
  SlidersHorizontalIcon,
  SunIcon,
  XIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { dateFormats, type DateFormat } from "@/lib/dates";
import { setDateFormat, useDateFormat } from "@/components/local-date-text";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldLabel, FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { useSidebar } from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ModelSettings } from "@/features/interviews/model-settings";
import { ProfileSettings } from "@/features/profile/profile-settings";
import { RefreshIntervalSettings } from "@/features/refresh/refresh-interval-settings";
import { StorageView } from "@/features/storage/view/storage-view";
import { UsageSettings } from "@/features/usage/usage-settings";

const themes = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const;

function ThemePreview({ theme }: { theme: (typeof themes)[number]["value"] }) {
  return (
    <span
      aria-hidden="true"
      className="relative h-12 w-full overflow-hidden rounded-sm ring-1 ring-border sm:h-20"
    >
      {["light", "dark"].map((palette) =>
        theme === "system" || theme === palette ? (
          <span
            key={palette}
            className={cn(
              "absolute inset-0 flex",
              palette === "light"
                ? "bg-background text-foreground dark:bg-primary dark:text-primary-foreground"
                : "bg-primary text-primary-foreground dark:bg-background dark:text-foreground",
              theme === "system" && palette === "dark" && "[clip-path:inset(0_0_0_50%)]",
            )}
          >
            <span className="flex w-1/4 flex-col gap-1 bg-current/5 px-[4%] pt-[8%]">
              <span className="h-1 rounded-full bg-current/40" />
              <span className="h-1 rounded-full bg-current/15" />
              <span className="h-1 rounded-full bg-current/15" />
            </span>
            <span className="flex flex-1 flex-col gap-1.5 p-[8%]">
              <span className="h-1 w-1/2 rounded-full bg-current/70" />
              <span className="h-1 rounded-full bg-current/20" />
              <span className="h-1 w-2/3 rounded-full bg-current/20" />
            </span>
          </span>
        ) : null,
      )}
    </span>
  );
}

function GeneralSettings() {
  const { theme, setTheme } = useTheme();
  const format = useDateFormat();
  const [failed, setFailed] = useState(false);
  return (
    <div className="grid min-w-0 gap-5">
      <FieldSet className="min-w-0 gap-2">
        <FieldLegend variant="label">Theme</FieldLegend>
        <ToggleGroup
          aria-label="Theme"
          variant="preview"
          className="w-full"
          value={theme ? [theme] : []}
          onValueChange={([value]) => {
            if (value) setTheme(value);
          }}
        >
          {themes.map(({ value, label, icon: Icon }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="h-auto min-w-0 flex-1 flex-col gap-2"
            >
              <ThemePreview theme={value} />
              <span className="inline-flex items-center gap-1">
                <Icon aria-hidden="true" className="size-3.5 max-sm:hidden" />
                {label}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
      <Field orientation="horizontal" className="flex-wrap justify-between">
        <FieldLabel>Date format</FieldLabel>
        <Select<DateFormat>
          items={[...dateFormats]}
          value={format ?? "system"}
          onValueChange={(next) => {
            if (!next) return;
            try {
              setDateFormat(next);
              setFailed(false);
            } catch {
              setFailed(true);
            }
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {dateFormats.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {failed && (
          <FieldError className="w-full">
            Allow browser storage to save your date format.
          </FieldError>
        )}
      </Field>
      <div className="@container border-t pt-5">
        <RefreshIntervalSettings />
      </div>
    </div>
  );
}

const sections = [
  { value: "general", label: "General", icon: SlidersHorizontalIcon, content: GeneralSettings },
  { value: "profile", label: "Profile", icon: ContactRoundIcon, content: ProfileSettings },
  { value: "usage", label: "Agent usage", icon: GaugeIcon, content: UsageSettings },
  { value: "models", label: "Models", icon: BoxIcon, content: ModelSettings },
  { value: "storage", label: "Storage", icon: HardDriveIcon, content: StorageView },
];

function SettingsSections() {
  const { isMobile } = useSidebar();
  // Fetch each section on first visit, then keep drafts and the Storage path until dismissal.
  const [visited, setVisited] = useState(() => new Set(["general"]));
  return (
    <Tabs
      defaultValue="general"
      orientation={isMobile ? "horizontal" : "vertical"}
      activation="manual"
      onValueChange={(value) => {
        if (value && !visited.has(value)) setVisited(new Set(visited).add(value));
      }}
      className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]"
    >
      <div className="min-h-0 overflow-y-auto overscroll-none border-sidebar-border bg-sidebar px-3 pb-3 text-sidebar-foreground max-md:border-b md:border-e">
        <DialogTitle className="ms-2 me-10 flex h-13 items-center md:h-16">Settings</DialogTitle>
        <TabsList
          aria-label="Settings sections"
          className="flex gap-1 max-md:flex-wrap md:flex-col"
        >
          {sections.map(({ value, label, icon: Icon }) => (
            <TabsTab
              key={value}
              value={value}
              aria-label={label}
              className={buttonVariants({
                variant: "sidebar",
                size: "lg",
                className:
                  "h-10 min-w-0 flex-auto gap-2 px-1 max-md:min-w-fit font-normal sm:px-2 text-muted-foreground-strong focus-visible:ring-primary data-selected:bg-emphasis data-selected:font-medium data-selected:text-emphasis-foreground md:h-8 md:flex-none md:justify-start",
              })}
            >
              <Icon aria-hidden="true" className="size-4 max-sm:hidden" />
              {isMobile && value === "usage" ? "Usage" : label}
            </TabsTab>
          ))}
        </TabsList>
      </div>
      {sections.map(({ value, label, content: Content }) => (
        <TabsPanel
          key={value}
          value={value}
          keepMounted={visited.has(value)}
          className="flex min-h-0 min-w-0 flex-col px-5 pb-5 outline-ring -outline-offset-2 focus-visible:outline-2 md:px-6 md:pb-6"
        >
          <h3 className="flex h-16 shrink-0 items-center font-heading text-sm font-medium max-md:sr-only">
            {label}
          </h3>
          <div
            className={cn(
              "-my-1 flex min-h-0 flex-1 flex-col py-1 max-md:mt-4",
              value !== "storage" &&
                "relative -ms-1 -me-3 overflow-y-auto overscroll-none ps-1 pe-3",
            )}
          >
            <Content />
          </div>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { isMobile } = useSidebar();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        variant="split"
        showCloseButton={false}
        initialFocus='[role="tab"][aria-selected="true"]'
        finalFocus={isMobile ? '[data-sidebar="trigger"]' : "[data-settings-trigger]"}
      >
        <SettingsSections />
        <DialogClose
          render={
            <Button
              variant="ghost"
              className="absolute end-3 top-2.5 md:end-4 md:top-4"
              size="icon-lg"
            />
          }
        >
          <XIcon aria-hidden="true" />
          <span className="sr-only">Close settings</span>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
