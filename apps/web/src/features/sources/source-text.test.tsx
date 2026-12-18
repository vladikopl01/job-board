// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { sourceMentions } from "./mentions";
import { SourceTextProvider, SourceText } from "./source-text";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("renders links in errors, plain replies and Markdown as inline sources without requesting them", () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  const { container } = render(
    <SourceText>
      Couldn’t review the source. https://www.linkedin.com/in/sam/ · Try [this
      project](https://github.com/acme/app) or https://example.com/review?q=1. javascript:alert(1)
      https://person:secret@example.com.
    </SourceText>,
  );
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "https://www.linkedin.com/in/sam/",
    "https://github.com/acme/app",
    "https://example.com/review?q=1",
  ]);
  expect(links[0]).toHaveTextContent("linkedin.com/sam");
  expect(links[1]).toHaveTextContent("acme/app");
  expect(links[2]).toHaveAttribute("rel", "noopener noreferrer");
  expect(container).toHaveTextContent(/\. javascript:alert/);
  expect(fetcher).not.toHaveBeenCalled();
});

it("opens only a connected file by ID and keeps a removed document as plain text", async () => {
  const file = { id: crypto.randomUUID(), kind: "file", label: "My CV.pdf" } as const;
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json([file]));
  vi.stubGlobal("fetch", fetcher);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SourceTextProvider sources={sourceMentions([file])}>
        <SourceText>Check $file:My-CV.pdf and $github:acme/app. Keep $file:old.txt</SourceText>
      </SourceTextProvider>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "https://github.com/acme/app");
  await userEvent.setup().click(screen.getByRole("button", { name: "Open My CV.pdf" }));
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(
    "/api/sources",
    expect.objectContaining({ body: JSON.stringify({ kind: "open-file", id: file.id }) }),
  );
});

it("recognizes connected labels in agent activity without guessing between uploads with the same name", () => {
  const sources = sourceMentions([
    { id: crypto.randomUUID(), kind: "file", label: "Resume [draft].pdf" },
    { id: crypto.randomUUID(), kind: "file", label: "CV.txt" },
    { id: crypto.randomUUID(), kind: "file", label: "CV.txt" },
    { id: crypto.randomUUID(), kind: "repository", label: "acme/work · @sam" },
    { id: crypto.randomUUID(), kind: "website", label: "https://www.sam.example/work" },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SourceTextProvider sources={sources}>
        <SourceText>
          Read Resume [draft].pdf, CV.txt, acme/work and sam.example/work. Leave
          acme/work-in-progress alone.
        </SourceText>
      </SourceTextProvider>
    </QueryClientProvider>,
  );
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByRole("button")).toHaveAccessibleName("Open Resume [draft].pdf");
  expect(screen.getAllByRole("link").map((item) => item.getAttribute("href"))).toEqual([
    "https://github.com/acme/work",
    "https://www.sam.example/work",
  ]);
});
