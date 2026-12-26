import type { CSSProperties } from "react";

/** The eight-pointed khatam star from Moroccan zellige — the site's recurring motif. */
export function Star({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 100 100" aria-hidden="true">
      <path fill="currentColor" d="M50 0 64.6 14.6H85.4V35.4L100 50 85.4 64.6V85.4H64.6L50 100 35.4 85.4H14.6V64.6L0 50 14.6 35.4V14.6H35.4Z" />
    </svg>
  );
}
