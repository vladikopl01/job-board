import "server-only";

import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "@job-board/db";
import {
  hiddenRepositories,
  profileGroups as groups,
  profileSections as sections,
  profileStatements as statements,
  profileState,
} from "@job-board/db/schema";
import { eq, inArray } from "drizzle-orm";
import { hiddenRepositoryNames } from "@/features/sources/server/hidden-repositories";
import { removeRepository, repositorySummaries } from "./repositories";
import { branchIds } from "../tree";
import { activeProfile, isHiddenChange, repositoryFor } from "../repositories";

import {
  agentFactSchema,
  profileChangeSchema,
  type AgentFact,
  type Profile,
  type ProfileChange,
  type Statement,
} from "../schemas";

type Database = Pick<
  DatabaseConnection["db"],
  "transaction" | "select" | "insert" | "update" | "delete"
>;

export class ProfileConflict extends Error {
  constructor(message = "The profile changed. Review the latest values and try again.") {
    super(message);
  }
}

function snapshot(db: Database): Profile {
  const state = db.select().from(profileState).get();
  return {
    revision: state?.revision ?? 0,
    lastManualRevision: state?.lastManualRevision ?? 0,
    lastCorrectionRevision: state?.lastCorrectionRevision ?? 0,
    hiddenRepositories: hiddenRepositoryNames(db),
    sections: db.select().from(sections).orderBy(sections.position).all(),
    groups: db.select().from(groups).orderBy(groups.position).all(),
    statements: db.select().from(statements).orderBy(statements.position).all(),
  };
}

export function readProfile(db: Database) {
  return db.transaction(snapshot);
}

export function readRepositories(db: Database) {
  return db.transaction((tx) => repositorySummaries(tx, snapshot(tx)));
}

export function selectProfileFacts(
  db: Database,
  selection?: { statementIds?: string[]; sectionIds?: string[] },
) {
  const profile = activeProfile(readProfile(db));
  return profile.statements
    .filter(
      (fact) =>
        !selection ||
        selection.statementIds?.includes(fact.id) ||
        selection.sectionIds?.includes(fact.sectionId),
    )
    .map(({ id, sectionId, groupId, parentId, text, startDate, endDate }) => ({
      id,
      parentId,
      text,
      startDate,
      endDate,
      section: profile.sections.find((row) => row.id === sectionId)?.title,
      group: profile.groups.find((row) => row.id === groupId)?.title ?? null,
    }));
}

function advance(db: Database, profile: Profile, source: "agent" | "manual" | "correction") {
  // Compare dated source activity with corrections, even across a restart. Writes in the
  // same millisecond and clock adjustments must still produce distinct, ordered revisions.
  const revision = Math.max(Date.now(), profile.revision + 1);
  const state = {
    revision,
    lastManualRevision: source === "agent" ? profile.lastManualRevision : revision,
    lastCorrectionRevision: source === "correction" ? revision : profile.lastCorrectionRevision,
  };
  db.insert(profileState)
    .values({ id: 1, ...state })
    .onConflictDoUpdate({ target: profileState.id, set: state })
    .run();
  return revision;
}

function requireEntry<T extends { id: string; revision: number }>(
  rows: T[],
  id: string,
  revision?: number,
) {
  const row = rows.find((item) => item.id === id);
  if (!row || (revision !== undefined && revision !== row.revision)) throw new ProfileConflict();
  return row;
}

function sameTitle(left: string, right: string) {
  return left.toLowerCase() === right.toLowerCase();
}

function addSection(db: Database, title: string, revision: number) {
  const id = randomUUID();
  db.insert(sections).values({ id, title, position: revision, revision }).run();
  return id;
}

function addGroup(db: Database, sectionId: string, title: string, revision: number) {
  const id = randomUUID();
  db.insert(groups).values({ id, sectionId, title, position: revision, revision }).run();
  return id;
}

