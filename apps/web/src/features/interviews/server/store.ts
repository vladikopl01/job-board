import "server-only";
import { randomUUID } from "node:crypto";
import type { ModelOptions } from "@job-board/ai-codex/options";
import type { DatabaseConnection } from "@job-board/db";
import {
  profileSources,
  interviews,
  interviewMessages as messages,
  interviewSuggestions as suggestions,
} from "@job-board/db/schema";
import { and, asc, desc, eq, gt, gte, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { agentFactSchema, type Profile } from "@/features/profile/schemas";
import { activeProfile, isHiddenChange, repositoryFor } from "@/features/profile/repositories";
import { readProfile, writeAgentFact } from "@/features/profile/server/service";
import { mentionSelection, sourceMentions } from "@/features/sources/mentions";
import type { HistoryQuery, Interview, InterviewCommand } from "../schemas";

export type Database = DatabaseConnection["db"];
export type Store = Pick<Database, "select" | "insert" | "update" | "delete" | "transaction">;
export type Session = typeof interviews.$inferSelect;
export type Claim = {
  id: string;
  owner: string;
  options?: ModelOptions | undefined;
  sourceIds?: string[] | undefined;
};
export class InterviewError extends Error {}

const researchSchema = z.object({
  sources: z.array(z.string()),
  pending: z.array(z.string()),
  reviewedKeys: z.array(z.string()),
  choices: z.array(
    z.object({ sourceId: z.string(), key: z.string(), label: z.string(), reason: z.string() }),
  ),
  steering: z.string(),
  steeringRevision: z.number(),
  paused: z.string().nullable(),
  reviewed: z.number(),
});
export type Research = z.infer<typeof researchSchema>;
export function startResearch(ids: string[], steering: string, revision: number): Research {
  const sources = [...new Set(ids)];
  return {
    sources,
    pending: sources,
    reviewedKeys: [],
    choices: [],
    steering,
    steeringRevision: revision,
    paused: null,
    reviewed: 0,
  };
}

export function researchOf(row: Session) {
  return row.research ? researchSchema.parse(row.research) : null;
}

function publicState(row: Session): Interview {
  const { research, leaseUntil, owner, ...fields } = row;
  const paused = research ? (researchOf(row)?.paused ?? null) : null;
  if (row.state === "running" && (!owner || !leaseUntil || leaseUntil <= Date.now())) {
    return {
      ...fields,
      paused,
      state: "interrupted",
      detail: "Work was interrupted. Retry when you’re ready.",
    };
  }
  return { ...fields, paused };
}

export function session(db: Store, id: string) {
  return db.select().from(interviews).where(eq(interviews.id, id)).get();
}

export function history(db: Store) {
  return db.select().from(interviews).orderBy(desc(interviews.updatedAt)).all().map(publicState);
}

export function details(db: Store, id: string) {
  const row = session(db, id);
  if (!row) throw new InterviewError("This interview is no longer available.");
  const pending = db.select().from(suggestions).where(eq(suggestions.interviewId, id)).all();
  const profile = pending.length ? readProfile(db) : null;
  return {
    interview: publicState(row),
    suggestions: pending.flatMap(({ id, description, change }) => {
      const fact = agentFactSchema.parse(change);
      if (profile && isHiddenChange(profile, fact)) return [];
      const repository = fact.action !== "edit" ? repositoryFor(fact.group) : undefined;
      return [{ id, description, ...(repository && { repository }) }];
    }),
  };
}

function requestBoundary(id: string) {
  return and(
    eq(messages.interviewId, id),
    or(eq(messages.role, "candidate"), isNotNull(messages.requestId)),
  );
}

export function requestSequences(db: Store, id: string) {
  const seq = messages.sequence;
  return db
    .select({ sequence: seq })
    .from(messages)
    .where(requestBoundary(id))
    .orderBy(asc(seq))
    .all()
    .map((row) => row.sequence);
}

export function readRequestPreview(db: Store, id: string, at: number) {
  const seq = messages.sequence;
  const request = db
    .select({ text: sql<string>`substr(${messages.text}, 1, 120)` })
    .from(messages)
    .where(and(requestBoundary(id), eq(seq, at)))
    .get();
  if (!request) throw new InterviewError("This request is no longer available.");
  const next = db
    .select({ sequence: seq })
    .from(messages)
    .where(and(requestBoundary(id), gt(seq, at)))
    .orderBy(asc(seq))
    .get();
  const reply = db
    .select({ text: sql<string>`substr(${messages.text}, 1, 240)` })
    .from(messages)
    .where(
      and(
        eq(messages.interviewId, id),
        or(eq(messages.role, "interviewer"), isNotNull(messages.durationMs)),
        gt(seq, at),
        next && lt(seq, next.sequence),
      ),
    )
    .orderBy(desc(seq))
    .get();
  return { request: request.text, reply: reply?.text ?? null };
}

// Jumps include the target. Previous and next pages exclude the adjacent cursor.
export function readMessages(
  db: Store,
  { id, before, after, at }: HistoryQuery,
  limit = 30,
  budget = 64 * 1024,
) {
  const seq = messages.sequence;
  const forward = after !== undefined || at !== undefined;
  const rows = db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.interviewId, id),
        before ? lt(seq, before) : after ? gt(seq, after) : at ? gte(seq, at) : undefined,
      ),
    )
    .orderBy(forward ? asc(seq) : desc(seq))
    .limit(limit)
    .all();
  const items = [];
  for (const row of rows) {
    budget -= Buffer.byteLength(JSON.stringify(row));
    if (budget < 0 && items.length) break;
    items.push({ ...row, startsTurn: row.requestId !== null });
  }
  if (!forward) items.reverse();
  const start = items.at(0)?.sequence;
  const end = items.at(-1)?.sequence;
  function hasMore(condition: ReturnType<typeof lt>) {
    return db
      .select({ sequence: seq })
      .from(messages)
      .where(and(eq(messages.interviewId, id), condition))
      .limit(1)
      .get();
  }
  return {
    messages: items,
    older: start && hasMore(lt(seq, start)) ? start : null,
    newer: end && hasMore(gt(seq, end)) ? end : null,
  };
}

