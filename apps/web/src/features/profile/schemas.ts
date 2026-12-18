import { z } from "zod";
import { repositoryName } from "@/features/sources/schemas";

const id = z.uuid();
const revision = z.int().nonnegative();
const target = { id, revision };
const entry = { ...target, position: revision };
export const title = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(160, "Use at most 160 characters.");
const text = z
  .string()
  .trim()
  .min(1, "Add a statement.")
  .max(10000, "Use at most 10,000 characters.");
const date = z.union([z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/u), z.iso.date()], {
  error: "Choose a valid date.",
});
const details = {
  startDate: date.nullable(),
  endDate: z.union([date, z.literal("Present")], { error: "Use a date or Present." }).nullable(),
  text,
};
const location = { sectionId: id, groupId: id.nullable() };
const placement = { ...location, parentId: id.nullish() };

export const profileSchema = z.strictObject({
  revision,
  lastManualRevision: revision,
  lastCorrectionRevision: revision,
  hiddenRepositories: z.array(repositoryName),
  sections: z.array(z.strictObject({ ...entry, title })),
  groups: z.array(z.strictObject({ ...entry, title, sectionId: id })),
  statements: z.array(
    z.strictObject({
      ...entry,
      ...location,
      parentId: id.nullable(),
      ...details,
      manual: z.boolean(),
    }),
  ),
});

function validPeriod({
  startDate,
  endDate,
}: {
  startDate?: string | null | undefined;
  endDate?: string | null | undefined;
}) {
  // A partial date describes a whole month or year, not the first day of that period.
  return (
    !startDate || !endDate || endDate === "Present" || startDate.slice(0, endDate.length) <= endDate
  );
}
const dateIssue = { message: "End date must be on or after the start date.", path: ["endDate"] };

const optionalInput = z
  .string()
  .trim()
  .transform((value) => value || null);
export const statementFormSchema = z
  .object({
    startDate: optionalInput.pipe(details.startDate),
    endDate: optionalInput.pipe(details.endDate),
    text,
  })
  .refine(validPeriod, dateIssue);

const repositoryReview = z.string().length(64);
export const repositoryList = z.array(
  z.object({
    name: repositoryName,
    hidden: z.boolean(),
    groups: z.int().nonnegative(),
    statements: z.int().nonnegative(),
    connections: z.int().nonnegative(),
    suggestions: z.int().nonnegative(),
    review: repositoryReview,
  }),
);
export type Repository = z.infer<typeof repositoryList>[number];

export const profileChangeSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("hideRepository"), repository: repositoryName }),
  z.strictObject({ action: z.literal("restoreRepository"), repository: repositoryName }),
  z.strictObject({
    action: z.literal("deleteRepository"),
    repository: repositoryName,
    review: repositoryReview,
  }),
  z.strictObject({ action: z.literal("addSection"), title }),
  z.strictObject({ action: z.literal("renameSection"), ...target, title }),
  z.strictObject({
    action: z.literal("reorderSection"),
    ...target,
    direction: z.enum(["up", "down"]),
  }),
  z.strictObject({ action: z.literal("removeSection"), ...target, destination: id.nullable() }),
  z.strictObject({ action: z.literal("addGroup"), sectionId: id, title }),
  z.strictObject({ action: z.literal("renameGroup"), ...target, title }),
  z.strictObject({ action: z.literal("ungroup"), ...target }),
  z
    .strictObject({ action: z.literal("add"), ...placement, ...details })
    .refine(validPeriod, dateIssue),
  z
    .strictObject({ action: z.literal("edit"), ...target, ...details })
    .refine(validPeriod, dateIssue),
  z.strictObject({ action: z.literal("move"), ...target, ...placement }),
  z.strictObject({ action: z.literal("delete"), ...target }),
]);

const destination = { section: title, group: title.nullish() };
export const agentFactSchema = z.discriminatedUnion("action", [
  z
    .strictObject({
      action: z.literal("add"),
      ...destination,
      parent: z.strictObject(target).optional(),
      text,
      title: title.nullish(),
      startDate: details.startDate.optional(),
      endDate: details.endDate.optional(),
    })
    .refine(validPeriod, dateIssue),
  z.strictObject({ action: z.literal("edit"), ...target, text }),
  z.strictObject({ action: z.literal("move"), ...target, ...destination }),
]);

export type Profile = z.infer<typeof profileSchema>;
export type Statement = Profile["statements"][number];
export type Section = Profile["sections"][number];
export type Group = Profile["groups"][number];
export type ProfileChange = z.infer<typeof profileChangeSchema>;
export type AgentFact = z.infer<typeof agentFactSchema>;
