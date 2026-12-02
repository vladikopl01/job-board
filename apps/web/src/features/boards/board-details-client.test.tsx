// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";
import { setupCollectionControls } from "../../../test/collection-controls";
import { boardFixture, detailFixture, listFixture } from "../../../test/job-fixtures";

import { BoardDetailsClient } from "./board-details-client";
import { boardsQueryKey } from "./queries";
import type { Board } from "./schemas";

const replace = vi.hoisted(() => vi.fn<(url: string) => void>());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

function renderBoard(
  board: Board,
  { patch }: { patch?: (request: RequestInit) => Promise<Board> } = {},
) {
  setupCollectionControls();
  let boards = [board];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(String(input), "http://localhost");
    if (pathname === `/api/boards/${board.id}`) {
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
