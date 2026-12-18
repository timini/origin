import {
  badgeStatusToStampKind,
  type AuditRow,
  type AuditTrackRow,
  type BadgeRow,
  type BadgeStatus,
  type DisputeRow,
  type RegistryStats,
  type StreamingLinkRow,
  type VerificationEventRow,
} from "./db";
import type { LegacyCatalogManifest } from "./legacy-r2";
import {
  computeLegacyStatus,
  coverArtUrl,
  formatDurationMs,
  formatIsrc,
  type MbArtistDetail,
  type MbRecordingDetail,
  type MbReleaseGroupDetail,
} from "../../web/lib/musicbrainz";
import {
  extractLinksFromRelations,
  type ResolvedStreamingLink,
  type StreamingService,
} from "../../web/lib/deeplinks";
import {
  escapeHtml,
  renderKeyValue,
  renderOriginStampSvg,
  renderSearchHero,
  renderShell,
  renderStatItem,
  renderStatusPill,
  renderStreamingLinksBar,
  type AnyStatus,
  type Locale,
} from "./ui";

export interface UnifiedSearchHit {
  mbid: string;
  kind: "artist" | "release-group" | "recording";
  title: string;
  artistCredit?: string;
  artistMbid?: string;
  disambiguation?: string;
  country?: string;
  date?: string;
  duration?: number | null;
  primaryType?: string;
  isrc?: string;
}

const STREAMING_LABELS: Record<string, string> = {
  spotify: "Spotify",
  apple: "Apple Music",
  youtube_music: "YouTube Music",
  bandcamp: "Bandcamp",
  discogs: "Discogs",
  wikidata: "Wikidata",
  official: "Official site",
};

const COPY = {
  en: {
    homeTitle: "Origin — The public register of human-made music",
    homeDesc:
      "Public verification register for human-made music, built on MusicBrainz identifiers, ISRC codes, and transparent provenance audits.",
    heroExamples: [
      { label: "Móra Lindqvist", href: "/artist/00000001-0284-4109-8000-000000000001" },
      { label: "SE-ABC-26-00041", href: "/search?q=SE-ABC-26-00041" },
      { label: "Radiohead", href: "/artist/a74b1b7f-71a5-4011-9441-d0b5e4122711" },
      { label: "Khruangbin", href: "/search?q=Khruangbin" },
    ],
    statsRecords: "Records in register",
    statsVerified: "Verified artists",
    statsLegacy: "Legacy records",
    statsDisputed: "Disputed entries",
    statsAudit: "Last audit",
    recentTitle: "Recent public filings",
    recentSub: "Every signed human attestation, pre-2023 legacy ruling, and open dispute is recorded on the public ledger.",
    viewFullRegister: "View full register →",
    marksTitle: "The three Origin stamps",
    marksSub: "Each stamp carries a unique serial number, ruling status, and issuance date.",
    howTitle: "How verification works",
    howSteps: [
      {
        num: "01",
        title: "Anchor to an open identifier",
        body: "Search by ISRC, MusicBrainz MBID, artist name, or streaming URL. Origin never invents closed IDs.",
      },
      {
        num: "02",
        title: "Verify human authorship or legacy date",
        body: "Submit session stems, liner credits, or studio provenance—or qualify automatically via pre-2023 release history.",
      },
      {
        num: "03",
        title: "Publish an auditable ruling",
        body: "Receive a serialised Origin Stamp, SVG seal, CSV/JSON record, and open dispute accountability.",
      },
    ],
    ctaTitle: "Claim a track or artist profile",
    ctaBody: "Artists, labels, engineers, and archivists can file a human-authorship attestation in under two minutes.",
    ctaPrimary: "File attestation →",
    ctaSecondary: "Read the charter",
    colNum: "№",
    colSignatory: "Signatory · Work",
    colIsrc: "ISRC",
    colWitness: "Witness",
    colUpdated: "Updated",
    colStatus: "Status",
    notFoundTitle: "404 — Record not found",
    notFoundBody: "The requested Origin page or MusicBrainz record could not be located.",
    backHome: "Return to Origin register",
  },
  fr: {
    homeTitle: "Origin — Registre public de la musique d’origine humaine",
    homeDesc:
      "Registre public de vérification pour la musique créée par des humains, basé sur MusicBrainz, les codes ISRC et des audits transparents.",
    heroExamples: [
      { label: "Móra Lindqvist", href: "/artist/00000001-0284-4109-8000-000000000001" },
      { label: "SE-ABC-26-00041", href: "/search?q=SE-ABC-26-00041" },
      { label: "Radiohead", href: "/artist/a74b1b7f-71a5-4011-9441-d0b5e4122711" },
      { label: "Khruangbin", href: "/search?q=Khruangbin" },
    ],
    statsRecords: "Inscriptions au registre",
    statsVerified: "Artistes vérifiés",
    statsLegacy: "Patrimoine pré-2023",
    statsDisputed: "Entrées contestées",
    statsAudit: "Dernier audit",
    recentTitle: "Dépôts publics récents",
    recentSub: "Chaque attestation humaine, statut patrimonial pré-2023 et contestation est consigné publiquement.",
    viewFullRegister: "Voir le registre complet →",
    marksTitle: "Les trois sceaux Origin",
    marksSub: "Chaque sceau porte un numéro de série unique, un statut et une date de délivrance.",
    howTitle: "Comment fonctionne la vérification",
    howSteps: [
      {
        num: "01",
        title: "Ancrer sur un identifiant ouvert",
        body: "Recherchez par ISRC, MBID MusicBrainz, nom d’artiste ou lien d’écoute.",
      },
      {
        num: "02",
        title: "Prouver la création humaine ou l’antériorité",
        body: "Fournissez pistes studio ou crédits, ou bénéficiez de la présomption pré-2023.",
      },
      {
        num: "03",
        title: "Publier une décision vérifiable",
        body: "Obtenez un sceau Origin numéroté, un badge SVG et une fiche publique ouverte.",
      },
    ],
    ctaTitle: "Enregistrer un titre ou un profil d’artiste",
    ctaBody: "Artistes, labels et archivistes peuvent déposer une preuve d’origine humaine en deux minutes.",
    ctaPrimary: "Déposer une attestation →",
    ctaSecondary: "Lire la charte",
    colNum: "N°",
    colSignatory: "Signataire · Œuvre",
    colIsrc: "ISRC",
    colWitness: "Témoin",
    colUpdated: "Mis à jour",
    colStatus: "Statut",
    notFoundTitle: "404 — Page introuvable",
    notFoundBody: "La page ou l’identifiant MusicBrainz demandé est introuvable.",
    backHome: "Retour au registre Origin",
  },
} as const;

export function entityHref(entityType: string, mbid: string): string {
  if (entityType === "artist") return `/artist/${encodeURIComponent(mbid)}`;
  if (entityType === "release-group" || entityType === "release_group" || entityType === "release") {
    return `/release/${encodeURIComponent(mbid)}`;
  }
  return `/recording/${encodeURIComponent(mbid)}`;
}

function formatDateShort(raw?: string | null): string {
  if (!raw) return "—";
  const match = raw.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : raw.slice(0, 10);
}

function cachedLinksToResolved(rows: StreamingLinkRow[]): ResolvedStreamingLink[] {
  return rows
    .filter((r) => r.resolution_status === "ok" && Boolean(r.url))
    .map((r) => ({
      service: r.service as StreamingService,
      label: STREAMING_LABELS[r.service] ?? r.service,
      url: r.url as string,
      source:
        r.source === "claim" || r.source === "wikidata" || r.source === "api_search"
          ? r.source
          : "mb_url",
      confidence: r.confidence ?? 0.9,
    }));
}

