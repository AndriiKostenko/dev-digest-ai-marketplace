import MarkdownIt from "markdown-it";
import path from "node:path";
import { t } from "../texts/text.ts";
import { fileUrl, type Location } from "./links.ts";

/** Page sections use h2, so a document's own headings start below them. */
const HEADING_SHIFT = 2;
const SAFE_LINK = /^(https?:|mailto:|#)/i;
const HAS_SCHEME = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

/** Undoes markdown-it's encoding, because fileUrl encodes the address again. */
function decode(url: string) {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}

/**
 * Turns Markdown from a plugin into HTML that is safe to put on a page. The text is untrusted: HTML in it is shown as
 * text, and links with other schemes than http, https and mailto stay plain text.
 */
export function renderMarkdown(source: string, location: Location, file: string) {
  const markdown = new MarkdownIt({ html: false, linkify: true });
  markdown.validateLink = (url) => SAFE_LINK.test(url) || !HAS_SCHEME.test(url);

  const { rules } = markdown.renderer;
  const folder = path.posix.dirname(file);
  const attribute = (token: { attrGet(name: string): string | number | null }, name: string) => String(token.attrGet(name) ?? "");
  const resolve = (url: string) => (HAS_SCHEME.test(url) || url.startsWith("#") ? url : fileUrl(location, path.posix.join(folder, decode(url))));

  rules.link_open = (tokens, index, options, _env, self) => {
    const token = tokens[index];
    token.attrSet("href", resolve(attribute(token, "href")));
    return self.renderToken(tokens, index, options);
  };
  // The site's security policy blocks images from other places, so an image becomes a link to it.
  rules.image = (tokens, index) => {
    const { escapeHtml } = markdown.utils;
    const source = attribute(tokens[index], "src");
    return `<a href="${escapeHtml(resolve(source))}">${escapeHtml(tokens[index].content || t("catalog.image"))}</a>`;
  };
  rules.heading_open = rules.heading_close = (tokens, index, options, _env, self) => {
    const token = tokens[index];
    token.tag = `h${Math.min(6, Number(token.tag.slice(1)) + HEADING_SHIFT)}`;
    return self.renderToken(tokens, index, options);
  };
  // The policy blocks style attributes too, and markdown-it uses one to align table cells.
  rules.th_open = rules.td_open = (tokens, index, options, _env, self) => {
    const token = tokens[index];
    const align = attribute(token, "style").replace("text-align:", "");
    token.attrs = align ? [["class", `align-${align}`]] : null;
    return self.renderToken(tokens, index, options);
  };
  rules.table_open = () => '<div class="table"><table>\n';
  rules.table_close = () => "</table></div>\n";

  return markdown.render(source);
}
