import path from "node:path";
import { t } from "../texts/text.ts";
import { asArray, isObject, type Json, type PluginFiles, text } from "./source.ts";
import type { Component, ComponentType, Footprint } from "./types.ts";

export const MANIFEST = ".claude-plugin/plugin.json";

/** A manifest, or the plugin's entry in marketplace.json, which may declare components too. */
export interface Declaration {
  data: Json;
  file: string;
}

type Found = Omit<Component, "id" | "aliases" | "sourceUrl">;

const TYPE_ORDER: ComponentType[] = ["skill", "agent", "command", "hook", "mcp", "lsp", "monitor", "bin"];
const SCRIPT = /\.(sh|bash|zsh|fish|ps1|bat|cmd|py|rb|pl|php|js|mjs|cjs|ts|mts|cts)$/i;

/** Splits "Read, Bash(git diff *)" on commas and spaces, but not inside parentheses. */
export const splitTools = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : (text(value).match(/(?:\([^)]*\)|[^\s,(])+/g) ?? []);

const kebab = (value: string) => value.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
const firstLine = (body: string) => oneLine(body.split("\n").find((line) => line.trim() && !line.startsWith("#")) ?? "");
const commandLine = (config: Json) => [config.command, ...asArray(config.args)].filter(Boolean).join(" ");
const names = (...values: unknown[]) => values.flatMap((value) => (isObject(value) ? Object.keys(value) : []));

