import { loadSearchData } from "../../catalog/search-data.ts";

/** Written to search.json by the build. The browser loads it once and searches in it. */
export async function loader() {
  return Response.json(await loadSearchData());
}