export function record(
  db: Store,
  row: Session,
  role: "candidate" | "interviewer" | "progress",
  text: string,
  options: {
    requestId?: string;
    durationMs?: number;
    changes?: { id: string; label: string }[];
    profileRevision?: number;
  } = {},
) {
  db.insert(messages)
    .values({ interviewId: row.id, role, text, profileRevision: row.profileRevision, ...options })
    .run();
}

const controllers = new Map<string, AbortController>();
export function cancelInterview(id: string) {
  controllers.get(id)?.abort();
}
export function attach(id: string, controller: AbortController) {
  cancelInterview(id);
  controllers.set(id, controller);
  return () => {
    if (controllers.get(id) === controller) controllers.delete(id);
  };
}

export const leaseMs = 4 * 60_000;
export function owned(db: Store, claim: Claim) {
  const row = session(db, claim.id);
  if (
    row &&
    row.owner === claim.owner &&
    row.state === "running" &&
    (row.leaseUntil ?? 0) > Date.now()
  )
    return row;
  return undefined;
}

export function updateSession(db: Store, id: string, values: Partial<Session>) {
  db.update(interviews)
    .set({ ...values, version: sql`${interviews.version} + 1`, updatedAt: Date.now() })
    .where(eq(interviews.id, id))
    .run();
}

export function topicFor(profile: Profile, targetId: string | null) {
  const target =
    profile.statements.find((item) => item.id === targetId) ??
    profile.sections.find((item) => item.id === targetId) ??
    profile.groups.find((item) => item.id === targetId);
  return target ? ("text" in target ? target.text.slice(0, 100) : target.title) : null;
}

function review(db: Store, row: Session, suggestionId: string, accept: boolean) {
  const item = db
    .select()
    .from(suggestions)
    .where(and(eq(suggestions.id, suggestionId), eq(suggestions.interviewId, row.id)))
    .get();
  if (!item) throw new InterviewError("This suggestion has already changed.");
  if (accept) {
    const saved = writeAgentFact(db, agentFactSchema.parse(item.change));
    record(db, row, "progress", "Added to Profile.", {
      changes: [{ id: saved.id, label: saved.text.slice(0, 80) }],
      profileRevision: saved.revision,
    });
    updateSession(db, row.id, { profileRevision: saved.revision });
  } else updateSession(db, row.id, {});
  db.delete(suggestions).where(eq(suggestions.id, item.id)).run();
}

export function connectedMentions(db: Store, profile: Profile) {
  const sources = db
    .select({ id: profileSources.id, kind: profileSources.kind, label: profileSources.label })
    .from(profileSources)
    .where(isNull(profileSources.disconnectedAt))
    .all();
  return sourceMentions(sources, profile.hiddenRepositories);
}

function scopedSources(db: Store, profile: Profile, ids: string[], text: string) {
  if (!text.includes("$")) return ids;
  const selection = mentionSelection(
    text,
    connectedMentions(db, profile),
    ids,
    profile.hiddenRepositories,
  );
  if (selection.error) throw new InterviewError(selection.error);
  return selection.ids?.length ? selection.ids : ids;
}