function renderBadgeRowHtml(row: BadgeRow, locale: Locale): string {
  const c = COPY[locale];
  const href = entityHref(row.entity_type, row.mbid);
  return `<tr>
    <td class="num" data-label="${escapeHtml(c.colNum)}">${escapeHtml(row.registry_number ?? "—")}</td>
    <td data-label="${escapeHtml(c.colSignatory)}">
      <a href="${href}" style="font-weight:600;text-decoration:underline;text-underline-offset:3px">${escapeHtml(row.entity_name)}</a>
      ${row.work_title ? `<span class="dim"> — ${escapeHtml(row.work_title)}</span>` : ""}
    </td>
    <td class="mono" style="font-size:12.5px" data-label="${escapeHtml(c.colIsrc)}">${escapeHtml(row.isrc ? formatIsrc(row.isrc) : "—")}</td>
    <td data-label="${escapeHtml(c.colWitness)}">${escapeHtml(row.witness ?? "—")}</td>
    <td class="mono" style="font-size:12.5px" data-label="${escapeHtml(c.colUpdated)}">${escapeHtml(formatDateShort(row.updated_at))}</td>
    <td class="r" data-label="${escapeHtml(c.colStatus)}">${renderStatusPill(row.status, locale)}</td>
  </tr>`;
}

export function renderHomePage(params: {
  locale: Locale;
  stats: RegistryStats;
  recentFilings: BadgeRow[];
  legacyManifest?: LegacyCatalogManifest | null;
}): string {
  const { locale, stats, recentFilings, legacyManifest } = params;
  const c = COPY[locale];
  const r2Total = legacyManifest?.counts.totalWorks ?? 0;
  const formattedTotal = Intl.NumberFormat("en-US").format(stats.totalFilings + r2Total);
  const formattedLegacy = r2Total
    ? Intl.NumberFormat("en-US").format(stats.legacyCount + r2Total)
    : String(stats.legacyCount);
  const legacySub = r2Total
    ? "Pre-2023 MusicBrainz archive"
    : "pre-2023 cutoff";

  const hero = `<section class="hero">
    <div class="wrap">
      <div class="eyebrow">
        <span class="crest"></span>
        <span>§ 01 · A public register</span>
        <span class="dotsep">/</span>
        <span>Volume I · MusicBrainz + Pre-2023 Archive</span>
      </div>
      <h1>Look up<br />who made<br />the <span class="ink-blue">music</span>.</h1>
      <p class="lede">Origin is the public register of human-made music. Search any artist, ISRC, MusicBrainz UUID, or streaming URL — we’ll tell you who attested to it, when, and on whose witness.</p>
      ${renderSearchHero({ locale, examples: [...c.heroExamples] })}
      <div class="stats-wrap">
        <div class="stats">
          ${renderStatItem({ label: c.statsRecords, value: formattedTotal, sub: "Total indexed works", variant: "live" })}
          ${renderStatItem({ label: c.statsVerified, value: String(stats.verifiedCount), sub: "Signed attestations" })}
          ${renderStatItem({ label: c.statsLegacy, value: formattedLegacy, sub: legacySub })}
          ${renderStatItem({ label: c.statsDisputed, value: String(stats.disputedCount), sub: "Open review", variant: "disputed" })}
          ${renderStatItem({ label: c.statsAudit, value: stats.lastAuditDate, sub: stats.lastAuditor })}
        </div>
      </div>
    </div>
  </section>`;

  const filingsTable = `<section style="padding:48px 0 64px">
    <div class="wrap">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:20px">
        <div>
          <h2>${escapeHtml(c.recentTitle)}</h2>
          <p class="soft">${escapeHtml(c.recentSub)}</p>
        </div>
        <a class="btn ghost sm" href="/register">${escapeHtml(c.viewFullRegister)}</a>
      </div>
      <div class="table-scroll-region" tabindex="0" role="region" aria-label="Recent public filings">
        <table class="ledger-table responsive-stack">
          <thead>
            <tr>
              <th style="width:120px">${escapeHtml(c.colNum)}</th>
              <th>${escapeHtml(c.colSignatory)}</th>
              <th>${escapeHtml(c.colIsrc)}</th>
              <th>${escapeHtml(c.colWitness)}</th>
              <th>${escapeHtml(c.colUpdated)}</th>
              <th class="r">${escapeHtml(c.colStatus)}</th>
            </tr>
          </thead>
          <tbody>
            ${recentFilings.map((row) => renderBadgeRowHtml(row, locale)).join("")}
          </tbody>
        </table>
      </div>
    </div>
  </section>`;

  const marks = `<section style="padding:24px 0 64px">
    <div class="wrap">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:20px">
        <div>
          <h2>${escapeHtml(c.marksTitle)}</h2>
          <p class="soft">${escapeHtml(c.marksSub)}</p>
        </div>
        <a class="btn-link" href="/charter">${escapeHtml(c.ctaSecondary)}</a>
      </div>
      <div class="marks-grid">
        <article class="mark-col">
          ${renderOriginStampSvg({ kind: "registered", serial: "№ 000412", date: "2026·04·12", size: 120, locale, idPrefix: "home-reg" })}
          <h3>Verified Human</h3>
          <p class="soft">Direct session provenance, stems, or studio credits signed under Charter §4.2.2 and corroborated against MusicBrainz.</p>
        </article>
        <article class="mark-col">
          ${renderOriginStampSvg({ kind: "legacy", serial: "LGC-1997-01", date: "1997·05·21", size: 120, locale, idPrefix: "home-leg" })}
          <h3>Pre-2023 Legacy</h3>
          <p class="soft">Documented release date prior to 2023-01-01—established before contemporary generative audio synthesis existed.</p>
        </article>
        <article class="mark-col">
          ${renderOriginStampSvg({ kind: "disputed", serial: "DSP-00018", date: "2026·04·18", size: 120, locale, idPrefix: "home-dsp" })}
          <h3>Under Dispute</h3>
          <p class="soft">Challenged with counter-evidence of undisclosed generative synthesis or false credit attribution pending review.</p>
        </article>
      </div>
    </div>
  </section>`;

  const how = `<section class="how" style="padding:56px 0">
    <div class="wrap">
      <h2 style="margin-bottom:24px">${escapeHtml(c.howTitle)}</h2>
      <div class="how-steps-3">
        ${c.howSteps
          .map(
            (s) => `<article class="how-step">
              <div class="mono dim">${escapeHtml(s.num)}</div>
              <h3>${escapeHtml(s.title)}</h3>
              <p class="soft">${escapeHtml(s.body)}</p>
            </article>`,
          )
          .join("")}
      </div>
    </div>
  </section>`;

  const cta = `<section class="cta-band">
    <div class="wrap">
      <div class="grid">
        <div>
          <h2>${escapeHtml(c.ctaTitle)}</h2>
          <p style="color:rgba(250,250,246,0.78);margin-top:10px;max-width:48ch">${escapeHtml(c.ctaBody)}</p>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:flex-end">
          <a class="btn" href="/verify">${escapeHtml(c.ctaPrimary)}</a>
          <a class="btn ghost" href="/charter">${escapeHtml(c.ctaSecondary)}</a>
        </div>
      </div>
    </div>
  </section>`;

  return renderShell({
    title: c.homeTitle,
    description: c.homeDesc,
    path: "/",
    locale,
    body: hero + filingsTable + marks + how + cta,
  });
}

