import type { LastRelease } from "../app/age.ts";
import type { Catalog, ComponentType } from "../catalog/types.ts";
import { toWords } from "./text.ts";

export type ArtifactType = ComponentType | "plugin";

/** Search terms to use as well, by word. */
export type Synonyms = Record<string, string[]>;

/** What a result card shows. */
export interface Artifact {
  /** The page's path below /plugins/. */
  id: string;
  type: ArtifactType;
  name: string;
  plugin: string;
  description: string;
  /** Plugins only. */
  lastRelease?: LastRelease;
}

export interface SearchDocument extends Artifact {
  keywords: string;
  body: string;
}

/** The contents of search.json. */
export interface SearchData {
  documents: SearchDocument[];
  synonyms: Synonyms;
}

/** Leaves only the text of a Markdown document, for the index and for fragments on cards. */
export const plainText = (markdown: string) =>
  markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+\.|`{3,}.*)(\s|$)/gm, " ")
    .replace(/[`*|]|:?-{3,}:?/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function toDocuments({ plugins }: Catalog): SearchDocument[] {
  return plugins.flatMap((plugin) => [
    {
      id: plugin.name,
      type: "plugin" as const,
      name: plugin.displayName ?? plugin.name,
      plugin: plugin.name,
      description: plugin.description,
      lastRelease: plugin.releases[0] && { date: plugin.releases[0].date, isNew: plugin.releases.length === 1 },
      keywords: [...plugin.keywords, ...plugin.aliases].join(" "),
      body: plainText(plugin.readme ?? ""),
    },
    ...plugin.components.map(({ id, type, name, description, aliases, body, docs }) => ({
      id,
      type,
      name,
      plugin: plugin.name,
      description,
      keywords: aliases.join(" "),
      body: plainText([body, ...(docs ?? []).map((doc) => doc.text)].filter(Boolean).join("\n\n")),
    })),
  ]);
}

/** Checks synonyms.json, which people edit by hand, and brings its keys to the form that queries have. */
export function readSynonyms(source: unknown): Synonyms {
  const result: Synonyms = {};
  for (const [key, values] of Object.entries(source as Record<string, unknown>)) {
    const [word, ...others] = toWords(key);
    const problem =
      !word || others.length
        ? "must be one word"
        : Object.hasOwn(result, word)
          ? "is listed twice"
          : !Array.isArray(values) || values.length === 0 || values.some((value) => typeof value !== "string" || !toWords(value).length)
            ? "needs a list of words"
            : undefined;
    if (problem) throw new Error(`site/search/synonyms.json: "${key}" ${problem}`);
    result[word] = values as string[];
  }
  return result;
}
