import { isNull } from "drizzle-orm";
import { sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const profileSources = sqliteTable(
  "profile_sources",
  {
    id: text("id").primaryKey(),
    kind: text("kind", {
      enum: ["github", "repository", "website", "social", "employer", "file"],
    }).notNull(),
    label: text("label").notNull(),
    value: text("value").notNull(),
    createdAt: text("created_at").notNull(),
    disconnectedAt: text("disconnected_at"),
  },
  (table) => [
    uniqueIndex("profile_sources_active_identity")
      .on(table.kind, table.value)
      .where(isNull(table.disconnectedAt)),
  ],
);
