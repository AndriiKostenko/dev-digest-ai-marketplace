import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { REPO } from "../site.config.ts";
import { generateCatalog } from "./generate.ts";
import type { Catalog } from "./types.ts";

// npm runs every script from site/, and the bundled server code has no stable location of its own.
const SITE = process.cwd();
// Set MARKETPLACE_ROOT to build the site from another marketplace, such as tests/fixtures/marketplace.
const CUSTOM_ROOT = process.env.MARKETPLACE_ROOT;
const ROOT = path.resolve(SITE, CUSTOM_ROOT ?? "..");

let cached: ReturnType<typeof generateCatalog> | undefined;

async function load() {
  const { stdout } = await promisify(execFile)("git", ["rev-parse", "HEAD"], { cwd: ROOT });
  const aliases = CUSTOM_ROOT ? {} : JSON.parse(await readFile(path.join(SITE, "search/aliases.json"), "utf8"));
  return generateCatalog({ root: ROOT, repo: REPO, commit: stdout.trim(), aliases });
}

/** The catalog of this repository. A build reads it once; the dev server reads it again for every page. */
export function loadCatalog() {
  if (process.env.NODE_ENV !== "production") return load();
  cached ??= load();
  return cached;
}

/** Paths below /plugins/: every plugin, component and former plugin name. */
export const artifactPages = ({ plugins, renames }: Catalog) => [
  ...plugins.flatMap(({ name, components }) => [name, ...components.map(({ id }) => id)]),
  ...Object.keys(renames),
];
