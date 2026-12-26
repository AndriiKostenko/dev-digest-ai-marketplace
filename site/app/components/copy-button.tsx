import { t } from "../../texts/text.ts";
import { useCopy } from "../use-copy.ts";
import { CopyStatus } from "./copy-status.tsx";

/** A button that copies a command which isn't on the page. If the browser refuses, the command appears, selected. */
export function CopyButton({ command, children, label }: { command: string; children: string; label: string }) {
  const { copy, textRef, copied, refused } = useCopy(command);
  return (
    <>
      <button type="button" onClick={copy} aria-label={copied || refused ? undefined : label}>
        {copied ? t("copy.copied") : refused ? t("copy.selected") : children}
      </button>
      <CopyStatus copied={copied} refused={refused} />
      {refused && (
        <code ref={textRef} className="refused">
          {command}
        </code>
      )}
    </>
  );
}
