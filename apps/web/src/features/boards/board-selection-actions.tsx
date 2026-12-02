import { ArchiveIcon, ArchiveRestoreIcon, RefreshCwIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { Board } from "./schemas";

export type BoardSelectionAction = "refresh" | "archive" | "restore";

export function BoardSelectionActions({
  boards,
  pending,
  onAction,
  onClear,
}: {
  boards: Board[];
  pending: boolean;
  onAction: (action: BoardSelectionAction, ids: string[], origin: Element) => void;
  onClear: (origin: Element) => void;
}) {
  const activeIds = boards.filter((board) => !board.archivedAt).map((board) => board.id);
  const archivedIds = boards.filter((board) => board.archivedAt).map((board) => board.id);
  const actions = [
    { action: "refresh", label: "Refresh", Icon: RefreshCwIcon, ids: activeIds },
    { action: "archive", label: "Archive", Icon: ArchiveIcon, ids: activeIds },
    { action: "restore", label: "Restore", Icon: ArchiveRestoreIcon, ids: archivedIds },
  ] as const;

  return (
    <fieldset
      aria-label="Selected boards"
      aria-busy={pending}
      className="flex min-w-0 flex-wrap items-center justify-end gap-1"
    >
      <output className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
        {boards.length} selected
      </output>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Clear board selection"
        onClick={(event) => onClear(event.currentTarget)}
      >
        <XIcon aria-hidden="true" />
      </Button>
      {actions
        .filter(({ ids }) => ids.length)
        .map(({ action, label, Icon, ids }) => (
          <Button
            key={action}
            type="button"
            variant={action === "archive" ? "destructive-ghost" : "ghost"}
            size="sm"
            aria-label={`${label} selected boards`}
            disabled={pending}
            focusableWhenDisabled
            onClick={(event) => onAction(action, ids, event.currentTarget)}
          >
            <Icon aria-hidden="true" data-icon="inline-start" />
            {label}
          </Button>
        ))}
    </fieldset>
  );
}
