import { modelOptions } from "@job-board/ai-codex/options";
import { z } from "zod";

const session = { id: z.uuid(), version: z.int().nonnegative() };
const turn = { ...session, requestId: z.uuid(), options: modelOptions.optional() };
const launch = { ...turn, targetId: z.uuid().nullable() };
const sourceIds = z.array(z.uuid()).max(100);
const content = z.string().trim().max(8000);
export const interviewCommand = z.discriminatedUnion("action", [
  z.strictObject({
    ...launch,
    action: z.literal("message"),
    text: content.min(1),
    sourceIds: sourceIds.optional(),
  }),
  z.strictObject({
    ...launch,
    action: z.literal("research"),
    text: content,
    sourceIds: sourceIds.min(1),
  }),
  z.strictObject({ ...turn, action: z.literal("retry"), sourceIds: sourceIds.optional() }),
  z.strictObject({ ...turn, action: z.literal("resume") }),
  z.strictObject({ ...session, action: z.enum(["stop", "finish"]) }),
  z.strictObject({ ...session, action: z.enum(["accept", "dismiss"]), suggestionId: z.uuid() }),
]);
export type InterviewCommand = z.infer<typeof interviewCommand>;
export const historyQuery = z
  .object({
    id: z.uuid(),
    at: z.coerce.number().int().positive().optional(),
    before: z.coerce.number().int().positive().optional(),
    after: z.coerce.number().int().positive().optional(),
  })
  .refine(({ at, before, after }) => [at, before, after].filter(Boolean).length <= 1);
export type HistoryQuery = z.infer<typeof historyQuery>;
export const messageSchema = z.object({
  sequence: z.int(),
  durationMs: z.int().nonnegative().nullable(),
  startsTurn: z.boolean(),
  role: z.enum(["candidate", "interviewer", "progress"]),
  text: z.string(),
  changes: z.array(z.object({ id: z.string(), label: z.string() })).nullable(),
});
export type Message = z.infer<typeof messageSchema>;
export const requestPreview = z.object({ request: z.string(), reply: z.string().nullable() });
export const historyPage = z.object({
  requests: z.array(z.int().positive()),
  messages: z.array(messageSchema),
  older: z.number().nullable(),
  newer: z.number().nullable(),
});
export const interviewSchema = z.object({
  id: z.string(),
  version: z.number(),
  topic: z.string(),
  targetId: z.string().nullable(),
  updatedAt: z.number(),
  state: z.enum(["waiting", "running", "interrupted", "stopped", "finished"]),
  task: z.enum(["message", "research"]).nullable(),
  detail: z.string().nullable(),
  profileRevision: z.number(),
  readyToFinish: z.boolean(),
  paused: z.string().nullable(),
});
export type Interview = z.infer<typeof interviewSchema>;
export const interviewDetail = z.object({
  interview: interviewSchema,
  suggestions: z.array(
    z.object({ id: z.string(), description: z.string(), repository: z.string().optional() }),
  ),
});
