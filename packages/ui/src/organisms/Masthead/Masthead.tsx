"use client";

import { BrandMark } from "../../molecules/BrandMark";
import { Button } from "../../atoms/Button";
import { useI18n } from "../../i18n";

export interface MastheadLink {
  href: string;
  label: string;
  active?: boolean;
}

export interface MastheadProps {
  links?: MastheadLink[];
  brandHref?: string;
  /** CTA button text + href. Pass null to hide. */
  cta?: { label: string; href: string } | null;
  /** Quieter secondary action shown before the CTA. */
  secondary?: { label: string; href: string } | null;
  className?: string;
}

export function Masthead({
  links,
  brandHref = "/",
  cta,
  secondary,
  className,
}: MastheadProps) {
  const { t } = useI18n();

  const defaultLinks: MastheadLink[] = [
    { href: "#search", label: t("nav.search"), active: true },
    { href: "#register", label: t("nav.register") },
    { href: "#audits", label: t("nav.audits") },
    { href: "#how", label: t("nav.how") },
    { href: "#api", label: t("nav.api") },
  ];
  const linkSet = links ?? defaultLinks;

  const ctaConfig =
    cta === undefined ? { label: t("nav.verify"), href: "/verify" } : cta;
  const secondaryConfig =
    secondary === undefined
      ? { label: t("nav.claim"), href: "/verify" }
      : secondary;

  const cls = ["masthead", className].filter(Boolean).join(" ");
  return (
    <header className={cls}>
      <div className="masthead-inner">
        <BrandMark href={brandHref} />
        <nav className="masthead-nav" aria-label="Primary">
          {linkSet.map((l) => (
            <a key={l.href + l.label} href={l.href} className={l.active ? "active" : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="masthead-right">
          {secondaryConfig ? (
            <a href={secondaryConfig.href} className="btn-link">
              {secondaryConfig.label}
            </a>
          ) : null}
          {ctaConfig ? (
            <Button href={ctaConfig.href} size="sm">
              {ctaConfig.label}
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
