// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger } from "./select";

afterEach(cleanup);

it("shows scroll arrows only at edges with more options and scrolls on hover", async () => {
  render(
    <Select defaultOpen>
      <SelectTrigger>Options</SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value="a">First</SelectItem>
          <SelectItem value="b">Second</SelectItem>
          <SelectItem value="c">Third</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>,
  );
  const listbox = screen.getByRole("listbox");
  const arrow = (direction: "up" | "down") =>
    listbox.querySelector(`[data-slot="select-scroll-${direction}-button"]`);
  expect(arrow("up")).not.toBeInTheDocument();
  expect(arrow("down")).not.toBeInTheDocument();

  let scrollTop = 0;
  Object.defineProperties(listbox, {
    clientHeight: { value: 56 },
    scrollHeight: { value: 84 },
    scrollTop: {
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = Math.max(0, Math.min(28, value));
      },
    },
  });
  fireEvent.scroll(listbox);
  expect(arrow("up")).not.toBeInTheDocument();
  const down = arrow("down");
  assert(down, "Expected a down scroll arrow");
  fireEvent.pointerMove(down, { pointerType: "mouse" });
  await waitFor(() => expect(listbox.scrollTop).toBe(28));

  fireEvent.scroll(listbox);
  expect(arrow("up")).toBeInTheDocument();
  expect(arrow("down")).not.toBeInTheDocument();
});
