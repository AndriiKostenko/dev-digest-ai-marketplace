import { useEffect, useRef, useState } from "react";

/** Copies text. If the browser refuses, `refused` is true and the element with `textRef` is selected to copy by hand. */
export function useCopy(text: string) {
  const [status, setStatus] = useState<"idle" | "copied" | "refused">("idle");
  const textRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (status === "refused" && textRef.current) getSelection()?.selectAllChildren(textRef.current);
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    setStatus("idle");
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("refused");
    }
  }

  return { copy, textRef, copied: status === "copied", refused: status === "refused" };
}
