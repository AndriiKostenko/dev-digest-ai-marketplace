export interface Catalog {
  schemaVersion: 1;
  /** The commit that the catalog describes. Source links point to it. */
  commit: string;
  marketplace: { name: string; repo: string };
  plugins: Plugin[];
  /** Former plugin names. The value is the current name, or null if the plugin was removed. */
  renames: Record<string, string | null>;
}

export interface Plugin {
  name: string;
  displayName?: string;
  description: string;
  version?: string;
  author?: string;
  /** Claude Code versions that the plugin supports, such as ">=2.1.110". */
  claudeCode?: string;
  /** Plugins that are installed together with this one. */
  dependencies: Dependency[];
  keywords: string[];
  aliases: string[];
  /** External plugins live in another place, so only their marketplace entry is known. */
  sourceKind: "local" | "external";
  sourceUrl?: string;
  /** Relative to the repository. Local plugins only. */
  folder?: string;
  files: string[];
  readme?: string;
  components: Component[];
  /** Newest first. */
  releases: Release[];
  /** Local plugins only. */
  footprint?: Footprint;
  /** Local plugins only. */
  health?: Record<HealthCheck, { ok: boolean; reasons: string[] }>;
}

export interface Dependency {
  name: string;
  /** A version range, such as "^1.0.0". */
  version?: string;
  /** Set when the plugin comes from another marketplace. */
  marketplace?: string;
}

export type ComponentType = "skill" | "agent" | "command" | "hook" | "mcp" | "lsp" | "monitor" | "bin";
export type HealthCheck = "descriptions" | "readme" | "changelog";

export interface Component {
  /** "<plugin>/<type>/<name>", also the page path. */
  id: string;
  type: ComponentType;
  name: string;
  description: string;
  aliases: string[];
  /** Markdown of a skill, agent or command, without the frontmatter. */
  body?: string;
  /** Other Markdown files in a skill's folder. */
  docs?: { path: string; text: string }[];
  /** Relative to the plugin, or the marketplace file. */
  file: string;
  sourceUrl: string;
}

export interface Release {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  /** Markdown */
  notes: string;
}

/** What a plugin can run or use on the user's machine. `file` is relative to the plugin. */
export interface Footprint {
  hooks: { event: string; matcher?: string; action: string; file: string }[];
  servers: { kind: "mcp" | "lsp"; name: string; target: string; envNames: string[]; file: string }[];
  monitors: { name: string; command: string; file: string }[];
  scripts: string[];
  loadTimeCommands: { artifact: string; command: string; file: string }[];
  /** `allowed: null` means that the artifact doesn't restrict its tools. */
  tools: { artifact: string; allowed: string[] | null; denied: string[]; file: string }[];
}
