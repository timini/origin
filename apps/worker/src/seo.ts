import type { BadgeRow, RegistryStats } from "./db";
import type { LegacyCatalogManifest } from "./legacy-r2";

export const SITE_ORIGIN = "https://origin-music.tim-5f9.workers.dev";

export interface FaqEntry {
  question: string;
  answer: string;
}

export const ORIGIN_FAQS: FaqEntry[] = [
  {
    question: "How does Origin verify human-made music without audio AI detectors?",
    answer:
      "Origin anchors every ruling to canonical MusicBrainz UUIDs (MBID) and ISO 3901 ISRCs rather than probabilistic waveform classifiers. Artists qualify as Verified Human by signing a Charter §4.2.2 attestation backed by studio credits or session stems, or automatically as Pre-2023 Legacy if their documented release history predates 2023-01-01.",
  },
  {
    question: "What does the Pre-2023 Legacy status cover?",
    answer:
      "Pre-2023 Legacy applies to music whose earliest documented release occurred before 2023-01-01, predating mainstream consumer generative audio synthesis. Origin indexes 39.6 million pre-2023 MusicBrainz artists, release groups, recordings, and ISRCs directly at the edge.",
  },
  {
    question: "What is the difference between Verified Human, Legacy, Unverified, and Disputed?",
    answer:
      "Registered (Verified Human) means a signed Charter §4.2.2 human-authorship attestation is on file. Pre-2023 Legacy means documented release dates precede 2023-01-01. Unverified (No human signatory) is a neutral state for recent works with no filing yet. Disputed means counter-evidence of synthetic audio or misattributed credits is logged publicly for review.",
  },
  {
    question: "Which status wins when records conflict?",
    answer:
      "Per Origin ADR-0004 precedence rules, open disputes always override signed claims and legacy rulings, and signed Charter §4.2.2 attestations always override baseline pre-2023 archive entries.",
  },
  {
    question: "Are Origin data, APIs, and verification stamps open to reuse?",
    answer:
      "Yes. All public register records (/api/v1/register, /api/v1/works/:id, /api/v1/export.csv) and SVG seals on /charter are published under CC0 1.0 Universal with permissive CORS access and zero proprietary identifiers.",
  },
];

