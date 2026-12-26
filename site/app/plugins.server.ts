import { readFile } from "node:fs/promises";
import path from "node:path";

export interface Plugin {
  name: string;
  description: string;
  version?: string;
}

// npm runs every script from site/, and the bundled server code has no stable location of its own.
const ROOT = path.resolve(process.cwd(), "..");

async function readJson(file: string) {
  return JSON.parse(await readFile(path.join(ROOT, file), "utf8"));
}

export async function readPlugins(): Promise<Plugin[]> {
  const { plugins } = await readJson(".claude-plugin/marketplace.json");
  return Promise.all(
    plugins.map(async ({ name, description, source }: { name: string; description: string; source: unknown }) => {
      const manifest = typeof source === "string" ? await readJson(path.join(source, ".claude-plugin/plugin.json")) : {};
      return { name, description: description ?? manifest.description ?? "", version: manifest.version };
    }),
  );
}
