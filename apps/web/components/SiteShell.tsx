"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { GovBar, Masthead, useI18n, type Locale } from "@pulse/ui";

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { locale, t } = useI18n();

  function switchLocale(next: Locale) {
    if (next === locale) return;
    document.cookie = `origin_locale=${next}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }

  const navLinks = [
    {
      href: "/search",
      label: t("nav.search"),
      active: pathname === "/" || pathname.startsWith("/search"),
    },
    {
      href: "/register",
      label: t("nav.register"),
      active: pathname.startsWith("/register"),
    },
    {
      href: "/audits",
      label: t("nav.audits"),
      active: pathname.startsWith("/audits"),
    },
    {
      href: "/how",
      label: t("nav.how"),
      active: pathname.startsWith("/how") || pathname.startsWith("/charter"),
    },
    {
      href: "/api-docs",
      label: t("nav.api"),
      active: pathname.startsWith("/api-docs"),
    },
  ];

  return (
    <>
      <GovBar
        links={[
          { href: "/charter", label: "Charter" },
          { href: "/disputes", label: "Disputes" },
          { href: "/verify", label: t("nav.verify") },
        ]}
        meta={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span>est. 2026 · audited annually</span>
            <span className="very-mute">·</span>
            <span role="group" aria-label="Language selector" className="locale-switch">
              <button
                type="button"
                onClick={() => switchLocale("en")}
                className={locale === "en" ? "active" : undefined}
                aria-pressed={locale === "en"}
              >
                EN
              </button>
              <span className="very-mute">/</span>
              <button
                type="button"
                onClick={() => switchLocale("fr")}
                className={locale === "fr" ? "active" : undefined}
                aria-pressed={locale === "fr"}
              >
                FR
              </button>
            </span>
          </span>
        }
      />
      <Masthead
        links={navLinks}
        brandHref="/"
        secondary={{ label: t("nav.claim"), href: "/verify" }}
        cta={{ label: t("nav.verify"), href: "/verify" }}
      />

      {children}

      <footer className="foot">
        <div className="wrap">
          <div className="grid">
            <div className="col-brand">
              <span className="word">Origin</span>
              <div className="sub">The Public Register of Human-Made Music</div>
              <div className="cc0-notice">
                <div className="cc0-badge-row">
                  <span className="cc0-badge">CC0 Public Domain</span>
                </div>
                <p>
                  MusicBrainz catalog data is dedicated to the public domain under CC0. All mappings, schemas, and verification records are published openly without restriction.
                </p>
              </div>
            </div>

            <div>
              <h5>{t("footer.register")}</h5>
              <ul>
                <li><a href="/search">Search catalog</a></li>
                <li><a href="/register">Full ledger</a></li>
                <li><a href="/verify">Sign attestation</a></li>
                <li><a href="/disputes">Open disputes</a></li>
              </ul>
            </div>

            <div>
              <h5>{t("footer.audits")}</h5>
              <ul>
                <li><a href="/audits">Quarterly audits</a></li>
                <li><a href="/how">How verification works</a></li>
                <li><a href="/charter">Origin Charter v.2026.04</a></li>
              </ul>
            </div>

            <div>
              <h5>{t("footer.useData")}</h5>
              <ul>
                <li><a href="/api-docs">Public REST API</a></li>
                <li><a href="/api/v1/export.csv">CSV full export</a></li>
                <li><a href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer">MusicBrainz</a></li>
                <li><a href="https://metabrainz.org" target="_blank" rel="noopener noreferrer">MetaBrainz Foundation</a></li>
              </ul>
            </div>

            <div>
              <h5>{t("footer.office")}</h5>
              <ul>
                <li><a href="/api/v1/health">System health JSON</a></li>
                <li><a href="https://github.com/timini/origin" target="_blank" rel="noopener noreferrer">GitHub source</a></li>
                <li><a href="https://wikidata.org" target="_blank" rel="noopener noreferrer">Wikidata</a></li>
              </ul>
            </div>
          </div>

          <div className="bottom">
            <div>
              <span>© 2026 Origin Project · Dedicated to the Public Domain under CC0 1.0</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span>{t("footer.setIn")}</span>
              <span style={{ display: "inline-flex", alignItems: "center" }}>
                <span className="status-dot" />
                <span>System Operational</span>
              </span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
