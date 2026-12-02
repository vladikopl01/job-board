// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, assert, expect, it, vi } from "vitest";

import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./sheet";

const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");

function mockWebAnimations(reduced = false) {
  const animations = new Map<Element, Animation[]>();
  const animate = vi.fn<
    (
      this: HTMLElement,
      keyframes: PropertyIndexedKeyframes,
      timing: KeyframeAnimationOptions,
    ) => Animation
  >(function (
    this: HTMLElement,
    _keyframes: PropertyIndexedKeyframes,
    _timing: KeyframeAnimationOptions,
  ) {
    let settle: () => void;
    const finished = new Promise<void>((resolve) => {
      settle = resolve;
    });
    const playback = {
      currentTime: 0,
      finished,
      onfinish: null as (() => void) | null,
      playState: "running" as AnimationPlayState,
      cancel() {
        playback.playState = "idle";
        settle();
      },
      finish() {
        playback.playState = "finished";
        playback.onfinish?.();
        settle();
      },
    };
    const animation = playback as unknown as Animation;
    const current = animations.get(this) ?? [];
    current.push(animation);
    animations.set(this, current);
    return animation;
  });
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
  vi.spyOn(Element.prototype, "getAnimations").mockImplementation(function (this: Element) {
    return (animations.get(this) ?? []).filter(({ playState }) => playState === "running");
  });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query === "(prefers-reduced-motion: reduce)",
    addEventListener() {},
    removeEventListener() {},
  }));
  return animate;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate);
  else Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

it("keeps a popup mounted through its Escape exit and returns focus", async () => {
  const animate = mockWebAnimations();
  const settled = vi.fn<(open: boolean) => void>();
  render(
    <Popover onOpenChangeComplete={settled}>
      <PopoverTrigger>Details</PopoverTrigger>
      <PopoverContent aria-label="Details panel">
        <button type="button">Action</button>
      </PopoverContent>
    </Popover>,
  );
  const trigger = screen.getByRole("button", { name: "Details" });
  trigger.focus();
  fireEvent.click(trigger);
  const popup = await screen.findByRole("dialog", { name: "Details panel" });
  await waitFor(() =>
    expect(animate).toHaveBeenCalledWith(
      { transform: ["translateY(-0.5rem) scale(0.95)", "none"] },
      expect.objectContaining({ duration: 100 }),
    ),
  );
  expect(settled).not.toHaveBeenCalledWith(true);
  await act(async () => popup.getAnimations().forEach((animation) => animation.finish()));
  await waitFor(() => expect(settled).toHaveBeenCalledWith(true));
  expect(popup.style.opacity).toBe("");
  expect(popup.style.transform).toBe("");

  fireEvent.keyDown(screen.getByRole("button", { name: "Action" }), { key: "Escape" });
  expect(popup).toHaveAttribute("data-ending-style");
  expect(popup).toBeInTheDocument();
  expect(settled).not.toHaveBeenCalledWith(false);
  expect(animate).toHaveBeenCalledWith(
    { transform: ["none", "scale(0.95)"] },
    expect.objectContaining({ duration: 100 }),
  );
  await act(async () => popup.getAnimations().forEach((animation) => animation.finish()));
  await waitFor(() => expect(popup).not.toBeInTheDocument());
  expect(settled).toHaveBeenCalledWith(false);
  expect(trigger).toHaveFocus();
});

