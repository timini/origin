import type { ReactNode } from "react";

export interface KeyValueProps {
  label: ReactNode;
  value: ReactNode;
  /** When true, the value is rendered with the mono utility. */
  mono?: boolean;
  className?: string;
}

export function KeyValue({ label, value, mono = false, className }: KeyValueProps) {
  const cls = ["kv", className].filter(Boolean).join(" ");
  return (
    <div className={cls}>
      <span className="k">{label}</span>
      <span className={mono ? "v mono" : "v"}>{value}</span>
    </div>
  );
}
