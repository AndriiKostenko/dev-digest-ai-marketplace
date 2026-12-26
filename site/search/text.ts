/** Splits text into search words: lowercase, without apostrophes, so that "рев'ю", "рев’ю" and "ревю" are the same. */
export const toWords = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’ʼ]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

export interface Fragment {
  text: string;
  match: boolean;
}

/** Splits text into parts, marking the words that are in `terms`. */
export function highlight(text: string, terms: ReadonlySet<string>): Fragment[] {
  return text
    .split(/([\p{L}\p{N}'’ʼ]+)/u)
    .filter(Boolean)
    .map((part) => ({ text: part, match: toWords(part).some((word) => terms.has(word)) }));
}

const CONTEXT = 80;

/** A piece of a long text around its first match, or undefined if nothing matches. */
export function excerpt(text: string, terms: ReadonlySet<string>): Fragment[] | undefined {
  let position = 0;
  for (const { text: part, match } of highlight(text, terms)) {
    if (match) {
      const start = position <= CONTEXT ? 0 : text.indexOf(" ", position - CONTEXT) + 1;
      const end = text.length <= position + CONTEXT ? text.length : text.lastIndexOf(" ", position + CONTEXT);
      // A very long word may leave no space near the match.
      const piece = text.slice(Math.min(start, position), Math.max(end, position + part.length));
      return highlight(`${start > 0 ? "… " : ""}${piece}${end < text.length ? " …" : ""}`, terms);
    }
    position += part.length;
  }
  return undefined;
}
