// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, assert, expect, it, vi } from "vitest";
import { FittingLabelList } from "./fitting-label-list";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("expands the list as the column widens and keeps the first value with its count when narrow", async () => {
  let width = 70;
  const observers = new Set<TestObserver>();
  class TestObserver implements ResizeObserver {
    readonly callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      observers.add(this);
    }
    observe() {}
    unobserve() {}
    disconnect() {
      observers.delete(this);
    }
  }
  vi.stubGlobal("ResizeObserver", TestObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    return new DOMRect(
      0,
      0,
      this.hasAttribute("data-fit-label") ? width : (this.textContent?.length ?? 0) * 7,
      20,
    );
  });
  const labels = ["United Kingdom", "United States", "United Arab Emirates"];
  const { container } = render(
    <FittingLabelList items={labels.map((label) => ({ label }))} fallback="Unknown" />,
  );
  const root = container.querySelector<HTMLElement>("[data-fit-label]");
  assert(root);
  function summary() {
    const element = root?.firstElementChild;
    assert(element instanceof HTMLElement);
    return element;
  }
  function resize(nextWidth: number) {
    width = nextWidth;
    act(() => {
      for (const observer of observers) observer.callback([], observer);
    });
  }
  const user = userEvent.setup();
  expect(summary()).toHaveTextContent(/^United Kingdom, 2 more$/u);
  expect(root).toHaveClass("overflow-hidden", "whitespace-nowrap");
  expect(summary().children).toHaveLength(0);
  await user.hover(summary());
  expect(await screen.findByRole("tooltip")).toHaveTextContent(labels.join(", "));
  await user.unhover(summary());
  resize(280);
  expect(summary()).toHaveTextContent(/^United Kingdom, United States, 1 more$/u);
  resize(400);
  expect(summary()).toHaveTextContent(labels.join(", "));
  await user.hover(summary());
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await user.unhover(summary());
  resize(70);
  expect(summary()).toHaveTextContent(/^United Kingdom, 2 more$/u);
});

it("shows a single label in a tooltip when the column clips it", async () => {
  let scrollWidth = 100;
  const { container } = render(
    <FittingLabelList items={[{ label: "Europe" }]} fallback="Unknown" />,
  );
  const label = container.querySelector("[data-fit-label]");
  assert(label);
  Object.defineProperties(label, {
    clientWidth: { value: 100 },
    scrollWidth: { get: () => scrollWidth },
  });
  const user = userEvent.setup();
  await user.hover(label);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await user.unhover(label);
  scrollWidth = 125;
  await user.hover(label);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Europe");
});

it("refits changed labels with the exact two-digit suffix without replacing the observer", () => {
  const observed: Element[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(target: Element) {
        if (target.hasAttribute("data-fit-label")) observed.push(target);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const width = this.hasAttribute("data-fit-label") ? 13 : this.textContent?.length;
    return new DOMRect(0, 0, width, 20);
  });
  const list = (labels: string) => (
    <FittingLabelList items={labels.split(" ").map((label) => ({ label }))} fallback="Unknown" />
  );
  const view = render(list("A B C D E F G H I J K LL"));
  const root = view.container.querySelector("[data-fit-label]");
  assert(root);
  expect(root.firstElementChild).toHaveTextContent(/^A, B, 10 more$/u);
  view.rerender(list("A B C D E F G H I J K LL"));
  view.rerender(list("A LL C D E F G H I J K B"));
  expect(root.firstElementChild).toHaveTextContent(/^A, 11 more$/u);
  expect(root.querySelector("[data-fit-items]")).toHaveTextContent(
    "A, LL, C, D, E, F, G, H, I, J, K, B",
  );
  expect(observed).toEqual([root]);
});
