// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";
import {
  chooseFilter,
  chooseLayout,
  setupCollectionControls,
} from "../../../test/collection-controls";

import { deferred } from "../../../test/deferred";
import { QueryProvider } from "@/components/query-provider";
import { UnreadCount } from "@/features/jobs/unread-count";

import { BoardsClient } from "./boards-client";
import type { Board } from "./schemas";

const ramp = {
  id: "11111111-1111-4111-8111-111111111111",
  displayName: "Ramp",
  provider: "ashby",
  sourceHost: "jobs.ashbyhq.com",
  boardKey: "ramp",
  canonicalUrl: "https://jobs.ashbyhq.com/ramp",
  createdAt: "2026-10-27T10:00:00.000Z",
  updatedAt: "2026-10-27T10:00:00.000Z",
  archivedAt: null,
  lastSuccessfulRefreshAt: null,
  refreshGeneration: 0,
} satisfies Board;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function stubBoardApi(fetch: typeof globalThis.fetch) {
  setupCollectionControls();
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    input === "/api/boards/name-suggestion"
      ? Promise.reject(new TypeError("Company metadata is unavailable in this scenario."))
      : fetch(input, init),
  );
}

function renderBoards(
  searchParams = "?layout=list",
  onUrlUpdate?: (event: UrlUpdateEvent) => void,
) {
  return render(
    <NuqsTestingAdapter
      hasMemory
      searchParams={searchParams}
      {...(onUrlUpdate ? { onUrlUpdate } : {})}
    >
      <QueryProvider>
        <BoardsClient />
      </QueryProvider>
    </NuqsTestingAdapter>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it.each(["", "?layout=unknown"])("defaults Boards to Table for URL %j", async (searchParams) => {
  stubBoardApi(vi.fn<typeof fetch>(async () => json({ boards: [ramp] })));
  renderBoards(searchParams);
  const table = await screen.findByRole("table", { name: "Active boards" });
  expect(screen.getByRole("button", { name: "Board layouts: Table" })).toHaveTextContent("Table");
  const company = within(table).getByRole("link", { name: "Ramp" });
  expect(company).toHaveAttribute("href", `/boards/${ramp.id}`);
  expect(company).toHaveAttribute("data-slot", "entity-link");
  const source = within(table).getByRole("link", { name: /opens in a new tab/u });
  expect(source).toHaveAttribute("href", ramp.canonicalUrl);
  expect(source).toHaveAttribute("target", "_blank");
  const refreshed = within(table).getByText("Not refreshed yet").closest("td");
  const url = within(source).getByText(ramp.canonicalUrl);
  const label = within(company).getByText("Ramp");
  expect(url).toHaveClass("underline");
  for (const value of [refreshed, url, label]) {
    expect(value).toHaveClass("overflow-hidden", "whitespace-nowrap");
    expect(value).not.toHaveClass("truncate");
  }
});

it("restores the archived filter from the URL and keeps changes bookmarkable", async () => {
  const archived = { ...ramp, archivedAt: "2026-10-27T11:00:00.000Z" };
  const updates = vi.fn<(event: UrlUpdateEvent) => void>();
  stubBoardApi(vi.fn<typeof globalThis.fetch>(async () => json({ boards: [archived] })));
  renderBoards("?view=archived", updates);
  const user = userEvent.setup();

  expect(screen.getByRole("button", { name: /^Filter(?: \d+)?$/u })).toBeEnabled();
  expect(await screen.findByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  await chooseFilter(user, "Status", "Active");
  expect(await screen.findByText("No active boards yet")).toBeInTheDocument();
  await waitFor(() =>
    expect(updates).toHaveBeenLastCalledWith(expect.objectContaining({ queryString: "" })),
  );
  await chooseFilter(user, "Status", "Archived");
  expect(await screen.findByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  await waitFor(() =>
    expect(updates.mock.lastCall?.[0].searchParams.get("filters")).toContain('"value":"archived"'),
  );
});

it("shows the legacy provider URL value in advanced controls", async () => {
  stubBoardApi(vi.fn<typeof fetch>(async () => json({ boards: [ramp] })));
  renderBoards("?provider=ashby");
  await screen.findByRole("heading", { name: "Ramp" });
  await userEvent.setup().click(screen.getByRole("button", { name: "Filter 2" }));
  expect(screen.getByRole("button", { name: "Provider filter value" })).toHaveTextContent("Ashby");
});

it("uses Status as a removable and disableable condition in the normal filter builder", async () => {
  const archived = {
    ...ramp,
    id: crypto.randomUUID(),
    displayName: "Archived company",
    archivedAt: "2026-10-27T11:00:00.000Z",
  };
  stubBoardApi(vi.fn<typeof fetch>(async () => json({ boards: [ramp, archived] })));
  renderBoards();
  const user = userEvent.setup();
  await screen.findByRole("heading", { name: "Ramp" });
  await user.click(screen.getByRole("button", { name: "Filter 1" }));
  expect(screen.getByRole("button", { name: "Status filter value" })).toHaveTextContent("Active");
  await user.click(screen.getByRole("button", { name: "Disable Status filter" }));
  expect(screen.getByRole("button", { name: "Status filter value" })).toBeDisabled();
  expect(await screen.findByRole("heading", { name: "Archived company" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Enable Status filter" }));
  expect(screen.queryByRole("heading", { name: "Archived company" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Remove Status filter" }));
  expect(await screen.findByRole("heading", { name: "Archived company" })).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Boards" })).toBeInTheDocument();
});

it("searches multiple predefined options and restores the selected values from the URL", async () => {
  const archived = {
    ...ramp,
    id: crypto.randomUUID(),
    displayName: "Archived company",
    archivedAt: "2026-10-27T11:00:00.000Z",
  };
  stubBoardApi(vi.fn<typeof fetch>(async () => json({ boards: [ramp, archived] })));
  const updates = vi.fn<(event: UrlUpdateEvent) => void>();
  const { unmount } = renderBoards("?layout=list", updates);
  const user = userEvent.setup();
  await screen.findByRole("heading", { name: "Ramp" });
  await user.click(screen.getByRole("button", { name: "Filter 1" }));
  const operator = screen.getByRole("combobox", { name: "Status filter operator" });
  await user.click(operator);
  await user.click(await screen.findByRole("option", { name: /is any of/iu }));
  await user.click(screen.getByRole("button", { name: "Status filter values" }));
  const search = await screen.findByRole("combobox", { name: "Search Status options" });
  expect(screen.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
  expect(screen.getByRole("option", { name: "Active", selected: true })).toBeVisible();
  await user.type(search, "arch");
  expect(screen.queryByRole("option", { name: "Active" })).not.toBeInTheDocument();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("option", { name: "Archived", selected: true })).toBeVisible();
  await user.keyboard("{Escape}");
  await user.keyboard("{Escape}");
  expect(await screen.findByRole("heading", { name: "Archived company" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  const saved = updates.mock.lastCall?.[0];
  expect(saved?.searchParams.get("filters")).toContain('"value":["active","archived"]');

  unmount();
  renderBoards(saved?.queryString);
  expect(await screen.findByRole("heading", { name: "Archived company" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Filter 1" }));
  const restoredValues = screen.getByRole("button", { name: "Status filter values" });
  expect(restoredValues).toHaveTextContent("Active");
  expect(restoredValues).toHaveTextContent("Archived");
  await user.click(screen.getByRole("combobox", { name: "Status filter operator" }));
  await user.click(await screen.findByRole("option", { name: /is none of/iu }));
  await user.keyboard("{Escape}");
  expect(await screen.findByRole("button", { name: "Clear filters" })).toBeInTheDocument();
});

it("filters before pagination and shares its URL scope across List, Cards, and Table", async () => {
  const boards: Board[] = Array.from({ length: 30 }, (_, index) => {
    const number = index + 1;
    const provider = number % 2 === 0 ? "lever" : "ashby";
    return {
      ...ramp,
      id: `20000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
      boardKey: `company-${number}`,
      displayName: `Company ${number}`,
      provider,
      sourceHost: provider === "lever" ? "jobs.lever.co" : "jobs.ashbyhq.com",
      canonicalUrl:
        provider === "lever"
          ? `https://jobs.lever.co/company-${number}`
          : `https://jobs.ashbyhq.com/company-${number}`,
    };
  });
  const fetcher = vi.fn<typeof fetch>(async () => json({ boards }));
  stubBoardApi(fetcher);
  const updates = vi.fn<(event: UrlUpdateEvent) => void>();
  renderBoards("?page=2&pageSize=10", updates);
  await screen.findByRole("heading", { name: "Company 11" });
  expect(screen.queryByRole("heading", { name: "Company 1" })).not.toBeInTheDocument();
  const user = userEvent.setup();
  setupCollectionControls();
  const selectPage = screen.getByRole("checkbox", { name: "Select all boards on this page" });
  const selectCompany = screen.getByRole("checkbox", { name: "Select Company 11" });
  selectCompany.focus();
  await user.keyboard(" ");
  expect(selectCompany).toBeChecked();
  expect(selectPage).toBePartiallyChecked();
  const actions = screen.getByRole("group", { name: "Selected boards" });
  const pages = screen.getByRole("navigation", { name: "Boards pages" });
  expect(pages.closest("[data-collection-pagination]")).toContainElement(actions);
  expect(pages.querySelector('[data-slot="separator"]')).toBeInTheDocument();
  expect(actions).toHaveTextContent("1 selected");
  await user.click(selectPage);
  expect(selectPage).toBeChecked();
  expect(actions).toHaveTextContent("10 selected");
  await user.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("heading", { name: "Company 21" });
  expect(
    screen.getByRole("checkbox", { name: "Select all boards on this page" }),
  ).not.toBeChecked();
  expect(screen.queryByRole("group", { name: "Selected boards" })).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Active boards" })).toHaveFocus();
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
    block: "start",
    behavior: "instant",
  });
  await chooseFilter(user, "Provider", "Lever");
  await screen.findByRole("heading", { name: "Company 2" });
  expect(screen.getByText(/1–10 of 15 boards/u)).toBeInTheDocument();
  await user.type(screen.getByRole("searchbox", { name: "Search boards" }), "Company 2");
  await screen.findByText(/1–6 of 6 boards/u);
  expect(screen.getByRole("heading", { name: "Company 28" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Company 22" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Company 21" })).not.toBeInTheDocument();
  await chooseLayout(user, "Board", "Table");
  expect(
    within(screen.getByRole("table", { name: "Active boards" })).getAllByRole("row"),
  ).toHaveLength(7);
  expect(screen.getByRole("link", { name: "Company 22" })).toHaveAttribute(
    "href",
    `/boards/${boards[21]?.id}`,
  );
  await chooseLayout(user, "Board", "Cards");
  expect(screen.getByRole("heading", { name: "Company 22" })).toBeInTheDocument();
  expect(updates.mock.lastCall?.[0].searchParams.get("layout")).toBe("cards");
  expect(updates.mock.lastCall?.[0].searchParams.get("q")).toBe("Company 2");
  expect(updates.mock.lastCall?.[0].searchParams.get("filters")).toContain('"value":"lever"');
  expect(updates.mock.lastCall?.[0].searchParams.has("page")).toBe(false);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("locates a duplicate on its default page when creation timestamps tie", async () => {
  const boards = Array.from({ length: 10 }, (_, index) => ({
    ...ramp,
    id: `20000000-0000-4000-8000-${String(10 - index).padStart(12, "0")}`,
    displayName: `Company ${index}`,
    boardKey: `company-${index}`,
    canonicalUrl: `https://jobs.ashbyhq.com/company-${index}`,
  }));
  stubBoardApi(async (_input, init) =>
    init?.method === "POST"
      ? json(
          {
            error: {
              code: "DUPLICATE_BOARD",
              message: "This source is already tracked.",
              existingBoard: { id: ramp.id, archived: false },
            },
          },
          409,
        )
      : json({ boards: [...boards, ramp] }),
  );
  const sort = JSON.stringify([{ id: "displayName", desc: true }]);
  renderBoards(`?pageSize=10&sort=${encodeURIComponent(sort)}`);
  const user = userEvent.setup();
  await screen.findByRole("link", { name: "Ramp" });
  await user.click(screen.getByRole("button", { name: "New" }));
  await user.click(screen.getByLabelText("Board URL"));
  await user.paste(ramp.canonicalUrl);
  await user.click(screen.getByRole("button", { name: "Save board" }));
  await user.click(await screen.findByRole("button", { name: "View existing board" }));
  await screen.findByLabelText("Page 2 of 2");
  await waitFor(() => expect(document.getElementById(`board-${ramp.id}`)).toHaveFocus());
});

it("archives or restores only eligible selected boards and retains failed changes for retry", async () => {
  const second = {
    ...ramp,
    id: crypto.randomUUID(),
    displayName: "Acme",
    boardKey: "acme",
    canonicalUrl: "https://jobs.ashbyhq.com/acme",
  };
  const old = {
    ...ramp,
    id: crypto.randomUUID(),
    displayName: "Former",
    boardKey: "former",
    canonicalUrl: "https://jobs.ashbyhq.com/former",
    archivedAt: "2026-10-27T11:00:00.000Z",
  };
  let stored: Board[] = [ramp, second, old];
  let failAcme = true;
  const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    if (init?.method !== "PATCH") return json({ boards: stored });
    const board = stored.find(({ id }) => input === `/api/boards/${id}`);
    if (!board) throw new Error("Unknown board.");
    if (board.id === second.id && failAcme) {
      failAcme = false;
      return json(
        { error: { code: "STORAGE_ERROR", message: "Acme could not be saved. Try again." } },
        500,
      );
    }
    const saved = {
      ...board,
      archivedAt: init.body === '{"archived":true}' ? old.archivedAt : null,
    };
    stored = stored.map((item) => (item.id === saved.id ? saved : item));
    return json({ board: saved });
  });
  stubBoardApi(fetch);
  renderBoards("?filters=%5B%5D");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("checkbox", { name: "Select all boards on this page" }));
  await user.click(screen.getByRole("button", { name: "Archive selected boards" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Acme could not be saved");
  expect(screen.getByRole("checkbox", { name: "Select Ramp" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Select Acme" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Select Former" })).toBeChecked();
  expect(
    fetch.mock.calls
      .filter(([, init]) => init?.method === "PATCH")
      .map(([path]) => path)
      .sort(),
  ).toEqual([`/api/boards/${ramp.id}`, `/api/boards/${second.id}`].sort());

  await user.click(screen.getByRole("button", { name: "Restore selected boards" }));
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Select Former" })).not.toBeChecked(),
  );
  expect(screen.getByRole("checkbox", { name: "Select Acme" })).toBeChecked();
  expect(fetch).toHaveBeenCalledWith(
    `/api/boards/${old.id}`,
    expect.objectContaining({ method: "PATCH", body: '{"archived":false}' }),
  );
  await user.click(screen.getByRole("button", { name: "Archive selected boards" }));
  await waitFor(() =>
    expect(screen.queryByRole("group", { name: "Selected boards" })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("button", { name: "Filter" })).toHaveFocus();
  expect(stored.find((board) => board.id === second.id)?.archivedAt).toBe(old.archivedAt);
});

it("sends one refresh request for selected boards and clears the accepted selection", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) =>
    input === "/api/refreshes"
      ? json({
          results: [{ kind: "accepted", boardId: ramp.id, taskId: crypto.randomUUID() }],
        })
      : json({ boards: [ramp] }),
  );
  stubBoardApi(fetch);
  renderBoards("");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("checkbox", { name: "Select Ramp" }));
  await user.click(screen.getByRole("button", { name: "Refresh selected boards" }));
  await screen.findByText("1 board queued for refresh.");
  expect(fetch).toHaveBeenCalledWith(
    "/api/refreshes",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ source: "manual", boardIds: [ramp.id] }),
    }),
  );
  expect(screen.getByRole("checkbox", { name: "Select Ramp" })).not.toBeChecked();
  expect(screen.queryByRole("group", { name: "Selected boards" })).not.toBeInTheDocument();
});

it("shows card skeletons while the first local boards query is pending", async () => {
  let release: () => void = () => {
    throw new Error("Board response is not initialized.");
  };
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  stubBoardApi(
    vi.fn<typeof globalThis.fetch>(async () => {
      await pending;
      return json({ boards: [ramp] });
    }),
  );
  const { container } = renderBoards();
  expect(screen.getByRole("button", { name: /^Filter(?: \d+)?$/u })).toBeEnabled();
  expect(screen.getByRole("button", { name: /^Board layouts:/u })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
  const newBoard = screen.getByRole("button", { name: "New" });
  expect(newBoard).toBeEnabled();
  expect(screen.getByRole("status", { name: "Loading boards" })).toHaveClass("sr-only");
  const footer = container.querySelector("[data-collection-pagination]");
  expect(footer).toHaveAttribute("inert");
  expect(footer?.querySelector("output")).toBeEmptyDOMElement();
  const skeletons = container.querySelectorAll('[data-slot="skeleton"]');
  expect(skeletons.length).toBeGreaterThan(0);
  const panel = screen.getByRole("region", { name: "Active boards" });
  for (const skeleton of skeletons) expect(panel.contains(skeleton)).toBe(true);
  expect(screen.queryByText("No active boards yet")).not.toBeInTheDocument();
  await userEvent.setup().click(newBoard);
  expect(screen.getByRole("dialog", { name: "Add a company board" })).toBeInTheDocument();
  await act(async () => release());
  await waitFor(() => expect(container.querySelector('[data-slot="skeleton"]')).toBeNull());
  expect(footer).not.toHaveAttribute("inert");
  expect(footer).toHaveTextContent("1–1 of 1 boards");
  expect(screen.getByRole("dialog", { name: "Add a company board" })).toBeInTheDocument();
});

it("lets a keyboard user correct a URL and save a company without losing its name", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(json({ boards: [] }))
    .mockResolvedValueOnce(json({ board: ramp }, 201))
    .mockImplementation(async () => json({ boards: [ramp] }));
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  await screen.findByText("No active boards yet");

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Board URL")).not.toBeInTheDocument();
  await user.tab();
  expect(screen.getByRole("searchbox", { name: "Search boards" })).toHaveFocus();
  for (let i = 0; i < 5; i++) await user.tab();
  expect(screen.getByRole("button", { name: "New" })).toHaveFocus();
  await user.keyboard("{Enter}");
  await screen.findByRole("dialog", { name: "Add a company board" });
  await waitFor(() => expect(screen.getByLabelText("Board URL")).toHaveFocus());
  await user.paste("https://jobs.ashbyhq.com/ramp/posting");
  await user.tab();
  await user.tab();
  await user.keyboard("  Ramp  ");
  await user.tab();
  await user.keyboard("{Enter}");

  const url = screen.getByLabelText("Board URL");
  await waitFor(() => expect(url).toHaveAttribute("aria-invalid", "true"));
  expect(url).toHaveAccessibleDescription(/board/i);
  expect(url).toHaveFocus();
  expect(screen.getByLabelText("Company name (optional)")).toHaveValue("  Ramp  ");
  expect(fetch).toHaveBeenCalledTimes(1);

  await user.keyboard("{Control>}a{/Control}");
  await user.paste(ramp.canonicalUrl);
  await user.tab();
  await user.tab();
  await user.tab();
  await user.keyboard("{Enter}");
  await screen.findByRole("heading", { name: "Ramp" });
  expect(fetch).toHaveBeenNthCalledWith(
    2,
    "/api/boards",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ displayName: "Ramp", url: ramp.canonicalUrl }),
    }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const source = screen.getByRole("link", { name: "Open Ramp source (opens in a new tab)" });
  expect(source).toHaveAttribute("href", ramp.canonicalUrl);
  expect(source).toHaveAttribute("target", "_blank");
  expect(source).toHaveAttribute("rel", "noopener noreferrer");
});

it("opens creation from the empty list and restores focus when a draft is dismissed", async () => {
  stubBoardApi(vi.fn<typeof globalThis.fetch>(async () => json({ boards: [] })));
  const user = userEvent.setup();
  renderBoards();
  const add = await screen.findByRole("button", { name: "Add your first board" });
  await user.click(add);
  const url = screen.getByLabelText("Board URL");
  await waitFor(() => expect(url).toHaveFocus());
  await user.paste("https://jobs.ashbyhq.com/draft");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(add).toHaveFocus());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "New" }));
  expect(screen.getByLabelText("Board URL")).toHaveValue("");
  expect(screen.getByLabelText("Company name (optional)")).toHaveValue("");
  await user.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "New" })).toHaveFocus());
});