export function renderSearchPage(params: {
  locale: Locale;
  query: string;
  queryKind: string;
  results: UnifiedSearchHit[];
  badges: Map<string, BadgeRow>;
  directBadge?: BadgeRow | null;
  localMatches?: BadgeRow[];
  streamingLinks?: ResolvedStreamingLink[];
  errorMessage?: string;
}): string {
  const { locale, query, queryKind, results, badges, directBadge, localMatches, streamingLinks, errorMessage } = params;

  const sections: string[] = [
    `<section class="page-header"><div class="wrap"><div class="sx"><span>§ Search</span><span class="dotsep">/</span><span>MusicBrainz + Origin Register</span></div><h1>Look up any artist, track, or ISRC.</h1>${renderSearchHero({ locale, defaultValue: query, examples: [...COPY[locale].heroExamples] })}</div></section>`,
    `<section style="padding:36px 0 80px"><div class="wrap">`,
  ];

  if (errorMessage) {
    sections.push(`<div class="card" role="status" style="padding:16px 20px;margin-bottom:20px"><strong>Lookup notice:</strong> ${escapeHtml(errorMessage)}</div>`);
  }

  if (query) {
    sections.push(
      `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:20px"><div><h2>Results for “${escapeHtml(query)}”</h2><p class="soft">Detected query kind: <span class="mono">${escapeHtml(queryKind)}</span> · ${results.length} MusicBrainz match(es)</p></div><a class="btn ghost sm" href="/verify">Register a work →</a></div>`,
    );
  } else {
    sections.push(
      `<div style="margin-bottom:20px"><h2>Search MusicBrainz &amp; the Origin register</h2><p class="soft">Enter an artist, album, recording, 12-character ISRC, MusicBrainz UUID, or Spotify/Apple Music/Bandcamp URL above.</p></div>`,
    );
  }

  if (directBadge) {
    sections.push(`<div class="card bordered-ink" style="padding:20px 24px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
      <div>
        <div class="mono dim" style="font-size:11px;text-transform:uppercase">Direct Origin register match</div>
        <h3 style="margin-top:4px"><a href="${entityHref(directBadge.entity_type, directBadge.mbid)}">${escapeHtml(directBadge.entity_name)}</a></h3>
        <p class="soft">${escapeHtml(directBadge.work_title ?? "")} ${directBadge.isrc ? `· ISRC <span class="mono">${escapeHtml(formatIsrc(directBadge.isrc))}</span>` : ""}</p>
      </div>
      <div>${renderStatusPill(directBadge.status, locale)}</div>
    </div>`);
  }

  if (streamingLinks && streamingLinks.length > 0) {
    sections.push(`<div style="margin-bottom:24px">${renderStreamingLinksBar(streamingLinks)}</div>`);
  }

  if (results.length > 0) {
    sections.push(`<div class="table-scroll-region" tabindex="0">
      <table class="ledger-table responsive-stack">
        <thead>
          <tr>
            <th>Match</th>
            <th>Kind</th>
            <th>Artist / Detail</th>
            <th>Date</th>
            <th>Origin status</th>
            <th class="r">Action</th>
          </tr>
        </thead>
        <tbody>
          ${results
            .map((item) => {
              const badge = badges.get(item.mbid);
              const status: BadgeStatus = badge?.status ?? computeLegacyStatus(item.date);
              const href = entityHref(item.kind, item.mbid);
              return `<tr>
                <td data-label="Match"><a href="${href}" style="font-weight:600;text-decoration:underline">${escapeHtml(item.title)}</a><div class="mono dim" style="font-size:11.5px">${escapeHtml(item.mbid)}</div></td>
                <td data-label="Kind" class="mono">${escapeHtml(item.kind)}</td>
                <td data-label="Artist">${escapeHtml(item.artistCredit || item.disambiguation || item.country || "—")}</td>
                <td data-label="Date" class="mono">${escapeHtml(item.date || "—")}</td>
                <td data-label="Origin status">${renderStatusPill(status, locale)}</td>
                <td class="r" data-label="Action"><a class="btn-link" href="${href}">Inspect →</a></td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>`);
  } else if (localMatches && localMatches.length > 0) {
    sections.push(`<h3 style="margin-bottom:12px">Matching entries in local Origin register</h3>
    <div class="table-scroll-region" tabindex="0">
      <table class="ledger-table responsive-stack">
        <thead><tr><th>№</th><th>Signatory · Work</th><th>ISRC</th><th>Witness</th><th>Updated</th><th class="r">Status</th></tr></thead>
        <tbody>${localMatches.map((row) => renderBadgeRowHtml(row, locale)).join("")}</tbody>
      </table>
    </div>`);
  } else if (query) {
    sections.push(`<div class="card" style="padding:24px">
      <h3>No results matched “${escapeHtml(query)}”</h3>
      <p class="soft">Try searching by artist name, full 12-character ISRC (e.g. <code>SEABC2600041</code>), or MusicBrainz UUID.</p>
      <p style="margin-top:12px"><a class="btn sm" href="/register">Browse verified register</a></p>
    </div>`);
  }

  sections.push(`</div></section>`);

  return renderShell({
    title: query ? `Search: ${query} — Origin` : "Search — Origin",
    description: "Search human-made music verification status by ISRC, MBID, artist, release, or streaming link.",
    path: "/search",
    locale,
    body: sections.join(""),
  });
}

export function renderEntityPage(params: {
  locale: Locale;
  entityType: "artist" | "release-group" | "recording";
  mbid: string;
  artist?: MbArtistDetail | null;
  releaseGroup?: MbReleaseGroupDetail | null;
  recording?: MbRecordingDetail | null;
  badge: BadgeRow | null;
  events: VerificationEventRow[];
  disputes?: DisputeRow[];
  cachedLinks: StreamingLinkRow[];
}): string {
  const { locale, entityType, mbid, artist, releaseGroup, recording, badge, events, disputes = [], cachedLinks } = params;

  let title = badge?.entity_name || mbid;
  let subtitle = badge?.work_title || "";
  let lifeDate: string | null = badge?.release_date ?? null;
  let coverHtml = "";
  let subTableHtml = "";

  const mergedLinks = new Map<StreamingService, ResolvedStreamingLink>();
  for (const link of cachedLinksToResolved(cachedLinks)) {
    mergedLinks.set(link.service, link);
  }

  if (entityType === "artist" && artist) {
    title = artist.name;
    lifeDate = artist["life-span"]?.begin ?? lifeDate;
    subtitle = [artist.type, artist.country ?? badge?.country, lifeDate ? `active from ${lifeDate}` : undefined]
      .filter(Boolean)
      .join(" · ");
    for (const l of extractLinksFromRelations(artist.relations)) {
      if (!mergedLinks.has(l.service)) mergedLinks.set(l.service, l);
    }
    const rgs = (artist["release-groups"] ?? [])
      .slice()
      .sort((a, b) => (b["first-release-date"] ?? "").localeCompare(a["first-release-date"] ?? ""))
      .slice(0, 24);

    if (rgs.length > 0) {
      subTableHtml = `<section style="padding:16px 0 40px">
        <div class="wrap">
          <h2 style="margin-bottom:14px">Release catalog (${rgs.length})</h2>
          <div class="table-scroll-region" tabindex="0">
            <table class="ledger-table responsive-stack">
              <thead><tr><th>Title</th><th>Format</th><th>Released</th><th class="r">Origin status</th></tr></thead>
              <tbody>
                ${rgs
                  .map((rg) => {
                    const effectiveStatus =
                      badge?.status === "verified" || badge?.status === "disputed"
                        ? badge.status
                        : computeLegacyStatus(rg["first-release-date"]);
                    return `<tr>
                      <td data-label="Title"><a href="/release/${encodeURIComponent(rg.id)}" style="font-weight:600;text-decoration:underline">${escapeHtml(rg.title)}</a></td>
                      <td class="mono" data-label="Format">${escapeHtml(rg["primary-type"] ?? "Release")}</td>
                      <td class="mono" data-label="Released">${escapeHtml(rg["first-release-date"] ?? "—")}</td>
                      <td class="r" data-label="Status">${renderStatusPill(effectiveStatus, locale)}</td>
                    </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </section>`;
    }
  } else if (entityType === "release-group" && releaseGroup) {
    title = releaseGroup.title;
    const artistCredit = releaseGroup["artist-credit"]?.map((c) => c.name || c.artist?.name).filter(Boolean).join(", ");
    lifeDate = releaseGroup["first-release-date"] ?? lifeDate;
    subtitle = [artistCredit || badge?.entity_name, releaseGroup["primary-type"], lifeDate].filter(Boolean).join(" · ");
    for (const l of extractLinksFromRelations(releaseGroup.relations)) {
      if (!mergedLinks.has(l.service)) mergedLinks.set(l.service, l);
    }
    coverHtml = `<div class="cover-frame"><img src="${escapeHtml(coverArtUrl(releaseGroup.id))}" alt="${escapeHtml(releaseGroup.title)} cover art" width="220" height="220" loading="lazy" onerror="this.style.display='none'" /></div>`;
    const releases = releaseGroup.releases ?? [];
    if (releases.length > 0) {
      subTableHtml = `<section style="padding:16px 0 40px">
        <div class="wrap">
          <h2 style="margin-bottom:14px">Release editions (${releases.length})</h2>
          <ul class="clean-list">
            ${releases
              .slice(0, 12)
              .map((r) => `<li><strong>${escapeHtml(r.title)}</strong> <span class="mono dim">${escapeHtml([r.date, r.country, r.status].filter(Boolean).join(" · "))}</span></li>`)
              .join("")}
          </ul>
        </div>
      </section>`;
    }
  } else if (entityType === "recording" && recording) {
    title = recording.title;
    const artistCredit = recording["artist-credit"]?.map((c) => c.name || c.artist?.name).filter(Boolean).join(", ");
    lifeDate = recording["first-release-date"] ?? recording.releases?.[0]?.date ?? lifeDate;
    const firstIsrc = recording.isrcs?.[0] ?? badge?.isrc ?? undefined;
    subtitle = [artistCredit || badge?.entity_name, formatDurationMs(recording.length), firstIsrc ? formatIsrc(firstIsrc) : undefined]
      .filter(Boolean)
      .join(" · ");
    for (const l of extractLinksFromRelations(recording.relations)) {
      if (!mergedLinks.has(l.service)) mergedLinks.set(l.service, l);
    }
  }

  const effectiveStatus: BadgeStatus = badge?.status ?? computeLegacyStatus(lifeDate);
  const stampKind = badgeStatusToStampKind(effectiveStatus);
  const serial = badge?.registry_number ?? (effectiveStatus === "legacy" ? `LGC-${mbid.slice(0, 8).toUpperCase()}` : "UNREGISTERED");
  const stampDate = formatDateShort(badge?.updated_at ?? lifeDate ?? "2026-04-20");

  const claimHref = `/verify?mbid=${encodeURIComponent(mbid)}&type=${encodeURIComponent(entityType)}&name=${encodeURIComponent(title)}`;
  const disputeHref = `/disputes?mbid=${encodeURIComponent(mbid)}&name=${encodeURIComponent(title)}`;

  const entityDisputes = disputes.filter((d) => d.entity_mbid === mbid);

  const body = `
    <section style="padding:48px 0 36px">
      <div class="wrap">
        <div class="sx">
          <a href="/register">§ Register</a>
          <span class="dotsep">/</span>
          <span class="mono">${escapeHtml(entityType)}</span>
          <span class="dotsep">/</span>
          <span class="mono">${escapeHtml(mbid)}</span>
        </div>

        <div style="display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap;margin-top:16px">
          ${coverHtml}
          <div style="flex:1;min-width:260px">
            <h1>${escapeHtml(title)}</h1>
            <p class="lede">${escapeHtml(subtitle || "MusicBrainz canonical entity")}</p>
          </div>
          <div style="display:flex;flex-direction:column;align-items:center">
            ${renderOriginStampSvg({ kind: stampKind, serial, date: stampDate, size: 156, locale, idPrefix: `ent-${mbid.slice(0, 6)}` })}
          </div>
        </div>

        <div class="card bordered-ink" style="padding:24px;margin-top:24px">
          <div class="kv-grid">
            ${renderKeyValue("Status", renderStatusPill(effectiveStatus, locale), false, true)}
            ${renderKeyValue("MusicBrainz MBID", escapeHtml(mbid), true)}
            ${renderKeyValue("Registry Number", escapeHtml(serial), true)}
            ${renderKeyValue("Witness / Source", escapeHtml(badge?.witness ?? badge?.source ?? "MusicBrainz"))}
            ${badge?.isrc ? renderKeyValue("ISRC", escapeHtml(formatIsrc(badge.isrc)), true) : ""}
            ${lifeDate ? renderKeyValue("Documented date", escapeHtml(lifeDate), true) : ""}
          </div>

          ${
            badge?.attestation_text
              ? `<blockquote style="margin:16px 0 0;padding:14px 18px;background:var(--paper-2);border-left:3px solid var(--stamp-blue);font-size:14.5px">
                  <div class="mono dim" style="font-size:11px;text-transform:uppercase;margin-bottom:4px">Signed Charter §4.2.2 Attestation</div>
                  “${escapeHtml(badge.attestation_text)}”
                </blockquote>`
              : ""
          }

          ${
            entityDisputes.length > 0
              ? `<div style="margin-top:16px;padding:14px 18px;background:var(--stamp-red-tint);border:1px solid var(--stamp-red)">
                  <div class="mono" style="font-size:11px;text-transform:uppercase;color:var(--stamp-red);font-weight:600;margin-bottom:4px">Open Public Dispute</div>
                  ${entityDisputes.map((d) => `<p style="margin:4px 0"><strong>${escapeHtml(d.reporter_name ?? "Auditor")}:</strong> ${escapeHtml(d.reason)}</p>`).join("")}
                </div>`
              : ""
          }

          <div style="margin-top:18px">
            <div class="mono dim" style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px">Streaming &amp; reference links</div>
            ${renderStreamingLinksBar(Array.from(mergedLinks.values()))}
          </div>

          <div style="display:flex;gap:12px;margin-top:18px;flex-wrap:wrap">
            <a class="btn sm" href="${claimHref}">File attestation →</a>
            <a class="btn ghost sm" href="${disputeHref}">Contest / dispute</a>
            <a class="btn-link" href="/api/v1/works/${encodeURIComponent(mbid)}" target="_blank" rel="noopener noreferrer">JSON record ↗</a>
          </div>
        </div>
      </div>
    </section>
    ${subTableHtml}
    ${
      events.length > 0
        ? `<section style="padding:16px 0 72px">
            <div class="wrap">
              <h2 style="margin-bottom:14px">Verification Audit Trail (${events.length})</h2>
              <div class="table-scroll-region" tabindex="0">
                <table class="ledger-table responsive-stack">
                  <thead><tr><th>Timestamp</th><th>Actor</th><th>Reason</th><th class="r">Status</th></tr></thead>
                  <tbody>
                    ${events
                      .map(
                        (ev) => `<tr>
                          <td class="mono" style="font-size:12.5px" data-label="Timestamp">${escapeHtml(ev.occurred_at.slice(0, 19).replace("T", " "))} UTC</td>
                          <td class="mono" data-label="Actor">${escapeHtml(ev.actor)}</td>
                          <td data-label="Reason">${escapeHtml(ev.reason ?? "—")}</td>
                          <td class="r" data-label="Status">${renderStatusPill((ev.new_status as AnyStatus) || "unverified", locale)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </section>`
        : ""
    }
  `;

  return renderShell({
    title: `${title} — Origin`,
    description: `Origin human-music verification status for ${title}.`,
    path: entityHref(entityType, mbid),
    locale,
    body,
  });
}

export function renderRegisterPage(params: {
  locale: Locale;
  stats: RegistryStats;
  filings: BadgeRow[];
  statusFilter: string;
  queryFilter: string;
  legacyManifest?: LegacyCatalogManifest | null;
}): string {
  const { locale, stats, filings, statusFilter, queryFilter, legacyManifest } = params;
  const c = COPY[locale];
  const r2Total = legacyManifest?.counts.totalWorks ?? 0;
  const totalAll = Intl.NumberFormat("en-US").format(stats.totalFilings + r2Total);
  const legacyAll = Intl.NumberFormat("en-US").format(stats.legacyCount + r2Total);
  const statuses = [
    { key: "all", label: `All (${stats.totalFilings})` },
    { key: "verified", label: `Registered (${stats.verifiedCount})` },
    { key: "legacy", label: `Legacy (${legacyAll})` },
    { key: "disputed", label: `Disputed (${stats.disputedCount})` },
  ];

  const filterHref = (nextStatus: string) => {
    const sp = new URLSearchParams();
    if (nextStatus !== "all") sp.set("status", nextStatus);
    if (queryFilter) sp.set("q", queryFilter);
    const qs = sp.toString();
    return qs ? `/register?${qs}` : "/register";
  };

  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx">
          <span>§ The Register</span>
          <span class="dotsep">/</span>
          <span>Public Ledger</span>
          <span class="dotsep">/</span>
          <span>${totalAll} total records · ${stats.totalFilings} active filings</span>
        </div>
        <h1>The public register.</h1>
        <p class="lede" style="margin-bottom:24px">Every verified artist, pre-2023 legacy filing, and open dispute in Origin’s public ledger. Exportable in full as CSV or JSON under CC0.</p>
        <div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center">
          <div class="filter-tabs" role="navigation" aria-label="Filter register by status">
            ${statuses
              .map(
                (t) => `<a href="${filterHref(t.key)}" class="filter-tab ${(statusFilter || "all") === t.key ? "active" : ""}">${escapeHtml(t.label)}</a>`,
              )
              .join("")}
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn ghost sm" href="/api/v1/export.csv${statusFilter && statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : ""}">Export CSV ↓</a>
            <a class="btn ghost sm" href="/api/v1/register">JSON Feed ↗</a>
            <a class="btn sm" href="/verify">File attestation →</a>
          </div>
        </div>
      </div>
    </section>

    <section style="padding:36px 0 80px">
      <div class="wrap" style="display:flex;flex-direction:column;gap:24px">
        <form action="/register" method="get" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          ${statusFilter !== "all" ? `<input type="hidden" name="status" value="${escapeHtml(statusFilter)}" />` : ""}
          <input id="register-q" name="q" type="search" value="${escapeHtml(queryFilter)}" placeholder="Filter by artist, work, ISRC, or MBID…" aria-label="Filter register" class="field" style="max-width:420px" />
          <button type="submit" class="btn sm">Filter</button>
          ${queryFilter ? `<a href="${filterHref(statusFilter)}" class="btn-link">Clear filter</a>` : ""}
        </form>

        <div class="table-scroll-region" tabindex="0" role="region" aria-label="Full Origin register ledger">
          <table class="ledger-table responsive-stack">
            <thead>
              <tr>
                <th style="width:120px">${escapeHtml(c.colNum)}</th>
                <th>${escapeHtml(c.colSignatory)}</th>
                <th>${escapeHtml(c.colIsrc)}</th>
                <th>${escapeHtml(c.colWitness)}</th>
                <th>${escapeHtml(c.colUpdated)}</th>
                <th class="r">${escapeHtml(c.colStatus)}</th>
              </tr>
            </thead>
            <tbody>
              ${
                filings.length > 0
                  ? filings.map((row) => renderBadgeRowHtml(row, locale)).join("")
                  : `<tr><td colspan="6" style="padding:28px;text-align:center">No filings match the current filter.</td></tr>`
              }
            </tbody>
          </table>
          <div class="ledger-foot">
            <span>Showing ${filings.length} filings</span>
            <a href="/search" style="color:var(--ink)">Search full MusicBrainz catalog →</a>
          </div>
        </div>
      </div>
    </section>
  `;

  return renderShell({
    title: "The Public Register — Origin",
    description: "Browse verified human-made music filings, pre-2023 legacy records, and disputes.",
    path: "/register",
    locale,
    body,
  });
}

export function renderVerifyPage(params: {
  locale: Locale;
  prefillMbid?: string;
  prefillName?: string;
}): string {
  const { locale, prefillMbid = "", prefillName = "" } = params;

  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx"><span>§ File Attestation</span><span class="dotsep">/</span><span>Charter §4.2.2</span></div>
        <h1>Verify human origin.</h1>
        <p class="lede">Sign a public attestation anchored to a canonical MusicBrainz artist UUID. Approved filings receive a numbered Origin Stamp immediately.</p>
      </div>
    </section>

    <section style="padding:40px 0 80px">
      <div class="wrap split-panel">
        <section class="card bordered-ink" style="padding:28px">
          <h2>1. Look up MusicBrainz Artist</h2>
          <p class="soft" style="margin-bottom:12px">Search by artist or ISRC to fill the canonical MusicBrainz UUID below.</p>
          <div style="display:flex;gap:8px;margin-bottom:14px">
            <input id="mb-lookup-input" type="search" placeholder="e.g. Radiohead, Khruangbin, Móra Lindqvist" aria-label="Search MusicBrainz artist" class="field" style="flex:1" />
            <button id="mb-lookup-btn" type="button" class="btn ghost sm">Search MB</button>
          </div>
          <div id="mb-lookup-results" class="soft" style="font-size:13.5px;margin-bottom:24px">Enter a query above to pick an artist MBID.</div>

          <hr style="border:none;border-top:1px solid var(--line);margin:20px 0" />

          <h2>2. Sign Charter §4.2.2 Attestation</h2>
          <form id="verify-claim-form" class="origin-form" novalidate style="margin-top:16px">
            <div class="form-field">
              <label for="claim-mbid">MusicBrainz Artist UUID (MBID) *</label>
              <span class="hint">36-character UUID from MusicBrainz</span>
              <input id="claim-mbid" name="artistMbid" required pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" value="${escapeHtml(prefillMbid)}" placeholder="a74b1b7f-71a5-4011-9441-d0b5e4122711" />
            </div>
            <div class="form-field">
              <label for="claim-artist-name">Artist / Signatory Name *</label>
              <input id="claim-artist-name" name="artistName" required value="${escapeHtml(prefillName)}" placeholder="Nordmark Quartet" />
            </div>
            <div class="form-field">
              <label for="claim-work-title">Track or Release Title (optional)</label>
              <input id="claim-work-title" name="workTitle" placeholder="Midnight Loom" />
            </div>
            <div class="form-field">
              <label for="claim-isrc">ISRC (optional)</label>
              <input id="claim-isrc" name="isrc" placeholder="SE-ABC-26-00041" />
            </div>
            <div class="form-field">
              <label for="claim-signatory-name">Legal Signatory Name *</label>
              <input id="claim-signatory-name" name="signatoryName" required placeholder="Full legal name" />
            </div>
            <div class="form-field">
              <label for="claim-signatory-email">Contact Email *</label>
              <span class="hint">Private audit contact; never published on the open ledger</span>
              <input id="claim-signatory-email" name="signatoryEmail" type="email" required placeholder="studio@example.org" />
            </div>
            <div class="form-field">
              <label for="claim-witness">Co-signing Witness / Studio / Union</label>
              <input id="claim-witness" name="witnessName" value="Self" placeholder="Atlantis Studio / IFPI / Self" />
            </div>
            <div class="form-field">
              <label for="claim-proof">Supporting Evidence URL (optional)</label>
              <input id="claim-proof" name="proofUrl" type="url" placeholder="https://bandcamp.com/…" />
            </div>
            <div class="form-field">
              <label for="claim-attestation">Human-Origin Attestation Text *</label>
              <span class="hint">Describe session musicians, studio recording, or master stems (min. 20 chars)</span>
              <textarea id="claim-attestation" name="attestationText" required minlength="20" rows="4" placeholder="I attest under Charter §4.2.2 that this recording was composed and performed by human musicians without generative AI synthesis…"></textarea>
            </div>
            <div id="claim-form-status" aria-live="polite" style="margin:4px 0"></div>
            <button type="submit" class="btn">Sign &amp; issue Origin Stamp →</button>
          </form>
        </section>

        <aside class="card bordered-ink receipt-aside" style="padding:28px;text-align:center">
          <h2>Origin Stamp Receipt</h2>
          <p class="soft">Submitting writes an immutable entry and mints your serial number.</p>
          <div style="margin:24px 0;display:flex;justify-content:center">
            ${renderOriginStampSvg({ kind: "registered", serial: "№ PENDING", date: "2026·12·18", size: 170, locale, idPrefix: "verify-prev" })}
          </div>
          <div id="claim-receipt-meta" class="soft">Fill out and submit the attestation form to receive your serial.</div>
        </aside>
      </div>
    </section>

    <script>
      (function() {
        var inp = document.getElementById('mb-lookup-input');
        var btn = document.getElementById('mb-lookup-btn');
        var out = document.getElementById('mb-lookup-results');
        var form = document.getElementById('verify-claim-form');
        var statusEl = document.getElementById('claim-form-status');
        var receiptMeta = document.getElementById('claim-receipt-meta');

        if (btn && inp) {
          btn.addEventListener('click', function() {
            var q = inp.value.trim();
            if (!q) return;
            out.textContent = 'Searching MusicBrainz…';
            fetch('/api/v1/search?q=' + encodeURIComponent(q))
              .then(function(r) { return r.json(); })
              .then(function(data) {
                var items = (data && data.results) || [];
                if (!items.length) { out.textContent = 'No matches found.'; return; }
                out.innerHTML = '';
                items.slice(0, 6).forEach(function(item) {
                  var b = document.createElement('button');
                  b.type = 'button';
                  b.className = 'btn ghost sm';
                  b.style.display = 'block';
                  b.style.width = '100%';
                  b.style.textAlign = 'left';
                  b.style.marginBottom = '6px';
                  b.textContent = '[' + item.kind + '] ' + item.title + (item.artistCredit ? ' — ' + item.artistCredit : '') + ' (' + item.mbid.slice(0, 8) + '…)';
                  b.addEventListener('click', function() {
                    document.getElementById('claim-mbid').value = item.artistMbid || item.mbid;
                    document.getElementById('claim-artist-name').value = item.artistCredit || item.title;
                    if (item.kind !== 'artist') {
                      document.getElementById('claim-work-title').value = item.title;
                    }
                    statusEl.textContent = 'Autofilled ' + (item.artistCredit || item.title);
                  });
                  out.appendChild(b);
                });
              })
              .catch(function() { out.textContent = 'Search unavailable; enter UUID manually.'; });
          });
        }

        if (form) {
          form.addEventListener('submit', function(e) {
            e.preventDefault();
            var invalid = form.querySelectorAll(':invalid');
            form.querySelectorAll('[aria-invalid]').forEach(function(el) { el.removeAttribute('aria-invalid'); });
            if (invalid.length > 0) {
              invalid.forEach(function(el) { el.setAttribute('aria-invalid', 'true'); });
              invalid[0].focus();
              statusEl.innerHTML = '<strong style="color:var(--stamp-red)">Please complete all required fields accurately.</strong>';
              return;
            }
            statusEl.textContent = 'Recording signed attestation to the public ledger…';
            fetch('/api/v1/claims', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                artistMbid: document.getElementById('claim-mbid').value.trim(),
                artistName: document.getElementById('claim-artist-name').value.trim(),
                workTitle: document.getElementById('claim-work-title').value.trim() || undefined,
                isrc: document.getElementById('claim-isrc').value.trim() || undefined,
                signatoryName: document.getElementById('claim-signatory-name').value.trim(),
                signatoryEmail: document.getElementById('claim-signatory-email').value.trim(),
                witnessName: document.getElementById('claim-witness').value.trim() || 'Self',
                proofUrl: document.getElementById('claim-proof').value.trim() || undefined,
                attestationText: document.getElementById('claim-attestation').value.trim()
              })
            })
            .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, body: j }; }); })
            .then(function(res) {
              if (!res.ok) {
                statusEl.innerHTML = '<strong style="color:var(--stamp-red)">' + (res.body.error || 'Submission rejected') + '</strong>';
                return;
              }
              var num = (res.body.badge && res.body.badge.registry_number) || 'ISSUED';
              var mbid = (res.body.badge && res.body.badge.mbid) || document.getElementById('claim-mbid').value.trim();
              statusEl.innerHTML = '<strong style="color:var(--stamp-blue)">Issued! Registry № ' + num + '</strong>';
              receiptMeta.innerHTML = '<p><strong>Registry №:</strong> <span class="mono">' + num + '</span></p><p style="margin-top:12px"><a class="btn sm" href="/artist/' + encodeURIComponent(mbid) + '">Open public dossier →</a></p>';
            })
            .catch(function() {
              statusEl.innerHTML = '<strong style="color:var(--stamp-red)">Network error submitting attestation.</strong>';
            });
          });
        }
      })();
    </script>
  `;

  return renderShell({
    title: "Verify & Register — Origin",
    description: "Submit a Charter §4.2.2 human-made music attestation anchored to MusicBrainz.",
    path: "/verify",
    locale,
    body,
  });
}

export function renderDisputesPage(params: {
  locale: Locale;
  disputes: DisputeRow[];
  prefillMbid?: string;
  prefillName?: string;
}): string {
  const { locale, disputes, prefillMbid = "", prefillName = "" } = params;

  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx"><span>§ Disputes</span><span class="dotsep">/</span><span>Open Counter-Claims</span></div>
        <h1>Disputed entries.</h1>
        <p class="lede">When an auditor or rights-holder contests an entry, Origin flags the record publicly and preserves the complete rationale in the audit trail.</p>
      </div>
    </section>

    <section style="padding:40px 0 80px">
      <div class="wrap split-panel">
        <div style="display:flex;flex-direction:column;gap:16px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px">
            <h2>Open Cases (${disputes.length})</h2>
            ${renderOriginStampSvg({ kind: "disputed", size: 84, locale, idPrefix: "disp-hd" })}
          </div>
          ${disputes
            .map(
              (d) => `<article class="card bordered-ink" style="padding:22px 24px;display:flex;flex-direction:column;gap:10px">
                <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap">
                  <a href="${entityHref(d.entity_type, d.entity_mbid)}" style="font-size:18px;font-weight:700;text-decoration:underline">${escapeHtml(d.entity_name)}</a>
                  ${renderStatusPill("disputed", locale)}
                </div>
                <p class="soft" style="font-size:14.5px;line-height:1.5">${escapeHtml(d.reason)}</p>
                <div class="mono dim" style="font-size:11.5px;display:flex;gap:14px;flex-wrap:wrap">
                  <span>MBID ${escapeHtml(d.entity_mbid)}</span>
                  <span>Filed by ${escapeHtml(d.reporter_name ?? "Auditor")}</span>
                  <span>${escapeHtml(formatDateShort(d.created_at))}</span>
                  ${
                    d.evidence_url
                      ? `<a href="${escapeHtml(d.evidence_url)}" target="_blank" rel="noopener noreferrer" class="btn-link">Evidence ↗</a>`
                      : ""
                  }
                </div>
              </article>`,
            )
            .join("")}
        </div>

        <section class="card bordered-ink" style="padding:24px">
          <h2>File a counter-claim</h2>
          <form id="dispute-form" class="origin-form" novalidate style="margin-top:14px">
            <div class="form-field">
              <label for="dispute-mbid">MusicBrainz UUID *</label>
              <input id="dispute-mbid" name="entityMbid" required pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" value="${escapeHtml(prefillMbid)}" placeholder="00000001-0284-4109-8000-000000000001" />
            </div>
            <div class="form-field">
              <label for="dispute-name">Work or Artist Name *</label>
              <input id="dispute-name" name="entityName" required value="${escapeHtml(prefillName)}" placeholder="Contested work title" />
            </div>
            <div class="form-field">
              <label for="dispute-reporter">Reporter / Organisation</label>
              <input id="dispute-reporter" name="reporterName" placeholder="Auditor name or collective" />
            </div>
            <div class="form-field">
              <label for="dispute-evidence">Evidence URL (optional)</label>
              <input id="dispute-evidence" name="evidenceUrl" type="url" placeholder="https://…" />
            </div>
            <div class="form-field">
              <label for="dispute-reason">Dispute Rationale *</label>
              <span class="hint">Minimum 12 characters describing counter-evidence</span>
              <textarea id="dispute-reason" name="reason" required minlength="12" rows="4" placeholder="Detail evidence of synthetic generation or misattributed credits…"></textarea>
            </div>
            <div id="dispute-status" aria-live="polite" style="margin:4px 0"></div>
            <button type="submit" class="btn">Record dispute</button>
          </form>
        </section>
      </div>
    </section>

    <script>
      (function() {
        var form = document.getElementById('dispute-form');
        var statusEl = document.getElementById('dispute-status');
        if (!form) return;
        form.addEventListener('submit', function(e) {
          e.preventDefault();
          var invalid = form.querySelectorAll(':invalid');
          form.querySelectorAll('[aria-invalid]').forEach(function(el) { el.removeAttribute('aria-invalid'); });
          if (invalid.length > 0) {
            invalid.forEach(function(el) { el.setAttribute('aria-invalid', 'true'); });
            invalid[0].focus();
            statusEl.innerHTML = '<strong style="color:var(--stamp-red)">Please provide a valid MBID, name, and rationale (12+ chars).</strong>';
            return;
          }
          statusEl.textContent = 'Submitting dispute…';
          fetch('/api/v1/disputes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              entityMbid: document.getElementById('dispute-mbid').value.trim(),
              entityType: 'artist',
              entityName: document.getElementById('dispute-name').value.trim(),
              reporterName: document.getElementById('dispute-reporter').value.trim() || undefined,
              evidenceUrl: document.getElementById('dispute-evidence').value.trim() || undefined,
              reason: document.getElementById('dispute-reason').value.trim()
            })
          })
          .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, body: j }; }); })
          .then(function(res) {
            if (!res.ok) {
              statusEl.innerHTML = '<strong style="color:var(--stamp-red)">' + (res.body.error || 'Unable to file dispute') + '</strong>';
              return;
            }
            statusEl.innerHTML = '<strong style="color:var(--stamp-red)">Dispute recorded. Reloading…</strong>';
            setTimeout(function() { window.location.reload(); }, 900);
          })
          .catch(function() {
            statusEl.innerHTML = '<strong style="color:var(--stamp-red)">Network error filing dispute.</strong>';
          });
        });
      })();
    </script>
  `;

  return renderShell({
    title: "Disputes — Origin",
    description: "Inspect open challenges and file a public dispute against any Origin verification record.",
    path: "/disputes",
    locale,
    body,
  });
}

