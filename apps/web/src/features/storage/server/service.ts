import "server-only";
import { lstat } from "node:fs/promises";
import { join } from "node:path";
import { resolveDatabasePaths } from "@job-board/db/paths";
import {
  agentSettings,
  boardRefreshSettings,
  boards,
  postings,
  refreshTasks,
  interviews,
  interviewMessages,
  interviewSuggestions,
  profileState,
  profileSections,
  profileGroups,
  profileStatements,
  profileSources,
  hiddenRepositories,
  examinedEvidence,
} from "@job-board/db/schema";
import { eq, getTableColumns, inArray, sql } from "drizzle-orm";
import type { AnySQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { z } from "zod";
import { cancelInterview, type Database, type Store } from "@/features/interviews/server/store";
import { deleteUpload } from "@/features/sources/server/service";
import { pdfCachePath, removePdfCache, verifyOriginal } from "@/features/sources/server/upload";

type Item = {
  id: string;
  label: string;
  category: "jobs" | "profile" | "interviews" | "uploads" | "cache";
  bytes: number | null;
};
export const cleanupSchema = z.strictObject({
  action: z.enum(["delete-interviews", "clear-cache", "delete-uploads"]),
  ids: z.array(z.uuid()).min(1).max(10000),
});

// Accumulate logical UTF-8 bytes inside SQLite. No posting bodies or interview text leave the query.
function size(table: SQLiteTable) {
  const parts = Object.values(getTableColumns(table)).map(
    (column) => sql`coalesce(length(cast(${column} as blob)),0)`,
  );
  return sql<number>`coalesce(sum(${sql.join(parts, sql` + `)}),0)`.mapWith(Number);
}

function breakdown(db: Store) {
  const items: Item[] = [];
  function grouped(table: SQLiteTable, parent: AnySQLiteColumn<{ data: string; notNull: true }>) {
    return db
      .select({ id: parent, bytes: size(table) })
      .from(table)
      .groupBy(parent)
      .all();
  }
  function add(
    category: Item["category"],
    rows: { id: string; label: string }[],
    ...data: { id: string; bytes: number }[][]
  ) {
    const totals = new Map<string, number>();
    for (const group of data)
      for (const { id, bytes } of group) totals.set(id, (totals.get(id) ?? 0) + bytes);
    for (const { id, label } of rows)
      items.push({ category, id, label, bytes: totals.get(id) ?? 0 });
  }
  add(
    "jobs",
    db.select({ id: boards.id, label: boards.displayName }).from(boards).all(),
    grouped(boards, boards.id),
    grouped(postings, postings.boardId),
    grouped(refreshTasks, refreshTasks.boardId),
  );
  add(
    "profile",
    db.select({ id: profileSections.id, label: profileSections.title }).from(profileSections).all(),
    grouped(profileSections, profileSections.id),
    grouped(profileGroups, profileGroups.sectionId),
    grouped(profileStatements, profileStatements.sectionId),
  );
  add(
    "interviews",
    db.select({ id: interviews.id, label: interviews.topic }).from(interviews).all(),
    grouped(interviews, interviews.id),
    grouped(interviewMessages, interviewMessages.interviewId),
    grouped(interviewSuggestions, interviewSuggestions.interviewId),
  );
  function total(table: SQLiteTable) {
    return (
      db
        .select({ bytes: size(table) })
        .from(table)
        .get()?.bytes ?? 0
    );
  }
  const settings = total(boardRefreshSettings);
  if (settings)
    items.push({ category: "jobs", id: "refresh", label: "Refresh settings", bytes: settings });
  const metadata =
    total(profileSources) +
    total(hiddenRepositories) +
    total(profileState) +
    total(examinedEvidence) +
    total(agentSettings);
  if (metadata)
    items.push({
      category: "profile",
      id: "settings",
      label: "Sources and preferences",
      bytes: metadata,
    });
  const uploads = db
    .select({ id: profileSources.id, label: profileSources.label })
    .from(profileSources)
    .where(eq(profileSources.kind, "file"))
    .all();
  return { items, uploads };
}

async function fileSize(path: string, id: string) {
  try {
    if (!z.uuid().safeParse(id).success || !(await lstat(path)).isDirectory()) return null;
    const file = await lstat(join(path, id));
    return file.isFile() ? file.size : null;
  } catch {
    return null;
  }
}

export async function storageOverview(
  db: Database,
  directory = resolveDatabasePaths().dataDirectory,
) {
  const { items, uploads } = db.transaction(breakdown);
  for (const upload of uploads) {
    const bytes = await fileSize(join(directory, "uploads"), upload.id);
    items.push({ ...upload, category: "uploads", bytes });
    if (/\.pdf$/i.test(upload.label)) {
      const cached = await cacheSize(directory, upload.id);
      if (cached !== undefined)
        items.push({ ...upload, category: "cache", bytes: bytes === null ? null : cached });
    }
  }
  return { items, estimated: true };
}

async function cacheSize(directory: string, id: string) {
  try {
    const file = await lstat(await pdfCachePath(directory, id));
    return file.isFile() ? file.size : null;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    return null;
  }
}

export function deleteInterviews(db: Database, ids: string[]) {
  // Removing the parent revokes the worker's claim and cascades messages and suggestions in one write.
  db.delete(interviews).where(inArray(interviews.id, ids)).run();
  for (const id of ids) cancelInterview(id);
}

export async function cleanup(
  db: Database,
  command: z.infer<typeof cleanupSchema>,
  directory = resolveDatabasePaths().dataDirectory,
) {
  const ids = [...new Set(command.ids)];
  if (command.action === "delete-interviews") {
    deleteInterviews(db, ids);
    return true;
  }
  let success = true;
  for (const id of ids) {
    try {
      if (command.action === "delete-uploads") await deleteUpload(db, id, directory);
      else {
        const source = db.select().from(profileSources).where(eq(profileSources.id, id)).get();
        if (
          source?.kind !== "file" ||
          !/\.pdf$/i.test(source.label) ||
          !(await cacheSize(directory, id))
        ) {
          success = false;
          continue;
        }
        await verifyOriginal(directory, id, source.value);
        await removePdfCache(directory, id);
      }
    } catch {
      success = false;
    }
  }
  return success;
}
