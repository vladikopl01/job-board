// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, assert, expect, it, vi } from "vitest";

import { SourceManager, useSourceDraft } from "./source-manager";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const id = "461de1b0-a8d2-48c7-acaf-64426cbf040c";
const button = (name: string) => screen.getByRole("button", { name });
function mount(sources: { id: string; kind: string; label: string }[] = []) {
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(sources));
  vi.stubGlobal("fetch", request);
  const onChange = vi.fn<(ids: string[]) => void>();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Picker() {
    const draft = useSourceDraft();
    useEffect(() => {
      if (draft.sources.data) onChange(draft.sourceIds);
    }, [draft.sources.data, draft.sourceIds]);
    return <SourceManager draft={draft} />;
  }
  render(
    <QueryClientProvider client={client}>
      <Picker />
    </QueryClientProvider>,
  );
  return { request, onChange, user: userEvent.setup() };
}

it("delays the first tooltip but switches directly between neighboring actions", async () => {
  const { user } = mount([{ id, kind: "file", label: "Resume.pdf" }]);
  const open = await screen.findByRole("button", { name: "Open Resume.pdf" });
  await user.hover(open);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Open file");
  await user.hover(button("Disconnect Resume.pdf"));
  expect(screen.getByRole("tooltip")).toHaveTextContent("Disconnect Resume.pdf");
});

it("opens the selected file by ID and keeps the selection on failure and retry", async () => {
  const file = { id, kind: "file", label: "Resume.pdf" };
  const { request, user } = mount([file]);
  const open = await screen.findByRole("button", { name: "Open Resume.pdf" });
  const selected = screen.getByRole("checkbox", { name: "Include Resume.pdf" });
  request.mockResolvedValueOnce(
    Response.json(
      { error: { code: "SOURCE_ERROR", message: "Check your default app." } },
      { status: 400 },
    ),
  );
  await user.click(open);
  expect(request).toHaveBeenLastCalledWith(
    "/api/sources",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ kind: "open-file", id }) }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Check your default app.");
  expect(selected).toBeChecked();
  request.mockResolvedValueOnce(Response.json([file]));
  await user.click(open);
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(selected).toBeChecked();
  expect(request).toHaveBeenCalledTimes(3);
});

it("links to a repository separately from the contributor filter", async () => {
  mount([{ id, kind: "repository", label: "team/exporter · @ada" }]);
  const link = await screen.findByRole("link", {
    name: "Open https://github.com/team/exporter in a new tab",
  });
  expect(link).toHaveAttribute("href", "https://github.com/team/exporter");
  expect(screen.getByText("github.com").parentElement).toHaveTextContent(
    "github.com/team/exporter · @ada",
  );
});

it("requires explicit authorization before connecting an identity and reports only current source IDs", async () => {
  let approve = false;
  const agent = createAgent({ allow: (step) => !step.confirm || approve });
  const { request, onChange, user } = mount();
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([]));
  button("Add source").focus();
  await user.keyboard("{Enter}");
  const visible = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of visible) expect(entry.label).toBeTruthy();
  expect(visible.map((e) => e.label)).toEqual(
    expect.arrayContaining(["Source type", "GitHub username", "Connect source"]),
  );
  expect(screen.getByText(/accessible private repositories/)).toBeVisible();
  expect(screen.getByText(/process extracts remotely/)).toBeVisible();
  const result = await agent.act({
    steps: [{ ref: "GitHub username", action: "setValue", args: ["@ada"] }],
  });
  expect(result.ok).toBe(true);
  expect(screen.getByLabelText("GitHub username")).toHaveValue("@ada");
  const connect = () => agent.act({ steps: [{ ref: "Connect source", action: "press" }] });
  expect((await connect()).ok).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
  request.mockResolvedValueOnce(Response.json([{ id, kind: "github", label: "@ada" }]));
  approve = true;
  const submitted = await connect();
  expect(submitted.ok).toBe(true);
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([id]));
  expect(button("Add source")).toHaveFocus();
  const account = screen.getByRole("checkbox", { name: "Include https://github.com/ada" });
  expect(account).toBeChecked();
  const github = screen.getByRole("link", { name: "Open https://github.com/ada in a new tab" });
  expect(github).toHaveAttribute("href", "https://github.com/ada");
  expect(github).toHaveAttribute("target", "_blank");
  await user.click(github);
  expect(account).toBeChecked();
  const host = screen.getByText("github.com");
  expect(host.parentElement).toHaveTextContent(/^github\.com\/ada$/u);
  await user.click(host);
  expect(account).not.toBeChecked();
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([]));
  await user.click(screen.getByText("/ada"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([id]));
  expect(request).toHaveBeenLastCalledWith(
    "/api/sources",
    expect.objectContaining({ body: JSON.stringify({ kind: "github", value: "ada" }) }),
  );
  request.mockResolvedValueOnce(Response.json([]));
  await user.click(button("Disconnect https://github.com/ada"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([]));
  expect(request).toHaveBeenCalledTimes(3);
  expect(request).toHaveBeenLastCalledWith(
    "/api/sources",
    expect.objectContaining({ body: JSON.stringify({ kind: "disconnect", id }) }),
  );
});