function saveStatement(
  db: Database,
  current: Profile,
  change: Extract<ProfileChange, { action: "add" | "edit" | "move" }>,
  revision: number,
  manual: boolean,
): Statement {
  const id =
    change.action === "add"
      ? randomUUID()
      : requireEntry(current.statements, change.id, change.revision).id;
  if (change.action !== "edit" && change.parentId) {
    const parent = requireEntry(current.statements, change.parentId);
    if (parent.sectionId !== change.sectionId || parent.groupId !== change.groupId)
      throw new ProfileConflict("Choose a parent in the destination group.");
  }
  if (change.action === "add") {
    const { action: _action, ...values } = change;
    db.insert(statements)
      .values({ ...values, id, manual, revision, position: revision })
      .run();
  } else if (change.action === "move") {
    const { sectionId, groupId, parentId = null } = change;
    const branch = branchIds(current.statements, id);
    if (parentId && branch.has(parentId))
      throw new ProfileConflict("A statement cannot be moved inside itself.");
    // Keep every descendant in the same section and group. Only the root changes parent.
    db.update(statements)
      .set({ sectionId, groupId, revision })
      .where(inArray(statements.id, [...branch]))
      .run();
    db.update(statements)
      .set({ parentId, manual, position: revision })
      .where(eq(statements.id, id))
      .run();
  } else {
    const { action: _action, ...values } = change;
    db.update(statements)
      .set({ ...values, manual, revision })
      .where(eq(statements.id, id))
      .run();
  }
  const saved = db.select().from(statements).where(eq(statements.id, id)).get();
  if (!saved) throw new ProfileConflict();
  return saved;
}

function applyChange(db: Database, current: Profile, change: ProfileChange, revision: number) {
  if (
    (change.action === "addGroup" || change.action === "renameGroup") &&
    current.hiddenRepositories.includes(repositoryFor(change.title) ?? "")
  ) {
    throw new ProfileConflict("Restore this hidden repository before adding it.");
  }
  if ("sectionId" in change) {
    requireEntry(current.sections, change.sectionId);
    if (
      "groupId" in change &&
      change.groupId &&
      requireEntry(current.groups, change.groupId).sectionId !== change.sectionId
    ) {
      throw new ProfileConflict("Choose a group in the destination section.");
    }
  }

  switch (change.action) {
    case "deleteRepository":
      if (!removeRepository(db, current, change.repository, change.review)) {
        throw new ProfileConflict("This repository changed. Review it again before deleting.");
      }
      break;
    case "hideRepository":
      db.insert(hiddenRepositories).values({ name: change.repository }).onConflictDoNothing().run();
      break;
    case "restoreRepository":
      db.delete(hiddenRepositories).where(eq(hiddenRepositories.name, change.repository)).run();
      break;
    case "addSection":
    case "renameSection": {
      if (
        current.sections.some(
          (section) =>
            sameTitle(section.title, change.title) &&
            (change.action === "addSection" || section.id !== change.id),
        )
      ) {
        throw new ProfileConflict("A section already has this name. Choose another.");
      }
      if (change.action === "addSection") addSection(db, change.title, revision);
      else {
        requireEntry(current.sections, change.id, change.revision);
        db.update(sections)
          .set({ title: change.title, revision })
          .where(eq(sections.id, change.id))
          .run();
      }
      break;
    }
    case "addGroup":
      addGroup(db, change.sectionId, change.title, revision);
      break;
    case "renameGroup":
      requireEntry(current.groups, change.id, change.revision);
      db.update(groups)
        .set({ title: change.title, revision })
        .where(eq(groups.id, change.id))
        .run();
      break;
    case "reorderSection": {
      if (current.revision !== change.revision) throw new ProfileConflict();
      const section = requireEntry(current.sections, change.id);
      const neighbor =
        current.sections[current.sections.indexOf(section) + (change.direction === "up" ? -1 : 1)];
      if (!neighbor) throw new ProfileConflict();
      db.update(sections)
        .set({ position: section.position, revision })
        .where(eq(sections.id, neighbor.id))
        .run();
      db.update(sections)
        .set({ position: neighbor.position, revision })
        .where(eq(sections.id, section.id))
        .run();
      break;
    }
    case "removeSection": {
      // The confirmation describes all children. Reject it if a child arrived after the preview.
      if (current.revision !== change.revision || change.destination === change.id)
        throw new ProfileConflict();
      requireEntry(current.sections, change.id);
      if (change.destination) {
        requireEntry(current.sections, change.destination);
        db.update(statements).set({ revision }).where(eq(statements.sectionId, change.id)).run();
        db.update(groups)
          .set({ sectionId: change.destination, revision })
          .where(eq(groups.sectionId, change.id))
          .run();
        db.update(statements)
          .set({ sectionId: change.destination })
          .where(eq(statements.sectionId, change.id))
          .run();
      }
      db.delete(sections).where(eq(sections.id, change.id)).run();
      break;
    }
    case "ungroup":
      requireEntry(current.groups, change.id, change.revision);
      db.update(statements)
        .set({ groupId: null, revision })
        .where(eq(statements.groupId, change.id))
        .run();
      db.delete(groups).where(eq(groups.id, change.id)).run();
      break;
    case "delete": {
      const row = requireEntry(current.statements, change.id, change.revision);
      db.update(statements)
        .set({ parentId: row.parentId, revision })
        .where(eq(statements.parentId, row.id))
        .run();
      db.delete(statements).where(eq(statements.id, row.id)).run();
      break;
    }
    case "add":
    case "edit":
    case "move":
      saveStatement(db, current, change, revision, true);
  }
}

