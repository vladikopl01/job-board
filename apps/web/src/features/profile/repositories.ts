import { repositoryName } from "@/features/sources/schemas";
import type { AgentFact, Profile } from "./schemas";

export function repositoryFor(group: string | null | undefined) {
  return group && group.includes("/") ? repositoryName.safeParse(group).data : undefined;
}

// Only exact repository groups are archived. A passing mention in employment history
// doesn't turn that job into repository work.
export function activeProfile(profile: Profile): Profile {
  if (!profile.hiddenRepositories.length) return profile;
  const hidden = new Set(profile.hiddenRepositories);
  const groups = profile.groups.filter((group) => !hidden.has(repositoryFor(group.title) ?? ""));
  const active = new Set(groups.map((group) => group.id));
  return {
    ...profile,
    groups,
    statements: profile.statements.filter((row) => !row.groupId || active.has(row.groupId)),
  };
}

export function isHiddenChange(profile: Profile, fact: AgentFact) {
  if (!profile.hiddenRepositories.length) return false;
  if (
    fact.action !== "edit" &&
    profile.hiddenRepositories.includes(repositoryFor(fact.group) ?? "")
  )
    return true;
  const id = fact.action === "add" ? fact.parent?.id : fact.id;
  if (!id) return false;
  const entry = profile.statements.find((row) => row.id === id);
  const group = profile.groups.find((row) => row.id === entry?.groupId);
  return profile.hiddenRepositories.includes(repositoryFor(group?.title) ?? "");
}
