"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
  createComboboxController,
  type ComboboxProps,
} from "@ui-sdk/react/combobox";
import { cn } from "cn";
import { Check } from "lucide-react";
import { createContext, useContext, useRef, useState, type ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";
import { InputGroupInput } from "@/components/ui/input-group";
import { useAnchoredPopup, usePopupMotionRef } from "@/components/ui/popup-motion";
import { SearchField } from "@/components/ui/search-field";

type FacetedProps = Omit<
  ComboboxProps<string, boolean>,
  "query" | "onQueryChange" | "onValueChange" | "onOpenChange" | "onOpenChangeComplete"
> & {
  onOpenChange?: (open: boolean) => void;
  onValueChange?: (value: string | string[] | null) => void;
  deselectable?: boolean;
};

const FacetedAnchorContext = createContext<{
  button: HTMLButtonElement | null;
  setButton: (button: HTMLButtonElement | null) => void;
} | null>(null);

function Faceted({ deselectable, onOpenChange, onValueChange, ...props }: FacetedProps) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [query, setQuery] = useState("");
  const restoreFocus = useRef(false);
  const didSelectNewValue = useRef(false);

  const handleOpenChange: ComboboxProps<string, boolean>["onOpenChange"] = (open, { reason }) => {
    if (open) {
      didSelectNewValue.current = false;
      setQuery("");
    } else {
      // The SDK reports an item press on dismissal even when the value is unchanged.
      if (deselectable && reason === "item-press" && !didSelectNewValue.current) {
        onValueChange?.(null);
      }
      restoreFocus.current =
        reason === "escape-key" || reason === "item-press" || reason === "trigger-press";
    }
    onOpenChange?.(open);
  };
  const popup = useAnchoredPopup(
    { ...props, onOpenChange: handleOpenChange },
    createComboboxController<string, boolean>,
  );

  return (
    <FacetedAnchorContext.Provider value={{ button, setButton }}>
      <Combobox<string, boolean>
        autoHighlight="always"
        keepQuery
        loop
        {...props}
        query={query}
        onQueryChange={setQuery}
        onValueChange={(value, details) => {
          if (details.reason !== "item-press") {
            details.cancel();
            return;
          }
          didSelectNewValue.current = true;
          onValueChange?.(value);
        }}
        {...popup}
        onOpenChangeComplete={(open) => {
          if (!open && restoreFocus.current) button?.focus({ preventScroll: true });
        }}
      />
    </FacetedAnchorContext.Provider>
  );
}

function FacetedTrigger({
  className,
  variant = "default",
  ...props
}: Omit<ComponentProps<typeof ComboboxTrigger>, "ref"> & {
  variant?: "default" | "field";
}) {
  const anchor = useContext(FacetedAnchorContext);

  return (
    <ComboboxTrigger
      ref={anchor?.setButton}
      className={cn(
        variant === "field" &&
          buttonVariants({ variant: "outline", className: "h-auto min-h-7 w-full py-0.5" }),
        "justify-between text-start",
        className,
      )}
      {...props}
    />
  );
}

function FacetedContent({ className, ref, ...props }: ComponentProps<typeof ComboboxContent>) {
  const anchor = useContext(FacetedAnchorContext);
  const motionRef = usePopupMotionRef("anchored", ref);

  return (
    <ComboboxContent
      ref={motionRef}
      anchor={anchor?.button ?? null}
      align="start"
      className={cn(
        "flex max-h-(--available-height) w-50 max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-lg border-0 bg-popover p-0.5 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10",
        className,
      )}
      {...props}
    />
  );
}

function FacetedInput(props: Omit<ComponentProps<typeof ComboboxInput>, "render">) {
  return (
    <div className="p-1 pb-0">
      <SearchField>
        <ComboboxInput
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- Focus search after the user opens the popup.
          autoFocus
          {...props}
          render={<InputGroupInput />}
        />
      </SearchField>
    </div>
  );
}

function FacetedList({ className, ...props }: ComponentProps<typeof ComboboxList>) {
  return (
    <ComboboxList
      className={cn(
        "max-h-72 min-h-0 scroll-py-1 overflow-x-hidden overflow-y-auto overscroll-contain p-1 outline-none scrollbar-none",
        className,
      )}
      {...props}
    />
  );
}

function FacetedEmpty({ className, ...props }: ComponentProps<typeof ComboboxEmpty>) {
  return (
    <ComboboxEmpty
      className={cn("text-center text-xs/relaxed data-empty:py-6", className)}
      {...props}
    />
  );
}

function FacetedItem({ className, ...props }: ComponentProps<typeof ComboboxItem<string>>) {
  return (
    <ComboboxItem
      className={cn(
        "group/faceted-item relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-xs outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted data-highlighted:text-foreground data-highlighted:*:[svg]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function FacetedItemIndicator({ children }: { children?: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="ml-auto grid place-items-center *:col-start-1 *:row-start-1"
    >
      {children != null && (
        <span className="font-mono text-xs group-data-selected/faceted-item:invisible">
          {children}
        </span>
      )}
      <ComboboxItemIndicator>
        <Check aria-hidden="true" />
      </ComboboxItemIndicator>
    </span>
  );
}

function FacetedBadge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="faceted-badge"
      className={cn(
        "flex min-h-5 w-fit max-w-full min-w-0 items-center justify-center gap-1 rounded-sm bg-input/60 px-1.5 py-0.5 text-xs font-medium wrap-anywhere whitespace-normal text-foreground [&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export {
  Faceted,
  FacetedBadge,
  FacetedContent,
  FacetedEmpty,
  FacetedInput,
  FacetedItem,
  FacetedItemIndicator,
  FacetedList,
  FacetedTrigger,
};
