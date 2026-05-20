"use client";

import type { AnchorHTMLAttributes } from "react";
import { useI18n } from "../../i18n";

export interface BrandMarkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Optional wordmark override. Defaults to the localised brand name. */
  wordmark?: string;
  /** Optional subtitle override. Defaults to the localised brand sub. */
  sub?: string;
  /** Hide the subtitle entirely. */
  hideSub?: boolean;
}

export function BrandMark({
  wordmark,
  sub,
  hideSub = false,
  href = "/",
  className,
  ...rest
}: BrandMarkProps) {
  const { t } = useI18n();
  const word = wordmark ?? t("brand.name");
  const subtitle = sub ?? t("brand.sub");
  const cls = ["brand-mark", className].filter(Boolean).join(" ");
  return (
    <a href={href} className={cls} aria-label={`${word} — home`} {...rest}>
      <span className="word">
        {word}
        <span className="dot">.</span>
      </span>
      {!hideSub ? <span className="sub">{subtitle}</span> : null}
    </a>
  );
}
