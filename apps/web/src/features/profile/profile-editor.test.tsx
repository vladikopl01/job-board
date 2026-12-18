// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import type { DatabaseConnection } from "@job-board/db";
import { resolveDatabasePaths } from "@job-board/db/paths";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, it, vi } from "vitest";

import { GET, POST } from "@/app/api/profile/route";
import { applyMigrations } from "../../../../../packages/db/src/migrations.ts";
import { temporaryWorkspace } from "../../../../../packages/db/test/helpers.ts";
import { setupCollectionControls } from "../../../test/collection-controls";

import { ProfileSettings } from "./profile-settings";
import { ProfileEditor } from "./profile-editor";
import { profileQuery } from "./queries";
import { changeProfile, readProfile, writeAgentFact } from "./server/service";
import type { InterviewAction } from "./statement";

vi.mock("server-only", () => ({}));
const getDatabase = vi.hoisted(() => vi.fn<() => DatabaseConnection["db"]>());
vi.mock("@/server/database", () => ({ getDatabase }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function editor(seed = true) {
  setupCollectionControls();
  const workspace = temporaryWorkspace();
  const db = workspace.connect().db;
  applyMigrations({
    db,
    migrationsDirectory: resolveDatabasePaths({ dataDirectory: workspace.root })
      .migrationsDirectory,
  });
  getDatabase.mockReturnValue(db);
  if (seed) {
    writeAgentFact(db, { action: "add", section: "Projects", text: "First note" });
    writeAgentFact(db, { action: "add", section: "Projects", text: "Second note" });
    writeAgentFact(db, { action: "add", section: "Skills", text: "Prototyping" });
  }
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    if (input !== "/api/profile" && input !== "/api/profile?view=repositories")
      throw new Error("Unexpected request");
    const headers = new Headers(init?.headers);
    headers.set("host", "localhost");
    headers.set("origin", "http://localhost");
    const request = new Request("http://localhost" + input, { ...init, headers });
    return init?.method === "POST" ? POST(request) : GET(request);
  });
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      addEventListener: vi.fn<() => void>(),
      removeEventListener: vi.fn<() => void>(),
    })),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onInterview = vi.fn<InterviewAction>();
  const mount = () =>
    render(
      <QueryClientProvider client={client}>
        <ProfileEditor onInterview={onInterview} />
      </QueryClientProvider>,
    );
  return { db, client, fetcher, onInterview, user: userEvent.setup(), mount, ...mount() };
}
const button = (name: string) => screen.getByRole("button", { name });

async function action(user: ReturnType<typeof userEvent.setup>, label: string, item: string) {
  await user.click(await screen.findByRole("button", { name: "Actions for " + label }));
  await user.click(await screen.findByRole("menuitem", { name: item }));
}

it("copies only the migration command from a storage error and leaves retry to the user", async () => {
  const { user, client, fetcher } = editor();
  await screen.findByText("First note");
  getDatabase.mockImplementationOnce(() => {
    throw new Error("no such column: parent_id");
  });
  await act(() => client.invalidateQueries({ queryKey: profileQuery.queryKey }));
  const notice = await screen.findByRole("alert");
  expect(notice).toHaveTextContent("Profile storage needs an update. Run");
  expect(within(notice).getByRole("code")).toHaveTextContent(/^pnpm db:migrate$/);
  expect(notice).toHaveTextContent(", then try again.");
  const copy = within(notice).getByRole("button", { name: "Copy pnpm db:migrate" });
  copy.focus();
  await user.keyboard("{Enter}");
  expect(await navigator.clipboard.readText()).toBe("pnpm db:migrate");
  expect(fetcher).toHaveBeenCalledTimes(2);
  await user.click(within(notice).getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(notice).not.toBeInTheDocument());
  expect(fetcher).toHaveBeenCalledTimes(3);
});

async function pickYear(user: ReturnType<typeof userEvent.setup>, label: string, year: string) {
  await user.click(button(label));
  await user.selectOptions(screen.getByRole("combobox", { name: "Year" }), year);
  await user.click(button("Use " + year));
}

