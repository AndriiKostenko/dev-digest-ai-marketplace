import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { type TextKey, t } from "../texts/text.ts";

/** Text in JSX or in an attribute that people see or hear. A simple search, so it can miss text inside {expressions}. */
const HARDCODED = [
  /<\/?[\w.]+[^<>]*>[^<>{}=;()]*[A-Za-z]{2}[^<>{}=;()]*<\//,
  /^\s+[A-Z][\w',.? -]*$/,
  /\b(?:aria-label|title|placeholder|label|alt)="[^"]*[A-Za-z]/,
];

test("components take their texts from en.json", () => {
  const found = globSync("app/**/*.tsx", { cwd: new URL("..", import.meta.url) }).flatMap((file) =>
    readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
      .split("\n")
      .flatMap((line, index) => (HARDCODED.some((pattern) => pattern.test(line)) ? [`${file}:${index + 1} ${line.trim()}`] : [])),
  );
  assert.deepEqual(found, []);
});

test("a text gets its values and plural form", () => {
  assert.equal(t("types.skill.noun", { count: 1 }), "skill");
  assert.equal(t("types.skill.noun", { count: 0 }), "skills");
  assert.equal(t("card.installs", { plugin: "{name} $& <b>" }), "Installs {name} $& <b>");
});

test("a missing text or value is an error", () => {
  assert.throws(() => t("home.unknown" as TextKey), /has no text "home.unknown"/);
  assert.throws(() => t("card.installs"), /No value for \{plugin\}/);
});
