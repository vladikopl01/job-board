import { vi } from "vitest";

if (typeof document !== "undefined") {
  // jsdom does not expose the top layer or the browser layout APIs used by ui-sdk.
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollIntoView = vi.fn<() => void>();
  Element.prototype.checkVisibility = () => true;
  document.elementFromPoint = () => null;
  document.elementsFromPoint = () => [];
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  const styles = document.createElement("style");
  styles.textContent = "[popover]:not([hidden]) { display: block !important; }";
  document.head.append(styles);
}