export function renderAuditsPage(params: {
  locale: Locale;
  audits: AuditRow[];
  featured: { audit: AuditRow; tracks: AuditTrackRow[] } | null;
}): string {
  const { locale, featured } = params;
  const audit = featured?.audit;
  const tracks = featured?.tracks ?? [];
  const pct = audit ? Math.round((audit.unverified_tracks / audit.total_tracks) * 100) : 37;

  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx"><span>§ Audits</span><span class="dotsep">/</span><span>Quarterly Streaming Checks</span></div>
        <h1>Public catalog audits.</h1>
        <p class="lede">Each quarter, Origin audits a high-traffic streaming playlist against human-origin filings and MusicBrainz release dates.</p>
      </div>
    </section>

    <section style="padding:40px 0 80px">
      <div class="wrap" style="display:flex;flex-direction:column;gap:36px">
        ${
          audit
            ? `<div class="audit-card">
                <div class="audit-head">
                  <div>
                    <div class="label-top">${escapeHtml(audit.quarter)} · published ${escapeHtml(audit.published_at)} · audit № ${escapeHtml(audit.audit_number)}</div>
                    <h3>${escapeHtml(audit.platform)} · <i>“${escapeHtml(audit.playlist_name)}”</i>.<br />${audit.total_tracks} tracks. ${audit.hours_analysed} hrs analysed.</h3>
                  </div>
                  <div class="stat">
                    <div class="big">${pct}%</div>
                    <div class="meta">${audit.unverified_tracks} of ${audit.total_tracks} tracks<br />have no human signatory</div>
                  </div>
                </div>

                <div class="audit-rows" style="overflow-x:auto">
                  <table class="ledger-table">
                    <tbody>
                      ${tracks
                        .map(
                          (t) => `<tr>
                            <td class="num" style="width:64px">${String(t.position).padStart(2, "0")}</td>
                            <td class="title">${
                              t.mbid ? `<a href="/artist/${encodeURIComponent(t.mbid)}" class="btn-link">${escapeHtml(t.title)}</a>` : escapeHtml(t.title)
                            }<div class="a">${escapeHtml(t.artist_credit)}${t.year ? ` · ${t.year}` : ""}</div></td>
                            <td>${renderStatusPill(t.status === "verified" ? "verified" : "unverified", locale)}</td>
                            <td class="r num">${escapeHtml(t.plays_label ?? "—")}</td>
                            <td class="r num">${escapeHtml(t.duration_label ?? "—")}</td>
                          </tr>`,
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>

                <div class="ledger-foot">
                  <span>${escapeHtml(audit.summary)}</span>
                  <span>Methodology: Origin Charter § 5.1</span>
                </div>
              </div>`
            : `<div class="card" style="padding:24px"><p class="soft">No audits archived yet.</p></div>`
        }

        <section class="card bordered-ink" style="padding:24px">
          <h2>Interactive batch provenance checker</h2>
          <p class="soft" style="margin:6px 0 12px">Paste ISRCs or MusicBrainz UUIDs (one per line) to query <code>/api/v1/works/:id</code> in parallel.</p>
          <textarea id="batch-isrc-input" rows="4" class="field" style="width:100%;font-family:var(--mono)" placeholder="SE-ABC-26-00041&#10;00000001-0284-4109-8000-000000000001"></textarea>
          <button id="batch-check-btn" type="button" class="btn sm" style="margin-top:10px">Check batch</button>
          <div id="batch-check-output" style="margin-top:16px"></div>
        </section>
      </div>
    </section>

    <script>
      (function() {
        var btn = document.getElementById('batch-check-btn');
        var inp = document.getElementById('batch-isrc-input');
        var out = document.getElementById('batch-check-output');
        if (!btn || !inp || !out) return;
        btn.addEventListener('click', function() {
          var lines = inp.value.split(/\\r?\\n/).map(function(s) { return s.trim(); }).filter(Boolean).slice(0, 20);
          if (!lines.length) { out.textContent = 'Enter at least one ISRC or MBID.'; return; }
          out.textContent = 'Checking ' + lines.length + ' identifier(s)…';
          Promise.all(lines.map(function(id) {
            return fetch('/api/v1/works/' + encodeURIComponent(id))
              .then(function(r) { return r.json().then(function(j) { return { id: id, ok: r.ok, body: j }; }); })
              .catch(function() { return { id: id, ok: false, body: { error: 'Network error' } }; });
          })).then(function(rows) {
            var ul = document.createElement('ul');
            ul.className = 'clean-list';
            rows.forEach(function(r) {
              var li = document.createElement('li');
              li.textContent = r.id + ' → ' + (r.ok ? (r.body.status + ' — ' + r.body.signatory + (r.body.work ? ' / ' + r.body.work : '')) : 'unverified / not in register');
              ul.appendChild(li);
            });
            out.innerHTML = '';
            out.appendChild(ul);
          });
        });
      })();
    </script>
  `;

  return renderShell({
    title: "Catalog Audits — Origin",
    description: "Independent provenance audits of streaming playlists and interactive ISRC batch checker.",
    path: "/audits",
    locale,
    body,
  });
}

export function renderHowPage(locale: Locale): string {
  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx"><span>§ Methodology</span><span class="dotsep">/</span><span>Four Public Tiers</span></div>
        <h1>How verification works.</h1>
        <p class="lede">Origin classifies music by verifiable studio and archival provenance rather than black-box audio AI detectors.</p>
      </div>
    </section>
    <section style="padding:40px 0 80px">
      <div class="wrap tier-grid">
        <article class="card bordered-ink" style="padding:24px"><h3>Tier 1 — Registered (Human)</h3><p class="soft">Issued when an artist, producer, label, or archivist signs Charter §4.2.2 with session proof anchored to MusicBrainz or ISRC.</p></article>
        <article class="card bordered-ink" style="padding:24px"><h3>Tier 2 — Pre-2023 Legacy</h3><p class="soft">Automatically inferred for works with documented release history prior to <strong>2023-01-01</strong>, predating consumer generative music models.</p></article>
        <article class="card bordered-ink" style="padding:24px"><h3>Tier 3 — No Human Signatory</h3><p class="soft">Neutral state for recent releases lacking an Origin attestation. Never claims synthetic authorship—only absence of a signed filing.</p></article>
        <article class="card bordered-ink" style="padding:24px"><h3>Tier 4 — Under Dispute</h3><p class="soft">Triggered when counter-evidence of undisclosed generative synthesis or false credit attribution is logged publicly pending review.</p></article>
      </div>
    </section>
  `;

  return renderShell({
    title: "How Verification Works — Origin",
    description: "Origin verification methodology and the four public classification tiers.",
    path: "/how",
    locale,
    body,
  });
}

