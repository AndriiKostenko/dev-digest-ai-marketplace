import { readFile } from "node:fs/promises";
import path from "node:path";
import { readSynonyms, type SearchData, toDocuments } from "../search/documents.ts";
import { loadCatalog } from "./load.ts";

export async function loadSearchData(): Promise<SearchData> {
  const { catalog } = await loadCatalog();
  const synonyms = JSON.parse(await readFile(path.join(process.cwd(), "search/synonyms.json"), "utf8"));
  return { documents: toDocuments(catalog), synonyms: readSynonyms(synonyms) };
}
