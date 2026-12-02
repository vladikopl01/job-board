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
  type ComboboxProps,
} from "@ui-sdk/react/combobox";
import { cn } from "cn";
import { Check, SearchIcon } from "lucide-react";
import { createContext, useContext, useRef, useState, type ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";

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
        onOpenChange={(open, { reason }) => {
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
        }}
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

function FacetedContent({ className, ...props }: ComponentProps<typeof ComboboxContent>) {
  const anchor = useContext(FacetedAnchorContext);

  return (
    <ComboboxContent
      anchor={anchor?.button ?? null}
      align="start"
      className={cn(
        "w-50 min-w-0 max-w-(--available-width) origin-(--transform-origin) overflow-auto rounded-lg border-0 bg-popover p-0.5 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-[opacity,scale] duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
        className,
      )}
      {...props}
    />
  );
}

function FacetedInput({ className, ...props }: ComponentProps<typeof ComboboxInput>) {
  return (
    <div className="m-1 mb-0 flex h-7 items-center gap-1.5 rounded-md bg-muted px-1.5">
      <SearchIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <ComboboxInput
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- Focus search after the user opens the popup.
        autoFocus
        className={cn(
          "size-full min-w-0 border-0 bg-transparent p-0 text-xs/relaxed shadow-none outline-hidden placeholder:text-muted-foreground focus-visible:ring-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function FacetedList({ className, ...props }: ComponentProps<typeof ComboboxList>) {
  return (
    <ComboboxList
      className={cn("no-scrollbar max-h-72 scroll-py-1 overflow-y-auto p-1", className)}
      {...props}
    />
  );
}

function FacetedEmpty({ className, ...props }: ComponentProps<typeof ComboboxEmpty>) {
  return <ComboboxEmpty className={cn("py-6 text-center text-xs/relaxed", className)} {...props} />;
}

function FacetedItem({ className, ...props }: ComponentProps<typeof ComboboxItem<string>>) {
  return (
    <ComboboxItem
      className={cn(
        "group/faceted-item relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-xs outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted data-highlighted:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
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