export function acceptCommand(db: Database, command: InterviewCommand) {
  const { id, action } = command;
  const claim = db.transaction(
    (tx): Claim | undefined => {
      let row = session(tx, id);
      if ("requestId" in command) {
        const prior = tx
          .select({ id: messages.interviewId })
          .from(messages)
          .where(eq(messages.requestId, command.requestId))
          .get();
        if (prior?.id === id) return;
        if (prior) throw new InterviewError("This request already belongs to another interview.");
      }
      const profile = readProfile(tx);
      if (
        !row &&
        command.version === 0 &&
        (command.action === "message" || command.action === "research")
      ) {
        const topic = topicFor(activeProfile(profile), command.targetId);
        if (command.targetId && !topic)
          throw new InterviewError("Select an existing profile entry.");
        row = tx
          .insert(interviews)
          .values({
            id,
            topic: topic ?? (command.text.slice(0, 80) || "Profile research"),
            targetId: command.targetId,
            profileRevision: profile.revision,
            updatedAt: Date.now(),
          })
          .returning()
          .get();
      }
      if (!row) throw new InterviewError("This interview is no longer available.");
      if (row.version !== command.version && action !== "stop")
        throw new InterviewError("This interview changed. Review the latest reply and try again.");
      const current = publicState(row);
      if (action === "accept" || action === "dismiss") {
        review(tx, row, command.suggestionId, action === "accept");
        return;
      }
      if (current.state === "finished")
        throw new InterviewError("This interview has ended. Start a new one.");
      let research = researchOf(row);
      if (action === "stop" || action === "finish") {
        if (action === "finish" && current.state === "running")
          throw new InterviewError("Stop the current work before finishing.");
        updateSession(tx, id, {
          state: action === "stop" ? "stopped" : "finished",
          owner: null,
          leaseUntil: null,
          detail: null,
          task: null,
          research:
            action === "stop" && research ? { ...research, paused: "Research stopped." } : null,
        });
        return;
      }
      if (current.state === "running") {
        if (action !== "message" || row.task !== "research" || !research)
          throw new InterviewError("Wait for the current reply or stop it first.");
        record(tx, row, "candidate", command.text, {
          requestId: command.requestId,
          profileRevision: profile.revision,
        });
        updateSession(tx, id, {
          research: {
            ...research,
            pending: scopedSources(tx, profile, research.sources, command.text),
            choices: [],
            steering: command.text,
            steeringRevision: profile.revision,
          },
        });
        return;
      }
      if (command.action === "retry" && current.state !== "interrupted")
        throw new InterviewError("There is no interrupted request to retry.");
      if (command.action === "resume" && !research?.paused)
        throw new InterviewError("There is no paused research.");
      const task = action === "retry" ? row.task : action === "message" ? "message" : "research";
      if (action === "research") {
        research = startResearch(
          scopedSources(tx, profile, command.sourceIds, command.text),
          command.text,
          profile.revision,
        );
      } else if (task === "research" && research) research = { ...research, paused: null };
      if (task === "research" && !research)
        throw new InterviewError("Select your sources to begin research.");
      if (task === "message" && research && !research.paused)
        research = { ...research, paused: "Research paused." };
      const text = "text" in command ? command.text : "";
      if (!("requestId" in command))
        throw new InterviewError("The request is missing its identity.");
      // A retry can carry a different checkbox selection. Reapply the original mention
      // before sharing source metadata, even if the request came from another client.
      const candidate =
        action === "retry" && task === "message"
          ? (tx
              .select({ text: messages.text })
              .from(messages)
              .where(and(eq(messages.interviewId, id), eq(messages.role, "candidate")))
              .orderBy(desc(messages.sequence))
              .limit(1)
              .get()?.text ?? "")
          : text;
      const sourceIds =
        task === "message" && (command.action === "message" || command.action === "retry")
          ? scopedSources(tx, profile, command.sourceIds ?? [], candidate)
          : undefined;
      record(
        tx,
        row,
        text ? "candidate" : "progress",
        text ||
          (action === "retry"
            ? "Retry requested."
            : action === "resume"
              ? "Resume research."
              : "Research authorized."),
        { requestId: command.requestId, profileRevision: profile.revision },
      );
      const owner = randomUUID();
      updateSession(tx, id, {
        state: "running",
        detail: task === "research" ? "Reviewing sources…" : "Preparing a reply…",
        owner,
        leaseUntil: Date.now() + leaseMs,
        readyToFinish: false,
        task,
        research,
      });
      return {
        owner,
        id,
        options: command.options,
        sourceIds,
      };
    },
    { behavior: "immediate" },
  );
  if (action === "stop" || action === "finish") cancelInterview(id);
  return claim;
}
