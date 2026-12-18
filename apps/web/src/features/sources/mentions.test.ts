import { expect, it } from "vitest";
import { sourceMentions, mentionSelection, mentionTokens } from "./mentions";

const account = { id: "github", kind: "github", label: "@sam" } as const;
const file = { id: "aa8261a8-document", kind: "file", label: "My CV.pdf" } as const;
const url = { id: "linkedin", kind: "social", label: "https://www.linkedin.com/in/sam/" } as const;

it("builds safe single-token suggestions for all kinds of source, including known GitHub projects", () => {
  const items = sourceMentions(
    [
      account,
      file,
      url,
      { id: "x", kind: "social", label: "https://x.com/sam" },
      { id: "employer", kind: "employer", label: "https://www.example.org/jobs" },
      { id: "portfolio", kind: "website", label: "https://example.com/" },
      { id: "other", kind: "social", label: "https://social.example.org/@sam" },
      { id: "direct", kind: "repository", label: "acme/app · @sam" },
      { id: "hidden", kind: "repository", label: "sam/test" },
    ],
    ["sam/test"],
    ["sam/test", "acme/app", "acme/tools"],
  );
  expect(items.map((item) => item.token)).toEqual([
    "$github:sam",
    "$file:My-CV.pdf",
    "$linkedin:sam",
    "$x:sam",
    "$employer:example.org/jobs",
    "$website:example.com",
    "$social:social.example.org/-sam",
    "$github:acme/app",
    "$github:acme/tools",
  ]);
  expect(
    mentionSelection(
      "Review $github:acme/app, $file:My-CV.pdf and $github:acme/tools.",
      items,
      ["direct", file.id, account.id],
      [],
    ),
  ).toEqual({ ids: ["direct", file.id, account.id] });
  expect(mentionSelection("Check $github:acme/app", items, [account.id], []).error).toMatch(
    /Select/,
  );
  expect(
    mentionSelection("Check $github:sam/test", items, [account.id], ["sam/test"]).error,
  ).toMatch(/Restore/);
  expect(mentionSelection("Use $file:", items, [file.id], []).error).toMatch(/Select/);
  expect(mentionTokens("Earned $500 in a week. foo$file:example")).toEqual([]);
});

it("distinguishes same-name files and rejects stale or unchecked mentions", () => {
  const items = sourceMentions([file, { ...file, id: "another" }]);
  expect(items[0]?.token).not.toEqual(items[1]?.token);
  expect(mentionSelection("Check " + items[0]?.token, items, ["another"], []).error).toMatch(
    /Select/,
  );
  expect(mentionSelection("Check " + items[0]?.token, items, [file.id], [])).toEqual({
    ids: [file.id],
  });
  expect(mentionSelection("Check $file:missing.pdf", items, [file.id], []).error).toMatch(/Select/);
});
