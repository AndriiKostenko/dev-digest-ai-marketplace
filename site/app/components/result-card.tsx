import { Link } from "react-router";
import type { Artifact } from "../../search/documents.ts";
import { excerpt, type Fragment, highlight } from "../../search/text.ts";
import { installCommand, TYPES } from "../artifacts.ts";
import { useCopy } from "../use-copy.ts";
import { TypeIcon } from "./type-icon.tsx";

const Highlighted = ({ parts }: { parts: Fragment[] }) => parts.map(({ text, match }, index) => (match ? <mark key={index}>{text}</mark> : text));

interface Props {
  artifact: Artifact & { body?: string };
  /** Words to highlight. */
  terms?: ReadonlySet<string>;
}

export function ResultCard({ artifact, terms = new Set() }: Props) {
  const { id, type, name, plugin, description, body } = artifact;
  const command = installCommand(plugin);
  const { copy, textRef, copied, refused } = useCopy(command);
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
      </div>
      <p>
        <Highlighted parts={parts} />
      </p>
      {fragment && (
        <p className="excerpt">
          <Highlighted parts={fragment} />
        </p>
      )}
      {refused && <code ref={textRef}>{command}</code>}
      <div className="result-actions">
        <button type="button" onClick={copy} aria-live="polite" aria-label={copied || refused ? undefined : `Copy install command for ${plugin}`}>
          {copied ? "Copied" : refused ? "Selected" : "Copy install command"}
        </button>
        {type !== "plugin" && <span>Installs {plugin}</span>}
      </div>
    </li>
  );
}
