"use client";

import {
  createTriggerMenuController,
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuInput,
  TriggerMenuItem,
  TriggerMenuList,
  TriggerMenuStatus,
  type TriggerMenuDataItem,
} from "@ui-sdk/react/trigger-menu";
import type { LucideIcon } from "lucide-react";
import { Badge } from "./badge";
import { useMemo, useState, type ComponentProps } from "react";
import { InputGroupTextarea } from "./input-group";
import { usePopupMotionRef } from "./popup-motion";

type MentionItem = TriggerMenuDataItem<string> & {
  name: string;
  detail: string;
  type: string;
  Icon: LucideIcon;
};

export function MentionInput({
  items,
  anchor,
  ...props
}: ComponentProps<typeof InputGroupTextarea> & {
  items: MentionItem[];
  anchor: HTMLElement | null;
}) {
  const motionRef = usePopupMotionRef("anchored");
  const triggers = useMemo(
    () => [
      {
        char: "$",
        items,
        maxLength: 2048,
        pattern: /[^\s,;!?()[\]{}<>"']/u,
      },
    ],
    [items],
  );
  const [menu] = useState(createTriggerMenuController);
  return (
    <TriggerMenu controller={menu} triggers={triggers}>
      <InputGroupTextarea
        {...props}
        render={
          <TriggerMenuInput
            onInput={(event) => {
              if (!event.nativeEvent.isComposing && event.currentTarget.value.includes("$"))
                menu.setOpen(true);
            }}
          />
        }
      />
      <TriggerMenuStatus className="sr-only" />
      <TriggerMenuContent
        ref={motionRef}
        anchor={anchor}
        side="top"
        align="start"
        sideOffset={4}
        className="z-50 @container max-h-[min(16rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto overscroll-contain scroll-py-1 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none"
      >
        <TriggerMenuList aria-label="Sources">
          {(state) =>
            (state.items as MentionItem[]).map((item) => (
              <TriggerMenuItem
                key={item.value}
                value={item.value}
                label={item.label}
                className="flex h-8 min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-xs outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-1 data-highlighted:ring-ring"
              >
                <span className="max-w-1/2 shrink-0 truncate font-medium">{item.name}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{item.detail}</span>
                <Badge variant="secondary">
                  <item.Icon aria-hidden="true" />
                  <span className="@max-[18rem]:sr-only">{item.type}</span>
                </Badge>
              </TriggerMenuItem>
            ))
          }
        </TriggerMenuList>
      </TriggerMenuContent>
    </TriggerMenu>
  );
}
