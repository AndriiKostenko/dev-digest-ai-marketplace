import { Link } from "react-router";
import { readPlugins } from "../plugins.server.ts";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: "dev-digest marketplace" },
  { name: "description", content: "Claude Code plugins for dev-digest" },
];

export async function loader() {
  return { plugins: await readPlugins() };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <h1>Claude Code plugins</h1>
      <p className="lead">Search is on its way. For now, here is everything in the marketplace.</p>
      <ul className="cards">
        {loaderData.plugins.map((plugin) => (
          <li key={plugin.name} className="card">
            <h2>
              <Link to={`/plugins/${plugin.name}/`}>{plugin.name}</Link>
            </h2>
            <p>{plugin.description}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