it("closes board URL help without dismissing the Add Board dialog", async () => {
  stubBoardApi(vi.fn<typeof globalThis.fetch>(async () => json({ boards: [] })));
  const user = userEvent.setup();
  renderBoards();
  await user.click(await screen.findByRole("button", { name: "Add your first board" }));
  const dialog = screen.getByRole("dialog", { name: "Add a company board" });
  const help = within(dialog).getByRole("button", { name: "About board URLs" });
  help.focus();
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("tooltip")).toHaveTextContent(/Supports Ashby and Lever/u);
  expect(help).toHaveAccessibleDescription(/Supports Ashby and Lever/u);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  expect(help).toHaveFocus();
  expect(dialog).toBeVisible();
});

it("requires an explicit restore when a submitted source is already archived", async () => {
  const archived = { ...ramp, archivedAt: "2026-10-27T11:00:00.000Z" };
  let stored: Board = archived;
  let discovered = false;
  const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
    if (init?.method === "POST") {
      discovered = true;
      return json(
        {
          error: {
            code: "DUPLICATE_BOARD",
            message: "This source is already archived.",
            existingBoard: { id: ramp.id, archived: true },
          },
        },
        409,
      );
    }
    if (init?.method === "PATCH") {
      stored = ramp;
      return json({ board: stored });
    }
    return json({ boards: discovered ? [stored] : [] });
  });
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  await screen.findByText("No active boards yet");
  await user.click(screen.getByRole("button", { name: "Add your first board" }));
  await user.type(screen.getByLabelText("Company name (optional)"), "Another label");
  await user.click(screen.getByLabelText("Board URL"));
  await user.paste(ramp.canonicalUrl);
  await user.click(screen.getByRole("button", { name: "Save board" }));
  await screen.findByRole("button", { name: "Restore board" });
  expect(fetch.mock.calls.filter(([, init]) => init?.method === "PATCH")).toHaveLength(0);
  expect(screen.queryByRole("heading", { name: "Ramp" })).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "View archived board" }));
  expect(await screen.findByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await waitFor(() => expect(document.getElementById(`board-${ramp.id}`)).toHaveFocus());
  expect(screen.queryByRole("button", { name: "Update Ramp" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Restore Ramp" }));
  await screen.findByText("No archived boards");
  await chooseFilter(user, "Status", "Active");
  expect(await screen.findByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Update Ramp" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Another label" })).not.toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    `/api/boards/${ramp.id}`,
    expect.objectContaining({ method: "PATCH", body: JSON.stringify({ archived: false }) }),
  );
});

