import type { ArtifactType } from "../search/documents.ts";
import { REPO } from "../site.config.ts";

/** Label and icon (an SVG path in a 24 × 24 box) of each artifact type. The colors are in styles.css. */
export const TYPES: Record<ArtifactType, { label: string; icon: string }> = {
  plugin: { label: "Plugin", icon: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" },
  skill: { label: "Skill", icon: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z" },
  agent: { label: "Agent", icon: "M5 9h14v10H5zM12 5v4M9 13v2M15 13v2M2 13v3M22 13v3" },
  command: { label: "Command", icon: "M4 6l6 6-6 6M12 18h8" },
  hook: { label: "Hook", icon: "M14 7v8a4.5 4.5 0 1 1-9 0v-2M14 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4" },
  mcp: { label: "MCP server", icon: "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01" },
  lsp: { label: "LSP server", icon: "M9 6l-6 6 6 6M15 6l6 6-6 6" },
  monitor: { label: "Monitor", icon: "M2 12h5l3-7 4 14 3-7h5" },
  bin: { label: "Executable", icon: "M4 5h16v14H4zM8 10l2.5 2L8 14M13 15h3" },
};

export const installCommand = (plugin: string) => `claude plugin install ${plugin} --marketplace ${REPO}`;

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "2026-12-26" as "26 Dec 2026", the same in every time zone. */
export const formatDate = (date: string) => DATE.format(new Date(`${date}T00:00:00Z`));

export const pageTitle = (title: string) => `${title} – dev-digest marketplace`;
