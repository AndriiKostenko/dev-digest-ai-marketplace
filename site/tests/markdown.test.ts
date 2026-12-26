import assert from "node:assert/strict";
import { test } from "node:test";
import { renderMarkdown } from "../catalog/markdown.ts";

const LOCATION = { repo: "owner/repo", commit: "abc", folder: "plugins/demo" };
const render = (source: string, file = "skills/a/SKILL.md") => renderMarkdown(source, LOCATION, file).trim();
const BLOB = "https://github.com/owner/repo/blob/abc";

test("shows HTML as text", () => {
  assert.equal(render("<script>alert(1)</script>"), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  assert.doesNotMatch(render('a <img src=x onerror="alert(1)"> b'), /<img/);
});

test("doesn't link to unsafe addresses", () => {
  for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "&#106;avascript:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "//evil.example"]) {
    assert.doesNotMatch(render(`[a](${url}) ![b](${url})`), /href|src=/, url);
  }
  assert.doesNotMatch(render("[a](java\nscript:alert(1))"), /href="java/);
});

test("keeps web and mail links", () => {
  assert.equal(render("[a](https://example.com)"), '<p><a href="https://example.com">a</a></p>');
  assert.equal(render("[a](mailto:a@example.com)"), '<p><a href="mailto:a@example.com">a</a></p>');
});

test("points relative links to the file on GitHub", () => {
  assert.equal(render("[a](references/b%20c.md)"), `<p><a href="${BLOB}/plugins/demo/skills/a/references/b%20c.md">a</a></p>`);
  assert.equal(render("[a](../../README.md)"), `<p><a href="${BLOB}/plugins/demo/README.md">a</a></p>`);
});

test("accepts a link with broken encoding", () => {
  assert.match(render("[a](%FF.md)"), /href="https:\/\/github\.com\/owner\/repo\/blob\/abc\//);
});

test("turns images into links", () => {
  assert.equal(render('![A "cat"](cat.png)', "README.md"), `<p><a href="${BLOB}/plugins/demo/cat.png">A &quot;cat&quot;</a></p>`);
});

test("lowers headings and avoids style attributes in tables", () => {
  assert.match(render("# Title"), /^<h3>Title<\/h3>$/);
  const table = render("| a | b |\n| - | -: |\n| 1 | 2 |");
  assert.match(table, /^<div class="table"><table>/);
  assert.match(table, /<td class="align-right">2<\/td>/);
  assert.doesNotMatch(table, /style=/);
});
