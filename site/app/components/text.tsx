import { cloneElement, Fragment, type ReactElement } from "react";
import { fillText, findText, type TextKey, type Values } from "../../texts/text.ts";

type Tags = Record<string, ReactElement>;

const COMMON_TAGS: Tags = { code: <code />, strong: <strong />, small: <small /> };

interface Props {
  id: TextKey;
  values?: Values;
  /** Elements for the text's other tags: <link>…</link> becomes `tags.link` with the text inside. */
  tags?: Tags;
}

/** Shows a text that has <tags>. Values are filled in after the tags are found, so they can't add tags. */
export function Text({ id, values, tags }: Props) {
  // The text is split into: plain text, tag name, text in the tag, plain text, and so on.
  const parts = findText(id, values).split(/<(\w+)>(.*?)<\/\1>/);
  const elements: Tags = { ...COMMON_TAGS, ...tags };
  return parts.map((part, index) => {
    if (index % 3 === 0) return <Fragment key={index}>{fillText(part, values)}</Fragment>;
    if (index % 3 === 2) return null;
    if (!elements[part]) throw new Error(`No element for <${part}> in "${id}"`);
    return cloneElement(elements[part], { key: index }, fillText(parts[index + 1], values));
  });
}
