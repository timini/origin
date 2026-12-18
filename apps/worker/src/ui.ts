import type { ResolvedStreamingLink } from "../../web/lib/deeplinks";
import type { BadgeStatus } from "./db";
import en from "../../../packages/ui/src/i18n/dictionaries/en";
import fr from "../../../packages/ui/src/i18n/dictionaries/fr";

export type Locale = "en" | "fr";
export type StampKind = "registered" | "legacy" | "disputed";
export type AnyStatus =
  | BadgeStatus
  | "registered"
  | "unverified";

interface OriginDict {
  brand: { name: string; sub: string; govStrip: string };
  nav: {
    search: string;
    register: string;
    audits: string;
    how: string;
    api: string;
    claim: string;
    verify: string;
    signIn: string;
    status: string;
    statusOk: string;
  };
  search: { label: string; placeholder: string; submit: string; tryLabel: string };
  stamp: {
    registered: string;
    legacy: string;
    disputed: string;
    humanOrigin: string;
    underReview: string;
    pre2023: string;
    wordmark: string;
    publicRegister: string;
    arcRegistered: string;
    arcLegacy: string;
    arcDisputed: string;
    arcBottom: string;
  };
  pill: { registered: string; legacy: string; disputed: string; noSignatory: string };
  stats: {
    recordsOnFile: string;
    verifiedArtists: string;
    legacyCatalog: string;
    disputedEntries: string;
    lastAudit: string;
  };
  footer: {
    register: string;
    audits: string;
    useData: string;
    office: string;
    tagline: string;
    setIn: string;
  };
}

const DICTS: Record<Locale, OriginDict> = {
  en: en as unknown as OriginDict,
  fr: fr as unknown as OriginDict,
};

export function parseLocale(request: Request): Locale {
  const cookie = request.headers.get("Cookie") ?? "";
  if (/(?:^|;\s*)origin_locale=fr(?:;|$)/.test(cookie)) return "fr";
  return "en";
}