it("adds dated work under an employer, then opens a focused tool only on request", async () => {
  const { db, user, onInterview } = editor(false);
  await user.click(await screen.findByRole("button", { name: "Work experience" }));
  await waitFor(() =>
    expect(screen.getByRole("region", { name: "Work experience" })).toHaveFocus(),
  );
  await user.click(await screen.findByRole("button", { name: "Add group to Work experience" }));
  const dialog = await screen.findByRole("dialog", { name: "Add group" });
  await user.type(within(dialog).getByRole("textbox", { name: "Group name" }), "Northwind");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  await user.click(button("Add statement to Northwind"));
  await user.type(screen.getByRole("textbox", { name: "Statement" }), "Manager");
  await user.click(button("Save"));
  await action(user, "Manager", "Add dates");
  await pickYear(user, "Start date", "2022");
  await user.click(button("End date"));
  await user.click(button("Present"));
  await user.click(button("Save"));
  expect(await screen.findByText("2022 – Present")).toBeVisible();
  await action(user, "Manager", "Add statement");
  await user.type(screen.getByRole("textbox", { name: "Statement" }), "Coached new managers.");
  await user.click(button("Save"));
  await screen.findByText("Coached new managers.");
  await action(user, "Manager", "Edit statement");
  const form = within(screen.getByRole("form", { name: "Edit statement" }));
  expect(screen.getByText("2022 – Present")).toBeVisible();
  expect(form.getByRole("textbox", { name: "Statement" })).toHaveValue("Manager");
  await user.keyboard(" in training{Escape}");
  await action(user, "Coached new managers.", "Edit statement");
  await user.type(screen.getByRole("textbox", { name: "Statement" }), " Led training.");
  await user.click(button("Save"));
  await waitFor(() =>
    expect(button("Actions for Coached new managers. Led training.")).toHaveFocus(),
  );
  await user.click(button("Edit dates for Manager"));
  await pickYear(user, "End date", "2024");
  await user.click(button("Save"));
  expect(await screen.findByText("2022 – 2024")).toBeVisible();
  expect(screen.getByText("Coached new managers. Led training.")).toBeVisible();
  expect(onInterview).not.toHaveBeenCalled();
  await user.click(button("Actions for Manager"));
  const items = await screen.findAllByRole("menuitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "Edit statement",
    "Edit dates",
    "Add statement",
    "Add context",
    "Move",
    "Delete",
  ]);
  await user.click(screen.getByRole("menuitem", { name: "Add context" }));
  expect(onInterview).toHaveBeenCalledExactlyOnceWith({
    id: readProfile(db).statements[0]?.id,
    label: "Manager",
  });
});

it("focuses the invalid date and lets the candidate fix it without losing their statement", async () => {
  const { user, fetcher } = editor();
  await action(user, "First note", "Add dates");
  expect(button("Start date")).toHaveFocus();
  const end = button("End date");
  await user.click(button("Start date"));
  await user.selectOptions(screen.getByRole("combobox", { name: "Year" }), "2023");
  await user.selectOptions(screen.getByRole("combobox", { name: "Month" }), "8");
  await user.click(button("Use Aug 2023"));
  await pickYear(user, "End date", "2022");
  await user.click(button("Save"));
  expect(await screen.findByRole("alert")).toHaveTextContent("End date must be on or after");
  expect(end).toHaveFocus();
  expect(end).toHaveAccessibleDescription(/on or after/);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await pickYear(user, "End date", "2024");
  await user.click(button("Save"));
  expect(await screen.findByText("Aug 2023 – 2024")).toBeVisible();
  await user.click(button("Edit dates for First note"));
  const start = button("Start date");
  expect(start).toHaveFocus();
  expect(start).toHaveTextContent("Aug 2023");
  await user.click(start);
  await user.selectOptions(screen.getByRole("combobox", { name: "Month" }), "2");
  await user.click(screen.getByRole("gridcell", { name: /February 14, 2023/u }));
  await user.click(button("Save"));
  expect(await screen.findByText("14 Feb 2023 – 2024")).toBeVisible();
  await waitFor(() => expect(button("Edit dates for First note")).toHaveFocus());
  expect(screen.getByText("First note")).toBeVisible();
});

it("keeps keyboard saves and per-row Undo independent, discards dismissed drafts and clears Undo on leaving", async () => {
  const { user, db, mount, unmount } = editor();
  await action(user, "First note", "Edit statement");
  const input = screen.getByRole("textbox", { name: "Statement" });
  expect(input).toHaveFocus();
  await user.type(input, " revised");
  await user.tab();
  expect(button("Save")).toHaveFocus();
  await user.keyboard("{Enter}");
  await screen.findByText("First note revised");
  expect(screen.getByText("Statement saved.")).toBeInTheDocument();
  await action(user, "Second note", "Edit statement");
  await user.type(screen.getByRole("textbox", { name: "Statement" }), " updated");
  await user.click(button("Save"));
  await screen.findByText("Second note updated");
  expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(2);
  await action(user, "First note revised", "Edit statement");
  await user.type(screen.getByRole("textbox", { name: "Statement" }), " discarded");
  await user.click(screen.getByRole("heading", { name: "Projects" }));
  await action(user, "First note revised", "Edit statement");
  await user.keyboard("discarded{Escape}");
  const first = screen.getByRole("article", { name: "First note revised" });
  await user.click(within(first).getByRole("button", { name: "Undo" }));
  await screen.findByText("First note");
  expect(button("Undo")).toBeVisible();
  expect(readProfile(db).statements.map((row) => row.text)).toEqual([
    "First note",
    "Second note updated",
    "Prototyping",
  ]);
  unmount();
  mount();
  await screen.findByText("Second note updated");
  expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
});

