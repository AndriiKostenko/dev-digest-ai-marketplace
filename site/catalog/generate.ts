import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { t } from "../texts/text.ts";
import { readReleases } from "./changelog.ts";
import { type Declaration, MANIFEST, readComponents } from "./components.ts";
import { fileUrl } from "./links.ts";
import { asArray, isObject, type Json, MARKETPLACE, PluginFiles, Report, text } from "./source.ts";
import type { Catalog, Component, Dependency, Plugin } from "./types.ts";

const MIN_DESCRIPTION = 40;

/** Every field in https://code.claude.com/docs/en/plugins/manifest-reference. */
const MANIFEST_FIELDS = new Set(
  `$schema name displayName version description author homepage repository license keywords metadata icon
  documentationUrl supportUrl privacyPolicyUrl termsOfServiceUrl defaultEnabled engines dependencies network userConfig
  types channels skills commands agents hooks mcpServers lspServers outputStyles workflows experimental themes
  monitors`.split(/\s+/),
);

export interface Options {
  /** The repository's folder. */
  root: string;
  /** "owner/name" on GitHub. */
  repo: string;
  commit: string;
  /** Extra search words by artifact: "plugin" or "plugin/type/name". */
  aliases?: Record<string, string[]>;
}

export class CatalogError extends Error {}

/** Builds the catalog from the repository's files. Throws a CatalogError that lists every problem found. */
export async function generateCatalog(options: Options): Promise<{ catalog: Catalog; warnings: string[] }> {
  const { root, repo, commit } = options;
  const report = new Report();
  const aliases = new Map(Object.entries(options.aliases ?? {}));
  const takeAliases = (id: string) => {
    const words = aliases.get(id) ?? [];
    aliases.delete(id);
    return words;
  };

  let marketplace: Json;
  try {
    marketplace = JSON.parse(await readFile(path.join(root, MARKETPLACE), "utf8"));
  } catch (error) {
    throw new CatalogError(`${MARKETPLACE}: ${(error as Error).message}`);
  }

  const plugins: Plugin[] = [];
  for (const entry of asArray(marketplace.plugins)) {
    const name = isObject(entry) ? text(entry.name) : "";
    if (!isObject(entry) || !/^[\w.-]+$/.test(name)) {
      report.error(MARKETPLACE, `invalid plugin entry: ${JSON.stringify(entry)}`);
    } else if (plugins.some((plugin) => plugin.name === name)) {
      report.error(MARKETPLACE, `${name} is listed twice`);
    } else {
      const plugin = typeof entry.source === "string" ? await readLocal(name, entry, entry.source) : readExternal(name, entry);
      if (plugin) plugins.push(plugin);
    }
  }

  const renames = readRenames();
  for (const id of aliases.keys()) report.error("site/search/aliases.json", `no such artifact: ${id}`);
  if (report.errors.length) throw new CatalogError(report.errors.join("\n"));
  return {
    catalog: { schemaVersion: 1, commit, marketplace: { name: text(marketplace.name), repo }, plugins, renames },
    warnings: report.warnings,
  };

  /** The marketplace entry overrides the manifest, except for the version. */
  function describe(name: string, entry: Json, manifest: Json) {
    const pick = (key: string) => entry[key] ?? manifest[key];
    const author = pick("author");
    const engines = pick("engines");
    const words = [...asArray(pick("keywords")), ...asArray(entry.tags), ...asArray(entry.category)];
    return {
      name,
      displayName: text(pick("displayName")) || undefined,
      description: text(pick("description")),
      version: text(manifest.version ?? entry.version) || undefined,
      author: text(isObject(author) ? author.name : author) || undefined,
      claudeCode: (isObject(engines) && text(engines["claude-code"])) || undefined,
      dependencies: asArray(pick("dependencies")).map(readDependency).filter(({ name }) => name),
      keywords: [...new Set(words.map(text).filter(Boolean))],
      aliases: takeAliases(name),
    };
  }

  function readExternal(name: string, entry: Json): Plugin {
    return {
      ...describe(name, entry, {}),
      sourceKind: "external",
      sourceUrl: externalUrl(entry.source),
      files: [],
      components: [],
      releases: [],
    };
  }

  async function readLocal(name: string, entry: Json, source: string): Promise<Plugin | undefined> {
    const folder = path.posix.normalize(source).replace(/\/$/, "");
    if (!source.startsWith("./") || folder.startsWith("..") || !existsSync(path.join(root, folder))) {
      report.error(MARKETPLACE, `${name}: source folder not found: ${source}`);
      return undefined;
    }
    const files = await PluginFiles.load(root, folder, report);
    const hasManifest = files.read(MANIFEST) !== undefined;
    const parsed = hasManifest ? files.json(MANIFEST) : {};
    const manifest = isObject(parsed) ? parsed : {};
    for (const key of Object.keys(manifest).filter((key) => !MANIFEST_FIELDS.has(key))) {
      report.warn(`${folder}/${MANIFEST}`, `unknown field "${key}": the catalog may miss a component`);
    }

    // Without a manifest, the marketplace entry takes its place.
    const declarations: Declaration[] = [{ data: entry, file: MARKETPLACE }];
    if (hasManifest) declarations.unshift({ data: manifest, file: MANIFEST });
    const { found, footprint } = readComponents(files, declarations);

    const ids = new Set<string>();
    const components = found.map((component): Component => {
      const { file } = component;
      const id = `${name}/${component.type}/${component.name.replace(/[^\w.-]+/g, "-")}`;
      if (ids.has(id)) files.error(file, `two artifacts have the same address: ${id}`);
      ids.add(id);
      return { id, ...component, aliases: takeAliases(id), sourceUrl: fileUrl({ repo, commit, folder }, file) };
    });

    const plugin: Plugin = {
      ...describe(name, entry, manifest),
      sourceKind: "local",
      sourceUrl: `https://github.com/${repo}/tree/${commit}/${encodeURI(folder)}`,
      folder,
      files: files.list,
      readme: files.read("README.md"),
      components,
      releases: readReleases(files),
      footprint,
    };
    return { ...plugin, health: checkHealth(plugin) };
  }

  function readRenames() {
    const result: Catalog["renames"] = {};
    const source = isObject(marketplace.renames) ? marketplace.renames : {};
    const current = new Set(plugins.map(({ name }) => name));
    for (const start of Object.keys(source)) {
      const seen = new Set<string>();
      let name: unknown = start;
      while (typeof name === "string" && !current.has(name) && !seen.has(name)) {
        seen.add(name);
        name = source[name];
      }
      if (name === null || (typeof name === "string" && current.has(name))) result[start] = name;
      else report.error(MARKETPLACE, `renames: "${start}" doesn't lead to a plugin or to null`);
    }
    return result;
  }
}

