/** Serves build/site the way GitHub Pages does: under the base path, with 404.html for unknown addresses. */
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { BASE } from "../site.config.ts";

const SITE = path.resolve("build/site");
const PORT = 4173;
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  let file = path.join(SITE, decodeURIComponent(pathname).slice(BASE.length));
  let status = pathname.startsWith(BASE) && (file + path.sep).startsWith(SITE + path.sep) ? 200 : 404;
  const info = status === 200 ? await stat(file).catch(() => null) : null;
  if (info?.isDirectory()) {
    if (!pathname.endsWith("/")) return response.writeHead(301, { Location: `${pathname}/` }).end();
    file = path.join(file, "index.html");
  } else if (!info) status = 404;
  const body = status === 200 ? await readFile(file).catch(() => null) : null;
  if (!body) [status, file] = [404, path.join(SITE, "404.html")];
  response.writeHead(status, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  response.end(body ?? (await readFile(file)));
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}${BASE}`));
