import assert from "node:assert/strict";
import path from "node:path";
import { before, test } from "node:test";
import { cardLabel, outdatedReason } from "../app/age.ts";
import { generateCatalog } from "../catalog/generate.ts";
import { listReleases, toRss } from "../catalog/releases.ts";
import type { Catalog } from "../catalog/types.ts";

let catalog: Catalog;
before(async () => {
  const root = path.join(import.meta.dirname, "fixtures/marketplace");
  ({ catalog } = await generateCatalog({ root, repo: "owner/repo", commit: "abc" }));
});

test("lists the releases of all plugins, newest first", () => {
  const releases = listReleases(catalog);
  const dates = releases.map(({ date }) => date);
  assert.equal(releases.length, catalog.plugins.flatMap((plugin) => plugin.releases).length);
  assert.deepEqual(dates, [...dates].sort().reverse());
  const labels = releases.filter(({ plugin }) => plugin === "code-quality").map(({ version, isNew }) => [version, isNew]);
  assert.deepEqual(labels, [["1.4.0", false], ["1.3.0", true]]);
});

test("writes RSS with escaped notes and at most 50 releases", () => {
  const rss = toRss(catalog);
  assert.match(rss, /<title>code-quality 1\.4\.0<\/title>/);
  assert.match(rss, /<pubDate>Tue, 22 Dec 2026 00:00:00 GMT<\/pubDate>/);
  assert.doesNotMatch(rss, /<img|<p>|<ul>/);

  const [plugin] = catalog.plugins;
  const releases = Array.from({ length: 60 }, (_, index) => ({ version: `1.${60 - index}.0`, date: "2026-01-01", notes: "- A\u0000\u0008 & B" }));
  const long = toRss({ ...catalog, plugins: [{ ...plugin, releases }] });
  assert.equal(long.match(/<item>/g)?.length, 50);
  assert.doesNotMatch(long, /[\u0000-\u0008]/);
});

test("labels a card for 30 days after a release", () => {
  const release = { date: "2026-12-01", isNew: true };
  assert.equal(cardLabel(release, "2026-12-31"), "New");
  assert.equal(cardLabel({ ...release, isNew: false }, "2026-12-31"), "Updated");
  assert.equal(cardLabel(release, "2027-01-01"), undefined);
  assert.equal(cardLabel(undefined, "2027-01-01"), undefined);
});

test("reports plugins without a release in the last 180 days", () => {
  const release = { date: "2026-01-01", isNew: false };
  assert.equal(outdatedReason(release, "2026-06-30"), undefined);
  assert.match(outdatedReason(release, "2026-07-01")!, /181 days ago/);
  assert.match(outdatedReason(undefined, "2026-07-01")!, /no releases/);
});
