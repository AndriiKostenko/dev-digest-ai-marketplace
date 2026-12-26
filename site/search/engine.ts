import MiniSearch from "minisearch";
import type { ArtifactType, SearchData, SearchDocument } from "./documents.ts";
import { parseQuery, type QueryWord } from "./query.ts";
import { toWords } from "./text.ts";

/** Starting values. Check a change against tests/queries.json. */
const WEIGHTS = { name: 10, keywords: 6, description: 4, plugin: 1, body: 1 };

export type Filter = ArtifactType | "all";

export interface Result {
  document: SearchDocument;
  /** Words of the document that matched, for highlighting. */
  terms: Set<string>;
}

export interface Outcome {
  results: Result[];
  filter: Filter;
  /** Matches by type, whatever the filter. */
  counts: Partial<Record<ArtifactType, number>>;
  total: number;
  /** The filter came from a word in the query. */
  fromQuery: boolean;
  /** The type in the query, if it was ignored because it left no results. */
  ignoredType?: ArtifactType;
}

export function createSearch({ documents, synonyms }: SearchData) {
  const index = new MiniSearch<SearchDocument>({
    fields: Object.keys(WEIGHTS),
    tokenize: toWords,
    processTerm: (term) => term,
    searchOptions: { boost: WEIGHTS },
  });
  index.addAll(documents);
  const byName = [...documents].sort((a, b) => a.name.localeCompare(b.name, "en"));
  const byId = new Map(documents.map((document) => [document.id, document]));

  /** Typos are allowed only when nothing else matches: otherwise they add unrelated results. */
  function findWord({ alternatives }: QueryWord) {
    const matches = index.search({ queries: alternatives, combineWith: "OR", prefix: (term) => term.length > 1 });
    if (matches.length) return matches;
    return index.search({
      queries: alternatives,
      combineWith: "OR",
      fuzzy: (term) => (term.length < 4 ? false : term.length < 6 ? 1 : 2),
    });
  }

  function findAll(words: QueryWord[]): Result[] {
    if (words.length === 0) return byName.map((document) => ({ document, terms: new Set() }));
    const found = new Map<string, { score: number; words: number; terms: Set<string> }>();
    for (const word of words) {
      for (const { id, score, terms } of findWord(word)) {
        const item = found.get(id) ?? { score: 0, words: 0, terms: new Set() };
        found.set(id, { score: item.score + score, words: item.words + 1, terms: new Set([...item.terms, ...terms]) });
      }
    }
    return [...found]
      .sort(([firstId, a], [secondId, b]) => b.words - a.words || b.score - a.score || (firstId < secondId ? -1 : 1))
      .map(([id, { terms }]) => ({ document: byId.get(id)!, terms }));
  }

  /** `chosen` is the filter that the user selected. Without it, the query decides. */
  return function search(text: string, chosen?: Filter): Outcome {
    const query = parseQuery(text, synonyms);
    const found = findAll(query.words);
    const counts: Outcome["counts"] = {};
    for (const { document } of found) counts[document.type] = (counts[document.type] ?? 0) + 1;

    let filter: Filter = chosen ?? query.type ?? (query.words.length ? "all" : "plugin");
    const ignored = !chosen && query.type !== undefined && !counts[query.type] && found.length > 0;
    if (ignored) filter = "all";
    return {
      results: filter === "all" ? found : found.filter(({ document }) => document.type === filter),
      filter,
      counts,
      total: found.length,
      fromQuery: !chosen && !ignored && query.type !== undefined,
      ignoredType: ignored ? query.type : undefined,
    };
  };
}
