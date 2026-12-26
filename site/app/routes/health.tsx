import { Link } from "react-router";
import { loadCatalog } from "../../catalog/load.ts";
import type { HealthCheck } from "../../catalog/types.ts";
import { t } from "../../texts/text.ts";
import { outdatedReason, RECENT_DAYS, useToday } from "../age.ts";
import { pageTitle } from "../artifacts.ts";
import { Text } from "../components/text.tsx";
import { useHashState } from "../use-hash-state.ts";
import type { Route } from "./+types/health";

export const meta: Route.MetaFunction = () => [
  { title: pageTitle(t("health.title")) },
  { name: "description", content: t("health.description") },
];

export async function loader() {
  const { catalog } = await loadCatalog();
  return {
    plugins: catalog.plugins.flatMap(({ name, health, releases }) =>
      health ? [{ name, health, lastRelease: releases[0] && { date: releases[0].date, isNew: releases.length === 1 } }] : [],
    ),
  };
}

const CHECKS: (HealthCheck | "recent")[] = ["descriptions", "readme", "changelog", "recent"];

export default function Health({ loaderData }: Route.ComponentProps) {
  const { plugins } = loaderData;
  const [params, setParams] = useHashState();
  const today = useToday();

  const checks = CHECKS.map((id) => ({
    id,
    name: t(`health.${id}.name`),
    rule: t(`health.${id}.rule`, { days: RECENT_DAYS }),
    // The date is unknown until the page runs in the browser.
    isKnown: id !== "recent" || today !== undefined,
    failures: plugins.flatMap(({ name, health, lastRelease }) => {
      const reasons = id === "recent" ? [today && outdatedReason(lastRelease, today)] : health[id].reasons;
      const known = reasons.filter((reason) => reason !== undefined);
      return known.length ? [{ name, reasons: known }] : [];
    }),
  }));
  const selected = checks.find(({ id }) => id === params.get("check")) ?? checks.find(({ failures }) => failures.length) ?? checks[0];

  return (
    <>
      <h1>{t("health.title")}</h1>
      <p className="lead">{t("health.text", { count: plugins.length })}</p>
      <div className="checks" role="group" aria-label={t("health.checks")}>
        {checks.map(({ id, name, rule, isKnown, failures }) => {
          const passed = plugins.length - failures.length;
          return (
            <button key={id} type="button" aria-pressed={id === selected.id} onClick={() => setParams({ check: id })}>
              <span className="check-name">{name}</span>
              <span className="check-count">
                <Text id="health.count" values={{ passed: isKnown ? passed : t("health.unknownCount"), total: plugins.length }} />
              </span>
              <meter aria-hidden="true" min={0} max={Math.max(plugins.length, 1)} value={isKnown ? passed : 0} />
              <span className="check-rule">{rule}</span>
            </button>
          );
        })}
      </div>
      <section aria-live="polite">
        <h2>
          {t(!selected.isKnown ? "health.notCalculated" : selected.failures.length ? "health.needsAttention" : "health.allPass", {
            check: selected.name,
          })}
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
