import { loadCatalog } from "../../catalog/load.ts";
import { toRss } from "../../catalog/releases.ts";

/** Written to rss.xml by the build. */
export async function loader() {
  const { catalog } = await loadCatalog();
  return new Response(toRss(catalog), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
