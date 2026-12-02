"use client";

import { mergeProps } from "@ui-sdk/react/primitive";
import { animate } from "motion/mini";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";

type ExitAnimations = Set<() => void>;
const PopupExitContext = createContext<ExitAnimations | null>(null);
type ScrollDismissController = { close: (options: { event: Event }) => boolean };
const PopupScrollContext = createContext<ScrollDismissController | null>(null);

type PopupMotionProps<Details> = {
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean, details: Details) => void;
};

function PopupMotionScope({
  open,
  exits,
  scrollController,
  children,
}: {
  open: boolean | undefined;
  exits: ExitAnimations;
  scrollController: ScrollDismissController | null;
  children?: ReactNode;
}) {
  const previousOpen = useRef(open);
  useLayoutEffect(() => {
    // This scope is inside the SDK root, so a controlled exit starts before it applies the prop.
    if (previousOpen.current && open === false) exits.forEach((start) => start());
    previousOpen.current = open;
  }, [open, exits]);

  return (
    <PopupExitContext value={exits}>
      <PopupScrollContext value={scrollController}>{children}</PopupScrollContext>
    </PopupExitContext>
  );
}

export function usePopupMotion<Details extends { canceled: boolean }>(
  { children, open, onOpenChange }: PopupMotionProps<Details>,
  scrollController: ScrollDismissController | null = null,
) {
  const [exits] = useState<ExitAnimations>(() => new Set());

  return {
    children: (
      <PopupMotionScope open={open} exits={exits} scrollController={scrollController}>
        {children}
      </PopupMotionScope>
    ),
    onOpenChange(next: boolean, details: Details) {
      onOpenChange?.(next, details);
      // The SDK collects running animations synchronously as it closes a popup.
      if (!next && open === undefined && !details.canceled) exits.forEach((start) => start());
    },
  };
}

export function useAnchoredPopup<
  Details extends { canceled: boolean },
  Controller extends ScrollDismissController,
>(
  props: PopupMotionProps<Details> & { controller?: Controller; dismissible?: boolean },
  createController: () => Controller,
) {
  const [fallback] = useState(createController);
  const controller = props.controller ?? fallback;
  const motion = usePopupMotion(props, props.dismissible === false ? null : controller);
  return { ...motion, controller };
}

const ease = [0.25, 0.1, 0.25, 1] as const;
const timing = {
  anchored: { duration: 0.1, ease },
  tooltip: { duration: 0.15, ease },
  dialog: { duration: 0.1, ease },
  backdrop: { duration: 0.1, ease },
  sheet: { duration: 0.2, ease: [0.42, 0, 0.58, 1] as const },
  "sheet-backdrop": { duration: 0.15, ease: [0.4, 0, 0.2, 1] as const },
};

function offsetFromSide(side: string | undefined, distance: number) {
  switch (side) {
    case "top":
      return `translateY(${-distance}rem)`;
    case "bottom":
      return `translateY(${distance}rem)`;
    case "left":
      return `translateX(${-distance}rem)`;
    case "right":
      return `translateX(${distance}rem)`;
    default:
      return "";
  }
}

function closedTransform(preset: keyof typeof timing, side: string | undefined, entering: boolean) {
  switch (preset) {
    case "anchored":
    case "tooltip":
      return entering ? `${offsetFromSide(side, -0.5)} scale(0.95)`.trim() : "scale(0.95)";
    case "dialog":
      return "scale(0.95)";
    case "sheet":
      return offsetFromSide(side, 2.5);
  }
}

export function usePopupMotionRef(
  preset: keyof typeof timing,
  ref?: Ref<HTMLDivElement>,
  enabled = true,
): Ref<HTMLDivElement> {
  const exits = useContext(PopupExitContext);
  const scrollController = useContext(PopupScrollContext);
  const popupRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const canAnimate = enabled && typeof node.animate === "function";
      if (!canAnimate && !scrollController) return;
      const element = node;
      const { ownerDocument } = element;

      let listening = false;
      function dismissOnScroll(event: Event) {
        // Scroll events from the popup's own list leave it open.
        if (element.hasAttribute("data-open") && !event.composedPath().includes(element)) {
          scrollController?.close({ event });
        }
      }

      let animation: ReturnType<typeof animate> | undefined;
      let restoreStyles: (() => void) | undefined;
      let exiting = false;
      function reset() {
        animation?.cancel();
        animation = undefined;
        restoreStyles?.();
        restoreStyles = undefined;
        exiting = false;
      }

      function play(entering: boolean) {
        if (
          element.hidden ||
          element.hasAttribute("data-instant") ||
          window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ) {
          reset();
          return;
        }

        const hiddenTransform = closedTransform(preset, element.dataset.side, entering);
        const interrupted = animation && getComputedStyle(element);
        const opacity = interrupted?.opacity || (entering ? "0" : "1");
        const transform = interrupted?.transform || (entering ? hiddenTransform : "none");

        // Motion Mini commits final styles inline. Restore the caller's styles once visible again.
        if (!restoreStyles) {
          const { opacity, transform } = element.style;
          restoreStyles = () => {
            element.style.opacity = opacity;
            if (hiddenTransform) element.style.transform = transform;
          };
        }
        animation?.cancel();
        const current = animate(
          element,
          {
            opacity: [opacity, entering ? "1" : "0"],
            ...(hiddenTransform && {
              transform: [transform || "none", entering ? "none" : hiddenTransform],
            }),
          },
          timing[preset],
        );
        animation = current;
        exiting = !entering;
        if (entering) {
          void current.finished.then(() => {
            if (animation === current) reset();
          });
        }
      }

      let starting = false;
      function syncPopup() {
        const open = element.hasAttribute("data-open");
        const shouldListen =
          !!scrollController && open && !element.hidden && element.dataset.presentation !== "sheet";
        if (shouldListen !== listening) {
          if (shouldListen)
            ownerDocument.addEventListener("scroll", dismissOnScroll, {
              capture: true,
              passive: true,
            });
          else ownerDocument.removeEventListener("scroll", dismissOnScroll, true);
          listening = shouldListen;
        }

        if (!canAnimate) return;
        const startsNow = element.hasAttribute("data-starting-style");
        if (element.hidden) reset();
        else if (open && startsNow && (!starting || exiting)) play(true);
        else if (open && exiting) reset();
        starting = startsNow;
      }

      const startExit = () => play(false);
      if (canAnimate) exits?.add(startExit);
      // The SDK marks the entrance after mounting and placing the content.
      const observer = new MutationObserver(syncPopup);
      observer.observe(element, {
        attributes: true,
        attributeFilter: ["data-starting-style", "data-open", "data-presentation", "hidden"],
      });
      syncPopup();
      return () => {
        exits?.delete(startExit);
        observer.disconnect();
        if (listening) ownerDocument.removeEventListener("scroll", dismissOnScroll, true);
        reset();
      };
    },
    [enabled, exits, preset, scrollController],
  );
  return mergeProps({ ref: popupRef }, { ref }).ref;
}
