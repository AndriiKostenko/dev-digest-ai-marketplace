import type { PluginFiles } from "./source.ts";
import type { Release } from "./types.ts";

export const CHANGELOG = "CHANGELOG.md";
const HEADING = /^## \[([^\]\s]+)\] - (\d{4}-\d{2}-\d{2})$/;

const isDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** Reads the format that scripts/validate.py enforces. */
export function readReleases(files: PluginFiles): Release[] {
  const source = files.read(CHANGELOG)?.replaceAll("\r\n", "\n") ?? "";
  const releases: Release[] = [];
  for (const section of source.split(/^(?=## )/m).slice(source.startsWith("## ") ? 0 : 1)) {
    const [heading, ...rest] = section.split("\n");
    const match = HEADING.exec(heading.trim());
    if (match && isDate(match[2])) releases.push({ version: match[1], date: match[2], notes: rest.join("\n").trim() });
    else files.error(CHANGELOG, `expected "## [version] - YYYY-MM-DD", found "${heading.trim()}"`);
  }
  return releases;
}
