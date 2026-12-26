import { useCopy } from "../use-copy.ts";

/** A button that copies a command which isn't on the page. If the browser refuses, the command appears, selected. */
export function CopyButton({ command, children, label }: { command: string; children: string; label: string }) {
  const { copy, textRef, copied, refused } = useCopy(command);
  return (
    <>
      <button type="button" onClick={copy} aria-live="polite" aria-label={copied || refused ? undefined : label}>
        {copied ? "Copied" : refused ? "Selected" : children}
      </button>
      {refused && (
        <code ref={textRef} className="refused">
          {command}
        </code>
      )}
    </>
  );
}
