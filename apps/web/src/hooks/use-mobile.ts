import * as React from "react";

// Match Tailwind's md boundary, including fractional widths when the page is zoomed.
const MOBILE_QUERY = "(width < 48rem)";

function getServerSnapshot() {
  return false;
}

export function useIsMobile(mediaQuery = MOBILE_QUERY) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const query = window.matchMedia(mediaQuery);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    [mediaQuery],
  );
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mediaQuery).matches,
    getServerSnapshot,
  );
}
