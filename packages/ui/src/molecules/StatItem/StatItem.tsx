import type { ReactNode } from "react";

export type StatVariant = "default" | "live" | "disputed";

export interface StatItemProps {
  label: ReactNode;
  /** The big value. Pre-formatted (e.g. "1,284,109"). */
  value: ReactNode;
  /** Optional caption under the value. */
  sub?: ReactNode;
  variant?: StatVariant;
  className?: string;
}

export function StatItem({
  label,
  value,
  sub,
  variant = "default",
  className,
}: StatItemProps) {
  const cls = [
    "stat-item",
    variant === "live" ? "live" : null,
    variant === "disputed" ? "disputed" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls}>
      <span className="label">{label}</span>
      <span className="v tnum">{value}</span>
      {sub ? <span className="sub">{sub}</span> : null}
    </div>
  );
}