export function renderCharterPage(locale: Locale): string {
  const stamps = [
    { kind: "registered" as const, serial: "№ CHARTER", label: "Registered Seal", id: "ch-reg" },
    { kind: "legacy" as const, serial: "LGC-PRE23", label: "Legacy Seal", id: "ch-leg" },
    { kind: "disputed" as const, serial: "DSP-NOTICE", label: "Disputed Seal", id: "ch-dsp" },
  ];

  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx"><span>§ Public Charter</span><span class="dotsep">/</span><span>CC0 1.0 Universal</span></div>
        <h1>The Origin Public Charter.</h1>
        <p class="lede">Open identifiers, non-capture, and verifiable human music attribution.</p>
      </div>
    </section>
    <section style="padding:40px 0 80px">
      <div class="wrap">
        <div class="card bordered-ink" style="padding:28px;margin-bottom:32px">
          <ol style="padding-left:20px;display:grid;gap:12px">
            <li><strong>Zero proprietary lock-in.</strong> Origin indexes canonical MusicBrainz UUIDs and ISO 3901 ISRC codes.</li>
            <li><strong>Provenance over black-box guessing.</strong> Acoustic classifiers misclassify organic recordings; Origin preserves signed studio evidence.</li>
            <li><strong>Right of reply and open disputes.</strong> Every attestation and counter-claim lives on the public audit trail.</li>
            <li><strong>Open data by default.</strong> JSON feeds and full CSV exports are dedicated under CC0 1.0 Universal.</li>
          </ol>
        </div>

        <h2 style="margin-bottom:16px">Downloadable SVG Marks</h2>
        <div class="marks-grid">
          ${stamps
            .map(
              (s) => `<article class="mark-col" data-stamp-card>
                <div>${renderOriginStampSvg({ kind: s.kind, serial: s.serial, date: "2026·12·18", size: 150, locale, idPrefix: s.id })}</div>
                <h3>${escapeHtml(s.label)}</h3>
                <button type="button" class="btn ghost sm download-svg-btn" data-filename="origin-${s.kind}.svg">Download SVG ↓</button>
              </article>`,
            )
            .join("")}
        </div>
      </div>
    </section>
    <script>
      (function() {
        document.querySelectorAll('.download-svg-btn').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var card = btn.closest('[data-stamp-card]');
            var svg = card && card.querySelector('svg');
            if (!svg) return;
            var blob = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = btn.getAttribute('data-filename') || 'origin-seal.svg';
            a.click();
            URL.revokeObjectURL(a.href);
          });
        });
      })();
    </script>
  `;

  return renderShell({
    title: "Public Charter — Origin",
    description: "The Origin CC0 Public Charter and downloadable SVG verification marks.",
    path: "/charter",
    locale,
    body,
  });
}

export function renderApiDocsPage(locale: Locale): string {
  const endpoints = [
    { method: "GET", path: "/api/v1/health", desc: "Service health, live register counts, and pre-2023 archive manifest." },
    { method: "GET", path: "/api/v1/search?q=Radiohead", desc: "Search MusicBrainz and merge live Origin statuses." },
    { method: "GET", path: "/api/v1/works/SE-ABC-26-00041", desc: "Resolve any work by MBID or ISRC plus verification events." },
    { method: "GET", path: "/api/v1/artists/a74b1b7f-71a5-4011-9441-d0b5e4122711", desc: "Artist dossier, discography legacy status, and Origin record." },
    { method: "GET", path: "/api/v1/register?status=verified", desc: "Paginated JSON feed of public register filings." },
    { method: "GET", path: "/api/v1/export.csv", desc: "Full register export in RFC 4180 CSV (CC0)." },
    { method: "POST", path: "/api/v1/claims", desc: "Submit a signed Charter §4.2.2 human-origin claim." },
    { method: "POST", path: "/api/v1/disputes", desc: "Open a public dispute against an MBID." },
  ];

  const body = `
    <section class="page-header">
      <div class="wrap">
        <div class="sx"><span>§ Developers</span><span class="dotsep">/</span><span>Open REST API v1</span></div>
        <h1>Public Origin API.</h1>
        <p class="lede">Unauthenticated public read access with permissive CORS across every endpoint.</p>
      </div>
    </section>

    <section style="padding:40px 0 80px">
      <div class="wrap">
        <div class="table-scroll-region" tabindex="0">
          <table class="ledger-table responsive-stack">
            <thead><tr><th>Method</th><th>Endpoint</th><th>Description</th><th class="r">Try</th></tr></thead>
            <tbody>
              ${endpoints
                .map(
                  (ep) => `<tr>
                    <td class="mono" data-label="Method"><strong>${escapeHtml(ep.method)}</strong></td>
                    <td class="mono" data-label="Endpoint">${escapeHtml(ep.path)}</td>
                    <td data-label="Description">${escapeHtml(ep.desc)}</td>
                    <td class="r" data-label="Try">${
                      ep.method === "GET"
                        ? `<button type="button" class="btn ghost sm try-api-btn" data-url="${escapeHtml(ep.path)}">Run →</button>`
                        : `<span class="dim mono">POST JSON</span>`
                    }</td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>

        <section class="card bordered-ink" style="padding:24px;margin-top:24px">
          <h2>Interactive API playground</h2>
          <pre id="api-playground-out" style="margin-top:12px;overflow:auto;max-height:360px;padding:14px;background:var(--paper-2);font-family:var(--mono);font-size:12.5px">Click “Run →” next to any GET endpoint above to inspect the live response.</pre>
        </section>
      </div>
    </section>

    <script>
      (function() {
        var out = document.getElementById('api-playground-out');
        document.querySelectorAll('.try-api-btn').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var url = btn.getAttribute('data-url');
            if (!url || !out) return;
            out.textContent = 'GET ' + url + ' …';
            fetch(url)
              .then(function(r) { return r.text(); })
              .then(function(txt) {
                try { out.textContent = JSON.stringify(JSON.parse(txt), null, 2); }
                catch (_) { out.textContent = txt.slice(0, 4000); }
              })
              .catch(function(err) { out.textContent = 'Error: ' + String(err); });
          });
        });
      })();
    </script>
  `;

  return renderShell({
    title: "For Developers — Origin API v1",
    description: "Public Origin REST API documentation and interactive endpoint playground.",
    path: "/api-docs",
    locale,
    body,
  });
}

export function renderNotFoundPage(locale: Locale, path: string): string {
  const c = COPY[locale];
  const body = `<section style="padding:64px 0 80px">
    <div class="wrap">
      <div class="card bordered-ink" style="padding:32px">
        <h1>${escapeHtml(c.notFoundTitle)}</h1>
        <p class="soft" style="margin:10px 0 18px">${escapeHtml(c.notFoundBody)} (<span class="mono">${escapeHtml(path)}</span>)</p>
        <a class="btn sm" href="/">${escapeHtml(c.backHome)}</a>
      </div>
    </div>
  </section>`;

  return renderShell({
    title: c.notFoundTitle,
    path,
    locale,
    body,
  });
}