/** A dependency is a name, or an object with a version range. */
function readDependency(value: unknown): Dependency {
  if (!isObject(value)) return { name: text(value) };
  return { name: text(value.name), version: text(value.version) || undefined, marketplace: text(value.marketplace) || undefined };
}

function externalUrl(source: unknown): string | undefined {
  if (!isObject(source)) return undefined;
  if (source.source === "github") return `https://github.com/${text(source.repo)}`;
  if (source.source === "npm") return `https://www.npmjs.com/package/${text(source.package)}`;
  return /^https:\/\/[^@?#]+$/.test(text(source.url)) ? text(source.url) : undefined;
}

function checkHealth(plugin: Plugin): NonNullable<Plugin["health"]> {
  const result = (reasons: string[]) => ({ ok: reasons.length === 0, reasons });
  const described = [plugin, ...plugin.components.filter(({ type }) => type === "skill" || type === "agent")];
  const newest = plugin.releases[0]?.version;
  return {
    descriptions: result(
      described
        .filter(({ description }) => description.length < MIN_DESCRIPTION)
        .map(({ name, description }) => t("healthReasons.shortDescription", { name, length: description.length, minimum: MIN_DESCRIPTION })),
    ),
    readme: result(
      plugin.readme === undefined
        ? [t("healthReasons.noReadme")]
        : plugin.readme.split("\n").some((line) => line.trim() && !line.startsWith("#"))
          ? []
          : [t("healthReasons.emptyReadme")],
    ),
    changelog: result(
      newest !== undefined && newest === plugin.version
        ? []
        : [newest === undefined ? t("healthReasons.noChangelog") : t("healthReasons.noChangelogEntry", { version: plugin.version ?? "" })],
    ),
  };
}
