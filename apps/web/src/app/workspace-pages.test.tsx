// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import userEvent from "@testing-library/user-event";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { AppShell } from "@/components/app-shell";
import { QueryProvider } from "@/components/query-provider";
import { JobVisitProvider } from "@/features/jobs/job-visit-provider";
import { setupCollectionControls } from "../../test/collection-controls";

import BoardsPage from "@/app/boards/page";
import DashboardPage from "@/app/dashboard/page";
import InboxPage from "@/app/inbox/page";
import JobsPage from "@/app/jobs/page";
import ProfilePage from "@/app/profile/page";

const route = vi.hoisted(() => ({ pathname: "/inbox" }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn<() => void>() }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderWorkspace(
  page: ReactNode,
  media?: (
    query: string,
  ) => Pick<MediaQueryList, "matches" | "addEventListener" | "removeEventListener">,
) {
  setupCollectionControls();
  vi.stubGlobal(
    "matchMedia",
    media ??
      (() => ({
        matches: false,
        addEventListener: vi.fn<() => void>(),
        removeEventListener: vi.fn<() => void>(),
      })),
  );
  render(
    <NuqsTestingAdapter>
      <QueryProvider>
        <JobVisitProvider>
          <AppShell>{page}</AppShell>
        </JobVisitProvider>
      </QueryProvider>
    </NuqsTestingAdapter>,
  );
  return within(screen.getByRole("main"));
}

it.each([
  ["Dashboard", DashboardPage],
  ["Inbox", InboxPage],
  ["Jobs", JobsPage],
  ["Boards", BoardsPage],
  ["Profile", ProfilePage],
] as const)("gives %s a single page title above the scrolling content", async (name, Page) => {
  route.pathname = "/" + name.toLowerCase();
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const main = renderWorkspace(await Page());
  const heading = main.getByRole("heading", { level: 1 });
  expect(heading).toHaveAccessibleName(name);
  expect(main.getByText(name)).toBe(heading);
  expect(document.querySelector("[data-workspace-scroll]")).not.toContainElement(heading);
});

function profilePage() {
  route.pathname = "/profile";
  vi.stubGlobal("fetch", (path: string) => {
    if (path === "/api/profile")
      return Promise.resolve(
        Response.json({
          revision: 1,
          lastManualRevision: 1,
          lastCorrectionRevision: 0,
          hiddenRepositories: [],
          sections: [
            { id: crypto.randomUUID(), position: 0, revision: 1, title: "Personal details" },
          ],
          groups: [],
          statements: [],
        }),
      );
    if (path === "/api/interviews") return Promise.resolve(Response.json([]));
    return new Promise<Response>(() => {});
  });

  return <ProfilePage />;
}

it("keeps editing and interview actions with their respective panels under the single page title", async () => {
  const main = renderWorkspace(profilePage());
  const section = await main.findByRole("heading", { name: "Personal details" });
  const title = main.getByRole("heading", { level: 1 });
  expect(main.getByText("Profile")).toBe(title);
  const actions = main.getByRole("group", { name: "Profile actions" });
  expect(document.querySelector("[data-workspace-scroll]")).toContainElement(actions);
  const panel = main.getByRole("complementary", { name: "Profile interview" });
  expect(within(panel).getByRole("heading", { name: "Interview" })).toBeVisible();
  expect(within(panel).getByRole("button", { name: "History" })).toBeEnabled();
  expect(actions).toContainElement(main.getByRole("button", { name: "Add section" }));
  expect(document.querySelector("[data-workspace-scroll]")).toContainElement(section);
});

it("waits for Settings to close before bringing an open interview into a narrow sheet", async () => {
  const user = userEvent.setup();
  let narrow = false;
  const events = new EventTarget();
  const main = renderWorkspace(profilePage(), (query) => ({
    matches: narrow && query.includes("max-width"),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  }));
  await user.type(await main.findByRole("textbox", { name: "Interview message" }), "Search work");
  await user.click(screen.getByRole("button", { name: "Settings" }));
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  act(() => {
    narrow = true;
    events.dispatchEvent(new Event("change"));
  });
  expect(screen.getByRole("dialog")).toBe(settings);
  await user.click(within(settings).getByRole("button", { name: "Close settings" }));
  const panel = await screen.findByRole("dialog", { name: "Profile interview" });
  expect(within(panel).getByRole("textbox", { name: "Interview message" })).toHaveValue(
    "Search work",
  );
});
