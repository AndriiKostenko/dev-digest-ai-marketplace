/** Everything here depends on the current date, so the browser calculates it: the published pages may be weeks old. */
import { useSyncExternalStore } from "react";

const LABEL_DAYS = 30;
const RECENT_DAYS = 180;
const DAY = 24 * 60 * 60 * 1000;

export interface LastRelease {
  /** YYYY-MM-DD */
  date: string;
  /** The plugin's first release. */
  isNew: boolean;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

export const releaseLabel = (isNew: boolean) => (isNew ? "New" : "Updated");

/** The label on a plugin's card, for the first days after a release. */
export const cardLabel = (release: LastRelease | undefined, today: string) =>
  release && daysBetween(release.date, today) <= LABEL_DAYS ? releaseLabel(release.isNew) : undefined;

/** Why a plugin fails the "Recently updated" check, or undefined if it passes. */
export function outdatedReason(release: LastRelease | undefined, today: string) {
  if (!release) return "The plugin has no releases.";
  const days = daysBetween(release.date, today);
  if (days <= RECENT_DAYS) return undefined;
  return `The last release was ${days} days ago. Check that it still works. A stable plugin may not need a change.`;
}

const noChanges = () => () => {};

/** Today's date as YYYY-MM-DD in UTC, or undefined in a page that isn't running in a browser yet. */
export const useToday = () => useSyncExternalStore(noChanges, () => new Date().toISOString().slice(0, 10), () => undefined);
