import { Link } from "react-router";
import { loadCatalog } from "../../catalog/load.ts";
import type { HealthCheck } from "../../catalog/types.ts";
import { outdatedReason, useToday } from "../age.ts";
import { pageTitle } from "../artifacts.ts";
import { useHashState } from "../use-hash-state.ts";
import type { Route } from "./+types/health";

export const meta: Route.MetaFunction = () => [
  { title: pageTitle("Catalog health") },
  { name: "description", content: "Checks of the plugins in this marketplace, and what needs attention" },
];

export async function loader() {
  const { catalog } = await loadCatalog();
  return {
    plugins: catalog.plugins.flatMap(({ name, health, releases }) =>
      health ? [{ name, health, lastRelease: releases[0] && { date: releases[0].date, isNew: releases.length === 1 } }] : [],
    ),
  };
}

const CHECKS: { id: HealthCheck | "recent"; name: string; rule: string }[] = [
  { id: "descriptions", name: "Descriptions", rule: "Plugins, skills and agents have a clear description" },
  { id: "readme", name: "README", rule: "The plugin explains how to use it" },
  { id: "changelog", name: "Changelog", rule: "The current version has an entry" },
  { id: "recent", name: "Recently updated", rule: "Released in the last 180 days" },
];

export default function Health({ loaderData }: Route.ComponentProps) {
  const { plugins } = loaderData;
  const [params, setParams] = useHashState();
  const today = useToday();

  const checks = CHECKS.map((check) => ({
    ...check,
    // The date is unknown until the page runs in the browser.
    isKnown: check.id !== "recent" || today !== undefined,
    failures: plugins.flatMap(({ name, health, lastRelease }) => {
      const reasons = check.id === "recent" ? [today && outdatedReason(lastRelease, today)] : health[check.id].reasons;
      const known = reasons.filter((reason) => reason !== undefined);
      return known.length ? [{ name, reasons: known }] : [];
    }),
  }));
  const selected = checks.find(({ id }) => id === params.get("check")) ?? checks.find(({ failures }) => failures.length) ?? checks[0];

  return (
    <>
      <h1>Catalog health</h1>
      <p className="lead">
        Calculated from the {plugins.length} {plugins.length === 1 ? "plugin" : "plugins"} in this repository. Select a check to see what needs
        attention.
      </p>
      <div className="checks" role="group" aria-label="Check">
        {checks.map(({ id, name, rule, isKnown, failures }) => {
          const passed = plugins.length - failures.length;
          return (
            <button key={id} type="button" aria-pressed={id === selected.id} onClick={() => setParams({ check: id })}>
              <span className="check-name">{name}</span>
              <span className="check-count">
                {isKnown ? passed : "–"} <small>of {plugins.length}</small>
              </span>
              <meter aria-hidden="true" min={0} max={Math.max(plugins.length, 1)} value={isKnown ? passed : 0} />
              <span className="check-rule">{rule}</span>
            </button>
          );
        })}
      </div>
      <section aria-live="polite">
        <h2>
          {selected.name}: {!selected.isKnown ? "not calculated yet" : selected.failures.length ? "needs attention" : "every plugin passes"}
        </h2>
        <ul className="rows">
          {selected.failures.map(({ name, reasons }) => (
            <li key={name} className="failure">
              <Link to={`/plugins/${name}/`}>{name}</Link>
              <ul>
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
