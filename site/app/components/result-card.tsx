import { Link } from "react-router";
import type { Artifact } from "../../search/documents.ts";
import { excerpt, type Fragment, highlight } from "../../search/text.ts";
import { installCommand, TYPES } from "../artifacts.ts";
import { cardLabel, useToday } from "../age.ts";
import { CopyButton } from "./copy-button.tsx";
import { TypeIcon } from "./type-icon.tsx";

const Highlighted = ({ parts }: { parts: Fragment[] }) => parts.map(({ text, match }, index) => (match ? <mark key={index}>{text}</mark> : text));

interface Props {
  artifact: Artifact & { body?: string };
  /** Words to highlight. */
  terms?: ReadonlySet<string>;
}

export function ResultCard({ artifact, terms = new Set() }: Props) {
  const { id, type, name, plugin, description, body, lastRelease } = artifact;
  const today = useToday();
  const label = today && cardLabel(lastRelease, today);
  const parts = highlight(description, terms);
  const matchIsVisible = [...parts, ...highlight(name, terms)].some(({ match }) => match);
  const fragment = matchIsVisible || !body ? undefined : excerpt(body, terms);
  return (
    <li className="card result">
      <div className="result-title">
        <TypeIcon type={type} />
        <div>
          <h2>
            <Link to={`/plugins/${id}/`}>{name}</Link>
          </h2>
          <span className={`type-label type-${type}`}>{TYPES[type].label}</span>
          {type !== "plugin" && ` in ${plugin}`}
        </div>
        {label && <span className="tag">{label}</span>}
      </div>
      <p>
        <Highlighted parts={parts} />
      </p>
      {fragment && (
        <p className="excerpt">
          <Highlighted parts={fragment} />
        </p>
      )}
      <div className="result-actions">
        <CopyButton command={installCommand(plugin)} label={`Copy install command for ${plugin}`}>
          Copy install command
        </CopyButton>
        {type !== "plugin" && <span>Installs {plugin}</span>}
      </div>
    </li>
  );
}
