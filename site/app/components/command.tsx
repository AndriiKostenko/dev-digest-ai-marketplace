import { useEffect, useRef, useState } from "react";

/** A command with a button that copies it. */
export function Command({ children: command, primary = false }: { children: string; primary?: boolean }) {
  const [status, setStatus] = useState<"Copy" | "Copied" | "Selected">("Copy");
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (status === "Copy") return;
    const timer = setTimeout(() => setStatus("Copy"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("Copied");
    } catch {
      // The browser refused access to the clipboard, so leave the command ready to copy by hand.
      if (codeRef.current) getSelection()?.selectAllChildren(codeRef.current);
      setStatus("Selected");
    }
  }

  return (
    <div className="command">
      <code ref={codeRef}>{command}</code>
      <button type="button" className={primary ? "primary" : undefined} onClick={copy} aria-live="polite">
        {status}
      </button>
    </div>
  );
}