it("animates a controlled sheet and its backdrop when the open prop changes", async () => {
  const animate = mockWebAnimations();
  const requested = vi.fn<(open: boolean) => void>();
  const settled = vi.fn<(open: boolean) => void>();
  function Example({ open }: { open: boolean }) {
    return (
      <Sheet open={open} onOpenChange={requested} onOpenChangeComplete={settled}>
        <SheetTrigger>Open</SheetTrigger>
        <SheetContent side="left">
          <SheetTitle>Filters</SheetTitle>
        </SheetContent>
      </Sheet>
    );
  }
  const { rerender } = render(<Example open={false} />);
  rerender(<Example open />);
  const sheet = await screen.findByRole("dialog", { name: "Filters" });
  const backdrop = document.querySelector<HTMLElement>('[data-slot="dialog-backdrop"]');
  assert(backdrop);
  await waitFor(() => expect(sheet.getAnimations()).toHaveLength(2));
  await act(async () => {
    for (const animation of [...sheet.getAnimations(), ...backdrop.getAnimations()]) {
      animation.finish();
    }
  });
  await waitFor(() => expect(settled).toHaveBeenCalledWith(true));

  rerender(<Example open={false} />);
  expect(requested).not.toHaveBeenCalled();
  expect(sheet).toHaveAttribute("data-ending-style");
  expect(backdrop).toHaveAttribute("data-ending-style");
  expect(animate).toHaveBeenCalledWith(
    { transform: ["none", "translateX(-2.5rem)"] },
    expect.objectContaining({ duration: 200 }),
  );
  expect(animate).toHaveBeenCalledWith(
    { opacity: ["1", "0"] },
    expect.objectContaining({ duration: 150 }),
  );

  const interruptedExit = sheet.getAnimations();
  expect(interruptedExit).toHaveLength(2);
  rerender(<Example open />);
  await waitFor(() =>
    expect(interruptedExit.every(({ playState }) => playState === "idle")).toBe(true),
  );
  expect(sheet).toHaveAttribute("data-open");
  expect(settled).not.toHaveBeenCalledWith(false);
  await act(async () => {
    for (const animation of [...sheet.getAnimations(), ...backdrop.getAnimations()]) {
      animation.finish();
    }
  });

  rerender(<Example open={false} />);
  await act(async () => backdrop.getAnimations().forEach((animation) => animation.finish()));
  expect(sheet).toBeInTheDocument();
  await act(async () => sheet.getAnimations().forEach((animation) => animation.finish()));
  await waitFor(() => expect(sheet).not.toBeInTheDocument());
  expect(backdrop).not.toBeInTheDocument();
  expect(settled).toHaveBeenCalledWith(false);
});

it("keeps a popup visible when its caller cancels an exit", async () => {
  const animate = mockWebAnimations();
  const onOpenChangeComplete = vi.fn<(open: boolean) => void>();
  render(
    <Popover
      onOpenChange={(open, details) => {
        if (!open) details.cancel();
      }}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <PopoverTrigger>Details</PopoverTrigger>
      <PopoverContent aria-label="Details panel">Information</PopoverContent>
    </Popover>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
  const popup = await screen.findByRole("dialog", { name: "Details panel" });
  await waitFor(() => expect(popup.getAnimations()).toHaveLength(2));
  await act(async () => popup.getAnimations().forEach((animation) => animation.finish()));
  await waitFor(() => expect(onOpenChangeComplete).toHaveBeenCalledWith(true));
  animate.mockClear();
  fireEvent.keyDown(popup, { key: "Escape" });
  expect(popup).toHaveAttribute("data-open");
  expect(animate).not.toHaveBeenCalled();
  expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false);
});

it("opens and closes without starting Motion when reduced motion is preferred", async () => {
  const animate = mockWebAnimations(true);
  const settled = vi.fn<(open: boolean) => void>();
  render(
    <Popover onOpenChangeComplete={settled}>
      <PopoverTrigger>Details</PopoverTrigger>
      <PopoverContent aria-label="Details panel">Information</PopoverContent>
    </Popover>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
  const popup = await screen.findByRole("dialog", { name: "Details panel" });
  await waitFor(() => expect(settled).toHaveBeenCalledWith(true));
  fireEvent.keyDown(popup, { key: "Escape" });
  await waitFor(() => expect(popup).not.toBeInTheDocument());
  expect(animate).not.toHaveBeenCalled();
});

it("keeps an anchored popup open for its own scroll and dismisses it on workspace scroll", async () => {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  render(
    <div data-testid="workspace">
      <Popover>
        <PopoverTrigger>Columns</PopoverTrigger>
        <PopoverContent aria-label="Customize columns">
          <div data-testid="column-options">
            <input aria-label="Search columns" />
          </div>
        </PopoverContent>
      </Popover>
    </div>,
  );
  const trigger = screen.getByRole("button", { name: "Columns" });
  fireEvent.click(trigger);
  const popup = await screen.findByRole("dialog", { name: "Customize columns" });
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: "Search columns" })).toHaveFocus(),
  );
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });

  fireEvent.scroll(screen.getByTestId("column-options"));
  expect(popup).toHaveAttribute("data-open");
  fireEvent.scroll(screen.getByTestId("workspace"));
  await waitFor(() => expect(popup).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
});
