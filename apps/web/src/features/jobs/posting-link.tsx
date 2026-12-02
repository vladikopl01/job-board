import type { ComponentProps } from "react";
import { EntityLink } from "@/components/ui/entity-link";

// Keep a real URL for new-tab/modifier clicks while ordinary activation opens the reader.
export function PostingLink({
  onOpen,
  ...props
}: Pick<
  ComponentProps<typeof EntityLink>,
  "href" | "children" | "aria-current" | "variant" | "stretch" | "tooltip" | "overflowRef"
> & {
  onOpen: (() => void) | undefined;
}) {
  return (
    <EntityLink
      data-row-link
      {...props}
      scroll={false}
      onClick={(event) => {
        if (
          !onOpen ||
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        onOpen();
      }}
    />
  );
}