it("retains a failed draft for retry and never restores stale text over a subsequent agent update", async () => {
  const { user, db, client, fetcher } = editor();
  await action(user, "First note", "Edit statement");
  const field = screen.getByRole("textbox", { name: "Statement" });
  await user.type(field, " revised");
  fetcher.mockRejectedValueOnce(new Error("unavailable"));
  await user.click(button("Save"));
  expect(await screen.findByRole("alert")).toHaveTextContent("retry");
  expect(field).toHaveValue("First note revised");
  await user.click(button("Save"));
  await screen.findByRole("button", { name: "Undo" });
  const row = readProfile(db).statements[0];
  if (!row) throw new Error("Missing statement");
  writeAgentFact(db, { action: "edit", id: row.id, revision: row.revision, text: "Later update" });
  await act(() => client.invalidateQueries({ queryKey: profileQuery.queryKey }));
  await screen.findByText("Later update");
  expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
});

it("preserves a conflicting draft for review and undoes back to the version the candidate replaced", async () => {
  const { user, db, fetcher } = editor();
  await action(user, "First note", "Edit statement");
  const input = screen.getByRole("textbox", { name: "Statement" });
  await user.type(input, " revised");
  const row = readProfile(db).statements[0];
  if (!row) throw new Error("Missing statement");
  writeAgentFact(db, {
    action: "edit",
    id: row.id,
    revision: row.revision,
    text: "Changed elsewhere",
  });
  await user.click(button("Save"));
  const replace = await screen.findByRole("button", { name: "Replace saved statement" });
  expect(screen.getByRole("alert")).toHaveTextContent("Changed elsewhere");
  expect(input).toHaveValue("First note revised");
  fetcher.mockRejectedValueOnce(new Error("unavailable"));
  await user.click(replace);
  expect(await screen.findByText(/retry/)).toBeVisible();
  expect(input).toHaveValue("First note revised");
  await user.click(replace);
  await screen.findByText("First note revised");
  await user.click(button("Undo"));
  expect(await screen.findByText("Changed elsewhere")).toBeVisible();
});

