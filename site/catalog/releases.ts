import { SITE_URL } from "../site.config.ts";
import { findText, t } from "../texts/text.ts";
import { renderMarkdown } from "./markdown.ts";
import type { Catalog, Release } from "./types.ts";

const RSS_LIMIT = 50;

export interface FeedItem extends Omit<Release, "notes"> {
  plugin: string;
  /** The plugin's first release. */
  isNew: boolean;
  /** Safe HTML */
  notes: string;
}

/** Releases of all local plugins, newest first. */
export function listReleases({ plugins, commit, marketplace }: Catalog): FeedItem[] {
  return plugins
    .flatMap(({ name, folder, releases }) =>
      releases.map(({ version, date, notes }, index) => ({
        plugin: name,
        version,
        date,
        isNew: index === releases.length - 1,
        notes: renderMarkdown(notes, { repo: marketplace.repo, commit, folder: folder ?? "" }, "CHANGELOG.md"),
      })),
    )
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

/** XML doesn't allow most control characters, even escaped. */
const escapeXml = (text: string) =>
  text
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export function toRss(catalog: Catalog) {
  const items = listReleases(catalog)
    .slice(0, RSS_LIMIT)
    .map(
      ({ plugin, version, date, isNew, notes }) => `
    <item>
      <title>${escapeXml(t(isNew ? "rss.newItem" : "rss.item", { plugin, version }))}</title>
      <link>${SITE_URL}plugins/${plugin}/</link>
      <guid isPermaLink="false">${escapeXml(`${plugin}@${version}`)}</guid>
      <pubDate>${new Date(`${date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeXml(notes)}</description>
    </item>`,
    );
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(t("rss.title"))}</title>
    <link>${SITE_URL}whats-new/</link>
    <atom:link href="${SITE_URL}rss.xml" rel="self" type="application/rss+xml"/>
    <description>${escapeXml(t("rss.description"))}</description>
    <language>${findText("language")}</language>${items.join("")}
  </channel>
</rss>
`;
}
