import Link from "next/link";
import type { ComponentProps } from "react";
import { DataTableEntityLink } from "@/components/data-table/data-table-entity-link";

// Keep a real URL for new-tab/modifier clicks while ordinary activation opens the reader.
export function PostingLink({
  onOpen,
  presentation = "text",
  ...props
}: Pick<ComponentProps<typeof Link>, "href" | "children" | "className" | "aria-current"> & {
  onOpen: (() => void) | undefined;
  presentation?: "text" | "button";
}) {
  const PostingAnchor = presentation === "button" ? DataTableEntityLink : Link;
  return (
    <PostingAnchor
      data-row-link
      {...props}
      prefetch={false}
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