it("retains entered values and confirmed boards when a save fails, then allows retry", async () => {
  const moonpay = {
    ...ramp,
    id: "22222222-2222-4222-8222-222222222222",
    displayName: "MoonPay",
    provider: "lever",
    sourceHost: "jobs.lever.co",
    boardKey: "moonpay",
    canonicalUrl: "https://jobs.lever.co/moonpay",
  } satisfies Board;
  let failed = false;
  let stored: Board[] = [ramp];
  const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
    if (init?.method === "POST") {
      if (!failed) {
        failed = true;
        return json(
          { error: { code: "STORAGE_ERROR", message: "Couldn’t save this board. Try again." } },
          500,
        );
      }
      stored = [ramp, moonpay];
      return json({ board: moonpay }, 201);
    }
    return json({ boards: stored });
  });
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  await screen.findByRole("heading", { name: "Ramp" });
  await user.click(screen.getByRole("button", { name: "New" }));
  await user.type(screen.getByLabelText("Company name (optional)"), "MoonPay");
  await user.click(screen.getByLabelText("Board URL"));
  await user.paste(moonpay.canonicalUrl);
  await user.click(screen.getByRole("button", { name: "Save board" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Couldn’t save this board. Try again.",
  );
  expect(screen.getByLabelText("Company name (optional)")).toHaveValue("MoonPay");
  expect(screen.getByLabelText("Board URL")).toHaveValue(moonpay.canonicalUrl);
  expect(document.getElementById(`board-${ramp.id}`)).toHaveTextContent("Ramp");
  expect(screen.queryByRole("heading", { name: "MoonPay" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save board" }));
  expect(await screen.findByRole("heading", { name: "MoonPay" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("saves both fields together and keeps the draft through a failed update", async () => {
  const edited = {
    ...ramp,
    displayName: "Ramp engineering",
    provider: "lever",
    sourceHost: "jobs.eu.lever.co",
    canonicalUrl: "https://jobs.eu.lever.co/ramp",
  } satisfies Board;
  let stored: Board = ramp;
  let failed = false;
  const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
    if (init?.method === "PATCH") {
      if (!failed) {
        failed = true;
        return json(
          { error: { code: "STORAGE_ERROR", message: "Couldn’t save this board. Try again." } },
          500,
        );
      }
      stored = edited;
      return json({ board: stored });
    }
    return json({ boards: [stored] });
  });
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  await user.click(await screen.findByRole("button", { name: "Update Ramp" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Update board" }));
  const url = dialog.getByLabelText("Board URL");
  const name = dialog.getByLabelText("Company name");
  expect(url).toHaveValue(ramp.canonicalUrl);
  expect(name).toHaveValue(ramp.displayName);
  await waitFor(() => expect(url).toHaveFocus());
  await user.clear(name);
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
  expect(name).toHaveFocus();
  await user.type(name, edited.displayName);
  await user.clear(url);
  await user.paste(edited.canonicalUrl + "/?tracking=test");
  expect(dialog.getByText(/previous source and its postings move to Archived/u)).toBeVisible();
  await user.keyboard("{Enter}");
  expect(await dialog.findByRole("alert")).toHaveTextContent("Couldn’t save this board");
  expect(name).toHaveValue(edited.displayName);
  expect(url).toHaveValue(edited.canonicalUrl);
  expect(document.getElementById(`board-name-${ramp.id}`)).toHaveTextContent(ramp.displayName);

  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  await screen.findByRole("heading", { name: edited.displayName });
  expect(fetch).toHaveBeenCalledWith(
    `/api/boards/${ramp.id}`,
    expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ displayName: edited.displayName, url: edited.canonicalUrl }),
    }),
  );
  expect(screen.getByRole("link", { name: /Open Ramp engineering source/u })).toHaveAttribute(
    "href",
    edited.canonicalUrl,
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Update Ramp engineering" })).toHaveFocus(),
  );
});

it("returns focus to the filter when the updated board leaves the search results", async () => {
  let stored = { ...ramp, displayName: "Ramp engineering" };
  stubBoardApi(
    vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      if (init?.method === "PATCH") stored = { ...stored, displayName: "Ramp platform" };
      return json(init?.method === "PATCH" ? { board: stored } : { boards: [stored] });
    }),
  );
  renderBoards("?layout=list&q=engineering");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Update Ramp engineering" }));
  const name = screen.getByRole("textbox", { name: "Company name" });
  await user.clear(name);
  await user.type(name, "Ramp platform{Enter}");
  await screen.findByRole("heading", { name: /No results for “\s*engineering\s*”/u });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /^Filter(?: \d+)?$/u })).toHaveFocus(),
  );
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(await screen.findByRole("heading", { name: "Ramp platform" })).toBeVisible();
  expect(screen.getByRole("searchbox", { name: "Search boards" })).toHaveValue("");
});

