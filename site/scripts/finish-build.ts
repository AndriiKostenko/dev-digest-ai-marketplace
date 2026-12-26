/**
 * Turns React Router's output into the folder that GitHub Pages serves, build/site:
 * - puts the pages, which React Router writes under the base path, next to the assets;
 * - adds a Content Security Policy to every page, because Pages can't send headers;
 * - creates 404.html, which Pages shows for unknown addresses;
 * - writes catalog.json.
 */
import { createHash } from "node:crypto";
import { cp, glob, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadCatalog } from "../catalog/load.ts";
import { BASE } from "../site.config.ts";

const CLIENT = "build/client";
const SITE = "build/site";
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;

function addPolicy(html: string) {
  const hashes = new Set<string>();
  for (const [, attributes, code] of html.matchAll(SCRIPT)) {
    if (!/\ssrc=/.test(attributes)) hashes.add(`'sha256-${createHash("sha256").update(code).digest("base64")}'`);
  }
  const policy = [
    "default-src 'none'",
    `script-src ${["'self'", ...hashes].join(" ")}`,
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  // It must come first: a policy doesn't apply to anything above it.
  return html.replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="${policy}"/>`);
}

await rm(SITE, { recursive: true, force: true });
await cp(path.join(CLIENT, BASE), SITE, { recursive: true });
await cp(path.join(CLIENT, "assets"), path.join(SITE, "assets"), { recursive: true });

// The 404 page is shown at any address, so React must not start on it: the address wouldn't match the page.
await rename(`${SITE}/404/index.html`, `${SITE}/404.html`);
await rm(`${SITE}/404`, { recursive: true });
const notFound = await readFile(`${SITE}/404.html`, "utf8");
await writeFile(`${SITE}/404.html`, notFound.replace(SCRIPT, "").replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g, ""));

for await (const file of glob(`${SITE}/**/*.html`)) {
  await writeFile(file, addPolicy(await readFile(file, "utf8")));
}
const { catalog, warnings } = await loadCatalog();
await writeFile(`${SITE}/catalog.json`, `${JSON.stringify(catalog, null, 2)}\n`);
for (const warning of warnings) console.warn(`WARNING: ${warning}`);
console.log(`Site is ready in ${SITE}`);
