import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const interviews = sqliteTable("profile_interviews", {
  id: text("id").primaryKey(),
  topic: text("topic").notNull(),
  targetId: text("target_id"),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull().default(0),
  profileRevision: integer("profile_revision").notNull().default(0),
  readyToFinish: integer("ready_to_finish", { mode: "boolean" }).notNull().default(false),
  state: text("state", { enum: ["waiting", "running", "interrupted", "stopped", "finished"] })
    .notNull()
    .default("waiting"),
  detail: text("detail"),
  owner: text("owner"),
  leaseUntil: integer("lease_until"),
  task: text("task", { enum: ["message", "research"] }),
  research: text("research", { mode: "json" }).$type<unknown>(),
});

export const interviewMessages = sqliteTable(
  "interview_messages",
  {
    sequence: integer("sequence").primaryKey({ autoIncrement: true }),
    interviewId: text("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    requestId: text("request_id").unique(),
    durationMs: integer("duration_ms"),
    role: text("role", { enum: ["candidate", "interviewer", "progress"] }).notNull(),
    text: text("text").notNull(),
    changes: text("changes", { mode: "json" }).$type<{ id: string; label: string }[]>(),
    profileRevision: integer("profile_revision").notNull(),
  },
  (table) => [index("interview_history").on(table.interviewId, table.sequence)],
);

export const interviewSuggestions = sqliteTable(
  "interview_suggestions",
  {
    id: text("id").primaryKey(),
    interviewId: text("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    change: text("change", { mode: "json" }).$type<unknown>().notNull(),
  },
  (table) => [index("interview_suggestions_by_topic").on(table.interviewId)],
);

// Fingerprints identify evidence already examined, independently of facts and interview retention.
export const examinedEvidence = sqliteTable("examined_evidence", {
  fingerprint: text("fingerprint").primaryKey(),
});