/** Removes parts of an address that may hold a secret. */
function address(value: string) {
  const [withoutQuery] = value.split(/[?#]/);
  return withoutQuery.replace(/^(\w+:\/\/)[^/@]*@/, "$1");
}

function hookAction(handler: Json) {
  switch (handler.type) {
    case "command":
      return commandLine(handler);
    case "http":
      return t("catalog.hookRequest", { address: address(text(handler.url)) });
    case "mcp_tool":
      return t("catalog.hookTool", { tool: text(handler.tool), server: text(handler.server) });
    default:
      return oneLine(`${text(handler.type) || "unknown"}: ${text(handler.prompt)}`);
  }
}

export function readComponents(files: PluginFiles, declarations: Declaration[]) {
  const [main] = declarations;
  const found: Found[] = [];
  const footprint: Footprint = { hooks: [], servers: [], monitors: [], scripts: [], loadTimeCommands: [], tools: [] };

  const declared = (key: string) =>
    declarations.flatMap(({ data, file }) => asArray(data[key]).map((value) => ({ value, file })));

  function addHooks(events: unknown, file: string) {
    if (!isObject(events)) return files.error(file, "hooks must be an object with event names");
    for (const [event, groups] of Object.entries(events)) {
      for (const group of asArray(groups).filter(isObject)) {
        for (const handler of asArray(group.hooks).filter(isObject)) {
          const matcher = text(group.matcher) || undefined;
          footprint.hooks.push({ event, matcher, action: hookAction(handler), file });
        }
      }
    }
  }

  /** Skills and commands share a format: both can run shell commands on load, limit tools and declare hooks. */
  function addPrompt(type: "skill" | "command", name: string, file: string, inline?: string) {
    const { data, body } = inline === undefined ? files.markdown(file) : { data: {} as Json, body: inline.trim() };
    const finalName = (type === "skill" && text(data.name)) || name;
    const component: Found = { type, name: finalName, description: oneLine(text(data.description)) || firstLine(body), body, file };
    if (type === "skill") {
      const docs = files.below(path.posix.dirname(file).replace(/^\.$/, "")).filter((doc) => doc.endsWith(".md") && doc !== file);
      // A skill in the plugin's root would otherwise claim every Markdown file of the plugin.
      if (docs.length && file !== "SKILL.md") component.docs = docs.map((doc) => ({ path: doc, text: files.read(doc) ?? "" }));
    }
    found.push(component);

    const blocks = [...body.matchAll(/^```!\s*\n([\s\S]*?)\n```/gm)].flatMap(([, code]) => code.split("\n"));
    const inlines = [...body.matchAll(/(?<=^|\s)!`([^`\n]+)`/g)].map(([, code]) => code);
    for (const command of [...inlines, ...blocks].map((code) => code.trim()).filter(Boolean)) {
      footprint.loadTimeCommands.push({ artifact: finalName, command, file });
    }
    if (data["allowed-tools"] !== undefined || data["disallowed-tools"] !== undefined) {
      const allowed = data["allowed-tools"] === undefined ? null : splitTools(data["allowed-tools"]);
      footprint.tools.push({ artifact: finalName, allowed, denied: splitTools(data["disallowed-tools"]), file });
    }
    if (data.hooks !== undefined) addHooks(data.hooks, file);
  }

  function readSkills() {
    const skills = new Set(files.list.filter((file) => /^skills\/[^/]+\/SKILL\.md$/.test(file)));
    if (skills.size === 0 && declared("skills").length === 0 && files.read("SKILL.md") !== undefined) skills.add("SKILL.md");
    for (const { value, file } of declared("skills")) {
      const folder = files.resolve(value, file);
      if (folder === undefined) continue;
      const own = path.posix.join(folder, "SKILL.md");
      const matches = files.read(own) !== undefined
        ? [own]
        : files.below(folder).filter((item) => /^[^/]+\/SKILL\.md$/.test(path.posix.relative(folder, item)));
      if (matches.length === 0) files.error(file, `no SKILL.md in ${JSON.stringify(value)}`);
      for (const match of matches) skills.add(match);
    }
    for (const skill of skills) {
      const folder = path.posix.basename(path.posix.dirname(skill));
      addPrompt("skill", folder === "." ? path.posix.basename(files.folder) : folder, skill);
    }
  }

  function readCommands() {
    const addFolder = (folder: string) => {
      for (const file of files.below(folder).filter((item) => item.endsWith(".md"))) {
        addPrompt("command", path.posix.relative(folder, file).slice(0, -3).replaceAll("/", ":"), file);
      }
    };
    if (main.data.commands === undefined) addFolder("commands");
    for (const { value, file } of declared("commands")) {
      if (isObject(value)) {
        for (const [name, command] of Object.entries(value).filter((pair): pair is [string, Json] => isObject(pair[1]))) {
          if (typeof command.content === "string") addPrompt("command", name, file, command.content);
          else {
            const source = files.resolve(command.source, file);
            if (source !== undefined) addPrompt("command", name, source);
          }
        }
        continue;
      }
      const target = files.resolve(value, file);
      if (target === undefined) continue;
      if (files.read(target) === undefined) addFolder(target);
      else addPrompt("command", path.posix.basename(target, ".md"), target);
    }
  }

  function readAgents() {
    const agents = new Set(main.data.agents === undefined ? files.below("agents").filter((file) => file.endsWith(".md")) : []);
    for (const { value, file } of declared("agents")) {
      const target = files.resolve(value, file);
      if (target === undefined) continue;
      if (files.read(target) !== undefined && target.endsWith(".md")) agents.add(target);
      else files.error(file, `agents must be .md files, found ${JSON.stringify(value)}`);
    }
    for (const file of agents) {
      const { data, body } = files.markdown(file);
      const name = text(data.name) || path.posix.basename(file, ".md");
      found.push({ type: "agent", name, description: oneLine(text(data.description)), body, file });
      // Plugin agents can't declare hooks, MCP servers or a permission mode: Claude Code ignores those fields.
      const allowed = data.tools === undefined ? null : splitTools(data.tools);
      footprint.tools.push({ artifact: name, allowed, denied: splitTools(data.disallowedTools), file });
    }
  }

  function readHooks() {
    const addFile = (file: string) => {
      const config = files.json(file);
      if (config !== undefined) addHooks(isObject(config) ? config.hooks : undefined, file);
    };
    if (files.read("hooks/hooks.json") !== undefined) addFile("hooks/hooks.json");
    for (const { value, file } of declared("hooks")) {
      if (typeof value !== "string") {
        addHooks(value, file);
        continue;
      }
      const target = files.resolve(value, file);
      if (target !== undefined && target !== "hooks/hooks.json") addFile(target);
    }
  }

  function readServers(kind: "mcp" | "lsp", key: string, defaultFile: string) {
    // A server declared later replaces an earlier one with the same name.
    const servers = new Map<string, Footprint["servers"][number]>();
    const add = (config: unknown, file: string) => {
      if (!isObject(config)) return files.error(file, `${key} must be an object with server names`);
      for (const [name, server] of Object.entries(config)) {
        if (!isObject(server)) {
          files.error(file, `server ${name} must be an object`);
          continue;
        }
        const helper = text(server.headersHelper);
        const main = text(server.url) ? address(text(server.url)) : commandLine(server);
        const target = helper ? t("catalog.headersFrom", { target: main, command: helper }) : main;
        servers.set(name, { kind, name, target, envNames: names(server.env, server.headers), file });
      }
    };
    const addFile = (file: string) => {
      const config = files.json(file);
      if (config !== undefined) add(isObject(config) && isObject(config[key]) ? config[key] : config, file);
    };
    if (files.read(defaultFile) !== undefined) addFile(defaultFile);
    for (const { value, file } of declared(key)) {
      if (typeof value !== "string") {
        add(value, file);
      } else if (/\.(mcpb|dxt)$/.test(address(value))) {
        const target = address(value);
        const name = path.posix.basename(target).replace(/\.\w+$/, "");
        servers.set(name, { kind, name, target, envNames: [], file });
      } else {
        const target = files.resolve(value, file);
        if (target !== undefined) addFile(target);
      }
    }
    for (const server of servers.values()) {
      footprint.servers.push(server);
      found.push({ type: kind, name: server.name, description: server.target, file: server.file });
    }
  }

  function readMonitors() {
    const add = (list: unknown, file: string) => {
      if (!Array.isArray(list)) return files.error(file, "monitors must be a list");
      for (const monitor of list.filter(isObject)) {
        const [name, command] = [text(monitor.name), text(monitor.command)];
        if (!name || !command) files.error(file, "every monitor needs a name and a command");
        footprint.monitors.push({ name, command, file });
        found.push({ type: "monitor", name, description: text(monitor.description) || command, file });
      }
    };
    const custom = declarations.flatMap(({ data, file }) => {
      const value = (isObject(data.experimental) ? data.experimental.monitors : undefined) ?? data.monitors;
      return value === undefined ? [] : [{ value, file }];
    });
    const defaultFile = "monitors/monitors.json";
    if (!custom.some(({ file }) => file === main.file) && files.read(defaultFile) !== undefined) {
      const list = files.json(defaultFile);
      if (list !== undefined) add(list, defaultFile);
    }
    for (const { value, file } of custom) {
      if (typeof value !== "string") {
        add(value, file);
        continue;
      }
      const target = files.resolve(value, file);
      const list = target === undefined ? undefined : files.json(target);
      if (target !== undefined && list !== undefined) add(list, target);
    }
  }

  readSkills();
  readCommands();
  readAgents();
  readHooks();
  readServers("mcp", "mcpServers", ".mcp.json");
  readServers("lsp", "lspServers", ".lsp.json");
  readMonitors();

  const positions = new Map<string, number>();
  for (const { event, matcher, action, file } of footprint.hooks) {
    const position = (positions.get(event) ?? 0) + 1;
    positions.set(event, position);
    const description = `${event}${matcher ? ` (${matcher})` : ""}: ${action}`;
    found.push({ type: "hook", name: `${kebab(event)}-${position}`, description, file });
  }
  for (const file of files.below("bin")) {
    const name = path.posix.basename(file);
    found.push({ type: "bin", name, description: t("catalog.executable", { name }), file });
  }
  footprint.scripts = files.list.filter(
    (file) => file.startsWith("bin/") || SCRIPT.test(file) || files.read(file)?.startsWith("#!"),
  );

  found.sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || (a.name < b.name ? -1 : 1));
  return { found, footprint };
}
