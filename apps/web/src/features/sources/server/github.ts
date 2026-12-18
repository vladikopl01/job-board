import "server-only";

import { execFile } from "node:child_process";
import { z } from "zod";

import { mentionedRepository, mentionTokens, resolveMention, sourceMentions } from "../mentions";
import { repositoryName } from "../schemas";
import {
  evidenceText,
  SourceError,
  type Source,
  type ResearchChoice,
  type SourceEvidence,
} from "./types";

const survey = `
query ProfileRepositories($login: String!) {
  user(login: $login) {
    repositoriesContributedTo(first: 50, includeUserRepositories: true, orderBy: {field: PUSHED_AT, direction: DESC}) {
      nodes { nameWithOwner }
    }
    repositories(first: 20, ownerAffiliations: [OWNER], orderBy: {field: PUSHED_AT, direction: DESC}) {
      nodes { nameWithOwner }
    }
    pullRequests(first: 20, orderBy: {field: UPDATED_AT, direction: DESC}) {
      nodes { repository { nameWithOwner } }
    }
  }
}`;

const activity = `
query ProfileActivity($owner: String!, $name: String!, $author: CommitAuthor, $prs: String!, $issues: String!, $discussions: String!) {
  viewer { login }
  repository(owner: $owner, name: $name, followRenames: false) {
    nameWithOwner description
    defaultBranchRef { target { ... on Commit {
      history(first: 15, author: $author) {
        nodes { oid messageHeadline committedDate author { user { login } } }
      }
    } } }
  }
  pulls: search(query: $prs, type: ISSUE, first: 12) {
    nodes { ... on PullRequest { number title bodyText mergedAt author { login } repository { nameWithOwner } } }
  }
  issues: search(query: $issues, type: ISSUE, first: 6) {
    nodes { ... on Issue { number title bodyText author { login } repository { nameWithOwner } } }
  }
  discussions: search(query: $discussions, type: DISCUSSION, first: 6) {
    nodes { ... on Discussion { number title bodyText author { login } repository { nameWithOwner } } }
  }
}`;

function githubEnvironment() {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: process.env.NODE_ENV,
    GH_PROMPT_DISABLED: "1",
    GH_NO_UPDATE_NOTIFIER: "1",
    GH_NO_EXTENSION_UPDATE_NOTIFIER: "1",
  };
  // Keep the CLI's config and keychain access independent of the model's environment.
  for (const key of [
    "PATH",
    "HOME",
    "APPDATA",
    "LOCALAPPDATA",
    "SystemRoot",
    "USERPROFILE",
    "PATHEXT",
    "XDG_CONFIG_HOME",
    "XDG_RUNTIME_DIR",
    "DBUS_SESSION_BUS_ADDRESS",
    "GH_CONFIG_DIR",
    "GH_TOKEN",
    "GITHUB_TOKEN",
  ]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  return env;
}

async function github(query: string, variables: Record<string, unknown>, signal: AbortSignal) {
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = execFile(
      "gh",
      ["api", "graphql", "--hostname", "github.com", "--method", "POST", "--input", "-"],
      {
        timeout: 12_000,
        maxBuffer: 2 * 1024 * 1024,
        signal,
        windowsHide: true,
        env: githubEnvironment(),
      },
      (error, output) => {
        if (error) {
          reject(
            new SourceError(
              "GitHub CLI couldn’t retrieve this source. Check gh sign-in and repository access.",
            ),
          );
        } else {
          resolve(output);
        }
      },
    );
    child.stdin?.on("error", () => {}).end(JSON.stringify({ query, variables }));
  });
  const result = z
    .object({ data: z.unknown(), errors: z.array(z.unknown()).optional() })
    .parse(JSON.parse(stdout));
  if (result.errors?.length)
    throw new SourceError("GitHub couldn’t read this account or repository.");
  return result.data;
}

const repo = z.object({ nameWithOwner: repositoryName });
const user = z.object({ login: z.string().toLowerCase() });
const repositories = z.object({
  user: z.object({
    repositoriesContributedTo: z.object({ nodes: z.array(repo) }),
    repositories: z.object({ nodes: z.array(repo) }),
    pullRequests: z.object({ nodes: z.array(z.object({ repository: repo })) }),
  }),
});

