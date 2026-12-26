import { useRef, useState } from "react";
import { Link } from "react-router";
import { loadCatalog } from "../../catalog/load.ts";
import { REPO } from "../../site.config.ts";
import type { Route } from "./+types/plugin";

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: `${loaderData?.plugin.name} – dev-digest marketplace` },
  { name: "description", content: loaderData?.plugin.description },
];

export async function loader({ params }: Route.LoaderArgs) {
  const { catalog } = await loadCatalog();
  const plugin = catalog.plugins.find(({ name }) => name === params.name);
  if (!plugin) throw new Response("Not found", { status: 404 });
  const { name, description, version } = plugin;
  return { plugin: { name, description, version } };
}

export default function PluginPage({ loaderData: { plugin } }: Route.ComponentProps) {
  const [status, setStatus] = useState("Copy");
  const codeRef = useRef<HTMLElement>(null);
  const command = `claude plugin install ${plugin.name} --marketplace ${REPO}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("Copied");
    } catch {
      // The browser refused access to the clipboard, so leave the command ready to copy by hand.
      if (codeRef.current) getSelection()?.selectAllChildren(codeRef.current);
      setStatus("Selected");
    }
  }

  return (
    <>
      <Link to="/" className="back">
        All plugins
      </Link>
      <h1>{plugin.name}</h1>
      <p className="lead">{plugin.description}</p>
      {plugin.version && <p>Version {plugin.version}</p>}
      <div className="command">
        <code ref={codeRef}>{command}</code>
        <button type="button" onClick={copy} aria-live="polite">
          {status}
        </button>
      </div>
    </>
  );
}
