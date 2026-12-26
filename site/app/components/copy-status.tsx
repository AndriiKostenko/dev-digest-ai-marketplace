/** Tells screen readers what happened, because they may not notice that a button's text changed. */
export function CopyStatus({ copied, refused }: { copied: boolean; refused: boolean }) {
  return (
    <span role="status" className="visually-hidden">
      {copied && "Copied"}
      {refused && "The browser refused to copy. The command is selected, so you can copy it."}
    </span>
  );
}
