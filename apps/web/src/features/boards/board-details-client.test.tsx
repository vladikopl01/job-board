// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";
import { setupCollectionControls } from "../../../test/collection-controls";
import { boardFixture, detailFixture, fixtureTime, listFixture } from "../../../test/job-fixtures";

import { BoardDetailsClient } from "./board-details-client";
import { boardsQueryKey } from "./queries";
import type { Board } from "./schemas";

const replace = vi.hoisted(() => vi.fn<(url: string) => void>());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

function renderBoard(
  board: Board,
  {
    remove,
    patch,
  }: { remove?: () => Promise<Response>; patch?: (request: RequestInit) => Promise<Board> } = {},
) {
  setupCollectionControls();
  let boards = [board];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(String(input), "http://localhost");
    if (pathname === `/api/boards/${board.id}`) {
      if (init?.method === "DELETE" && remove) {
        const result = await remove();
        if (result.status === 204) boards = [];
        return result;
      }
      if (init?.method === "PATCH" && patch) {
        const saved = await patch(init);
        boards = [saved];
        return Response.json({ board: saved });
      }
    }
    if (pathname === "/api/boards") return Response.json({ boards });
    if (pathname === "/api/jobs") return Response.json(listFixture([]));
    throw new Error(`Unexpected request for ${pathname}`);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NuqsTestingAdapter>
      <QueryClientProvider client={client}>
        <BoardDetailsClient id={board.id} />
      </QueryClientProvider>
    </NuqsTestingAdapter>,
  );
  return client;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  replace.mockClear();
});

it("updates the board page from the shared form and clears cached jobs for the previous source", async () => {
  const edited = {
    ...boardFixture,
    displayName: "Example Labs",
    provider: "lever",
    sourceHost: "jobs.lever.co",
    boardKey: "example-labs",
    canonicalUrl: "https://jobs.lever.co/example-labs",
    lastSuccessfulRefreshAt: null,
    refreshGeneration: boardFixture.refreshGeneration + 1,
  } satisfies Board;
  const patch = vi.fn<(request: RequestInit) => Promise<Board>>().mockResolvedValue(edited);
  const client = renderBoard(boardFixture, { patch });
  const postingKey = ["jobs", "detail", detailFixture.id];
  const listKey = ["jobs", "list", "previous-source"];
  client.setQueryData(postingKey, { posting: detailFixture });
  client.setQueryData(listKey, listFixture([detailFixture]));

  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Update Example" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Update board" }));
  const name = dialog.getByLabelText("Company name");
  const url = dialog.getByLabelText("Board URL");
  expect(name).toHaveValue(boardFixture.displayName);
  expect(url).toHaveValue(boardFixture.canonicalUrl);
  await user.clear(name);
  await user.type(name, edited.displayName);
  await user.clear(url);
  await user.paste(edited.canonicalUrl);
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  await screen.findByRole("heading", { level: 1, name: edited.displayName });
  expect(screen.getByRole("link", { name: /jobs.lever.co\/example-labs/u })).toHaveAttribute(
    "href",
    edited.canonicalUrl,
  );
  expect(screen.getByText("Lever", { exact: true })).toBeVisible();
  expect(patch).toHaveBeenCalledOnce();
  expect(client.getQueryData(boardsQueryKey)).toEqual([edited]);
  expect(client.getQueryData(postingKey)).toBeUndefined();
  expect(client.getQueryData(listKey)).toBeUndefined();
  expect(replace).not.toHaveBeenCalled();
});

it("offers permanent deletion only after archival", async () => {
  renderBoard(boardFixture);
  expect(await screen.findByRole("button", { name: "Archive Example" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Delete Example" })).not.toBeInTheDocument();
});

it("confirms archived deletion, preserves the board on failure, and returns to the archive", async () => {
  let finishDelete: (response: Response) => void = () => {
    throw new Error("Delete response was not initialized.");
  };
  const pending = new Promise<Response>((resolve) => {
    finishDelete = resolve;
  });
  const remove = vi
    .fn<() => Promise<Response>>()
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  const archived = { ...boardFixture, archivedAt: fixtureTime };
  const client = renderBoard(archived, { remove });
  const postingKey = ["jobs", "detail", detailFixture.id];
  const historyKey = ["jobs", "list", "history"];
  const posting = { ...detailFixture, boardArchivedAt: fixtureTime };
  client.setQueryData(postingKey, { posting });
  client.setQueryData(historyKey, listFixture([posting]));
  const user = userEvent.setup();
  const trigger = await screen.findByRole("button", { name: "Delete Example" });
  expect(screen.getByRole("button", { name: "Restore Example" })).toBeEnabled();
  await user.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Delete Example?" });
  expect(dialog).toHaveAccessibleDescription(/saved postings.*refresh history/u);
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus());
  await user.keyboard("{Escape}");
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  expect(remove).not.toHaveBeenCalled();

  await user.click(trigger);
  const confirmation = within(await screen.findByRole("dialog", { name: "Delete Example?" }));
  await user.click(confirmation.getByRole("button", { name: "Delete board" }));
  expect(await confirmation.findByRole("button", { name: "Deleting…" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await user.keyboard("{Enter}{Escape}");
  expect(confirmation.getByRole("button", { name: "Deleting…" })).toBeInTheDocument();
  expect(remove).toHaveBeenCalledTimes(1);
  await act(() => {
    finishDelete(
      Response.json(
        { error: { code: "STORAGE_ERROR", message: "Local storage is unavailable." } },
        { status: 500 },
      ),
    );
  });
  expect(await confirmation.findByRole("alert")).toHaveTextContent("Local storage is unavailable.");
  expect(client.getQueryData(boardsQueryKey)).toEqual([archived]);
  expect(client.getQueryData(postingKey)).toBeDefined();
  expect(replace).not.toHaveBeenCalled();

  await user.click(confirmation.getByRole("button", { name: "Delete board" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/boards?view=archived"));
  expect(client.getQueryData(boardsQueryKey)).toEqual([]);
  expect(client.getQueryData(postingKey)).toBeUndefined();
  expect(client.getQueryData(historyKey)).toBeUndefined();
  expect(screen.queryByRole("heading", { name: "Board not found" })).not.toBeInTheDocument();
});
