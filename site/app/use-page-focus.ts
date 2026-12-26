import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

/**
 * Moves focus to the new page's heading after a link is followed, as if the browser had loaded the page. Otherwise focus
 * stays on a link that may be gone, and screen readers don't say that the page changed.
 */
export function usePageFocus() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const target = document.getElementById(hash.slice(1)) ?? document.querySelector("h1");
    target?.setAttribute("tabindex", "-1");
    target?.focus({ preventScroll: true });
  }, [pathname, hash]);
}
