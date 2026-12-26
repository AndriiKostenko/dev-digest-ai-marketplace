import path from "node:path";
import { MARKETPLACE } from "./source.ts";

export interface Location {
  /** "owner/name" on GitHub. */
  repo: string;
  commit: string;
  /** The plugin's folder, relative to the repository. */
  folder: string;
}

/** A link to one of the plugin's files, as it was at the catalog's commit. */
export function fileUrl({ repo, commit, folder }: Location, file: string) {
  const target = file === MARKETPLACE ? file : path.posix.join(folder, file);
  return `https://github.com/${repo}/blob/${commit}/${encodeURI(target)}`;
}