it("keeps the Update dialog open while saving", async () => {
  let stored: Board = ramp;
  let release: () => void = () => {
    throw new Error("Update response is not initialized.");
  };
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
    if (init?.method === "PATCH") {
      await pending;
      stored = { ...stored, displayName: "Ramp platform" };
      return json({ board: stored });
    }
    return json({ boards: [stored] });
  });
  stubBoardApi(fetch);
  renderBoards();
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Update Ramp" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Update board" }));
  const name = dialog.getByLabelText("Company name");
  await user.clear(name);
  await user.type(name, "Ramp platform{Enter}");
  expect(await dialog.findByRole("button", { name: "Saving…" })).toBeDisabled();
  await user.keyboard("{Escape}{Enter}");
  expect(dialog.getByRole("button", { name: "Saving…" })).toBeInTheDocument();
  expect(fetch.mock.calls.filter(([, init]) => init?.method === "PATCH")).toHaveLength(1);
  await act(async () => release());
  await screen.findByRole("heading", { name: "Ramp platform" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("cancels the Update dialog with Escape without saving the draft", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => json({ boards: [ramp] }));
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  const company = await screen.findByRole("link", { name: "Ramp" });
  expect(company).toHaveAttribute("href", `/boards/${ramp.id}`);
  const update = screen.getByRole("button", { name: "Update Ramp" });
  expect(company).not.toContainElement(update);
  expect(company).not.toContainElement(
    screen.getByRole("link", { name: "Open Ramp source (opens in a new tab)" }),
  );
  await user.click(update);
  const url = screen.getByLabelText("Board URL");
  await user.clear(url);
  await user.paste("https://jobs.lever.co/ramp");
  await user.keyboard("{Escape}");
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(update).toHaveFocus();
  });
  expect(fetch.mock.calls.filter(([, init]) => init?.method === "PATCH")).toHaveLength(0);
  await user.click(update);
  expect(screen.getByLabelText("Board URL")).toHaveValue(ramp.canonicalUrl);
});