it("keeps a recoverable draft when another tab removes the statement during editing", async () => {
  const { user, db } = editor();
  await action(user, "First note", "Edit statement");
  await user.type(screen.getByRole("textbox", { name: "Statement" }), " unsaved");
  const row = readProfile(db).statements[0];
  if (!row) throw new Error("Missing statement");
  changeProfile(db, { action: "delete", id: row.id, revision: row.revision });
  await user.click(button("Save"));
  expect(await screen.findByRole("alert")).toHaveTextContent("First note unsaved");
  expect(readProfile(db).statements.some((item) => item.id === row.id)).toBe(false);
  await user.click(button("Dismiss draft"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("reorders sections and moves one statement without changing its text", async () => {
  const { db, user } = editor();
  await user.click(await screen.findByRole("button", { name: "Actions for Skills" }));
  await user.click(await screen.findByRole("menuitem", { name: "Move up" }));
  await waitFor(() =>
    expect(screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent)).toEqual([
      "Skills",
      "Projects",
    ]),
  );
  await user.click(button("Actions for First note"));
  await user.click(await screen.findByRole("menuitem", { name: "Move" }));
  const dialog = await screen.findByRole("dialog", { name: "Move statement" });
  await user.click(within(dialog).getByRole("combobox", { name: "Move to" }));
  await user.click(await screen.findByRole("option", { name: "Skills" }));
  await user.click(within(dialog).getByRole("button", { name: "Move" }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(
    within(screen.getByRole("region", { name: "Skills" })).getByText("First note"),
  ).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "Projects" })).getByText("Second note"),
  ).toBeVisible();
  expect(readProfile(db).statements).toHaveLength(3);
});

it("shows affected contents before removing a section and moves them only after confirmation", async () => {
  const { db, user } = editor();
  await user.click(await screen.findByRole("button", { name: "Actions for Projects" }));
  await user.click(await screen.findByRole("menuitem", { name: "Remove section" }));
  const dialog = await screen.findByRole("dialog", { name: "Remove section" });
  expect(within(dialog).getByText("First note")).toBeVisible();
  expect(within(dialog).getByText("Second note")).toBeVisible();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(readProfile(db).sections).toHaveLength(2);
  await user.click(button("Actions for Projects"));
  await user.click(await screen.findByRole("menuitem", { name: "Remove section" }));
  const confirm = await screen.findByRole("dialog", { name: "Remove section" });
  await user.click(within(confirm).getByRole("combobox", { name: "Contents" }));
  await user.click(await screen.findByRole("option", { name: "Skills" }));
  await user.click(within(confirm).getByRole("button", { name: "Move contents" }));
  await waitFor(() => expect(confirm).not.toBeInTheDocument());
  expect(
    within(screen.getByRole("region", { name: "Skills" })).getAllByRole("article"),
  ).toHaveLength(3);
  expect(readProfile(db).sections).toHaveLength(1);
});

it("requires a fresh review when another statement arrives during a removal", async () => {
  const { db, user } = editor();
  await user.click(await screen.findByRole("button", { name: "Actions for Projects" }));
  await user.click(await screen.findByRole("menuitem", { name: "Remove section" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Remove section" }));
  await user.click(dialog.getByRole("combobox", { name: "Contents" }));
  await user.click(await screen.findByRole("option", { name: "Delete contents" }));
  writeAgentFact(db, { action: "add", section: "Projects", text: "New discovery" });
  const remove = dialog.getByRole("button", { name: "Delete permanently" });
  await user.click(remove);
  expect(await dialog.findByText("New discovery")).toBeVisible();
  expect(remove).toBeDisabled();
  await user.click(dialog.getByRole("button", { name: "Use latest version" }));
  expect(readProfile(db).statements).toHaveLength(4);
  await user.click(remove);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(readProfile(db).statements.map((row) => row.text)).toEqual(["Prototyping"]);
});

it("exposes named controls for assistive tools and validates a custom section", async () => {
  const agent = createAgent();
  const { user } = editor(false);
  await user.click(await screen.findByRole("button", { name: "Add section" }));
  const dialog = await screen.findByRole("dialog", { name: "Add section" });
  const labels = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
    .map((entry) => entry.label);
  for (const label of labels) expect(label).toBeTruthy();
  expect(labels).toContain("Section name");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter a name");
  expect(within(dialog).getByRole("textbox", { name: "Section name" })).toHaveFocus();
  const result = await agent.act({
    steps: [{ ref: "Section name", action: "setValue", args: ["Research"] }],
  });
  if (!result.ok) throw new Error(result.error?.message ?? "Could not enter the section name.");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("heading", { name: "Research" })).toBeVisible();
});

it("hides a playground from its group menu and brings its work back without researching again", async () => {
  const { db, client, user, onInterview } = editor();
  await screen.findByText("First note");
  writeAgentFact(db, {
    action: "add",
    section: "GitHub",
    group: "example/sandbox",
    text: "Tried out patterns.",
  });
  await act(() => client.invalidateQueries({ queryKey: profileQuery.queryKey }));
  await user.click(await screen.findByRole("button", { name: "Actions for example/sandbox" }));
  await user.click(await screen.findByRole("menuitem", { name: "Hide repository" }));
  await waitFor(() => expect(screen.queryByText("Tried out patterns.")).not.toBeInTheDocument());
  render(
    <QueryClientProvider client={client}>
      <ProfileSettings />
    </QueryClientProvider>,
  );
  expect(screen.getByText("First note")).toBeVisible();
  await user.click(await screen.findByRole("button", { name: "Restore example/sandbox" }));
  expect(await screen.findByText("Tried out patterns.")).toBeVisible();
  expect(onInterview).not.toHaveBeenCalled();
});

it("keeps a position and its nested achievements together after reopening the profile", async () => {
  const { user, mount, unmount } = editor();
  await user.click(await screen.findByRole("button", { name: "Add statement to Projects" }));
  await user.type(screen.getByRole("textbox", { name: "Statement" }), "Designer");
  await user.click(button("Save"));
  for (const [label, text] of [
    ["Designer", "Designed search"],
    ["Designed search", "Prototyped gestures"],
    ["Designer", "Tested navigation"],
  ] as const) {
    await action(user, label, "Add statement");
    await user.type(screen.getByRole("textbox", { name: "Statement" }), text);
    await user.click(button("Save"));
    await screen.findByText(text);
  }
  unmount();
  mount();
  const role = within(await screen.findByRole("article", { name: "Designer" }));
  const achievement = role.getByRole("article", { name: "Designed search" });
  expect(within(achievement).getByText("Prototyped gestures")).toBeVisible();
  expect(role.getByText("Tested navigation")).toBeVisible();
  await user.click(role.getByRole("button", { name: "Actions for Designed search" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Delete statement" }));
  expect(dialog.getByText(/Nested statements move up one level/u)).toBeVisible();
  await user.click(dialog.getByRole("button", { name: "Delete permanently" }));
  await waitFor(() => expect(achievement).not.toBeInTheDocument());
  expect(role.getByText("Prototyped gestures")).toBeVisible();
});
