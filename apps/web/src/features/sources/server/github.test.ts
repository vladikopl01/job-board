import { Writable } from "node:stream";
import { afterEach, expect, it, vi } from "vitest";

import { sourceMentions } from "../mentions";
import { githubEvidence, githubSurvey } from "./github";
import type { Source } from "./types";

vi.mock("server-only", () => ({}));
const exec = vi.hoisted(() =>
  vi.fn<
    (
      bin: string,
      args: string[],
      options: unknown,
      reply: (err: Error | null, output: string) => void,
    ) => { stdin: Writable }
  >(),
);
vi.mock("node:child_process", () => ({ execFile: exec }));
const requests: { query: string; variables: Record<string, unknown> }[] = [];
afterEach(() => {
  exec.mockReset();
  requests.length = 0;
});
function answer(data: unknown) {
  exec.mockImplementationOnce((_bin, _args, _options, reply) => ({
    stdin: new Writable({
      write(input, _encoding, done) {
        requests.push(JSON.parse(input.toString()));
        if (data instanceof Error) reply(data, "");
        else reply(null, JSON.stringify({ data }));
        done();
      },
    }),
  }));
}

const account: Source = {
  id: "source",
  kind: "github",
  label: "@ada",
  value: "ada",
  createdAt: "now",
  disconnectedAt: null,
};
const signal = new AbortController().signal;
const project = { nameWithOwner: "acme/tools" };
const issue = {
  number: 3,
  author: { login: "ada" },
  repository: project,
  title: "Cached reports",
  bodyText: "Reports open offline.",
};
const work = {
  viewer: { login: "another-account" },
  repository: {
    ...project,
    description: "Metrics",
    defaultBranchRef: {
      target: {
        history: {
          nodes: [
            {
              oid: "abc",
              messageHeadline: "Keep reports on disk",
              committedDate: "2022-01-01",
              author: { user: { login: "ada" } },
            },
          ],
        },
      },
    },
  },
  pulls: {
    nodes: [
      { ...issue, number: 8, title: "Remove old internal tool", mergedAt: "2022-08-03" },
      { ...issue, author: { login: "other" }, title: "Another person's work" },
    ],
  },
  issues: { nodes: [issue] },
  discussions: { nodes: [{ ...issue, title: "Why offline mode?" }] },
};

it("surveys public and accessible private work, follows steering and filters history by supplied author", async () => {
  answer({
    user: {
      repositoriesContributedTo: { nodes: [project, { nameWithOwner: "org/private" }] },
      repositories: { nodes: [{ nameWithOwner: "ada/site" }] },
      pullRequests: { nodes: [{ repository: { nameWithOwner: "org/private" } }] },
    },
  });
  const choices = await githubSurvey(account, signal, "Look at acme/tools too.");
  expect(choices.map((c) => c.key)).toEqual(["acme/tools", "org/private", "ada/site"]);
  answer({ user: { id: "ada-id" } });
  answer(work);
  const evidence = await githubEvidence(account, choices[0]!, signal);
  expect(evidence.attribution).toContain("@ada");
  expect(evidence.warning).toContain("different account");
  expect(evidence.text).toContain("Remove old internal tool");
  expect(evidence.text).toContain("Cached reports");
  expect(evidence.text).toContain("Why offline mode?");
  expect(evidence.text).toContain("Keep reports on disk");
  expect(evidence.text).not.toContain("Another person's work");
  expect(requests[2]?.variables).toMatchObject({
    name: "tools",
    owner: "acme",
    author: { id: "ada-id" },
    prs: "repo:acme/tools author:ada is:pr",
  });
  expect(exec).toHaveBeenCalledTimes(3);
  for (const [bin, args, options] of exec.mock.calls) {
    expect(bin).toBe("gh");
    expect(args).toEqual([
      "api",
      "graphql",
      "--hostname",
      "github.com",
      "--method",
      "POST",
      "--input",
      "-",
    ]);
    expect(options).toMatchObject({
      timeout: expect.any(Number),
      maxBuffer: expect.any(Number),
      signal,
    });
  }
  expect(requests.every(({ query }) => query.trim().startsWith("query "))).toBe(true);
});

it("uses an explicitly supplied repository as context without inferring an identity from the CLI", async () => {
  const repository: Source = { ...account, kind: "repository", value: "acme/tools" };
  const [choice] = await githubSurvey(repository, signal, "Also look at other/repo");
  await expect(
    githubEvidence(repository, { ...choice!, key: "other/repo" }, signal),
  ).rejects.toThrow("outside");
  expect(exec).not.toHaveBeenCalled();
  answer(work);
  const evidence = await githubEvidence(repository, choice!, signal);
  expect(evidence.contextOnly).toBe(true);
  expect(evidence.attribution).toContain("Ask which contributions");
  expect(requests[0]?.variables.author).toBeNull();
});

it("does not expose raw CLI diagnostics after denied repository access", async () => {
  answer(new Error("Denied credential=real-private-value"));
  await expect(githubSurvey(account, signal)).rejects.toThrow(
    /^GitHub CLI couldn’t retrieve this source\. Check gh sign-in and repository access\.$/,
  );
});

it("excludes hidden repositories even when prioritized and uses the spare survey slot", async () => {
  answer({
    user: {
      repositoriesContributedTo: { nodes: [] },
      repositories: {
        nodes: Array.from({ length: 21 }, (_, i) => ({ nameWithOwner: "Ada/project-" + i })),
      },
      pullRequests: { nodes: [] },
    },
  });
  const choices = await githubSurvey(account, signal, "Review ada/project-0", ["ada/project-0"]);
  expect(choices.map((choice) => choice.key)).toEqual(
    Array.from({ length: 20 }, (_, i) => "ada/project-" + (i + 1)),
  );
});

it("restricts a repository mention to that project and skips the account-wide survey", async () => {
  const choices = await githubSurvey(
    account,
    signal,
    "Compare $github:Acme/Tools, $github:ada/lab and $github:acme/tools.",
    ["ada/lab"],
  );
  expect(choices.map((item) => item.key)).toEqual(["acme/tools"]);
  expect(exec).not.toHaveBeenCalled();
});

it("keeps repository mentions with the right account or direct connection", async () => {
  const second = { ...account, id: "other", value: "sam", label: "@sam" };
  const connections = sourceMentions([
    account,
    second,
    { id: "direct", kind: "repository", label: "team/docs" },
  ]);
  const request = "Compare $github:ada/app, $github:sam/ui and $github:team/docs.";
  const projects = (source: Source) => githubSurvey(source, signal, request, [], connections);
  expect(await projects(account)).toMatchObject([{ sourceId: account.id, key: "ada/app" }]);
  expect(await projects(second)).toMatchObject([{ sourceId: second.id, key: "sam/ui" }]);
  expect(exec).not.toHaveBeenCalled();
});
