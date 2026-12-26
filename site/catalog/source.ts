import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";

export type Json = Record<string, unknown>;

/** Relative to the repository, unlike the other files of a plugin. */
export const MARKETPLACE = ".claude-plugin/marketplace.json";

const IGNORED = new Set([".git", ".DS_Store", "node_modules", "__pycache__"]);

export const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
export const asArray = (value: unknown): unknown[] =>
  value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];

/** Collects every problem, so that one build shows all of them. */
export class Report {
  errors: string[] = [];
  warnings: string[] = [];

  error(file: string, reason: string) {
    this.errors.push(`${file}: ${reason}`);
  }

  warn(file: string, reason: string) {
    this.warnings.push(`${file}: ${reason}`);
  }
}

/**
 * The files of one plugin, read once and never executed. Paths from a manifest are looked up in this list, so they
 * can't reach files outside the plugin. Symbolic links are left out for the same reason.
 */
export class PluginFiles {
  /** The plugin's folder, relative to the repository. */
  readonly folder: string;
  readonly list: string[];
  private readonly contents: Map<string, string>;
  private readonly report: Report;

  private constructor(folder: string, contents: Map<string, string>, report: Report) {
    this.folder = folder;
    this.list = [...contents.keys()].sort();
    this.contents = contents;
    this.report = report;
  }

  static async load(root: string, folder: string, report: Report) {
    const base = path.join(root, folder);
    const contents = new Map<string, string>();
    const walk = async (directory: string): Promise<void> => {
      for (const entry of await readdir(path.join(base, directory), { withFileTypes: true })) {
        if (IGNORED.has(entry.name)) continue;
        const file = path.posix.join(directory, entry.name);
        if (entry.isDirectory()) await walk(file);
        else if (entry.isFile()) contents.set(file, await readFile(path.join(base, file), "utf8"));
        else report.warn(`${folder}/${file}`, "skipped, because it is a symbolic link");
      }
    };
    await walk("");
    return new PluginFiles(folder, contents, report);
  }

  read(file: string) {
    return this.contents.get(file);
  }

  /** Files below a folder. "" is the plugin itself. */
  below(folder: string) {
    return folder === "" ? this.list : this.list.filter((file) => file.startsWith(`${folder}/`));
  }

  error(file: string, reason: string) {
    this.report.error(file === MARKETPLACE ? file : `${this.folder}/${file}`, reason);
  }

  /** Turns a manifest path such as "./agents/a.md" into a listed file or folder. */
  resolve(reference: unknown, declaredIn: string) {
    const normal = typeof reference === "string" ? path.posix.normalize(reference).replace(/^\.?\/|\/$/g, "") : undefined;
    const target = normal === "." ? "" : normal;
    if (target !== undefined && (this.contents.has(target) || this.below(target).length > 0)) return target;
    this.error(declaredIn, `path not found in the plugin: ${JSON.stringify(reference)}`);
    return undefined;
  }

  json(file: string): unknown {
    try {
      return JSON.parse(this.contents.get(file) ?? "");
    } catch (error) {
      this.error(file, `invalid JSON: ${(error as Error).message}`);
      return undefined;
    }
  }

  markdown(file: string): { data: Json; body: string } {
    const source = (this.contents.get(file) ?? "").replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
    const match = /^---\n([\s\S]*?)\n?---[ \t]*(?:\n|$)([\s\S]*)$/.exec(source);
    if (!match) return { data: {}, body: source.trim() };
    try {
      const data: unknown = parse(match[1]) ?? {};
      if (!isObject(data)) throw new Error("expected a list of fields");
      return { data, body: match[2].trim() };
    } catch (error) {
      this.error(file, `invalid frontmatter: ${(error as Error).message.split("\n")[0]}`);
      return { data: {}, body: match[2].trim() };
    }
  }
}
