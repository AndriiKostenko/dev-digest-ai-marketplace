import type { ReactNode } from "react";
import type { Footprint as Data } from "../../catalog/types.ts";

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

export function describeTools({ allowed, denied }: Pick<Data["tools"][number], "allowed" | "denied">) {
  return (
    <>
      {allowed === null ? "Not restricted" : allowed.length ? <code>{allowed.join(", ")}</code> : "None"}
      {denied.length > 0 && (
        <>
          , except <code>{denied.join(", ")}</code>
        </>
      )}
    </>
  );
}

export function Footprint({ data }: { data: LinkedFootprint }) {
  const { hooks, servers, monitors, scripts, loadTimeCommands, tools } = data;
  const runsNothing = [hooks, servers, monitors, scripts, loadTimeCommands].every((list) => list.length === 0);
  return (
    <section className="footprint" aria-labelledby="footprint">
      <h2 id="footprint">What runs on your machine</h2>
      <p>Listed automatically from the plugin's files. This is not a security review.</p>
      {runsNothing && <p className="nothing">No hooks, servers or scripts found.</p>}
      <Group
        title="Hooks"
        items={hooks.map(({ event, matcher, action, ...item }) => ({
          ...item,
          content: (
            <>
              {event}
              {matcher && ` (${matcher})`}: <code>{action}</code>
            </>
          ),
        }))}
      />
      <Group
        title="Servers"
        items={servers.map(({ kind, name, target, envNames, ...item }) => ({
          ...item,
          content: (
            <>
              {name} ({kind.toUpperCase()}): <code>{target}</code>
              {envNames.length > 0 && (
                <>
                  , with values for <code>{envNames.join(", ")}</code>
                </>
              )}
            </>
          ),
        }))}
      />
      <Group
        title="Monitors"
        items={monitors.map(({ name, command, ...item }) => ({
          ...item,
          content: (
            <>
              {name}: <code>{command}</code>
            </>
          ),
        }))}
      />
      <Group title="Scripts" items={scripts.map((item) => ({ ...item, content: <code>{item.file}</code> }))} />
      <Group
        title="Runs on load"
        items={loadTimeCommands.map(({ artifact, command, ...item }) => ({
          ...item,
          content: (
            <>
              <code>{command}</code> when {artifact} starts
            </>
          ),
        }))}
      />
      <Group
        title="Tools"
        items={tools.map(({ artifact, allowed, denied, ...item }) => ({
          ...item,
          content: (
            <>
              {artifact}: {describeTools({ allowed, denied })}
            </>
          ),
        }))}
      />
    </section>
  );
}
