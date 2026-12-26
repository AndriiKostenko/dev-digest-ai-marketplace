import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { before, describe, test } from "node:test";
import { generateCatalog } from "../catalog/generate.ts";
import { readSynonyms, type SearchData, toDocuments } from "../search/documents.ts";
import { createSearch } from "../search/engine.ts";
import { excerpt, highlight, toWords } from "../search/text.ts";

const TARGET = 0.9;
const readJson = async (file: string) => JSON.parse(await readFile(path.join(import.meta.dirname, file), "utf8"));

let data: SearchData;
let search: ReturnType<typeof createSearch>;
before(async () => {
  const root = path.join(import.meta.dirname, "fixtures/marketplace");
  const { catalog } = await generateCatalog({ root, repo: "owner/repo", commit: "abc" });
  data = { documents: toDocuments(catalog), synonyms: readSynonyms(await readJson("../search/synonyms.json")) };
  search = createSearch(data);
});

const ids = (outcome: ReturnType<typeof search>) => outcome.results.map(({ document }) => document.id);

test("finds the expected artifact in the top 3 for most test queries", async (context) => {
  const queries: { query: string; expected: string }[] = await readJson("queries.json");
  const misses: string[] = [];
  for (const { query, expected } of queries) {
    assert.ok(data.documents.some(({ id }) => id === expected), `unknown artifact in queries.json: ${expected}`);
    const top = ids(search(query)).slice(0, 3);
    if (!top.includes(expected)) misses.push(`"${query}": expected ${expected}, found ${top.join(", ") || "nothing"}`);
  }
  for (const miss of misses) context.diagnostic(miss);
  context.diagnostic(`${queries.length - misses.length} of ${queries.length} queries passed`);
  const ukrainian = queries.filter(({ query }) => /[а-яіїєґ]/i.test(query)).length;
  assert.ok(queries.length >= 30 && ukrainian * 2 >= queries.length, "needs 30 queries, half of them in Ukrainian");
  assert.ok(1 - misses.length / queries.length >= TARGET, misses.join("\n"));
});

describe("type filter", () => {
  test("comes from the query, and can be changed", () => {
    const outcome = search("Мені треба скіл для код-рев'ю");
    assert.equal(outcome.filter, "skill");
    assert.ok(outcome.fromQuery);
    assert.ok(outcome.results.every(({ document }) => document.type === "skill"));
    const all = search("Мені треба скіл для код-рев'ю", "all");
    assert.ok(!all.fromQuery && all.results.length > outcome.results.length);
  });

  test("is ignored when it leaves no results", () => {
    const outcome = search("lsp for changelog");
    assert.equal(outcome.ignoredType, "lsp");
    assert.equal(outcome.filter, "all");
    assert.ok(ids(outcome).includes("docs-kit/skill/changelog-writer"));
  });

  test("stays when the user chose it, even without results", () => {
    const outcome = search("changelog", "lsp");
    assert.deepEqual([outcome.filter, outcome.results.length, outcome.total > 0], ["lsp", 0, true]);
  });

  test("uses only the first type word", () => {
    // The sample marketplace has no such skill, so the skill filter is dropped, and "agents" is an ordinary word.
    assert.equal(search("skill for creating agents").ignoredType, "skill");
  });

  test("lists every artifact of a type for a query with only a type word", () => {
    const skills = data.documents.filter(({ type }) => type === "skill");
    for (const query of ["скіли", "skills", "мені треба скіл"]) assert.equal(search(query).results.length, skills.length);
  });
});

test("lists all plugins alphabetically for an empty query", () => {
  const names = search(" ").results.map(({ document }) => document.name);
  assert.equal(names.length, data.documents.filter(({ type }) => type === "plugin").length);
  assert.deepEqual(names, [...names].sort());
});

test("finds nothing for unrelated words", () => {
  assert.equal(search("kubernetes").total, 0);
});

test("ranks artifacts that match more words higher", () => {
  assert.equal(ids(search("bug report steps"))[0], "qa-kit/skill/bug-report");
});

test("treats apostrophes and letter case the same", () => {
  assert.deepEqual(new Set(["рев'ю", "Рев’ю", "РЕВʼЮ", "ревю"].flatMap(toWords)), new Set(["ревю"]));
});

test("marks matches and cuts an excerpt around the first one", () => {
  assert.deepEqual(highlight("A <b>Bug</b>.", new Set(["bug"])).filter(({ match }) => match), [{ text: "Bug", match: true }]);
  const parts = excerpt(`${"word ".repeat(50)}needle ${"word ".repeat(50)}`, new Set(["needle"]))!;
  const text = parts.map((part) => part.text).join("");
  assert.match(text, /^… word .*needle.* word …$/);
  assert.ok(text.length < 200);
  assert.equal(excerpt("nothing here", new Set(["needle"])), undefined);
});

test("explains mistakes in synonyms.json", () => {
  assert.throws(() => readSynonyms({ "two words": ["a"] }), /"two words" must be one word/);
  assert.throws(() => readSynonyms({ "рев'ю": ["review"], ревю: ["review"] }), /"ревю" is listed twice/);
  assert.throws(() => readSynonyms({ тест: "test" }), /"тест" needs a list of words/);
});
