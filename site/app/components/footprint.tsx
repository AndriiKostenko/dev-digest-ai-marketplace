import type { ReactNode } from "react";
import type { Footprint as Data } from "../../catalog/types.ts";
import { t } from "../../texts/text.ts";
import { Text } from "./text.tsx";

/** The catalog's footprint, with a link to the file of each item. */
export type LinkedFootprint = {
  [Key in keyof Data]: Key extends "scripts" ? { file: string; url: string }[] : (Data[Key][number] & { url: string })[];
};

function Group({ title, items }: { title: string; items: { file: string; url: string; content: ReactNode }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="footprint-group">
      <h3>{title}</h3>
      <ul>
        {items.map(({ file, url, content }, index) => (
          <li key={index}>
            <span>{content}</span>
            <a href={url}>{file}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Tools({ allowed, denied }: Pick<Data["tools"][number], "allowed" | "denied">) {
  const kind = allowed === null ? "any" : allowed.length ? "only" : "none";
  const values = { allowed: allowed?.join(", ") ?? "", denied: denied.join(", ") };
  return <Text id={denied.length ? `tools.${kind}Except` : `tools.${kind}`} values={values} />;
}

export function Footprint({ data }: { data: LinkedFootprint }) {
  const { hooks, servers, monitors, scripts, loadTimeCommands, tools } = data;
  const runsNothing = [hooks, servers, monitors, scripts, loadTimeCommands].every((list) => list.length === 0);
  return (
    <section className="footprint" aria-labelledby="footprint">
      <h2 id="footprint">{t("footprint.title")}</h2>
      <p>{t("footprint.text")}</p>
      {runsNothing && <p className="nothing">{t("footprint.nothing")}</p>}
      <Group
        title={t("footprint.hooks")}
        items={hooks.map(({ event, matcher, action, ...item }) => ({
          ...item,
          content: matcher ? (
            <Text id="footprint.hookWithMatcher" values={{ event, matcher, action }} />
          ) : (
            <Text id="footprint.hook" values={{ event, action }} />
          ),
        }))}
      />
      <Group
        title={t("footprint.servers")}
        items={servers.map(({ kind, name, target, envNames, ...item }) => ({
          ...item,
          content: (
            <Text
              id={envNames.length ? "footprint.serverWithValues" : "footprint.server"}
              values={{ name, kind: kind.toUpperCase(), target, names: envNames.join(", ") }}
            />
          ),
        }))}
      />
      <Group
        title={t("footprint.monitors")}
        items={monitors.map(({ name, command, ...item }) => ({ ...item, content: <Text id="footprint.monitor" values={{ name, command }} /> }))}
      />
      <Group title={t("footprint.scripts")} items={scripts.map((item) => ({ ...item, content: <code>{item.file}</code> }))} />
      <Group
        title={t("footprint.onLoad")}
        items={loadTimeCommands.map(({ artifact, command, ...item }) => ({
          ...item,
          content: <Text id="footprint.onLoadCommand" values={{ command, artifact }} />,
        }))}
      />
      <Group
        title={t("footprint.tools")}
        items={tools.map(({ artifact, allowed, denied, ...item }) => ({
          ...item,
          content: (
            <>
              {t("footprint.artifactTools", { artifact })} <Tools allowed={allowed} denied={denied} />
            </>
          ),
        }))}
      />
    </section>
  );
}
