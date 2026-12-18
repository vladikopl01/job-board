import "server-only";

import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "@job-board/db";
import { resolveDatabasePaths } from "@job-board/db/paths";
import { profileSources } from "@job-board/db/schema";
import { and, desc, eq, isNull } from "drizzle-orm";

import { sourceMentions } from "../mentions";
import { sourceCommand } from "../schemas";
import { hiddenRepositoryNames, isRepositoryHidden } from "./hidden-repositories";
import { githubEvidence, githubSurvey } from "./github";
import { readPage } from "./page";
import { SourceError, type Source, type ResearchChoice, type SourceEvidence } from "./types";
import { readUpload, removePdfCache, removeUpload, saveUpload, verifyOriginal } from "./upload";
import { openDocument } from "./open-document";

export { SourceError, type ResearchChoice, type SourceEvidence };

type Database = Pick<DatabaseConnection["db"], "select" | "insert" | "update" | "delete">;

const active = isNull(profileSources.disconnectedAt);
const reading = new Map<string, Set<AbortController>>();

export function listSources(db: Database) {
  return db
    .select()
    .from(profileSources)
    .where(active)
    .orderBy(desc(profileSources.createdAt))
    .all();
}

function authorized(db: Database, sourceId: string) {
  return db
    .select()
    .from(profileSources)
    .where(and(eq(profileSources.id, sourceId), active))
    .get();
}

export function isSourceAuthorized(db: Database, sourceId: string) {
  return !!authorized(db, sourceId);
}

export async function connectSource(
  db: Database,
  input: unknown,
  signal: AbortSignal,
  dataDirectory = resolveDatabasePaths().dataDirectory,
) {
  const parsed = sourceCommand.safeParse(input);
  if (!parsed.success || parsed.data.kind === "disconnect" || parsed.data.kind === "open-file") {
    throw new SourceError("Check the source details and try again.");
  }
  const command = parsed.data;
  const id = randomUUID();
  const kind = command.kind;
  let value: string;
  let label: string;
  if (command.kind === "file") {
    label = command.name;
    value = await saveUpload(dataDirectory, id, label, command.content, signal);
  } else {
    label = command.kind === "github" ? "@" + command.value : command.value;
    value = command.value;
    if (command.kind === "repository" && command.username) {
      value += "@" + command.username;
      label += " · @" + command.username;
    }
  }
  try {
    signal.throwIfAborted();
    const source = db
      .insert(profileSources)
      .values({
        id,
        kind,
        value,
        label,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing()
      .returning()
      .get();
    if (!source) throw new SourceError("This source is already connected.");
    return source;
  } catch (error) {
    if (kind === "file") {
      await removeUpload(dataDirectory, id);
      if (value.includes(".")) await removePdfCache(dataDirectory, id);
    }
    throw error;
  }
}

export async function openSourceFile(
  db: Database,
  id: string,
  signal: AbortSignal,
  directory = resolveDatabasePaths().dataDirectory,
) {
  return withAccess(db, id, signal, async (source, access) => {
    if (source.kind !== "file") throw new SourceError("Choose an uploaded file.");
    const bytes = await verifyOriginal(directory, source.id, source.value, access);
    await openDocument(source.label, bytes, access);
  });
}

export function disconnectSource(db: Database, sourceId: string) {
  const source = authorized(db, sourceId);
  if (!source) return;
  if (source.kind === "file") {
    db.update(profileSources)
      .set({ disconnectedAt: new Date().toISOString() })
      .where(eq(profileSources.id, sourceId))
      .run();
  } else {
    db.delete(profileSources).where(eq(profileSources.id, sourceId)).run();
  }
  for (const controller of reading.get(sourceId) ?? []) controller.abort();
}

export async function deleteUpload(
  db: Database,
  id: string,
  dataDirectory = resolveDatabasePaths().dataDirectory,
) {
  const row = db
    .select()
    .from(profileSources)
    .where(and(eq(profileSources.id, id), eq(profileSources.kind, "file")))
    .get();
  if (!row) throw new SourceError("Upload not found.");
  disconnectSource(db, id);
  if (row.value.includes(".")) await removePdfCache(dataDirectory, id);
  await removeUpload(dataDirectory, id);
  db.delete(profileSources).where(eq(profileSources.id, id)).run();
}

async function withAccess<T>(
  db: Database,
  id: string,
  signal: AbortSignal,
  action: (source: Source, signal: AbortSignal) => Promise<T>,
) {
  signal.throwIfAborted();
  const source = authorized(db, id);
  if (!source) throw new SourceError("This source was disconnected.");
  const controller = new AbortController();
  const pending = reading.get(id) ?? new Set<AbortController>();
  pending.add(controller);
  reading.set(id, pending);
  try {
    const result = await action(source, AbortSignal.any([signal, controller.signal]));
    signal.throwIfAborted();
    if (!isSourceAuthorized(db, id)) throw new SourceError("This source was disconnected.");
    return result;
  } catch (error) {
    signal.throwIfAborted();
    if (controller.signal.aborted) throw new SourceError("This source was disconnected.");
    if (error instanceof SourceError) throw error;
    throw new SourceError("Couldn’t read this source. Check access and try again.");
  } finally {
    pending.delete(controller);
    if (!pending.size) reading.delete(id);
  }
}

export function surveySource(
  db: Database,
  sourceId: string,
  signal: AbortSignal,
  steering?: string,
): Promise<ResearchChoice[]> {
  return withAccess(db, sourceId, signal, async (source, scope) => {
    if (source.kind === "github" || source.kind === "repository") {
      const connections =
        source.kind === "github" && steering?.includes("$")
          ? sourceMentions(listSources(db))
          : undefined;
      return githubSurvey(source, scope, steering, hiddenRepositoryNames(db), connections);
    }
    const reason = {
      employer: "Understand the company’s work",
      social: "Review your public profile",
      website: "Find projects on your website",
      file: "Check supplied experience and dates",
    }[source.kind];
    return [{ sourceId, key: sourceId, label: source.label, reason }];
  });
}

export function readEvidence(
  db: Database,
  choice: ResearchChoice,
  signal: AbortSignal,
  dataDirectory = resolveDatabasePaths().dataDirectory,
): Promise<SourceEvidence> {
  return withAccess(db, choice.sourceId, signal, async (source, scope) => {
    if (source.kind === "github" || source.kind === "repository") {
      if (isRepositoryHidden(db, choice.key)) throw new SourceError("This repository is hidden.");
      return githubEvidence(source, choice, scope);
    }
    if (choice.key !== source.id) throw new SourceError("Source selection changed. Try again.");
    if (source.kind === "file") {
      return {
        key: "file:" + source.value.split(".")[0],
        text: await readUpload(
          dataDirectory,
          source.id,
          source.label,
          source.value,
          scope,
          () => !scope.aborted && isSourceAuthorized(db, source.id),
        ),
        attribution:
          "Candidate-supplied document. Distinguish personal contributions and team results.",
      };
    }
    const employer = source.kind === "employer";
    return {
      key: "page:" + source.value,
      text: await readPage(source.value, scope),
      attribution: employer
        ? "Context only. The employer’s public page cannot establish what the candidate did."
        : "Candidate-supplied page. Use only facts explicitly attributable to the candidate.",
      contextOnly: employer,
    };
  });
}
