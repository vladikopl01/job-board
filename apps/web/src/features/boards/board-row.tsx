import { cn } from "cn";
import { ArchiveIcon, ArchiveRestoreIcon, ExternalLinkIcon, PencilIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { BoardRefreshButton, BoardRefreshFeedback } from "@/features/refresh/board-refresh";

import { boardErrorMessage } from "./api";
import { BoardFormDialogContent } from "./board-form";
import { ProviderBadge } from "./provider-badge";
import { useUpdateBoard } from "./queries";
import type { Board } from "./schemas";

type BoardStatus = (message: string, origin?: Element) => void;

export function BoardRow({
  board,
  onStatus,
  presentation = "list",
  archivedAction,
}: {
  board: Board;
  onStatus: BoardStatus;
  presentation?: "list" | "card" | "detail";
  archivedAction?: (disabled: boolean) => ReactNode;
}) {
  const detail = presentation === "detail";
  const Heading = detail ? "h1" : "h3";
  const Container = detail ? "header" : "article";
  const update = useUpdateBoard();
  const archived = board.archivedAt !== null;

  async function changeArchiveState() {
    try {
      const saved = await update.mutateAsync({ id: board.id, input: { archived: !archived } });
      onStatus(`${saved.displayName} ${saved.archivedAt === null ? "restored" : "archived"}.`);
      document.getElementById("board-status-filter")?.focus();
    } catch {
      // Only a confirmed response moves this board between views.
    }
  }

  return (
    <Container
      id={`board-${board.id}`}
      tabIndex={-1}
      aria-labelledby={`board-name-${board.id}`}
      className={cn(
        "relative isolate flex min-w-0 flex-col gap-4 outline-ring focus-visible:outline-2 focus-visible:outline-offset-4",
        detail ? "pb-6" : "min-h-40 cursor-pointer rounded-xl border p-4 hover:bg-muted/50",
      )}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <div className={cn("min-w-0", !detail && "flex flex-1 items-center gap-1")}>
            <Heading
              id={`board-name-${board.id}`}
              title={board.displayName}
              className={cn(
                "font-semibold",
                presentation === "card" ? "truncate" : "whitespace-pre-wrap wrap-anywhere",
                detail ? "text-3xl leading-tight tracking-tight" : "text-lg leading-normal",
              )}
            >
              {detail ? (
                board.displayName
              ) : (
                <Link
                  href={`/boards/${board.id}${archived ? "?view=history" : ""}`}
                  prefetch={false}
                  className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
                >
                  {board.displayName}
                </Link>
              )}
            </Heading>
            {!detail ? (
              <a
                href={board.canonicalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${board.displayName} source (opens in a new tab)`}
                title="Open source board"
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative z-10")}
              >
                <ExternalLinkIcon aria-hidden="true" />
              </a>
            ) : null}
          </div>
          <ProviderBadge provider={board.provider} sourceHost={board.sourceHost} />
        </div>
        {detail ? (
          <a
            href={board.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 w-fit max-w-full rounded-sm text-sm text-primary outline-ring focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <span className="wrap-anywhere">{board.canonicalUrl}</span>{" "}
            <ExternalLinkIcon aria-hidden="true" className="inline size-3.5" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
      </div>
      {!archived ? (
        <BoardRefreshFeedback id={board.id} lastSuccess={board.lastSuccessfulRefreshAt} />
      ) : null}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {!archived ? (
          <BoardRefreshButton id={board.id} name={board.displayName} disabled={update.isPending} />
        ) : null}
        <div className={cn("relative z-10 flex flex-wrap gap-2", !detail && "ms-auto")}>
          {!archived ? (
            <UpdateBoardDialog board={board} disabled={update.isPending} onStatus={onStatus} />
          ) : null}
          <Button
            type="button"
            variant={archived ? "outline" : "destructive"}
            disabled={update.isPending}
            aria-label={`${archived ? "Restore" : "Archive"} ${board.displayName}`}
            onClick={() => void changeArchiveState()}
          >
            {archived ? (
              <ArchiveRestoreIcon aria-hidden="true" data-icon="inline-start" />
            ) : (
              <ArchiveIcon aria-hidden="true" data-icon="inline-start" />
            )}
            {update.isPending
              ? archived
                ? "Restoring…"
                : "Archiving…"
              : archived
                ? "Restore"
                : "Archive"}
          </Button>
          {archived ? archivedAction?.(update.isPending) : null}
        </div>
      </div>
      {update.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{boardErrorMessage(update.error)}</AlertDescription>
        </Alert>
      ) : null}
    </Container>
  );
}

function UpdateBoardDialog({
  board,
  disabled,
  onStatus,
}: {
  board: Board;
  disabled: boolean;
  onStatus: BoardStatus;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const origin = useRef<Element | null>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (!next && pending) {
          details.cancel();
          return;
        }
        if (next) origin.current = details.trigger ?? document.activeElement;
        setOpen(next);
      }}
    >
      <DialogTrigger
        disabled={disabled}
        render={
          <Button type="button" variant="outline" aria-label={`Update ${board.displayName}`} />
        }
      >
        <PencilIcon aria-hidden="true" data-icon="inline-start" />
        Update
      </DialogTrigger>
      <BoardFormDialogContent
        mode={{ kind: "update", board }}
        pending={pending}
        onPendingChange={setPending}
        onSaved={(saved) => {
          onStatus(`${saved.displayName} updated.`, origin.current ?? undefined);
          setPending(false);
          setOpen(false);
        }}
      />
    </Dialog>
  );
}
