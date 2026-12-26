import type { ArtifactType, Synonyms } from "./documents.ts";
import { toWords } from "./text.ts";

const FILLER = new Set(
  toWords(`
    a an and are at by can do does for from get have help how i in is it like make me my need of on or please some
    something that the there this to us use want we what when which will with would you
    а або але б би будь ви від все вона вони все він де до для є з за зі й із і їх інших його коли ласка мене мені ми
    можна мій моя на нам нас не ним них по потрібен потрібна потрібне потрібно потрібні про та так таке такий такого
    такої там те ти то того треба тут у хочу хочемо це цей цього ця чи чим що щоб щось як яка який якась якийсь якусь
    допоможи допоможе допомогти вміє знайди знайти`),
);

/** Beginnings of Ukrainian words and whole English words that name an artifact type. */
const TYPE_WORDS: [RegExp, ArtifactType][] = [
  [/^(plugins?$|плагін)/, "plugin"],
  [/^(skills?$|скіл)/, "skill"],
  [/^(agents?$|subagents?$|агент|субагент)/, "agent"],
  [/^(commands?$|команд)/, "command"],
  [/^(hooks?$|хук)/, "hook"],
  [/^mcp$/, "mcp"],
  [/^lsp$/, "lsp"],
  [/^(monitors?$|монітор(и|а|ів)?$)/, "monitor"],
];

/** One word of a query, with everything that may stand for it. */
export interface QueryWord {
  word: string;
  alternatives: string[];
}

export interface Query {
  type?: ArtifactType;
  words: QueryWord[];
}

/** Drops an English ending. Search allows prefixes, so "review" then finds "reviews" and "reviewer". */
function stem(word: string) {
  if (!/^[a-z]{4,}$/.test(word)) return word;
  const short = word.replace(/(ies|ing|ed|es|s)$/, "");
  if (short === word || short.length < 3) return word;
  return short.replace(/([bdgklmnprt])\1$/, "$1");
}

/** Ukrainian keys are word beginnings, to cover a word's forms. English keys are whole words. */
function findSynonyms(word: string, synonyms: Synonyms) {
  let best = "";
  for (const key of Object.keys(synonyms)) {
    const matches = /^[a-z0-9]+$/.test(key) ? key === word || key === stem(word) : word.startsWith(key);
    if (matches && key.length > best.length) best = key;
  }
  return best ? synonyms[best].flatMap(toWords) : [];
}

export function parseQuery(text: string, synonyms: Synonyms): Query {
  const query: Query = { words: [] };
  for (const word of toWords(text)) {
    if (FILLER.has(word)) continue;
    const type = query.type ? undefined : TYPE_WORDS.find(([pattern]) => pattern.test(word))?.[1];
    if (type) query.type = type;
    else query.words.push({ word, alternatives: [...new Set([word, stem(word), ...findSynonyms(word, synonyms)])] });
  }
  return query;
}
