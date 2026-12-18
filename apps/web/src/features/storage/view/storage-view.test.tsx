// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, it, vi } from "vitest";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { deferred } from "../../../../test/deferred";

import type { Category, StorageItem } from "./storage";
import { StorageView } from "./storage-view";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function item(category: Category, label: string, bytes: number | null): StorageItem {
  return { id: `${category}-${label}`, category, label, bytes };
}

function overview(items: StorageItem[]) {
  return Response.json({ items, estimated: true });
}

function mount(items: StorageItem[], firstRead?: Response | Promise<Response>) {
  const api = vi.fn<typeof fetch>(async () => overview(items));
  if (firstRead) api.mockReturnValueOnce(Promise.resolve(firstRead));
  vi.stubGlobal("fetch", api);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["interviews", "active"], []);
  client.setQueryData(["profile-sources"], []);
  render(
    <QueryClientProvider client={client}>
      <Dialog defaultOpen>
        <DialogContent variant="scrollable" className="sm:max-w-xl">
          <DialogTitle>Storage</DialogTitle>
          <StorageView />
        </DialogContent>
      </Dialog>
    </QueryClientProvider>,
  );
  return { api, client, user: userEvent.setup() };
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function checkbox(label: string) {
  return screen.getByRole("checkbox", { name: `Select ${label}` });
}

it("keeps Storage busy without announcing fake totals or offering actions while measuring", async () => {
  const pending = deferred();
  mount(
    [],
    pending.promise.then(() => overview([item("profile", "Skills", 666)])),
  );
  const region = screen.getByRole("region", { name: "Workspace storage", busy: true });
  expect(within(region).getByRole("status")).toHaveTextContent(/Measuring local storage/);
  expect(within(region).queryByRole("button")).not.toBeInTheDocument();
  expect(within(region).queryByText("0 B")).not.toBeInTheDocument();
  pending.resolve();
  await within(region).findByRole("button", { name: "Manage Profile" });
  expect(region).not.toHaveAttribute("aria-busy", "true");
  expect(within(region).getByRole("heading")).toHaveTextContent("666 B");
});