export function dict(locale: Locale): OriginDict {
  return DICTS[locale];
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderStatusPill(status: AnyStatus, locale: Locale = "en"): string {
  const d = dict(locale);
  if (status === "verified" || status === "registered") {
    return `<span class="pill blue"><span class="dot"></span>${escapeHtml(d.pill.registered)}</span>`;
  }
  if (status === "legacy") {
    return `<span class="pill grey"><span class="dot"></span>${escapeHtml(d.pill.legacy)}</span>`;
  }
  if (status === "disputed" || status === "flagged") {
    return `<span class="pill red"><span class="dot"></span>${escapeHtml(d.pill.disputed)}</span>`;
  }
  return `<span class="pill red"><span class="dot"></span>${escapeHtml(d.pill.noSignatory)}</span>`;
}

const STAMP_CFG: Record<
  StampKind,
  {
    color: string;
    rot: number;
    arcKey: "arcRegistered" | "arcLegacy" | "arcDisputed";
    defaultSerial: string;
    pulse: "solid" | "dashed" | "flat";
  }
> = {
  registered: {
    color: "#1F8A5B",
    rot: -6,
    arcKey: "arcRegistered",
    defaultSerial: "№ 01·284·109",
    pulse: "solid",
  },
  legacy: {
    color: "#6F6A60",
    rot: -3,
    arcKey: "arcLegacy",
    defaultSerial: "LEGACY",
    pulse: "dashed",
  },
  disputed: {
    color: "#9C2A2A",
    rot: 8,
    arcKey: "arcDisputed",
    defaultSerial: "DISPUTED",
    pulse: "flat",
  },
};

export function renderOriginStampSvg(opts: {
  kind?: StampKind;
  serial?: string;
  date?: string;
  size?: number;
  locale?: Locale;
  extraAttr?: string;
  idPrefix?: string;
}): string {
  const kind = opts.kind ?? "registered";
  const locale = opts.locale ?? "en";
  const size = opts.size ?? 200;
  const d = dict(locale);
  const cfg = STAMP_CFG[kind];
  const idBase = `${opts.idPrefix ?? "os"}-${kind}`;
  const serialText = opts.serial ?? cfg.defaultSerial;
  const dateText =
    opts.date ??
    (kind === "legacy"
      ? "PRE · 2023"
      : kind === "disputed"
        ? "REVIEW · 2026"
        : "");
  const pulsePath =
    cfg.pulse === "flat"
      ? "M 0 8 L 100 8"
      : "M 0 8 L 24 8 L 30 2 L 36 14 L 42 5 L 48 8 L 100 8";

  const ariaLabel = `Origin · ${d.stamp[kind]} · ${d.stamp.humanOrigin}`;

  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(ariaLabel)}" data-kind="${kind}" ${opts.extraAttr ?? ""}>
    <defs>
      <path id="${idBase}-top" d="M 22,100 A 78,78 0 0 1 178,100" fill="none" />
      <path id="${idBase}-bot" d="M 25,100 A 75,75 0 0 0 175,100" fill="none" />
    </defs>
    <g transform="rotate(${cfg.rot} 100 100)">
      <circle cx="100" cy="100" r="92" fill="none" stroke="${cfg.color}" stroke-width="2.5" />
      <circle cx="100" cy="100" r="86" fill="none" stroke="${cfg.color}" stroke-width="0.8" />
      <circle cx="100" cy="100" r="78" fill="none" stroke="${cfg.color}" stroke-width="1" />
      <text font-family="IBM Plex Mono, monospace" font-size="9.5" letter-spacing="3" fill="${cfg.color}" font-weight="500">
        <textPath href="#${idBase}-top" startOffset="50%" text-anchor="middle">${escapeHtml(d.stamp[cfg.arcKey])}</textPath>
      </text>
      <text font-family="IBM Plex Mono, monospace" font-size="8" letter-spacing="2.5" fill="${cfg.color}" font-weight="400">
        <textPath href="#${idBase}-bot" startOffset="50%" text-anchor="middle">${escapeHtml(d.stamp.arcBottom)}</textPath>
      </text>
      <g transform="translate(50 92)">
        <path d="${pulsePath}" fill="none" stroke="${cfg.color}" stroke-width="${cfg.pulse === "solid" ? 1.6 : 1.3}" stroke-linecap="round" stroke-linejoin="round" ${cfg.pulse === "dashed" ? 'stroke-dasharray="3 2"' : ""} />
      </g>
      <text x="100" y="78" text-anchor="middle" font-family="Public Sans, Helvetica, sans-serif" font-size="22" font-weight="700" fill="${cfg.color}" letter-spacing="-0.8">${escapeHtml(d.stamp.wordmark)}</text>
      <text x="100" y="122" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1.5" fill="${cfg.color}">${escapeHtml(serialText)}</text>
      ${
        dateText
          ? `<text x="100" y="136" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8" letter-spacing="2" fill="${cfg.color}">${escapeHtml(dateText)}</text>`
          : ""
      }
    </g>
  </svg>`;
}

export function renderSearchHero(opts: {
  locale: Locale;
  defaultValue?: string;
  examples: Array<{ label: string; href: string }>;
}): string {
  const d = dict(opts.locale);
  const chips = opts.examples
    .map((ex) => `<a href="${escapeHtml(ex.href)}">${escapeHtml(ex.label)}</a>`)
    .join("");

  return `<div>
    <form class="search-form" action="/search" method="get" role="search">
      <label class="field-label" for="origin-q">${escapeHtml(d.search.label)}</label>
      <input id="origin-q" name="q" type="text" value="${escapeHtml(opts.defaultValue ?? "")}" placeholder="${escapeHtml(d.search.placeholder)}" autocomplete="off" aria-label="${escapeHtml(d.search.label)}" />
      <button type="submit">${escapeHtml(d.search.submit)}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </form>
    <div class="search-examples">
      <span class="lbl">${escapeHtml(d.search.tryLabel)}</span>
      ${chips}
    </div>
  </div>`;
}

export function renderStreamingLinksBar(links: ResolvedStreamingLink[]): string {
  if (!links || links.length === 0) {
    return `<p class="dim" style="font-family:var(--mono);font-size:12px;">No verified outbound streaming links resolved yet.</p>`;
  }
  const order: Record<string, number> = {
    spotify: 1,
    apple: 2,
    youtube_music: 3,
    bandcamp: 4,
    discogs: 5,
    official: 6,
    wikidata: 7,
  };
  const sorted = [...links].sort(
    (a, b) => (order[a.service] ?? 99) - (order[b.service] ?? 99)
  );
  return `<div style="display:flex;gap:10px;flex-wrap:wrap;">
    ${sorted
      .map(
        (l) =>
          `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="btn sm ghost"><span>${escapeHtml(l.label)}</span><span aria-hidden="true">↗</span></a>`
      )
      .join("")}
  </div>`;
}

export function renderKeyValue(
  label: string,
  value: string,
  mono = false,
  rawHtml = false
): string {
  const content = rawHtml ? value : escapeHtml(value);
  return `<div class="kv"><div class="k">${escapeHtml(label)}</div><div class="${mono ? "v mono" : "v"}">${content}</div></div>`;
}

export function renderStatItem(opts: {
  label: string;
  value: string;
  sub?: string;
  variant?: "default" | "live" | "disputed";
}): string {
  const cls =
    opts.variant === "live"
      ? "stat-item live"
      : opts.variant === "disputed"
        ? "stat-item disputed"
        : "stat-item";
  return `<div class="${cls}">
    <div class="label">${escapeHtml(opts.label)}</div>
    <div class="v">${escapeHtml(opts.value)}</div>
    ${opts.sub ? `<div class="sub">${escapeHtml(opts.sub)}</div>` : ""}
  </div>`;
}

export function renderShell(opts: {
  title: string;
  description?: string;
  path: string;
  locale: Locale;
  body: string;
}): string {
  const d = dict(opts.locale);
  const p = opts.path;
  const navLinks = [
    { href: "/search", label: d.nav.search, active: p === "/" || p.startsWith("/search") },
    { href: "/register", label: d.nav.register, active: p.startsWith("/register") },
    { href: "/audits", label: d.nav.audits, active: p.startsWith("/audits") },
    {
      href: "/how",
      label: d.nav.how,
      active: p.startsWith("/how") || p.startsWith("/charter"),
    },
    { href: "/api-docs", label: d.nav.api, active: p.startsWith("/api-docs") },
  ];

  const desc =
    opts.description ??
    "Origin is the public register of human-made music. Search any artist, ISRC, MBID, or streaming URL — backed by MusicBrainz CC0 metadata and signed human-origin attestations.";

  return `<!doctype html>
<html lang="${opts.locale}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <link rel="stylesheet" href="/styles.css?v=2" />
</head>
<body>
  <div class="gov-bar">
    <div class="wrap">
      <div class="left">
        <span class="crest" aria-hidden="true"></span>
        <span>${escapeHtml(d.brand.govStrip)}</span>
        <span class="very-mute">·</span>
        <span class="mute" style="display:inline-flex;align-items:center;gap:8px;">
          <span>est. 2026 · audited annually</span>
          <span class="very-mute">·</span>
          <span role="group" aria-label="Language selector" class="locale-switch">
            <button type="button" data-set-locale="en" class="${opts.locale === "en" ? "active" : ""}" aria-pressed="${opts.locale === "en"}">EN</button>
            <span class="very-mute">/</span>
            <button type="button" data-set-locale="fr" class="${opts.locale === "fr" ? "active" : ""}" aria-pressed="${opts.locale === "fr"}">FR</button>
          </span>
        </span>
      </div>
      <div class="right">
        <span class="mute">${escapeHtml(d.nav.status)}</span>
        <span class="status-ok">${escapeHtml(d.nav.statusOk)}</span>
        <a href="/charter">Charter</a>
        <a href="/disputes">Disputes</a>
        <a href="/verify">${escapeHtml(d.nav.verify)}</a>
      </div>
    </div>
  </div>

  <header class="masthead">
    <div class="masthead-inner">
      <a class="brand-mark" href="/">
        <span class="word">${escapeHtml(d.brand.name)}<span class="dot">.</span></span>
        <span class="sub">${escapeHtml(d.brand.sub)}</span>
      </a>
      <nav class="masthead-nav" aria-label="Primary">
        ${navLinks
          .map(
            (l) =>
              `<a href="${l.href}"${l.active ? ' class="active"' : ""}>${escapeHtml(l.label)}</a>`
          )
          .join("")}
      </nav>
      <div class="masthead-right">
        <a href="/verify" class="btn-link">${escapeHtml(d.nav.claim)}</a>
        <a href="/verify" class="btn sm">${escapeHtml(d.nav.verify)}</a>
      </div>
    </div>
  </header>

  ${opts.body}

  <footer class="foot">
    <div class="wrap">
      <div class="grid">
        <div class="col-brand">
          <span class="word">Origin</span>
          <div class="sub">The Public Register of Human-Made Music</div>
          <div class="cc0-notice">
            <div class="cc0-badge-row">
              <span class="cc0-badge">CC0 Public Domain</span>
            </div>
            <p>
              MusicBrainz catalog data is dedicated to the public domain under CC0. All mappings, schemas, and verification records are published openly without restriction.
            </p>
          </div>
        </div>

        <div>
          <h5>${escapeHtml(d.footer.register)}</h5>
          <ul>
            <li><a href="/search">Search catalog</a></li>
            <li><a href="/register">Full ledger</a></li>
            <li><a href="/verify">Sign attestation</a></li>
            <li><a href="/disputes">Open disputes</a></li>
          </ul>
        </div>

        <div>
          <h5>${escapeHtml(d.footer.audits)}</h5>
          <ul>
            <li><a href="/audits">Quarterly audits</a></li>
            <li><a href="/how">How verification works</a></li>
            <li><a href="/charter">Origin Charter v.2026.04</a></li>
          </ul>
        </div>

        <div>
          <h5>${escapeHtml(d.footer.useData)}</h5>
          <ul>
            <li><a href="/api-docs">Public REST API</a></li>
            <li><a href="/api/v1/export.csv">CSV full export</a></li>
            <li><a href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer">MusicBrainz</a></li>
            <li><a href="https://metabrainz.org" target="_blank" rel="noopener noreferrer">MetaBrainz Foundation</a></li>
          </ul>
        </div>

        <div>
          <h5>${escapeHtml(d.footer.office)}</h5>
          <ul>
            <li><a href="/api/v1/health">System health JSON</a></li>
            <li><a href="https://github.com/timini/origin" target="_blank" rel="noopener noreferrer">GitHub source</a></li>
            <li><a href="https://wikidata.org" target="_blank" rel="noopener noreferrer">Wikidata</a></li>
          </ul>
        </div>
      </div>

      <div class="bottom">
        <div>
          <span>© 2026 Origin Project · Dedicated to the Public Domain under CC0 1.0</span>
        </div>
        <div style="display:flex;align-items:center;gap:16px;">
          <span>${escapeHtml(d.footer.setIn)}</span>
          <span style="display:inline-flex;align-items:center;">
            <span class="status-dot"></span>
            <span>System Operational</span>
          </span>
        </div>
      </div>
    </div>
  </footer>

  <script>
    document.querySelectorAll('[data-set-locale]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var next = btn.getAttribute('data-set-locale');
        document.cookie = 'origin_locale=' + next + '; path=/; max-age=31536000; SameSite=Lax';
        window.location.reload();
      });
    });
  </script>
</body>
</html>`;
}
