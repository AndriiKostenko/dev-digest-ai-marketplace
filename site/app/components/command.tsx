import { t } from "../../texts/text.ts";
import { useCopy } from "../use-copy.ts";
import { CopyStatus } from "./copy-status.tsx";

/** A command with a button that copies it. */
export function Command({ children: command, primary = false }: { children: string; primary?: boolean }) {
  const { copy, textRef, copied, refused } = useCopy(command);
  return (
    <div className="command">
      <code ref={textRef}>{command}</code>
      <button type="button" className={primary ? "primary" : undefined} onClick={copy} aria-label={copied || refused ? undefined : t("copy.buttonLabel", { command })}>
        {t(copied ? "copy.copied" : refused ? "copy.selected" : "copy.button")}
      </button>
      <CopyStatus copied={copied} refused={refused} />
    </div>
  );
}