it("distinguishes a failed read from an empty workspace and retries without writing", async () => {
  const { api, user } = mount([], new Response(null, { status: 503 }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t check local storage");
  expect(screen.getByRole("heading", { name: /All storage.*Unavailable/ })).toBeVisible();
  await user.click(button("Retry"));
  await screen.findByText("This workspace has no stored data yet.");
  expect(screen.getByRole("heading", { name: /All storage.*0 B/ })).toHaveFocus();
  expect(api.mock.calls.map(([url, init]) => [url, init?.method ?? "GET"])).toEqual([
    ["/api/storage", "GET"],
    ["/api/storage", "GET"],
  ]);
});

it("previews tiny segments without rounding their values or changing the selected scope", async () => {
  const { user, api } = mount([
    item("jobs", "Board", 71_900_000),
    item("profile", "Skills", 666),
    item("interviews", "First job", 715),
    item("uploads", "Resume", 40_200),
    item("cache", "Preview", 1_000),
  ]);
  const bar = await screen.findByRole("figure");
  const segment = within(bar).getByRole("graphics-symbol", { name: "Profile · 666 B · <0.1%" });
  const profile = button("Manage Profile");
  await user.hover(segment);
  expect(profile).not.toHaveAttribute("data-highlighted");
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Profile · 666 B · <0.1%");
  expect(profile).toHaveAttribute("data-highlighted");
  expect(
    screen.getByRole("heading", { name: /Profile.*666 B.*71.9 MB total.*<0.1%/ }),
  ).toBeVisible();
  const jobs = within(bar).getByRole("graphics-symbol", { name: "Indexed jobs · 71.9 MB · 99.9%" });
  await user.hover(jobs);
  expect(button("Manage Indexed jobs")).toHaveAttribute("data-highlighted");
  expect(screen.getByRole("tooltip")).toHaveTextContent("Indexed jobs · 71.9 MB · 99.9%");
  await user.unhover(jobs);
  expect(profile).not.toHaveAttribute("data-highlighted");
  expect(screen.getByRole("heading", { name: /All storage.*71.9 MB/ })).toBeVisible();
  await user.hover(button("Manage Indexed jobs"));
  expect(
    within(bar).getByRole("graphics-symbol", { name: "Indexed jobs · 71.9 MB · 99.9%" }),
  ).toHaveAttribute("data-highlighted");
  expect(screen.getByRole("heading", { name: /Indexed jobs.*99.9%/ })).toBeVisible();
  expect(api).toHaveBeenCalledTimes(1);
});

it("shows a label tooltip only while the row text is actually clipped", async () => {
  const { user } = mount([item("profile", "Skills", 666), item("jobs", "Board", 12000)]);
  const profile = await screen.findByText("Profile");
  const jobs = screen.getByText("Indexed jobs");
  await user.hover(profile);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  Object.defineProperties(jobs, { clientWidth: { value: 55 }, scrollWidth: { value: 110 } });
  await user.hover(jobs);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Indexed jobs");
  await user.hover(profile);
  await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
});

it("keeps the bar and list in place, highlights proportional shares and returns focus to Manage", async () => {
  const { api, user } = mount([
    item("jobs", "Small", 10_000),
    item("jobs", "Large", 60_000),
    item("jobs", "Medium", 30_000),
    item("profile", "Experience", 20_000),
    item("interviews", "First job", 50_000),
    item("uploads", "Resume", 30_000),
    item("cache", "Preview", 50_000),
  ]);
  const bar = await screen.findByRole("figure");
  const list = screen.getByRole("list", { name: "Storage categories" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(5);
  expect(screen.getByText("Estimated")).toBeVisible();
  expect(screen.getByText("250 KB")).toBeVisible();
  expect(screen.getByText("Rebuildable")).toBeVisible();
  expect(
    within(bar).getByRole("graphics-symbol", { name: "Indexed jobs · 100 KB · 40%" }),
  ).toBeInTheDocument();

  act(() => button("Manage Indexed jobs").focus());
  await user.keyboard("{Enter}");
  expect(screen.getByRole("figure")).toBe(bar);
  expect(screen.getByRole("list", { name: "Indexed jobs" })).toBe(list);
  expect(screen.getByRole("heading", { name: /Indexed jobs.*100 KB.*250 KB/ })).toHaveFocus();
  expect(screen.getByRole("link", { name: "Open Boards" })).toHaveAttribute("href", "/boards");
  const large = within(bar).getByRole("graphics-symbol", { name: "Large · 60 KB · 60%" });
  const medium = within(bar).getByRole("graphics-symbol", { name: "Medium · 30 KB · 30%" });
  expect(large.style.width).toBe("60%");
  expect(large.style.backgroundColor).not.toEqual(medium.style.backgroundColor);
  await user.tab();
  expect(screen.getByRole("searchbox")).toHaveFocus();
  await user.tab();
  expect(button("Show Large in bytes")).toHaveFocus();
  expect(large).toHaveAttribute("data-highlighted");
  await user.hover(within(list).getByText("Medium"));
  expect(medium).toHaveAttribute("data-highlighted");
  expect(screen.getByRole("heading", { name: /Medium.*30 KB.*100 KB total.*30%/ })).toBeVisible();
  expect(large).not.toHaveAttribute("data-highlighted");
  await user.unhover(within(list).getByText("Medium"));
  expect(large).toHaveAttribute("data-highlighted");
  expect(screen.getByRole("heading", { name: /Large.*60 KB.*100 KB total.*60%/ })).toBeVisible();
  await user.hover(medium);
  await waitFor(() =>
    expect(button("Show Medium in bytes").closest("li")).toHaveAttribute("data-highlighted"),
  );
  expect(button("Show Large in bytes")).toHaveFocus();
  await user.unhover(medium);
  await user.keyboard(" ");
  expect(button("Show Large in bytes")).toHaveTextContent("60,000 B");

  await user.click(button("All storage"));
  expect(button("Manage Indexed jobs")).toHaveFocus();
  expect(screen.getByRole("heading", { name: /All storage.*250 KB/ })).toBeVisible();
  await user.click(button("Manage Profile"));
  expect(screen.getByRole("link", { name: "Open Profile" })).toHaveAttribute("href", "/profile");
  await user.click(button("Storage"));
  expect(button("Manage Profile")).toHaveFocus();
  expect(api).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledWith("/api/storage", expect.objectContaining({ cache: "no-store" }));
});

it("keeps selected files visible in the review count when a search hides them", async () => {
  const { user, api } = mount([
    item("uploads", "Draft.pdf", 1024),
    item("uploads", "CV.pdf", 3072),
  ]);
  await user.click(await screen.findByText("Uploaded files"));
  await user.click(screen.getByText("Draft.pdf"));
  expect(checkbox("Draft.pdf")).toBeChecked();
  await user.type(screen.getByRole("searchbox", { name: "Search all uploaded files" }), "CV");
  expect(screen.getByText("1 outside this view")).toBeVisible();
  await user.click(checkbox("CV.pdf"));
  await user.click(button("Review deletion"));
  const review = await screen.findByRole("dialog", { name: "Delete 2 uploads?" });
  expect(within(review).getByText("Draft.pdf")).toBeVisible();
  expect(within(review).getByText("CV.pdf")).toBeVisible();
  await user.keyboard("{Escape}");
  await user.click(button("Clear selection"));
  expect(button("Review deletion")).toBeDisabled();
  expect(api).toHaveBeenCalledTimes(1);
});

it("groups hundreds of items once and searches the whole category from Other", async () => {
  const boards = Array.from({ length: 300 }, (_, i) => item("jobs", `Board #${i}`, 100));
  const { user, api } = mount([...boards, item("jobs", "Largest", 10_000)]);
  await user.click(await screen.findByRole("button", { name: "Manage Indexed jobs" }));
  const list = screen.getByRole("list", { name: "Indexed jobs" });
  expect(within(list).getByText("Largest")).toBeVisible();
  expect(screen.queryByText("Board #299")).not.toBeInTheDocument();
  expect(screen.getByRole("graphics-symbol", { name: "Other · 29.4 KB · 73.5%" })).toBeVisible();
  await user.click(button("Explore Other"));
  expect(within(list).getByText("Board #299")).toBeVisible();
  expect(screen.getByRole("heading", { name: /Other.*29.4 KB.*40 KB/ })).toHaveFocus();
  const search = screen.getByRole("searchbox", { name: "Search all indexed jobs" });
  await user.type(search, "LARGEST");
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  expect(within(list).getByText("25%")).toBeVisible();
  expect(screen.getByRole("heading", { name: /40 KB.*40 KB/ })).toBeVisible();
  await user.keyboard("{Escape}");
  expect(search).toHaveValue("");
  expect(screen.getByText("Board #299")).toBeVisible();
  await user.click(button("Indexed jobs"));
  await user.type(search, "#299");
  expect(screen.getByText("Board #299")).toBeVisible();
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  act(() => button("Show Board #299 in bytes").focus());
  const match = screen.getByRole("graphics-symbol", { name: "Board #299 · 100 B · 0.3%" });
  expect(match).toHaveAttribute("data-highlighted");
  expect(match.style.width).toBe("0.25%");
  expect(api).toHaveBeenCalledTimes(1);
});

it("excludes unmeasured and empty cache entries from cleanup and retries the estimate", async () => {
  const { user, api } = mount([item("cache", "Missing", null), item("cache", "Empty", 0)]);
  expect(await screen.findByRole("alert")).toHaveTextContent("Some sizes are unavailable");
  expect(screen.getByRole("heading", { name: /All storage.*Unavailable/ })).toBeVisible();
  await user.click(button("Manage Cache"));
  expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Clear cache" })).not.toBeInTheDocument();
  api.mockResolvedValueOnce(overview([item("cache", "Measured", 1250)]));
  await user.click(button("Retry"));
  expect(await screen.findByRole("checkbox", { name: "Select Measured" })).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(api).toHaveBeenCalledTimes(2);
});

it("reviews exactly the selected interviews, cancels by keyboard and refreshes after confirmation", async () => {
  const first = item("interviews", "Team", 900);
  const second = item("interviews", "Skills", 600);
  const retained = item("interviews", "Goals", 300);
  const profile = item("profile", "Summary", 500);
  const { user, api, client } = mount([first, second, retained, profile]);
  await user.click(await screen.findByRole("button", { name: "Manage Saved interviews" }));
  act(() => checkbox("Team").focus());
  await user.keyboard(" ");
  const review = button("Review deletion");
  await user.click(review);
  const individual = await screen.findByRole("dialog", { name: "Delete 1 interview?" });
  expect(within(individual).getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(individual).toHaveTextContent("Team");
  expect(individual).not.toHaveTextContent("Goals");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(review).toHaveFocus());
  expect(checkbox("Team")).toBeChecked();
  await user.click(checkbox("Skills"));
  await user.click(review);
  const bulk = await screen.findByRole("dialog", { name: "Delete 2 interviews?" });
  expect(bulk).toHaveTextContent("1.5 KB");
  expect(bulk).toHaveTextContent("Saved profile statements and original files stay intact");
  await user.click(within(bulk).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(review).toHaveFocus());
  expect(api).toHaveBeenCalledTimes(1);
  api
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(overview([retained, profile]));
  await user.click(review);
  await user.click(await screen.findByRole("button", { name: "Delete permanently" }));
  await screen.findByText("Selected items deleted.");
  expect(api).toHaveBeenNthCalledWith(
    2,
    "/api/storage",
    expect.objectContaining({
      method: "POST",
      mode: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete-interviews", ids: [first.id, second.id] }),
    }),
  );
  expect(api).toHaveBeenCalledTimes(3);
  expect(client.getQueryState(["interviews", "active"])?.isInvalidated).toBe(true);
  expect(client.getQueryState(["profile-sources"])?.isInvalidated).toBe(true);
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  expect(checkbox("Goals")).not.toBeChecked();
  expect(screen.getByRole("heading", { name: /300 B.*800 B/ })).toHaveFocus();
});

it("recounts on a partial failure and reviews only surviving selected cache items on retry", async () => {
  const removed = item("cache", "Old preview", 700);
  const remaining = item("cache", "Preview", 500);
  const missing = item("cache", "Missing", null);
  const added = item("cache", "New preview", 200);
  const { user, api } = mount([removed, remaining, missing, item("uploads", "CV.pdf", 2000)]);
  await user.click(await screen.findByRole("button", { name: "Manage Cache" }));
  await user.click(button("Select all 2"));
  await user.click(button("Clear cache"));
  const confirm = await screen.findByRole("dialog", { name: "Clear 2 cached files?" });
  expect(confirm).toHaveTextContent("1.2 KB");
  expect(confirm).toHaveTextContent("can rebuild");
  expect(confirm).not.toHaveTextContent("Missing");
  expect(api).toHaveBeenCalledTimes(1);
  api
    .mockResolvedValueOnce(
      Response.json({ error: { message: "One file was busy." } }, { status: 409 }),
    )
    .mockResolvedValueOnce(overview([remaining, added, missing]));
  await user.click(within(confirm).getByRole("button", { name: "Clear selected files" }));
  expect(await screen.findByText(/One file was busy/)).toBeVisible();
  expect(screen.queryByText("Old preview")).not.toBeInTheDocument();
  expect(checkbox("Preview")).toBeChecked();
  expect(checkbox("New preview")).not.toBeChecked();
  expect(api.mock.calls[1]?.[1]?.body).toBe(
    JSON.stringify({ action: "clear-cache", ids: [removed.id, remaining.id] }),
  );
  await user.click(button("Clear cache"));
  const retry = await screen.findByRole("dialog", { name: "Clear 1 cached file?" });
  expect(retry).toHaveTextContent("500 B");
  expect(retry).not.toHaveTextContent("New preview");
  api
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(overview([added, missing]));
  await user.click(within(retry).getByRole("button", { name: "Clear selected files" }));
  await screen.findByText("Selected cache cleared.");
  expect(api.mock.calls[3]?.[1]?.body).toBe(
    JSON.stringify({ action: "clear-cache", ids: [remaining.id] }),
  );
  expect(api).toHaveBeenCalledTimes(5);
  expect(checkbox("New preview")).not.toBeChecked();
});

it("keeps a filtered deletion scoped and blocks another review until a failed recount succeeds", async () => {
  const selected = item("interviews", "Support", 800);
  const retained = item("interviews", "Operations", 950);
  const { api, user } = mount([selected, retained]);
  await user.click(await screen.findByRole("button", { name: "Manage Saved interviews" }));
  const search = screen.getByRole("searchbox");
  await user.type(search, "supp");
  await user.click(button("Select matches (1)"));
  await user.clear(search);
  expect(checkbox("Support")).toBeChecked();
  expect(checkbox("Operations")).not.toBeChecked();
  await user.click(button("Review deletion"));
  api
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  await user.click(await screen.findByRole("button", { name: "Delete permanently" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t check local storage");
  expect(api.mock.calls[1]?.[1]?.body).toBe(
    JSON.stringify({ action: "delete-interviews", ids: [selected.id] }),
  );
  await user.click(checkbox("Operations"));
  await user.click(button("Review deletion"));
  expect(screen.queryByRole("dialog", { name: "Delete 1 interview?" })).not.toBeInTheDocument();
  api.mockResolvedValueOnce(overview([retained]));
  await user.click(button("Retry"));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { name: /950 B.*950 B/ })).toHaveFocus();
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  expect(api).toHaveBeenCalledTimes(4);
});

it("names upload controls for the ui-sdk agent and requires a person to authorize deletion", async () => {
  let approve = false;
  const agent = createAgent({ allow: (step) => !step.confirm || approve });
  const upload = item("uploads", "CV.pdf", 7400);
  const { api } = mount([upload]);
  await screen.findByRole("button", { name: "Manage Uploaded files" });
  const open = await agent.act({
    steps: [
      { ref: "Manage Uploaded files", action: "press" },
      { ref: "Search all uploaded files", action: "setValue", args: ["cv"] },
      { ref: "Select CV.pdf", action: "setChecked", args: [true] },
    ],
  });
  expect(open).toMatchObject({ ok: true });
  expect(checkbox("CV.pdf")).toBeChecked();
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of components) expect(entry.label).toBeTruthy();
  expect(components.map((entry) => entry.label)).toEqual(
    expect.arrayContaining([
      "All storage",
      "Search all uploaded files",
      "Select CV.pdf",
      "Review deletion",
    ]),
  );
  const remove = {
    steps: [{ ref: "Review deletion", action: "press", args: ["Delete permanently"] }],
  };
  expect((await agent.act(remove)).ok).toBe(false);
  expect(api).toHaveBeenCalledTimes(1);
  approve = true;
  api.mockResolvedValueOnce(Response.json({ ok: true })).mockResolvedValueOnce(overview([]));
  const deleted = await agent.act(remove);
  expect(deleted).toMatchObject({ ok: true });
  await screen.findByText("Selected items deleted.");
  expect(api.mock.calls[1]?.[1]?.body).toBe(
    JSON.stringify({ action: "delete-uploads", ids: [upload.id] }),
  );
});

it("clears an empty search without losing the category, selection or keyboard focus", async () => {
  const { user, api } = mount([item("uploads", "Portfolio", 1500)]);
  await user.click(await screen.findByRole("button", { name: "Manage Uploaded files" }));
  await user.click(checkbox("Portfolio"));
  const search = screen.getByRole("searchbox", { name: "Search all uploaded files" });
  await user.type(search, "no matches");
  expect(screen.getByText("No results for “no matches”")).toBeVisible();
  await user.click(button("Clear search"));
  expect(search).toHaveFocus();
  expect(search).toHaveValue("");
  expect(checkbox("Portfolio")).toBeChecked();
  expect(api).toHaveBeenCalledTimes(1);
});
