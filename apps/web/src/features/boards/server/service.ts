import "server-only";

import { randomUUID } from "node:crypto";
import { boards, postings, refreshTasks } from "@job-board/db/schema";
import { identifyBoardUrl, type BoardSource } from "@job-board/job-boards";
import { and, desc, eq, inArray } from "drizzle-orm";

import { getDatabase } from "@/server/database";
import { abortBoardRefresh } from "@/features/refresh/server/cancellation";
import { enqueueRefresh } from "@/features/refresh/server/store";

import {
  boardCreateSchema,
  boardDeleteSchema,
  boardIdSchema,
  boardPatchSchema,
  type Board,
} from "../schemas";
import { BoardRequestError, invalidInput } from "./errors";

export function listBoards(): Board[] {
  return getDatabase().select().from(boards).orderBy(desc(boards.createdAt), desc(boards.id)).all();
}

export function createBoard(input: unknown): Board {
  const parsed = boardCreateSchema.safeParse(input);
  if (!parsed.success) throw invalidInput(parsed.error);

  const source = normalizeSource(parsed.data.url);
  const db = getDatabase();
  const now = new Date().toISOString();
  return db.transaction(
    (transaction) => {
      assertSourceAvailable(transaction, source);
      const board = transaction
        .insert(boards)
        .values({
          id: randomUUID(),
          ...source,
          displayName: parsed.data.displayName,
          createdAt: now,
          updatedAt: now,
          archivedAt: null,
        })
        .returning()
        .get();
      if (!board) throw new Error("Board creation did not return the saved record.");
      enqueueRefresh({ db, boardId: board.id, requestSource: "manual", now });
      return board;
    },
    { behavior: "immediate" },
  );
}

export function updateBoard({ id, input }: { id: string; input: unknown }) {
  const parsedId = boardIdSchema.safeParse(id);
  if (!parsedId.success) throw invalidInput(parsedId.error);
  const parsed = boardPatchSchema.safeParse(input);
  if (!parsed.success) throw invalidInput(parsed.error);

  const source = parsed.data.url === undefined ? undefined : normalizeSource(parsed.data.url);
  const db = getDatabase();
  const saved = db.transaction(
    (transaction) => {
      const current = transaction.select().from(boards).where(eq(boards.id, parsedId.data)).get();
      if (!current) throw boardNotFound();

      const displayName = parsed.data.displayName ?? current.displayName;
      const archived = parsed.data.archived ?? current.archivedAt !== null;
      const stateChanged = archived !== (current.archivedAt !== null);
      const newSource = source?.canonicalUrl === current.canonicalUrl ? undefined : source;
      if (!newSource && !stateChanged && displayName === current.displayName) {
        return { board: current, refreshQueued: false };
      }

      if (newSource) {
        if (archived || current.archivedAt !== null) {
          throw new BoardRequestError({
            status: 409,
            error: { code: "BOARD_ARCHIVED", message: "Change the URL of an active board." },
          });
        }
        assertSourceAvailable(transaction, newSource);
      }

      const now = new Date().toISOString();
      const archivedAt = archived ? (current.archivedAt ?? now) : null;
      if ((stateChanged && archived) || newSource) {
        transaction
          .update(refreshTasks)
          .set({
            state: "cancelled",
            phase: "finished",
            finishedAt: now,
            ownerToken: null,
            leaseExpiresAt: null,
          })
          .where(
            and(
              eq(refreshTasks.boardId, current.id),
              inArray(refreshTasks.state, ["queued", "running"]),
            ),
          )
          .run();
      }
      const board = transaction
        .update(boards)
        .set({
          ...newSource,
          displayName,
          archivedAt,
          updatedAt: now,
          lastSuccessfulRefreshAt: newSource ? null : current.lastSuccessfulRefreshAt,
          refreshGeneration: current.refreshGeneration + (stateChanged || newSource ? 1 : 0),
        })
        .where(eq(boards.id, current.id))
        .returning()
        .get();
      if (!board) throw new Error("Board update did not return the saved record.");

      if (newSource) {
        // Keep old jobs and refresh history attributed to the source that produced them.
        const previousId = randomUUID();
        transaction
          .insert(boards)
          .values({ ...current, id: previousId, archivedAt: now, updatedAt: now })
          .run();
        transaction
          .update(postings)
          .set({ boardId: previousId })
          .where(eq(postings.boardId, id))
          .run();
        transaction
          .update(refreshTasks)
          .set({ boardId: previousId })
          .where(eq(refreshTasks.boardId, id))
          .run();
        enqueueRefresh({ db, boardId: id, requestSource: "manual", now });
      }
      return { board, refreshQueued: Boolean(newSource) };
    },
    { behavior: "immediate" },
  );
  if (parsed.data.archived === true || saved.refreshQueued) abortBoardRefresh(saved.board.id);
  return saved;
}

function normalizeSource(url: string): BoardSource {
  const identified = identifyBoardUrl(url);
  if (identified.success) return identified.source;
  throw new BoardRequestError({
    status: 400,
    error: {
      code: "INVALID_INPUT",
      message: identified.message,
      fieldErrors: { url: [identified.message] },
    },
  });
}

function assertSourceAvailable(
  db: Pick<ReturnType<typeof getDatabase>, "select">,
  source: BoardSource,
) {
  const existing = db
    .select({ id: boards.id, archivedAt: boards.archivedAt })
    .from(boards)
    .where(
      and(
        eq(boards.provider, source.provider),
        eq(boards.sourceHost, source.sourceHost),
        eq(boards.boardKey, source.boardKey),
      ),
    )
    .get();
  if (!existing) return;

  throw new BoardRequestError({
    status: 409,
    error: {
      code: "DUPLICATE_BOARD",
      message: existing.archivedAt
        ? "This board is already saved in your archive. Restore it to track it again."
        : "This board is already in your tracking list.",
      existingBoard: { id: existing.id, archived: existing.archivedAt !== null },
    },
  });
}

export function deleteArchivedBoard({ id, input }: { id: string; input: unknown }) {
  const parsedId = boardIdSchema.safeParse(id);
  if (!parsedId.success) throw invalidInput(parsedId.error);
  const parsed = boardDeleteSchema.safeParse(input);
  if (!parsed.success) throw invalidInput(parsed.error);

  const boardId = parsedId.data;
  getDatabase().transaction(
    (transaction) => {
      const current = transaction
        .select({ archivedAt: boards.archivedAt })
        .from(boards)
        .where(eq(boards.id, boardId))
        .get();
      if (!current) throw boardNotFound();
      if (current.archivedAt === null) {
        throw new BoardRequestError({
          status: 409,
          error: {
            code: "BOARD_NOT_ARCHIVED",
            message: "Archive this board before deleting it.",
          },
        });
      }

      transaction.delete(postings).where(eq(postings.boardId, boardId)).run();
      transaction.delete(refreshTasks).where(eq(refreshTasks.boardId, boardId)).run();
      const result = transaction.delete(boards).where(eq(boards.id, boardId)).run();
      if (result.changes !== 1) throw new Error("The board was not removed.");
    },
    { behavior: "immediate" },
  );
  abortBoardRefresh(boardId);
}

function boardNotFound() {
  return new BoardRequestError({
    status: 404,
    error: {
      code: "NOT_FOUND",
      message: "This board was not found. Reload the list and retry.",
    },
  });
}
