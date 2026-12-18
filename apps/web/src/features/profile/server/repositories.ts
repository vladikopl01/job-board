import "server-only";

import { createHash } from "node:crypto";
import type { DatabaseConnection } from "@job-board/db";
import {
  hiddenRepositories,
  interviewSuggestions,
  profileGroups,
  profileSources,
} from "@job-board/db/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { disconnectSource } from "@/features/sources/server/service";
import { repositoryFor } from "../repositories";
import { agentFactSchema, type Profile, type Repository } from "../schemas";

type Database = Pick<DatabaseConnection["db"], "select" | "insert" | "update" | "delete">;

function indexRepositories(db: Database, profile: Profile) {
  type RepositoryData = {
    groups: string[];
    sources: string[];
    suggestions: string[];
    statements: number;
    hidden: boolean;
  };
  const rows = new Map<string, RepositoryData>();
  function entry(name: string) {
    let row = rows.get(name);
    if (!row) {
      row = { groups: [], sources: [], suggestions: [], statements: 0, hidden: false };
      rows.set(name, row);
    }
    return row;
  }
  for (const name of profile.hiddenRepositories) entry(name).hidden = true;
  const byGroup = new Map<string, RepositoryData>();
  for (const group of profile.groups) {
    const name = repositoryFor(group.title);
    if (!name) continue;
    const row = entry(name);
    row.groups.push(group.id);
    byGroup.set(group.id, row);
  }
  const byStatement = new Map<string, RepositoryData>();
  for (const statement of profile.statements) {
    const row = statement.groupId && byGroup.get(statement.groupId);
    if (!row) continue;
    row.statements++;
    byStatement.set(statement.id, row);
  }
  const sources = db
    .select()
    .from(profileSources)
    .where(and(eq(profileSources.kind, "repository"), isNull(profileSources.disconnectedAt)))
    .orderBy(profileSources.id)
    .all();
  for (const source of sources) {
    const name = repositoryFor(source.value.split("@")[0]);
    if (name) entry(name).sources.push(source.id);
  }
  for (const item of db
    .select()
    .from(interviewSuggestions)
    .orderBy(interviewSuggestions.id)
    .all()) {
    const fact = agentFactSchema.safeParse(item.change).data;
    if (!fact) continue;
    // A proposed move can concern both the current repository and its destination.
    const id = fact.action === "add" ? fact.parent?.id : fact.id;
    const current = id ? byStatement.get(id) : undefined;
    const name = fact.action !== "edit" && repositoryFor(fact.group);
    const destination = name ? entry(name) : undefined;
    current?.suggestions.push(item.id);
    if (destination && destination !== current) destination.suggestions.push(item.id);
  }
  return [...rows].map(([name, row]) => {
    // Source connections and suggestions can change without advancing the profile revision.
    const review = createHash("sha256")
      .update(JSON.stringify([name, profile.revision, row]))
      .digest("hex");
    return { name, ...row, review };
  });
}

export function repositorySummaries(db: Database, profile: Profile): Repository[] {
  return indexRepositories(db, profile)
    .map(({ name, hidden, groups, statements, sources, suggestions, review }) => ({
      name,
      hidden,
      groups: groups.length,
      statements,
      connections: sources.length,
      suggestions: suggestions.length,
      review,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function removeRepository(db: Database, profile: Profile, name: string, review: string) {
  const match = indexRepositories(db, profile).find(
    (row) => row.name === name && row.review === review,
  );
  if (!match) return false;
  // Deleting an exact group also deletes its statement tree through the group foreign key.
  if (match.groups.length)
    db.delete(profileGroups).where(inArray(profileGroups.id, match.groups)).run();
  if (match.suggestions.length)
    db.delete(interviewSuggestions)
      .where(inArray(interviewSuggestions.id, match.suggestions))
      .run();
  db.delete(hiddenRepositories).where(eq(hiddenRepositories.name, name)).run();
  for (const id of match.sources) disconnectSource(db, id);
  return true;
}