export function changeProfile(db: Database, input: unknown) {
  const change = profileChangeSchema.parse(input);
  return db.transaction(
    (tx) => {
      const current = snapshot(tx);
      const preservesFacts =
        change.action === "add" ||
        change.action === "addSection" ||
        change.action === "addGroup" ||
        change.action === "reorderSection";
      const revision = advance(tx, current, preservesFacts ? "manual" : "correction");
      applyChange(
        tx,
        change.action === "deleteRepository" ? current : activeProfile(current),
        change,
        revision,
      );
      return snapshot(tx);
    },
    { behavior: "immediate" },
  );
}

export function writeAgentFact(db: Database, input: AgentFact): Statement {
  const fact = agentFactSchema.parse(input);
  return db.transaction(
    (tx) => {
      const current = snapshot(tx);
      if (isHiddenChange(current, fact)) throw new ProfileConflict("This repository is hidden.");
      const revision = advance(tx, current, "agent");
      if (fact.action === "edit") {
        const { startDate, endDate } = requireEntry(current.statements, fact.id, fact.revision);
        return saveStatement(tx, current, { ...fact, startDate, endDate }, revision, false);
      }

      const parent =
        fact.action === "add" && fact.parent
          ? requireEntry(current.statements, fact.parent.id, fact.parent.revision)
          : null;
      const sectionId =
        parent?.sectionId ??
        current.sections.find((row) => sameTitle(row.title, fact.section))?.id ??
        addSection(tx, fact.section, revision);
      const group = fact.group;
      const matches =
        !parent && group
          ? current.groups.filter(
              (row) => row.sectionId === sectionId && sameTitle(row.title, group),
            )
          : [];
      if (matches.length > 1)
        throw new ProfileConflict("Choose which group should hold this statement.");
      const groupId = parent
        ? parent.groupId
        : group
          ? (matches[0]?.id ?? addGroup(tx, sectionId, group, revision))
          : null;
      if (fact.action === "move") {
        return saveStatement(
          tx,
          current,
          { action: "move", id: fact.id, revision: fact.revision, sectionId, groupId },
          revision,
          false,
        );
      }

      // The interviewer and saved suggestions can supply a position and its first
      // achievement together. Persist each as a separately editable statement.
      const saved = saveStatement(
        tx,
        current,
        {
          action: "add",
          sectionId,
          groupId,
          parentId: parent?.id ?? null,
          startDate: fact.startDate ?? null,
          endDate: fact.endDate ?? null,
          text: fact.title ?? fact.text,
        },
        revision,
        false,
      );
      if (fact.title && fact.title !== fact.text) {
        tx.insert(statements)
          .values({
            id: randomUUID(),
            sectionId,
            groupId,
            parentId: saved.id,
            text: fact.text,
            manual: false,
            position: revision,
            revision,
          })
          .run();
      }
      return saved;
    },
    { behavior: "immediate" },
  );
}