it("preserves the confirmed list on a failed archive and moves the same board only after success", async () => {
  let stored: Board = ramp;
  let failed = false;
  const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    if (input === "/api/jobs/unread-count") return json({ unreadCount: stored.archivedAt ? 0 : 2 });
    if (init?.method === "PATCH") {
      if (!failed) {
        failed = true;
        return json(
          { error: { code: "STORAGE_ERROR", message: "Couldn’t archive this board. Try again." } },
          500,
        );
      }
      stored = { ...ramp, archivedAt: stored.archivedAt ? null : "2026-10-27T12:00:00.000Z" };
      return json({ board: stored });
    }
    return json({ boards: [stored] });
  });
  stubBoardApi(fetch);
  const user = userEvent.setup();
  render(
    <NuqsTestingAdapter hasMemory searchParams="?layout=list">
      <QueryProvider>
        <UnreadCount />
        <BoardsClient />
      </QueryProvider>
    </NuqsTestingAdapter>,
  );
  await user.click(await screen.findByRole("button", { name: "Archive Ramp" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t archive this board");
  expect(screen.getByLabelText("2 unread jobs")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Archive Ramp" }));
  await screen.findByText("No active boards yet");
  expect(await screen.findByLabelText("0 unread jobs")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Filter(?: \d+)?$/u })).toHaveFocus();
  await chooseFilter(user, "Status", "Archived");
  const list = await screen.findByRole("list", { name: "Archived boards" });
  expect(within(list).getByRole("heading", { name: "Ramp" })).toBeInTheDocument();
  expect(within(list).getByRole("button", { name: "Restore Ramp" })).toBeInTheDocument();
  expect(within(list).queryByRole("button", { name: "Update Ramp" })).not.toBeInTheDocument();
  await user.click(within(list).getByRole("button", { name: "Restore Ramp" }));
  expect(await screen.findByLabelText("2 unread jobs")).toBeInTheDocument();
});

