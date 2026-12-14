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
      onNavigate={(event) => {
        if (!onOpen) return;
        event.preventDefault();
        onOpen();
      }}
    />
  );
}