export async function githubSurvey(
  source: Source,
  signal: AbortSignal,
  steering = "",
  hidden: readonly string[] = [],
  connections = sourceMentions([source]),
) {
  const choices = new Map<string, ResearchChoice>();
  function add(key: string, reason: string) {
    if (!choices.has(key)) choices.set(key, { key, sourceId: source.id, label: key, reason });
  }
  if (source.kind === "repository") {
    add(repositoryName.parse(source.value.split("@")[0]), "A repository you selected");
  } else {
    const tokens = mentionTokens(steering);
    const targets = tokens.filter(mentionedRepository);
    for (const token of targets) {
      // A message can refer to several accounts and direct repository connections.
      if (resolveMention(token, connections)?.id !== source.id) continue;
      const repository = mentionedRepository(token);
      if (repository) add(repository, "A repository you mentioned");
    }
    if (
      targets.length &&
      !tokens.some((token) => token.toLowerCase() === "$github:" + source.value)
    ) {
      return [...choices.values()].filter((item) => !hidden.includes(item.key)).slice(0, 20);
    }
    const { user } = repositories.parse(await github(survey, { login: source.value }, signal));
    for (const word of steering.split(/[\s,!?]+/)) {
      const requested = repositoryName.safeParse(word.replace(/\.$/, ""));
      if (requested.success) add(requested.data, "A repository you asked to investigate");
    }
    for (const { repository } of user.pullRequests.nodes)
      add(repository.nameWithOwner, "Recent pull requests");
    for (const value of user.repositoriesContributedTo.nodes)
      add(value.nameWithOwner, "Recent contributions");
    for (const value of user.repositories.nodes)
      add(value.nameWithOwner, "A project under your account");
  }
  if (!choices.size)
    throw new SourceError(
      "GitHub CLI found no accessible projects. Try adding a specific repository.",
    );
  const terms = new Set(steering.toLowerCase().split(/[^a-z\d._-]/));
  const priority = (choice: ResearchChoice) => (terms.has(choice.key.split("/")[1] ?? "") ? 1 : 0);
  return [...choices.values()]
    .filter((item) => !hidden.includes(item.key))
    .sort((a, b) => priority(b) - priority(a))
    .slice(0, 20);
}

const authored = z.object({
  number: z.number(),
  title: z.string(),
  bodyText: z.string(),
  mergedAt: z.string().nullable().optional(),
  author: user.nullable(),
  repository: repo,
});
const results = z.object({ nodes: z.array(authored.nullable()) });
const commits = z.object({
  oid: z.string(),
  messageHeadline: z.string(),
  committedDate: z.string(),
  author: z.object({ user: user.nullable() }).nullable(),
});
const details = z.object({
  repository: repo
    .extend({
      description: z.string().nullable(),
      defaultBranchRef: z
        .object({ target: z.object({ history: z.object({ nodes: z.array(commits) }) }) })
        .nullable(),
    })
    .nullable(),
  viewer: user,
  pulls: results,
  issues: results,
  discussions: results,
});

export async function githubEvidence(
  source: Source,
  choice: ResearchChoice,
  signal: AbortSignal,
): Promise<SourceEvidence> {
  const key = repositoryName.parse(choice.key);
  const [owner, name] = key.split("/");
  const [suppliedRepo, suppliedUsername] = source.value.split("@");
  if (source.kind === "repository" && key !== suppliedRepo)
    throw new SourceError("Repository outside the authorized source.");
  const login = source.kind === "github" ? source.value : suppliedUsername;
  const author = login
    ? z
        .object({ user: z.object({ id: z.string() }) })
        .parse(
          await github(
            "query ProfileAuthor($login: String!) { user(login: $login) { id } }",
            { login },
            signal,
          ),
        ).user
    : null;
  const filter = "repo:" + key + (login ? " author:" + login : "");
  const data = details.parse(
    await github(
      activity,
      {
        owner,
        name,
        author,
        prs: filter + " is:pr",
        issues: filter + " is:issue",
        discussions: filter,
      },
      signal,
    ),
  );
  const repository = data.repository;
  if (!repository || repository.nameWithOwner !== key)
    throw new SourceError("GitHub CLI couldn’t access " + key + ".");
  const entries: NonNullable<SourceEvidence["activity"]> = [];
  for (const commit of repository.defaultBranchRef?.target.history.nodes ?? []) {
    const by = commit.author?.user?.login;
    if (login && login !== by) continue;
    entries.push({
      key: commit.oid,
      date: Date.parse(commit.committedDate),
      text: evidenceText(
        `Commit ${commit.oid} by ${by ?? "unknown"} on ${commit.committedDate} — ${commit.messageHeadline.slice(0, 300)}`,
      ),
    });
  }
  for (const section of ["pulls", "issues", "discussions"] as const) {
    for (const entry of data[section].nodes) {
      if (
        !entry ||
        entry.repository.nameWithOwner !== key ||
        (login && login !== entry.author?.login)
      )
        continue;
      const merged = entry.mergedAt ? " merged " + entry.mergedAt : "";
      entries.push({
        key: section + "/" + entry.number,
        date: entry.mergedAt ? Date.parse(entry.mergedAt) : null,
        text: evidenceText(
          `${section} #${entry.number} by ${entry.author?.login ?? "unknown"}${merged} — ${entry.title} ${entry.bodyText.slice(0, 500)}`,
        ),
      });
    }
  }
  if (login && !entries.length)
    throw new SourceError(`GitHub CLI found no activity attributable to @${login} in ${key}.`);
  return {
    key: "github:" + key + (login ? "@" + login : ""),
    text: evidenceText(
      [key, repository.description, ...entries.map((entry) => entry.text)].join("\n"),
    ),
    activity: entries,
    attribution: login
      ? `Activity by @${login} in ${key}. The project description gives context only. Ask about unclear impact, ownership or team credit.`
      : "Context only. Ask which contributions belong to the candidate.",
    contextOnly: !login,
    ...(login &&
      login !== data.viewer.login && {
        warning:
          "GitHub CLI is signed in to a different account. Some contributions may be unavailable.",
      }),
  };
}
