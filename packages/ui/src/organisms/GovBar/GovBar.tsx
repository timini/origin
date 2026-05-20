"use client";

import type { ReactNode } from "react";
import { useI18n } from "../../i18n";

export interface GovBarLink {
  href: string;
  label: string;
}

export interface GovBarProps {
  /** Override the main left-hand statement. Falls back to localised brand strip. */
  statement?: ReactNode;
  /** Secondary muted text after the statement, e.g. "est. 2026 · audited annually". */
  meta?: ReactNode;
  /** Operational status badge text. Pass null to hide. */
  status?: string | null;
  /** Right-hand-side links. Falls back to localised defaults. */
  links?: GovBarLink[];
  className?: string;
}

const defaultMeta = "est. 2026 · audited annually";

export function GovBar({
  statement,
  meta = defaultMeta,
  status,
  links,
  className,
}: GovBarProps) {
  const { t } = useI18n();

  const left = statement ?? t("brand.govStrip");
  const statusText = status === null ? null : (status ?? t("nav.statusOk"));

  const defaultLinks: GovBarLink[] = [
    { href: "#standards", label: t("nav.audits") },
    { href: "#press", label: "Press" },
    { href: "#signin", label: t("nav.signIn") },
  ];
  const linkSet = links ?? defaultLinks;

  const cls = ["gov-bar", className].filter(Boolean).join(" ");
  return (
    <div className={cls}>
      <div className="wrap">
        <div className="left">
          <span className="crest" aria-hidden="true" />
          <span>{left}</span>
          {meta ? (
            <>
              <span className="very-mute">·</span>
              <span className="mute">{meta}</span>
            </>
          ) : null}
        </div>
        <div className="right">
          {statusText ? (
            <>
              <span className="mute">{t("nav.status")}</span>
              <span className="status-ok">{statusText}</span>
            </>
          ) : null}
          {linkSet.map((l) => (
            <a key={l.href + l.label} href={l.href}>
              {l.label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
