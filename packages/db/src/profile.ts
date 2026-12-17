import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

// Keep a revision even after the last statement is removed, without retaining its contents.
export const profileState = sqliteTable(
  "profile_state",
  {
    id: integer("id").primaryKey(),
    revision: integer("revision").notNull(),
    lastManualRevision: integer("last_manual_revision").notNull(),
    lastCorrectionRevision: integer("last_correction_revision").notNull(),
  },
  (table) => [check("profile_state_singleton", sql`${table.id} = 1`)],
);

function orderedEntry() {
  return {
    id: text("id").primaryKey(),
    position: integer("position").notNull(),
    revision: integer("revision").notNull(),
  };
}

export const profileSections = sqliteTable("profile_sections", {
  ...orderedEntry(),
  title: text("title").notNull().unique(),
});

export const profileGroups = sqliteTable(
  "profile_groups",
  {
    ...orderedEntry(),
    sectionId: text("section_id")
      .notNull()
      .references(() => profileSections.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
  },
  (table) => [
    unique().on(table.sectionId, table.id),
    index("profile_groups_order").on(table.sectionId, table.position),
  ],
);

export const profileStatements = sqliteTable(
  "profile_statements",
  {
    ...orderedEntry(),
    sectionId: text("section_id")
      .notNull()
      .references(() => profileSections.id, { onDelete: "cascade" }),
    groupId: text("group_id"),
    parentId: text("parent_id").references((): AnySQLiteColumn => profileStatements.id, {
      onDelete: "set null",
    }),
    startDate: text("start_date"),
    endDate: text("end_date"),
    text: text("statement").notNull(),
    manual: integer("manual", { mode: "boolean" }).notNull(),
  },
  (table) => [
    // A group belongs to exactly one section. Moving it carries every contained statement.
    foreignKey({
      columns: [table.sectionId, table.groupId],
      foreignColumns: [profileGroups.sectionId, profileGroups.id],
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    index("profile_statements_parent").on(table.parentId),
    index("profile_statements_order").on(table.sectionId, table.groupId, table.position),
  ],
);

// A workspace exclusion also applies to repositories discovered through a different account.
export const hiddenRepositories = sqliteTable("hidden_repositories", {
  name: text("name").primaryKey(),
});
