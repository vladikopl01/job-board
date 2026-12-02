// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "./input-group";

afterEach(cleanup);

it("focuses the input from an addon while keeping addon buttons independently usable", async () => {
  const action = vi.fn<() => void>();
  const user = userEvent.setup();
  render(
    <InputGroup>
      <InputGroupInput aria-label="Search jobs" type="search" />
      <InputGroupAddon>Search</InputGroupAddon>
      <InputGroupAddon align="inline-end">
        <InputGroupButton onClick={action}>Clear</InputGroupButton>
      </InputGroupAddon>
    </InputGroup>,
  );

  await user.click(screen.getByText("Search"));
  expect(screen.getByRole("searchbox", { name: "Search jobs" })).toHaveFocus();

  const clear = screen.getByRole("button", { name: "Clear" });
  await user.click(clear);
  expect(clear).toHaveFocus();
  expect(action).toHaveBeenCalledOnce();
});
