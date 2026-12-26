import { useCopy } from "../use-copy.ts";

/** A command with a button that copies it. */
export function Command({ children: command, primary = false }: { children: string; primary?: boolean }) {
  const { copy, textRef, copied, refused } = useCopy(command);
  return (
    <div className="command">
      <code ref={textRef}>{command}</code>
      <button type="button" className={primary ? "primary" : undefined} onClick={copy} aria-live="polite">
        {copied ? "Copied" : refused ? "Selected" : "Copy"}
      </button>
    </div>
  );
}
