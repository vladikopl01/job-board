"use client";

import { useQuery } from "@tanstack/react-query";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { RequestMessage } from "@/components/inline-command";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NotFoundContent } from "@/components/not-found-content";
import { MeasuredSkeleton } from "@/components/measured-skeleton";
import { JobsClient } from "@/features/jobs/jobs-client";

import { listBoards, boardErrorMessage } from "./api";
import { BoardRow } from "./board-row";
import { boardSample } from "./board-loading-samples";
import { boardsQueryKey, useDeleteBoard } from "./queries";

export function BoardDetailsClient({ id }: { id: string }) {
  const [announcement, setAnnouncement] = useState("");
  const router = useRouter();
  const deletion = useDeleteBoard();
  const query = useQuery({ queryKey: boardsQueryKey, queryFn: listBoards });
  const board = query.data?.find((item) => item.id === id);
  if (!board && (deletion.isPending || deletion.isSuccess)) {
    return (
      <output className="block text-sm text-muted-foreground">Returning to archived boards…</output>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {query.isPending ? (
        <MeasuredSkeleton label="Loading board">
          <BoardRow board={boardSample} presentation="detail" onStatus={setAnnouncement} />
        </MeasuredSkeleton>
      ) : null}
      {query.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            <RequestMessage>{boardErrorMessage(query.error)}</RequestMessage>
          </AlertDescription>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </Alert>
      ) : null}
      {query.isSuccess && !board ? (
        <NotFoundContent
          title="Board not found"
          description="This board isn’t in your local workspace. Choose one of your tracked boards to continue."
        />
      ) : null}
      {board ? (
        <>
          <BoardRow
            board={board}
            presentation="detail"
            onStatus={setAnnouncement}
            archivedAction={(disabled) => (
              <DeleteBoardDialog
                name={board.displayName}
                disabled={disabled}
                deletion={deletion}
                onConfirm={() =>
                  deletion.mutate(board.id, {
                    onSuccess: () => router.replace("/boards?view=archived"),
                  })
                }
              />
            )}
          />
          {board.archivedAt ? (
            <Alert>
              <AlertDescription>
                This board is archived. Its retained postings are available in History.
              </AlertDescription>
            </Alert>
          ) : null}
          <section className="flex min-w-0 flex-col gap-4" aria-label="Board jobs">
            <h2 className="text-lg font-semibold">Jobs</h2>
            <JobsClient boardId={board.id} defaultView={board.archivedAt ? "history" : "open"} />
          </section>
        </>
      ) : null}
    </div>
  );
}

function DeleteBoardDialog({
  name,
  disabled,
  deletion,
  onConfirm,
}: {
  name: string;
  disabled: boolean;
  deletion: Pick<ReturnType<typeof useDeleteBoard>, "error" | "isPending" | "reset">;
  onConfirm: () => void;
}) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      onOpenChange={(open, details) => {
        if (open) deletion.reset();
        else if (deletion.isPending) details.cancel();
      }}
    >
      <DialogTrigger
        disabled={disabled}
        render={<Button type="button" variant="destructive" aria-label={`Delete ${name}`} />}
      >
        <Trash2Icon aria-hidden="true" data-icon="inline-start" />
        Delete
      </DialogTrigger>
      <DialogContent initialFocus={() => cancelButton.current} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle wrap="anywhere">Delete {name}?</DialogTitle>
          <DialogDescription>
            This permanently deletes the board, its saved postings, and its refresh history from
            this workspace.
          </DialogDescription>
        </DialogHeader>
        {deletion.error ? (
          <Alert variant="destructive">
            <AlertDescription>
              <RequestMessage>{boardErrorMessage(deletion.error)}</RequestMessage>
            </AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <DialogClose
            ref={cancelButton}
            disabled={deletion.isPending}
            render={<Button type="button" variant="outline" />}
          >
            Cancel
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={deletion.isPending}
            focusableWhenDisabled
            onClick={onConfirm}
          >
            {deletion.isPending ? "Deleting…" : "Delete board"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