function xmlEscape(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * Generates an editorial 1200x630 archival Open Graph SVG social card.
 */
export function renderOgImageSvg(totalWorksLabel: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="Origin — The public register of human-made music">
  <rect width="1200" height="630" fill="#F6F3EC" />
  <rect x="28" y="28" width="1144" height="574" fill="none" stroke="#0E0E0C" stroke-width="2.5" />
  <rect x="38" y="38" width="1124" height="554" fill="none" stroke="#DDD6C7" stroke-width="1" />

  <text x="80" y="92" font-family="IBM Plex Mono, monospace" font-size="18" letter-spacing="3" fill="#645F56">PUBLIC PROVENANCE LEDGER · CC0 1.0 · MUSICBRAINZ + ISRC</text>

  <text x="80" y="235" font-family="Newsreader, Georgia, serif" font-size="112" font-weight="700" fill="#0E0E0C" letter-spacing="-3">Origin<tspan fill="#1B7A50">.</tspan></text>
  <text x="80" y="305" font-family="Newsreader, Georgia, serif" font-size="40" fill="#33312C">The public register of human-made music.</text>

  <line x1="80" y1="355" x2="760" y2="355" stroke="#0E0E0C" stroke-width="1.5" />

  <rect x="80" y="395" width="380" height="125" fill="#FDFCF9" stroke="#0E0E0C" stroke-width="1.5" />
  <text x="104" y="432" font-family="IBM Plex Mono, monospace" font-size="14" letter-spacing="2" fill="#645F56">INDEXED CATALOG</text>
  <text x="104" y="484" font-family="IBM Plex Mono, monospace" font-size="38" font-weight="700" fill="#1B7A50">${xmlEscape(totalWorksLabel)}</text>
  <text x="104" y="508" font-family="IBM Plex Mono, monospace" font-size="13" fill="#645F56">VERIFIED + PRE-2023 WORKS</text>

  <rect x="484" y="395" width="276" height="125" fill="#FDFCF9" stroke="#0E0E0C" stroke-width="1.5" />
  <text x="508" y="432" font-family="IBM Plex Mono, monospace" font-size="14" letter-spacing="2" fill="#645F56">OPEN API &amp; EXPORT</text>
  <text x="508" y="476" font-family="IBM Plex Mono, monospace" font-size="22" font-weight="600" fill="#0E0E0C">/api/v1/works/:id</text>
  <text x="508" y="506" font-family="IBM Plex Mono, monospace" font-size="13" fill="#1A3A5C">JSON · RFC 4180 CSV · LLMS.TXT</text>

  <g transform="translate(860 175)">
    <g transform="rotate(-6 130 130)">
      <circle cx="130" cy="130" r="120" fill="#FDFCF9" stroke="#1B7A50" stroke-width="3.5" />
      <circle cx="130" cy="130" r="110" fill="none" stroke="#1B7A50" stroke-width="1" />
      <circle cx="130" cy="130" r="98" fill="none" stroke="#1B7A50" stroke-width="1.2" />
      <text x="130" y="72" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="12" letter-spacing="3.5" fill="#1B7A50" font-weight="600">CHARTER § 4.2.2</text>
      <text x="130" y="114" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-size="34" font-weight="700" fill="#1B7A50">ORIGIN</text>
      <g transform="translate(65 124)">
        <path d="M 0 10 L 32 10 L 40 2 L 48 18 L 56 6 L 64 10 L 130 10" fill="none" stroke="#1B7A50" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <text x="130" y="170" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" letter-spacing="2" fill="#1B7A50">HUMAN ORIGIN</text>
      <text x="130" y="196" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" letter-spacing="2.5" fill="#1B7A50">EST. 2026</text>
    </g>
  </g>
</svg>`;
}

export function renderRobotsTxt(): string {
  return [
    "# Origin Public Register — Crawlers & AI Citation Engines Welcome (CC0 1.0)",
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/v1/claims",
    "Disallow: /api/v1/disputes",
    "",
    "User-agent: Googlebot",
    "Allow: /",
    "",
    "User-agent: Bingbot",
    "Allow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
    "",
    "User-agent: Applebot-Extended",
    "Allow: /",
    "",
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    `Llms-Txt: ${SITE_ORIGIN}/llms.txt`,
    "",
  ].join("\n");
}

function entityRoute(entityType: string, mbid: string): string {
  if (entityType === "release_group") return `/release/${encodeURIComponent(mbid)}`;
  if (entityType === "recording") return `/recording/${encodeURIComponent(mbid)}`;
  return `/artist/${encodeURIComponent(mbid)}`;
}

export function renderSitemapXml(filings: BadgeRow[]): string {
  const staticPaths = [
    { loc: "/", changefreq: "daily", priority: "1.0" },
    { loc: "/register", changefreq: "daily", priority: "0.9" },
    { loc: "/search", changefreq: "weekly", priority: "0.8" },
    { loc: "/how", changefreq: "monthly", priority: "0.8" },
    { loc: "/charter", changefreq: "monthly", priority: "0.8" },
    { loc: "/audits", changefreq: "monthly", priority: "0.8" },
    { loc: "/verify", changefreq: "monthly", priority: "0.8" },
    { loc: "/disputes", changefreq: "weekly", priority: "0.7" },
    { loc: "/api-docs", changefreq: "monthly", priority: "0.7" },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const urls: string[] = staticPaths.map(
    (p) =>
      `  <url><loc>${xmlEscape(SITE_ORIGIN + p.loc)}</loc><lastmod>${today}</lastmod><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`,
  );

  for (const row of filings) {
    const lastmod = (row.updated_at || today).slice(0, 10);
    urls.push(
      `  <url><loc>${xmlEscape(SITE_ORIGIN + entityRoute(row.entity_type, row.mbid))}</loc><lastmod>${xmlEscape(lastmod)}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function renderLlmsTxt(
  stats: RegistryStats,
  manifest: LegacyCatalogManifest | null,
  full: boolean,
): string {
  const totalWorks = stats.totalFilings + (manifest?.counts.totalWorks ?? 0);
  const formattedTotal = Intl.NumberFormat("en-US").format(totalWorks);
  const formattedLegacy = Intl.NumberFormat("en-US").format(
    stats.legacyCount + (manifest?.counts.totalWorks ?? 0),
  );

  const core = [
    "# Origin — The Public Register of Human-Made Music",
    "",
    "> Open, CC0-licensed music provenance ledger keyed to MusicBrainz UUIDs (MBID) and ISO 3901 ISRCs. Records signed Charter §4.2.2 human-authorship attestations, 39.6M+ pre-2023 archival releases, and public disputes.",
    "",
    "## Live Registry Snapshot",
    `- Total indexed works: ${formattedTotal}`,
    `- Signed human attestations (Registered): ${stats.verifiedCount}`,
    `- Pre-2023 Legacy works: ${formattedLegacy}`,
    `- Open disputes: ${stats.disputedCount}`,
    manifest ? `- Pre-2023 archive dump: ${manifest.dumpVersion} (${manifest.counts.isrcs.toLocaleString("en-US")} ISRCs indexed)` : "- Pre-2023 archive: syncing",
    `- Last audit: ${stats.lastAuditDate} (${stats.lastAuditor})`,
    "",
    "## Core Web Pages",
    `- [Homepage & Search](${SITE_ORIGIN}/): Search artists, ISRCs, MusicBrainz UUIDs, or streaming URLs.`,
    `- [Public Register](${SITE_ORIGIN}/register): Filterable ledger of signed claims, pre-2023 filings, and disputes.`,
    `- [How Verification Works](${SITE_ORIGIN}/how): Classification methodology and frequently asked questions.`,
    `- [Public Charter & SVG Seals](${SITE_ORIGIN}/charter): CC0 charter and downloadable SVG certification marks.`,
    `- [Catalog Audits](${SITE_ORIGIN}/audits): Quarterly streaming playlist audits and batch ISRC checker.`,
    `- [File Attestation](${SITE_ORIGIN}/verify): Submit a Charter §4.2.2 human-origin signature.`,
    `- [Public Disputes](${SITE_ORIGIN}/disputes): Inspect open counter-claims or report synthetic/misattributed entries.`,
    `- [Developer API Docs](${SITE_ORIGIN}/api-docs): CORS-enabled REST API v1 reference.`,
    "",
    "## Open Data & API Endpoints",
    `- [Work / ISRC / MBID Lookup](${SITE_ORIGIN}/api/v1/works/SE-ABC-26-00041): Resolve status, signatory, witness, and audit events.`,
    `- [Artist Dossier JSON](${SITE_ORIGIN}/api/v1/artists/a74b1b7f-71a5-4011-9441-d0b5e4122711): Artist metadata plus origin status.`,
    `- [Full Register JSON](${SITE_ORIGIN}/api/v1/register): Paginated filings feed.`,
    `- [Full CSV Export (CC0)](${SITE_ORIGIN}/api/v1/export.csv): RFC 4180 CSV snapshot.`,
    `- [Health & Archive Manifest](${SITE_ORIGIN}/api/v1/health): Live register and R2 shard counts.`,
    `- [Full LLM Reference](${SITE_ORIGIN}/llms-full.txt): Detailed verification model, precedence rules, and query examples.`,
  ];

  if (!full) {
    return `${core.join("\n")}\n`;
  }

  const extended = [
    "",
    "## Verification Model (Four States)",
    "1. **Registered (`verified` / `registered`)**: Artist, producer, or label signed Origin Charter §4.2.2 affirming human composition, performance, and engineering with witness corroboration.",
    "2. **Pre-2023 Legacy (`legacy`)**: Documented release date strictly before `2023-01-01` via official MusicBrainz CC0 fullexport metadata (artists, release groups, recordings, and ISRCs).",
    "3. **No Human Signatory (`unverified`)**: Neutral default for post-2022 releases lacking a filing. Does not claim synthetic generation.",
    "4. **Under Dispute (`disputed`)**: Public counter-claim logged with rationale and evidence URL.",
    "",
    "## Precedence Rules (ADR-0004)",
    "- `disputed` / `flagged` always overrides `registered` and `legacy`.",
    "- Signed Charter §4.2.2 claims (`source = 'claim'`) always override baseline pre-2023 archive rows (`source = 'etl'`).",
    "- D1 transactional state is queried first; sharded gzipped R2 index (`mbid/<hex3>.tsv.gz`, `isrc/<prefix3>.tsv.gz`) provides O(1) sub-millisecond pre-2023 fallback.",
    "",
    "## Citation & Verification Examples",
    "```bash",
    `curl -sS ${SITE_ORIGIN}/api/v1/works/b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d`,
    `curl -sS ${SITE_ORIGIN}/api/v1/works/GBAYE0601498`,
    `curl -sS ${SITE_ORIGIN}/api/v1/works/SE-ABC-26-00041`,
    "```",
    "",
    "## Licensing & Governance",
    "- **License**: CC0 1.0 Universal (Public Domain Dedication).",
    "- **Identifiers**: Canonical MusicBrainz MBIDs and ISO 3901 ISRCs only.",
    `- **Repository**: https://github.com/timini/origin`,
  ];

  return `${core.concat(extended).join("\n")}\n`;
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

export function buildHomeJsonLd(
  stats: RegistryStats,
  manifest: LegacyCatalogManifest | null,
): Array<Record<string, unknown>> {
  const totalWorks = stats.totalFilings + (manifest?.counts.totalWorks ?? 0);
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Origin",
      alternateName: "The Origin Public Register",
      url: SITE_ORIGIN,
      sameAs: ["https://github.com/timini/origin"],
      description:
        "Independent public verification register for human-made music anchored to MusicBrainz UUIDs and ISRC codes.",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Origin — The public register of human-made music",
      url: SITE_ORIGIN,
      inLanguage: ["en", "fr"],
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_ORIGIN}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "Origin Public Human-Made Music Register",
      description: `Open CC0 provenance registry indexing ${Intl.NumberFormat("en-US").format(totalWorks)} works across signed Charter §4.2.2 human attestations and pre-2023 MusicBrainz archival releases.`,
      url: `${SITE_ORIGIN}/register`,
      license: "https://creativecommons.org/publicdomain/zero/1.0/",
      isAccessibleForFree: true,
      creator: {
        "@type": "Organization",
        name: "Origin Project",
        url: SITE_ORIGIN,
      },
      distribution: [
        {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_ORIGIN}/api/v1/export.csv`,
        },
        {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: `${SITE_ORIGIN}/api/v1/register`,
        },
      ],
    },
  ];
}

export function buildEntityJsonLd(params: {
  entityType: "artist" | "release-group" | "recording";
  mbid: string;
  title: string;
  description: string;
  isrc?: string | null;
  lifeDate?: string | null;
  sameAs: string[];
}): Array<Record<string, unknown>> {
  const { entityType, mbid, title, description, isrc, lifeDate, sameAs } = params;
  const schemaType =
    entityType === "artist"
      ? "MusicGroup"
      : entityType === "release-group"
        ? "MusicAlbum"
        : "MusicRecording";
  const canonicalPath =
    entityType === "artist"
      ? `/artist/${encodeURIComponent(mbid)}`
      : entityType === "release-group"
        ? `/release/${encodeURIComponent(mbid)}`
        : `/recording/${encodeURIComponent(mbid)}`;

  const mbUrl =
    entityType === "artist"
      ? `https://musicbrainz.org/artist/${mbid}`
      : entityType === "release-group"
        ? `https://musicbrainz.org/release-group/${mbid}`
        : `https://musicbrainz.org/recording/${mbid}`;

  const entityNode: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": schemaType,
    name: title,
    description,
    url: `${SITE_ORIGIN}${canonicalPath}`,
    identifier: mbid,
    sameAs: Array.from(new Set([mbUrl, ...sameAs])),
  };
  if (isrc) entityNode.isrcCode = isrc;
  if (lifeDate) entityNode.datePublished = lifeDate;

  return [
    entityNode,
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Register", path: "/register" },
      { name: title, path: canonicalPath },
    ]),
  ];
}

export function buildHowFaqJsonLd(faqs: FaqEntry[] = ORIGIN_FAQS): Array<Record<string, unknown>> {
  return [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    },
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "How verification works", path: "/how" },
    ]),
  ];
}
