"use client";

import { useEffect } from "react";

/** How long a scrollbar stays visible after the last scroll. */
const HIDE_AFTER_MS = 900;

/**
 * Scrollbars show only while something is scrolling: any element (or the page)
 * gets `data-scrolling` while it scrolls, and globals.css colors the scrollbar
 * only then. One listener for the whole app (scroll events don't bubble, so it
 * listens in the capture phase).
 */
export function ScrollbarReveal() {
  useEffect(() => {
    const timers = new WeakMap<Element, number>();
    const onScroll = (event: Event) => {
      const el = event.target instanceof Element ? event.target : document.documentElement;
      if (!el.hasAttribute("data-scrolling")) el.setAttribute("data-scrolling", "");
      window.clearTimeout(timers.get(el));
      timers.set(
        el,
        window.setTimeout(() => el.removeAttribute("data-scrolling"), HIDE_AFTER_MS)
      );
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  return null;
}
