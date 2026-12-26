import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { REPO } from "../site.config.ts";
import { generateCatalog } from "./generate.ts";

// npm runs every script from site/, and the bundled server code has no stable location of its own.
const SITE = process.cwd();
const ROOT = path.resolve(SITE, "..");

let cached: ReturnType<typeof generateCatalog> | undefined;

async function load() {
  const { stdout } = await promisify(execFile)("git", ["rev-parse", "HEAD"], { cwd: ROOT });
  const aliases = JSON.parse(await readFile(path.join(SITE, "search/aliases.json"), "utf8"));
  return generateCatalog({ root: ROOT, repo: REPO, commit: stdout.trim(), aliases });
}

/** The catalog of this repository. A build reads it once; the dev server reads it again for every page. */
export function loadCatalog() {
  if (process.env.NODE_ENV !== "production") return load();
  cached ??= load();
  return cached;
}
