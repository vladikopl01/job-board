import * as React from "react";

const MOBILE_QUERY = "(max-width: 767px)";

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
