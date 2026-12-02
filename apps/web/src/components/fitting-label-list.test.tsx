// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FittingLabelList } from "./fitting-label-list";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("only summarizes labels that do not fit and keeps the first label at narrow widths", () => {
  let width = 400;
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
  render(<FittingLabelList items={labels.map((label) => ({ label }))} fallback="Unknown" />);
  const root = screen.getByTitle(labels.join(", "));
  const visibleText = () =>
    [...root.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join("");
  function resize(nextWidth: number) {
    width = nextWidth;
    act(() => {
      for (const observer of observers) observer.callback([], observer);
    });
  }
  expect(visibleText()).toBe(labels.join(", "));
  resize(280);
  expect(visibleText()).toBe("United Kingdom, United States, 1 more");
  resize(70);
  expect(visibleText()).toBe("United Kingdom, 2 more");
  expect(root).toHaveClass("whitespace-normal");
  resize(400);
  expect(visibleText()).toBe(labels.join(", "));
});
