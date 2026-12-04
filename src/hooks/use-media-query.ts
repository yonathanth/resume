"use client";

import { useCallback, useSyncExternalStore } from "react";

// True while the CSS media query matches; updates live (a resize, a rotated
// phone). The server snapshot is `false`, so hydration matches and the real
// value takes over on the client.
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