it("distinguishes an initial load failure from an empty list and lets the user retry", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(
      json(
        { error: { code: "STORAGE_NOT_READY", message: "Run pnpm db:migrate, then try again." } },
        500,
      ),
    )
    .mockImplementation(async () => json({ boards: [ramp] }));
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  const notice = await screen.findByRole("alert");
  expect(notice).toHaveTextContent("pnpm db:migrate");
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockRejectedValueOnce(new Error("Blocked"));
  await user.click(within(notice).getByRole("button", { name: "Copy pnpm db:migrate" }));
  expect(window.getSelection()?.toString()).toBe("pnpm db:migrate");
  clipboard.mockRestore();
  expect(screen.queryByText("No active boards yet")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Ramp" })).toBeInTheDocument();
});

it("requests Refresh all once, shows toolbar activity and leaves New board available", async () => {
  let releaseRefresh: () => void = () => {
    throw new Error("Refresh response is not initialized.");
  };
  const pending = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    if (input === "/api/refreshes") {
      await pending;
      return json({ results: [] });
    }
    return json({ boards: [ramp] });
  });
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  await screen.findByRole("heading", { name: "Ramp" });
  const refresh = screen.getByRole("button", { name: "Refresh" });
  await user.click(refresh);
  expect(refresh).toBeDisabled();
  expect(screen.getByRole("button", { name: "New" })).toBeEnabled();
  expect(refresh).toHaveAttribute("aria-busy", "true");
  expect(refresh.querySelector('[data-slot="spinner"]')).toHaveAttribute("data-spinning");
  expect(refresh.closest("[data-collection-toolbar]")).toContainElement(
    screen.getByRole("button", { name: /^Board layouts:/u }),
  );
  await user.click(refresh);
  expect(fetch.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  expect(fetch).toHaveBeenCalledWith(
    "/api/refreshes",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ source: "manual" }) }),
  );
  await act(async () => releaseRefresh());
  await waitFor(() => expect(refresh).toBeEnabled());
  expect(refresh.querySelector('[data-slot="spinner"]')).not.toHaveAttribute("data-spinning");
});