it("keeps an empty source in the form and explains the issue at the field", async () => {
  const { user, request } = mount();
  await user.click(button("Add source"));
  await user.click(button("Connect source"));
  const username = screen.getByRole("textbox", { name: "GitHub username" });
  await waitFor(() => expect(username).toHaveFocus());
  expect(username).toHaveAccessibleDescription(/Enter a GitHub username/);
  expect(request).toHaveBeenCalledTimes(1);
});

it("keeps the complete address selectable when emphasizing the source domain", async () => {
  const label = "https://www.example.org/in/long-profile-name/";
  const { user, onChange } = mount([{ id, kind: "social", label }]);
  const checkbox = await screen.findByRole("checkbox", { name: "Include " + label });
  expect(checkbox).toBeChecked();
  expect(screen.getByRole("link", { name: "Open " + label + " in a new tab" })).toHaveAttribute(
    "href",
    label,
  );
  const domain = screen.getByText("example.org");
  expect(domain.parentElement).toHaveTextContent(/^example\.org\/in\/long-profile-name\/$/u);
  await user.click(domain);
  expect(checkbox).not.toBeChecked();
  await user.click(screen.getByText("/in/long-profile-name/"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([id]));
  expect(button("Disconnect " + label)).toBeEnabled();
});

it("keeps an invalid link editable and never sends it as another source kind", async () => {
  const { request, user } = mount();
  await user.click(button("Add source"));
  await user.click(screen.getByRole("combobox", { name: "Source type" }));
  await user.click(await screen.findByRole("option", { name: "Personal website" }));
  const field = screen.getByRole("textbox", { name: "Personal website" });
  await user.type(field, "http://localhost:8000");
  await user.click(button("Connect source"));
  expect(await screen.findByRole("alert")).toHaveTextContent("public HTTPS");
  expect(field).toHaveFocus();
  expect(field).toHaveAccessibleDescription(/public HTTPS/);
  expect(field).toHaveValue("http://localhost:8000");
  await user.clear(field);
  expect(field).not.toHaveAttribute("aria-invalid", "true");
  await user.click(button("Close"));
  expect(request).toHaveBeenCalledTimes(1);
});

it("shows the chosen file before sending bytes and preserves it when upload fails", async () => {
  const { request, user } = mount();
  await user.click(button("Add source"));
  await user.click(screen.getByRole("combobox", { name: "Source type" }));
  await user.click(await screen.findByRole("option", { name: "CV or other file" }));
  expect(button("Choose file")).toBeVisible();
  const input = document.querySelector<HTMLInputElement>("input[type=file]");
  assert(input);
  await user.click(button("Choose file"));
  fireEvent.change(input, {
    target: { files: [new File(["Project"], "work.txt", { type: "text/plain" })] },
  });
  await screen.findByText("work.txt");
  expect(request).toHaveBeenCalledTimes(1);
  request.mockResolvedValueOnce(
    Response.json({ error: { code: "SOURCE_ERROR", message: "Upload failed." } }, { status: 400 }),
  );
  await user.click(button("Connect source"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed.");
  expect(screen.getByText("work.txt")).toBeVisible();
  expect(request).toHaveBeenLastCalledWith(
    "/api/sources",
    expect.objectContaining({
      body: JSON.stringify({ kind: "file", name: "work.txt", content: btoa("Project") }),
    }),
  );
});
