import { useSyncExternalStore } from "react";
import { useLocation } from "react-router";

const CHANGE = "hash-state";

function subscribe(listener: () => void) {
  const events = [CHANGE, "popstate", "hashchange"];
  for (const event of events) addEventListener(event, listener);
  return () => events.forEach((event) => removeEventListener(event, listener));
}

/**
 * Parameters in the part of the address after "#", so that a link reproduces the page. Unlike "?" parameters, browsers
 * don't send this part to the server. Changes replace the current history entry instead of adding one per keystroke.
 */
export function useHashState() {
  // Renders again after the router changes the address, which causes no event.
  useLocation();
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => "");
  const update = (values: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(values)) if (value) params.set(name, value);
    const next = params.size ? `#${params}` : "";
    history.replaceState(history.state, "", location.pathname + location.search + next);
    dispatchEvent(new Event(CHANGE));
  };
  return [new URLSearchParams(hash.slice(1)), update] as const;
}