it("blocks repeat submission and closes on confirmation before the list refetch finishes", async () => {
  const save = deferred();
  const refetch = deferred();
  let stored: Board[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
    if (init?.method === "POST") {
      await save.promise;
      stored = [ramp];
      return json({ board: ramp }, 201);
    }
    if (stored.length) await refetch.promise;
    return json({ boards: stored });
  });
  stubBoardApi(fetch);
  const user = userEvent.setup();
  renderBoards();
  await screen.findByText("No active boards yet");
  await user.click(screen.getByRole("button", { name: "New" }));
  await user.type(screen.getByLabelText("Company name (optional)"), "Ramp");
  await user.click(screen.getByLabelText("Board URL"));
  await user.paste(ramp.canonicalUrl);
  await user.click(screen.getByRole("button", { name: "Save board" }));
  const saving = await screen.findByRole("button", { name: "Saving…" });
  expect(saving).toBeDisabled();
  expect(screen.getByLabelText("Company name (optional)")).toBeDisabled();
  expect(screen.getByText("No active boards yet")).toBeInTheDocument();
  await user.click(saving);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog", { name: "Add a company board" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  save.resolve();
  try {
    expect(await screen.findByRole("heading", { name: "Ramp" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  } finally {
    await act(async () => refetch.resolve());
  }
});
