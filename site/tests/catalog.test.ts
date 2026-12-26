import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { splitTools } from "../catalog/components.ts";
import { generateCatalog, type Options } from "../catalog/generate.ts";
import type { Catalog } from "../catalog/types.ts";

const FIXTURE = path.join(import.meta.dirname, "fixtures/marketplace");
const OPTIONS: Options = { root: FIXTURE, repo: "owner/repo", commit: "abc123" };

describe("the sample marketplace", () => {
  let catalog: Catalog;
  const plugin = (name: string) => catalog.plugins.find((item) => item.name === name)!;
  const ids = (name: string) => plugin(name).components.map(({ id }) => id.slice(name.length + 1));

  before(async () => {
    const result = await generateCatalog({ ...OPTIONS, aliases: { "qa-kit": ["тести"], "qa-kit/skill/bug-report": ["баг"] } });
    assert.deepEqual(result.warnings, []);
    catalog = result.catalog;
  });

  test("finds components in the default folders", () => {
    assert.deepEqual(ids("code-quality"), ["skill/code-review", "skill/test-writer", "agent/review-lead", "hook/pre-tool-use-1"]);
    assert.deepEqual(ids("docs-kit"), ["skill/changelog-writer", "skill/spec-writer", "command/db-migrate", "command/release-notes"]);
    assert.deepEqual(ids("jira-flow"), ["skill/worklog", "mcp/jira"]);
    assert.deepEqual(ids("language-tools"), ["lsp/gopls", "monitor/build-log", "bin/go-helper"]);
    assert.deepEqual(ids("root-skill"), ["skill/root"]);
  });

  test("follows the manifest's fields and inline definitions", () => {
    assert.deepEqual(ids("custom-paths"), [
      "skill/extra",
      "skill/solo",
      "agent/helper",
      "command/about",
      "command/deploy",
      "hook/post-tool-use-1",
      "hook/post-tool-use-2",
      "hook/stop-1",
      "mcp/db",
      "monitor/error-log",
    ]);
  });

  test("uses the marketplace entry when there is no manifest", () => {
    assert.equal(plugin("entry-only").version, "3.0.0");
    assert.deepEqual(ids("entry-only"), ["command/lint", "mcp/search"]);
  });

  test("shows an external plugin by its entry only", () => {
    const external = plugin("remote-tools");
    assert.equal(external.sourceKind, "external");
    assert.equal(external.sourceUrl, "https://github.com/example/remote-tools");
    assert.deepEqual([external.components, external.releases, external.footprint, external.health], [[], [], undefined, undefined]);
  });

  test("describes a skill, with its other Markdown files", () => {
    const skill = plugin("code-quality").components[0];
    assert.match(skill.description, /^Reviews a diff/);
    assert.match(skill.body!, /^# Code review/);
    assert.deepEqual(skill.docs?.map((doc) => doc.path), ["skills/code-review/references/checklist.md"]);
    assert.equal(skill.sourceUrl, "https://github.com/owner/repo/blob/abc123/plugins/code-quality/skills/code-review/SKILL.md");
  });

  test("uses the first line of text when a command has no description", () => {
    const command = plugin("docs-kit").components.find(({ name }) => name === "db:migrate");
    assert.equal(command?.description, "Describes a database migration.");
  });

  test("lists what runs on the user's machine", () => {
    const { hooks, scripts, loadTimeCommands, tools } = plugin("code-quality").footprint!;
    assert.deepEqual(hooks, [
      { event: "PreToolUse", matcher: "Bash", action: '"${CLAUDE_PLUGIN_ROOT}/scripts/check-commit.sh"', file: "hooks/hooks.json" },
    ]);
    assert.deepEqual(scripts, ["scripts/check-commit.sh"]);
    assert.deepEqual(loadTimeCommands.map(({ command }) => command), ["git status --short", "git diff --stat", "git log -1"]);
    assert.deepEqual(tools.map(({ artifact, allowed }) => [artifact, allowed]), [
      ["code-review", ["Read", "Grep", "Bash(git diff *)"]],
      ["review-lead", null],
    ]);
    assert.deepEqual(plugin("language-tools").footprint!.scripts, ["bin/go-helper"]);
    assert.deepEqual(plugin("custom-paths").footprint!.hooks.map(({ action }) => action), [
      "npx prettier --write",
      "Calls log on the MCP server db",
      "Sends a request to https://hooks.example.com/stop",
    ]);
  });

  test("shows names of variables and headers, but never their values", () => {
    assert.deepEqual(plugin("custom-paths").footprint!.servers[0].envNames, ["DB_PASSWORD"]);
    assert.deepEqual(plugin("jira-flow").footprint!.servers[0], {
      kind: "mcp",
      name: "jira",
      target: "https://mcp.example.com/jira",
      envNames: ["Authorization"],
      file: ".mcp.json",
    });
    assert.doesNotMatch(JSON.stringify(catalog), /-secret/);
  });

  test("reads releases, newest first", () => {
    assert.deepEqual(plugin("code-quality").releases, [
      { version: "1.4.0", date: "2026-12-22", notes: "- `code-review` now checks for missing tests." },
      { version: "1.3.0", date: "2026-11-11", notes: "- Added the `review-lead` agent." },
    ]);
  });

  test("checks the health of local plugins", () => {
    const reasons = (name: string) => Object.values(plugin(name).health!).flatMap((check) => check.reasons);
    assert.deepEqual(reasons("code-quality"), []);
    assert.deepEqual(reasons("docs-kit"), ["changelog-writer: the description has 25 characters, and the minimum is 40"]);
    assert.ok(reasons("jira-flow").includes("README.md has only a heading"));
    assert.deepEqual(reasons("entry-only"), ["README.md is missing", "CHANGELOG.md has no releases"]);
  });

  test("reads dependencies and the supported Claude Code versions", () => {
    assert.equal(plugin("qa-kit").claudeCode, ">=2.1.110");
    assert.deepEqual(plugin("qa-kit").dependencies, [
      { name: "docs-kit" },
      { name: "code-quality", version: "^1.0.0", marketplace: undefined },
      { name: "shared-tools", version: "~2.1.0", marketplace: "other-marketplace" },
    ]);
    assert.equal(plugin("docs-kit").claudeCode, undefined);
    assert.deepEqual(plugin("docs-kit").dependencies, []);
  });

  test("follows renames to the current name", () => {
    assert.deepEqual(catalog.renames, { docs: "docs-kit", "docs-tools": "docs-kit", legacy: null });
  });

  test("adds keywords and aliases", () => {
    assert.deepEqual(plugin("code-quality").keywords, ["review", "lint", "quality", "development"]);
    assert.deepEqual(plugin("qa-kit").aliases, ["тести"]);
    assert.deepEqual(plugin("qa-kit").components.find(({ name }) => name === "bug-report")?.aliases, ["баг"]);
  });

  test("gives the same result every time and runs no plugin code", async () => {
    const [first, second] = await Promise.all([generateCatalog(OPTIONS), generateCatalog(OPTIONS)]);
    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert.ok(!existsSync(path.join(FIXTURE, "plugins/code-quality/scripts/EXECUTED")));
  });
});

describe("invalid data", () => {
  let root: string;
  before(async () => void (root = await mkdtemp(path.join(tmpdir(), "catalog-"))));
  after(() => rm(root, { recursive: true }));

  const cases: [string, Record<string, string>, RegExp, Options["aliases"]?][] = [
    ["broken JSON", { "plugins/qa-kit/.claude-plugin/plugin.json": "{" }, /plugins\/qa-kit\/\.claude-plugin\/plugin\.json: invalid JSON/],
    ["broken frontmatter", { "plugins/qa-kit/skills/bug-report/SKILL.md": "---\nname: [\n---\n" }, /bug-report\/SKILL\.md: invalid frontmatter/],
    ["a release without a date", { "plugins/qa-kit/CHANGELOG.md": "## [1.0.0]\n" }, /CHANGELOG\.md: expected "## \[version\] - YYYY-MM-DD"/],
    ["a release with an impossible date", { "plugins/qa-kit/CHANGELOG.md": "## [1.0.0] - 2026-02-30\n\n- A\n" }, /CHANGELOG\.md: expected/],
    ["a path outside the plugin", { "plugins/qa-kit/.claude-plugin/plugin.json": '{"name":"qa-kit","agents":"./../docs-kit/README.md"}' }, /path not found in the plugin/],
    ["a hooks file without the wrapper", { "plugins/qa-kit/hooks/hooks.json": '{"Stop":[]}' }, /hooks\/hooks\.json: hooks must be an object/],
    ["two artifacts with one address", { "plugins/qa-kit/skills/copy/SKILL.md": "---\nname: bug-report\n---\nText" }, /same address: qa-kit\/skill\/bug-report/],
    ["a missing source folder", { ".claude-plugin/marketplace.json": '{"plugins":[{"name":"a","source":"./plugins/none"}]}' }, /a: source folder not found/],
    ["a source outside the repository", { ".claude-plugin/marketplace.json": '{"plugins":[{"name":"a","source":"./../"}]}' }, /a: source folder not found/],
    ["a rename that leads nowhere", { ".claude-plugin/marketplace.json": '{"plugins":[],"renames":{"a":"b","b":"a"}}' }, /renames: "a" doesn't lead/],
    ["an alias for an unknown artifact", {}, /aliases\.json: no such artifact: qa-kit\/skill\/none/, { "qa-kit/skill/none": ["x"] }],
  ];
  for (const [name, changes, message, aliases] of cases) {
    test(`${name} fails with the file and the reason`, async () => {
      const copy = await mkdtemp(path.join(root, "case-"));
      await cp(FIXTURE, copy, { recursive: true });
      for (const [file, content] of Object.entries(changes)) {
        await mkdir(path.join(copy, path.dirname(file)), { recursive: true });
        await writeFile(path.join(copy, file), content);
      }
      await assert.rejects(generateCatalog({ ...OPTIONS, root: copy, aliases }), message);
    });
  }

  test("an unknown manifest field and a symbolic link only give warnings", async () => {
    const copy = await mkdtemp(path.join(root, "case-"));
    await cp(FIXTURE, copy, { recursive: true });
    await writeFile(path.join(copy, "plugins/qa-kit/.claude-plugin/plugin.json"), '{"name":"qa-kit","gadgets":"./x"}');
    await symlink("/etc/hosts", path.join(copy, "plugins/qa-kit/hosts.md"));
    const { catalog, warnings } = await generateCatalog({ ...OPTIONS, root: copy });
    assert.equal(warnings.length, 2);
    assert.match(warnings.join("\n"), /hosts\.md: skipped[\s\S]*unknown field "gadgets"/);
    assert.ok(!catalog.plugins.find(({ name }) => name === "qa-kit")!.files.includes("hosts.md"));
  });
});

test("splits tool lists on commas and spaces outside parentheses", () => {
  assert.deepEqual(splitTools("Read Grep, Bash(git add *, git commit *)"), ["Read", "Grep", "Bash(git add *, git commit *)"]);
  assert.deepEqual(splitTools(["Read", "Edit"]), ["Read", "Edit"]);
  assert.deepEqual(splitTools(undefined), []);
});
