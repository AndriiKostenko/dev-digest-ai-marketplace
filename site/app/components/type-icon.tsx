import { TYPES } from "../artifacts.ts";

export function TypeIcon({ type }: { type: keyof typeof TYPES }) {
  return (
    <span className={`type-icon type-${type}`} aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={TYPES[type].icon} />
      </svg>
    </span>
  );
}
