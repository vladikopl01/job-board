import { repositoryName, type SourceKind } from "./schemas";

type SourceLabel = { id: string; kind: SourceKind; label: string };
export type SourceMention = SourceLabel & { token: string; href: string | null };

export function isHiddenSource(source: SourceLabel, hidden: string[]) {
  if (source.kind !== "repository") return false;
  const [name] = source.label.split(" · ");
  return !!name && hidden.includes(name.toLowerCase());
}

export function sourceAddress(kind: SourceKind, label: string) {
  if (kind === "file") return null;
  if (kind === "github") return "https://github.com/" + label.replace(/^@/u, "");
  if (kind === "repository") return "https://github.com/" + label.split(" · ")[0];
  return /^https?:\/\//iu.test(label) && URL.canParse(label) ? label : null;
}

export function isLinkedIn(url: URL) {
  return /(?:^|\.)linkedin\.com$/iu.test(url.hostname);
}

const gitPrefix = "$github:";

function accountFor(entries: SourceMention[], repo: string) {
  const accounts = entries.filter((entry) => entry.kind === "github");
  return (
    accounts.find((entry) => repo.startsWith(entry.token.slice(gitPrefix.length) + "/")) ??
    (accounts.length === 1 ? accounts[0] : undefined)
  );
}

function tokenFor(source: SourceLabel) {
  const { kind, label } = source;
  if (kind === "github") return gitPrefix + label.replace(/^@/u, "");
  if (kind === "repository") return gitPrefix + label.split(" · ")[0];
  if (kind === "file") return "$file:" + label.replace(/[^\p{L}\p{N}._-]+/gu, "-");
  if (!URL.canParse(label)) return null;
  const url = new URL(label);
  const path = url.pathname.replace(/\/$/u, "").replace(/[^\p{L}\p{N}._%/-]/gu, "-");
  if (isLinkedIn(url) && path.startsWith("/in/")) return "$linkedin:" + path.slice(4);
  const host = url.hostname.replace(/^www\./iu, "");
  if (path && (host === "x.com" || host === "twitter.com")) return "$x:" + path.slice(1);
  return "$" + kind + ":" + host + path;
}

export function sourceMentions(
  sources: SourceLabel[],
  hidden: string[] = [],
  repositories: string[] = [],
) {
  const entries: SourceMention[] = [];
  const counts = new Map<string, number>();
  for (const source of sources) {
    const token = tokenFor(source);
    if (!token || isHiddenSource(source, hidden)) continue;
    const key = token.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    entries.push({ ...source, token, href: sourceAddress(source.kind, source.label) });
  }
  for (const item of entries) {
    // Separate identically named uploads and connections without exposing their storage paths.
    if ((counts.get(item.token.toLowerCase()) ?? 0) > 1) item.token += "~" + item.id.slice(0, 8);
  }
  for (const repo of repositories) {
    if (hidden.includes(repo) || counts.has(gitPrefix + repo)) continue;
    const account = accountFor(entries, repo);
    if (!account) continue;
    entries.push({
      ...account,
      kind: "repository",
      label: repo,
      token: gitPrefix + repo,
      href: sourceAddress("repository", repo),
    });
    counts.set(gitPrefix + repo, 1);
  }
  return entries;
}

export function mentionTokens(text: string) {
  return Array.from(
    text.matchAll(
      /(?<![\p{L}\p{N}_$])\$(?:github|file|linkedin|x|social|website|employer):[^\s,;!?()[\]{}<>"'’”`]*/giu,
    ),
    ([token]) => token.replace(/[.]+$/u, ""),
  );
}

export function mentionedRepository(token: string) {
  return token.toLowerCase().startsWith(gitPrefix)
    ? repositoryName.safeParse(token.slice(gitPrefix.length).split("~")[0]).data
    : undefined;
}

export function resolveMention(token: string, mentions: SourceMention[]) {
  const match = mentions.find((entry) => entry.token.toLowerCase() === token.toLowerCase());
  if (match || token.includes("~")) return match;
  const name = mentionedRepository(token);
  if (!name || mentions.some((entry) => entry.token.startsWith(gitPrefix + name + "~"))) return;
  return accountFor(mentions, name);
}

export function mentionSelection(
  text: string,
  mentions: SourceMention[],
  allowedIds: string[],
  hidden: string[],
) {
  const ids = new Set<string>();
  for (const token of mentionTokens(text)) {
    const name = mentionedRepository(token);
    const match = resolveMention(token, mentions);
    if (name && hidden.includes(name))
      return { error: "Restore " + name + " in Settings before mentioning it." };
    if (!match || !allowedIds.includes(match.id))
      return { error: "Select the source for " + token + " or remove the mention." };
    ids.add(match.id);
  }
  return { ids: [...ids] };
}
