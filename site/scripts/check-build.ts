/** Checks build/site for what would only break after publishing: missing pages, broken links and a missing policy. */
import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { artifactPages, loadCatalog } from "../catalog/load.ts";
import { BASE } from "../site.config.ts";

const SITE = "build/site";
const MAX_SEARCH_KB = 500;
const errors: string[] = [];

const { catalog } = await loadCatalog();
const pages = [
  ...["index.html", "404.html", "catalog.json", "search.json", "rss.xml"],
  ...["whats-new", "health", "start"].map((page) => `${page}/index.html`),
  ...artifactPages(catalog).map((page) => `plugins/${page}/index.html`),
];
for (const page of pages) {
  if (!existsSync(path.join(SITE, page))) errors.push(`${page}: missing`);
}

let count = 0;
for await (const file of glob(`${SITE}/**/*.html`)) {
  count++;
  const html = await readFile(file, "utf8");
  if (!html.includes('<head><meta http-equiv="Content-Security-Policy"')) errors.push(`${file}: no security policy`);
  if (!html.includes("<h1>")) errors.push(`${file}: no content without JavaScript`);
  for (const [, url] of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
    const target = path.join(SITE, url.slice(BASE.length), url.endsWith("/") ? "index.html" : "");
    if (!url.startsWith(BASE) || !existsSync(target)) errors.push(`${file}: broken link ${url}`);
  }
}

const searchSize = gzipSync(await readFile(`${SITE}/search.json`)).length / 1024;
if (searchSize > MAX_SEARCH_KB) console.warn(`WARNING: search.json is ${Math.round(searchSize)} KB compressed, more than ${MAX_SEARCH_KB} KB`);

for (const error of errors) console.error(`ERROR: ${error}`);
if (errors.length) process.exit(1);
console.log(`OK: ${count} pages`);
