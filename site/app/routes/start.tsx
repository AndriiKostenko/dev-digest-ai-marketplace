import { loadCatalog } from "../../catalog/load.ts";
import { REPO } from "../../site.config.ts";
import { pageTitle } from "../artifacts.ts";
import { Command } from "../components/command.tsx";
import { Filters } from "../components/filters.tsx";
import { useHashState } from "../use-hash-state.ts";
import type { Route } from "./+types/start";

export const meta: Route.MetaFunction = () => [
  { title: pageTitle("Get started") },
  { name: "description", content: "Install your first plugin from this marketplace" },
];

export async function loader() {
  const { catalog } = await loadCatalog();
  return { marketplace: catalog.marketplace.name };
}

type Place = "terminal" | "session";
const PLACES: { value: Place; text: string }[] = [
  { value: "terminal", text: "Terminal" },
  { value: "session", text: "In a Claude Code session" },
];

function getSteps(place: Place, marketplace: string) {
  const plugin = place === "terminal" ? "claude plugin" : "/plugin";
  return [
    { title: "Add the marketplace", command: `${plugin} marketplace add ${REPO}`, note: "You do this once." },
    {
      title: "Install a plugin",
      command: `${plugin} install example-plugin@${marketplace}`,
      note: "This one is a small example. Replace the name with any plugin from the catalog.",
    },
    ...(place === "session" ? [{ title: "Load it", command: "/reload-plugins", note: "Makes the plugin available in this session." }] : []),
    {
      title: "Check that it works",
      command: "/example-plugin:hello",
      note: `${place === "terminal" ? "Start Claude Code and send this. It" : "It"} confirms that the plugin is installed.`,
    },
  ];
}

export default function Start({ loaderData }: Route.ComponentProps) {
  const { marketplace } = loaderData;
  const [params, setParams] = useHashState();
  const place: Place = params.get("in") === "session" ? "session" : "terminal";
  return (
    <>
      <h1>Your first plugin in 30 seconds</h1>
      <p className="lead">
        You need Claude Code, installed and signed in. <a href="https://code.claude.com/docs/en/setup">Install Claude Code first</a>
      </p>
      <Filters
        label="Where to run the commands"
        options={PLACES}
        selected={place}
        onSelect={(value) => setParams({ in: value === "session" ? value : undefined })}
      />
      <ol className="steps">
        {getSteps(place, marketplace).map(({ title, command, note }) => (
          <li key={command}>
            <h2>{title}</h2>
            <Command>{command}</Command>
            <p>{note}</p>
          </li>
        ))}
      </ol>
      <div className="help">
        <section>
          <h2>Keep plugins up to date</h2>
          <p>
            Auto-update is off by default. To turn it on, run <code>/plugin</code> and open <strong>Marketplaces</strong>. To update one plugin
            now, run <code>claude plugin update example-plugin@{marketplace}</code>.
          </p>
        </section>
        <section>
          <h2>The plugin doesn't appear</h2>
          <p>
            Run <code>/reload-plugins</code> in a session that was already open, or start a new one.
          </p>
        </section>
        <section>
          <h2>A command fails</h2>
          <p>
            Check that you can open <a href={`https://github.com/${REPO}`}>the repository on GitHub</a>. Then run <code>claude update</code>: an
            old version of Claude Code may not know the command.
          </p>
        </section>
      </div>
    </>
  );
}
