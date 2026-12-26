import { loadCatalog } from "../../catalog/load.ts";
import { REPO } from "../../site.config.ts";
import { t } from "../../texts/text.ts";
import { pageTitle } from "../artifacts.ts";
import { Command } from "../components/command.tsx";
import { Filters } from "../components/filters.tsx";
import { Text } from "../components/text.tsx";
import { useHashState } from "../use-hash-state.ts";
import type { Route } from "./+types/start";

export const meta: Route.MetaFunction = () => [
  { title: pageTitle(t("start.pageTitle")) },
  { name: "description", content: t("start.description") },
];

export async function loader() {
  const { catalog } = await loadCatalog();
  return { marketplace: catalog.marketplace.name };
}

type Place = "terminal" | "session";
const PLACES: Place[] = ["terminal", "session"];

function getSteps(place: Place, marketplace: string) {
  const plugin = place === "terminal" ? "claude plugin" : "/plugin";
  return [
    { title: t("start.add.title"), command: `${plugin} marketplace add ${REPO}`, note: t("start.add.note") },
    { title: t("start.install.title"), command: `${plugin} install example-plugin@${marketplace}`, note: t("start.install.note") },
    ...(place === "session" ? [{ title: t("start.load.title"), command: "/reload-plugins", note: t("start.load.note") }] : []),
    { title: t("start.check.title"), command: "/example-plugin:hello", note: t(`start.check.${place}Note`) },
  ];
}

export default function Start({ loaderData }: Route.ComponentProps) {
  const { marketplace } = loaderData;
  const [params, setParams] = useHashState();
  const place: Place = params.get("in") === "session" ? "session" : "terminal";
  return (
    <>
      <h1>{t("start.title")}</h1>
      <p className="lead">
        <Text id="start.text" tags={{ link: <a href="https://code.claude.com/docs/en/setup" /> }} />
      </p>
      <Filters
        label={t("start.places")}
        options={PLACES.map((value) => ({ value, text: t(`start.${value}`) }))}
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
          <h2>{t("start.updates.title")}</h2>
          <p>
            <Text id="start.updates.text" values={{ command: `claude plugin update example-plugin@${marketplace}` }} />
          </p>
        </section>
        <section>
          <h2>{t("start.missing.title")}</h2>
          <p>
            <Text id="start.missing.text" />
          </p>
        </section>
        <section>
          <h2>{t("start.failure.title")}</h2>
          <p>
            <Text id="start.failure.text" tags={{ link: <a href={`https://github.com/${REPO}`} /> }} />
          </p>
        </section>
      </div>
    </>
  );
}
