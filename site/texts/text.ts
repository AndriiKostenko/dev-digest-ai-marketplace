import texts from "./en.json" with { type: "json" };

/** A text that depends on a number. The keys are the language's plural categories, and "other" is required. */
interface Plural {
  other: string;
}

type Keys<Texts> = {
  [Key in keyof Texts & string]: Texts[Key] extends string | Plural ? Key : `${Key}.${Keys<Texts[Key]>}`;
}[keyof Texts & string];

/** The place of a text in the file, such as "home.title". */
export type TextKey = Keys<typeof texts>;
export type Values = Record<string, string | number>;

const plurals = new Intl.PluralRules(texts.language);

/** The text as it is in the file. `count` picks the plural form. */
export function findText(key: TextKey, { count }: Values = {}): string {
  let found: unknown = key.split(".").reduce<unknown>((group, name) => (group as Record<string, unknown> | undefined)?.[name], texts);
  if (typeof found === "object" && found !== null && "other" in found) {
    const forms = found as Record<string, string>;
    found = forms[plurals.select(Number(count))] ?? forms.other;
  }
  if (typeof found !== "string") throw new Error(`site/texts/en.json has no text "${key}"`);
  return found;
}

/** Puts values in place of {names}. */
export const fillText = (text: string, values: Values = {}) =>
  text.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (values[name] === undefined) throw new Error(`No value for {${name}} in "${text}"`);
    return String(values[name]);
  });

/** A text without <tags>. Use the Text component for one with them. */
export const t = (key: TextKey, values?: Values) => fillText(findText(key, values), values);
