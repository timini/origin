import type { HTMLAttributes, ReactNode } from "react";

export type PillTone = "blue" | "red" | "grey" | "ink";

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: PillTone;
  /** Render a leading colour dot in the current text colour. */
  dot?: boolean;
  children: ReactNode;
}

export function Pill({
  tone = "ink",
  dot = false,
  className,
  children,
  ...rest
}: PillProps) {
  const cls = ["pill", tone, className].filter(Boolean).join(" ");
  return (
    <span className={cls} {...rest}>
      {dot ? <span className="dot" data-testid="pill-dot" /> : null}
      <span>{children}</span>
    </span>
  );
}
