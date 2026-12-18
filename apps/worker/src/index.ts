import {
  createClaim,
  createDispute,
  exportFilingsCsv,
  findByIsrc,
  getAudit,
  getBadge,
  getBadgesBatch,
  getCachedStreamingLinks,
  getEventsForEntity,
  getRegistryStats,
  listAudits,
  listDisputes,
  listFilings,
  saveStreamingLinks,
  type BadgeRow,
} from "./db";
import type { WorkerEnv } from "./env";
import {
  getLegacyManifest,
  lookupLegacyBatch,
  lookupLegacyByIsrc,
  lookupLegacyByMbid,
} from "./legacy-r2";
import {
  renderApiDocsPage,
  renderAuditsPage,
  renderCharterPage,
  renderDisputesPage,
  renderEntityPage,
  renderHomePage,
  renderHowPage,
  renderNotFoundPage,
  renderRegisterPage,
  renderSearchPage,
  renderVerifyPage,
  type UnifiedSearchHit,
} from "./pages";
import { ORIGIN_CSS } from "./styles";
import { ORIGIN_CLIENT_JS } from "./client-js";
import {
  renderLlmsTxt,
  renderOgImageSvg,
  renderRobotsTxt,
  renderSitemapXml,
} from "./seo";
import { parseLocale } from "./ui";
import {
  extractLinksFromRelations,
  resolveAppleMusicLink,
  type ResolvedStreamingLink,
} from "../../web/lib/deeplinks";
import {
  computeLegacyStatus,
  detectQueryKind,
  formatIsrc,
  getMusicBrainzArtist,
  getMusicBrainzRecording,
  getMusicBrainzReleaseGroup,
  lookupByIsrc,
  lookupByUrl,
  normalizeIsrc,
  searchMusicBrainz,
  type MbRelation,
} from "../../web/lib/musicbrainz";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": status === 200 ? "public, max-age=30" : "no-store",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https://coverartarchive.org https://*.archive.org data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

function normalizeRelations(rels?: MbRelation[]): Array<{ type: string; url?: { resource: string } }> {
  if (!rels) return [];
  return rels
    .filter((r): r is MbRelation & { type: string; url?: { resource: string } } => typeof r.type === "string" && r.type.length > 0 && typeof r.url?.resource === "string")
    .map((r) => ({ type: r.type, url: r.url ? { resource: r.url.resource! } : undefined }));
}

async function resolveEntityLinks(
  db: WorkerEnv["DB"],
  mbid: string,
  entityType: "artist" | "release-group" | "recording",
  name: string,
  artistName: string,
  relations?: MbRelation[],
) {
  const cached = await getCachedStreamingLinks(db, mbid);
  if (cached.length > 0) return cached;

  const extracted: ResolvedStreamingLink[] = extractLinksFromRelations(normalizeRelations(relations));
  if (!extracted.some((l) => l.service === "apple") && artistName) {
    try {
      const apple = await resolveAppleMusicLink({
        artistName,
        title: entityType === "artist" ? undefined : name,
        entityType: entityType === "artist" ? "artist" : entityType === "release-group" ? "album" : "song",
      });
      if (apple.status === "ok" && apple.url) {
        extracted.push({
          service: "apple",
          label: "Apple Music",
          url: apple.url,
          source: "api_search",
          confidence: apple.confidence,
        });
      }
    } catch {
      // Best-effort iTunes resolution
    }
  }

  if (extracted.length > 0) {
    const dbEntityType = entityType === "release-group" ? "release_group" : entityType;
    try {
      await saveStreamingLinks(
        db,
        mbid,
        dbEntityType,
        extracted.map((l) => ({
          service: l.service,
          url: l.url,
          source: l.source,
          confidence: l.confidence,
          resolutionStatus: "ok",
        })),
      );
      return await getCachedStreamingLinks(db, mbid);
    } catch {
      return extracted.map((l) => ({
        entity_mbid: mbid,
        entity_type: dbEntityType,
        service: l.service,
        url: l.url,
        source: l.source,
        confidence: l.confidence,
        resolution_status: "ok" as const,
        resolved_at: new Date().toISOString(),
      }));
    }
  }
  return [];
}

async function resolveBadge(env: WorkerEnv, mbid: string): Promise<BadgeRow | null> {
  const fromD1 = await getBadge(env.DB, mbid);
  if (fromD1) return fromD1;
  return await lookupLegacyByMbid(env.LEGACY_CATALOG, mbid);
}

async function resolveWork(env: WorkerEnv, rawId: string): Promise<BadgeRow | null> {
  const kind = detectQueryKind(rawId);
  if (kind === "isrc") {
    const fromD1Isrc = await findByIsrc(env.DB, rawId);
    if (fromD1Isrc) return fromD1Isrc;
    const fromR2Isrc = await lookupLegacyByIsrc(env.LEGACY_CATALOG, rawId);
    if (!fromR2Isrc) return null;
    // Strict ADR-0004 conflict rule: an existing D1 claim/dispute by MBID always overrides R2 legacy
    const d1Override = await getBadge(env.DB, fromR2Isrc.mbid);
    return d1Override ?? fromR2Isrc;
  }
  return await resolveBadge(env, rawId);
}

async function runSearchFlow(env: WorkerEnv, query: string) {
  const db = env.DB;
  const trimmed = query.trim();
  const queryKind = detectQueryKind(trimmed);
  let results: UnifiedSearchHit[] = [];
  let directBadge: BadgeRow | null = null;
  let localMatches: BadgeRow[] = [];
  let errorMessage: string | undefined;

  if (!trimmed) {
    localMatches = await listFilings(db, { limit: 12 });
    return {
      queryKind,
      results,
      badges: new Map<string, BadgeRow>(),
      directBadge,
      localMatches,
      streamingLinks: [] as ResolvedStreamingLink[],
    };
  }

  try {
    if (queryKind === "mbid") {
      directBadge = await resolveBadge(env, trimmed);
      const mbArtist = await getMusicBrainzArtist(trimmed);
      if (mbArtist) {
        results.push({
          mbid: mbArtist.id,
          kind: "artist",
          title: mbArtist.name,
          artistCredit: mbArtist.name,
          country: mbArtist.country,
          disambiguation: mbArtist.disambiguation,
          date: mbArtist["life-span"]?.begin,
        });
      }
    } else if (queryKind === "isrc") {
      const norm = normalizeIsrc(trimmed);
      directBadge = await resolveWork(env, norm);
      const hits = await lookupByIsrc(norm);
      results = hits.map((rec) => ({
        mbid: rec.id,
        kind: "recording",
        title: rec.title,
        artistCredit: rec["artist-credit"]?.[0]?.name ?? "Unknown artist",
        artistMbid: rec["artist-credit"]?.[0]?.artist?.id,
        date: rec["first-release-date"] ?? rec.releases?.[0]?.date,
        duration: rec.length,
        isrc: formatIsrc(norm),
      }));
    } else if (queryKind === "url") {
      const out = await lookupByUrl(trimmed);
      for (const a of out.artists) {
        results.push({ mbid: a.id, kind: "artist", title: a.name, country: a.country, disambiguation: a.disambiguation });
      }
      for (const rg of out.releases) {
        results.push({ mbid: rg.id, kind: "release-group", title: rg.title, date: rg.date });
      }
      for (const r of out.recordings) {
        results.push({ mbid: r.id, kind: "recording", title: r.title, duration: r.length });
      }
    } else {
      const [artistsRes, rgRes, recRes] = await Promise.all([
        searchMusicBrainz(trimmed, "artist", 8),
        searchMusicBrainz(trimmed, "release-group", 5),
        searchMusicBrainz(trimmed, "recording", 5),
      ]);
      for (const a of artistsRes.artists) {
        results.push({
          mbid: a.id,
          kind: "artist",
          title: a.name,
          artistCredit: a.name,
          country: a.country,
          disambiguation: a.disambiguation,
          date: a["life-span"]?.begin,
        });
      }
      for (const rg of rgRes.releaseGroups) {
        results.push({
          mbid: rg.id,
          kind: "release-group",
          title: rg.title,
          artistCredit: rg["artist-credit"]?.[0]?.name,
          artistMbid: rg["artist-credit"]?.[0]?.artist?.id,
          primaryType: rg["primary-type"],
          date: rg["first-release-date"],
        });
      }
      for (const rec of recRes.recordings) {
        results.push({
          mbid: rec.id,
          kind: "recording",
          title: rec.title,
          artistCredit: rec["artist-credit"]?.[0]?.name,
          artistMbid: rec["artist-credit"]?.[0]?.artist?.id,
          date: rec["first-release-date"],
          duration: rec.length,
        });
      }
      if (!artistsRes.upstreamOk && results.length === 0) {
        errorMessage = "MusicBrainz rate-limited or unreachable; showing local D1 filings.";
      }
    }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : "MusicBrainz lookup temporarily unavailable";
  }

  localMatches = await listFilings(db, { q: trimmed, limit: 12 });
  const resultMbids = results.map((r) => r.mbid);
  const badges = await getBadgesBatch(db, resultMbids);
  const missingMbids = resultMbids.filter((id) => !badges.has(id));
  if (missingMbids.length > 0 && env.LEGACY_CATALOG) {
    const legacyHits = await lookupLegacyBatch(env.LEGACY_CATALOG, missingMbids);
    for (const [id, badge] of legacyHits.entries()) {
      badges.set(id, badge);
    }
  }

  return {
    queryKind,
    results,
    badges,
    directBadge,
    localMatches,
    streamingLinks: [] as ResolvedStreamingLink[],
    errorMessage,
  };
}

export async function handleRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const locale = parseLocale(request);

  if (request.method === "OPTIONS" && path.startsWith("/api/")) {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (path === "/styles.css" && request.method === "GET") {
    return new Response(ORIGIN_CSS, {
      status: 200,
      headers: {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (path === "/app.js" && request.method === "GET") {
    return new Response(ORIGIN_CLIENT_JS, {
      status: 200,
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (path === "/robots.txt" && request.method === "GET") {
    return new Response(renderRobotsTxt(), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  if (path === "/sitemap.xml" && request.method === "GET") {
    const filings = await listFilings(env.DB, { limit: 500 });
    return new Response(renderSitemapXml(filings), {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  if ((path === "/llms.txt" || path === "/llms-full.txt") && request.method === "GET") {
    const [stats, legacyManifest] = await Promise.all([
      getRegistryStats(env.DB),
      getLegacyManifest(env.LEGACY_CATALOG),
    ]);
    return new Response(renderLlmsTxt(stats, legacyManifest, path === "/llms-full.txt"), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  if (path === "/og-image.svg" && request.method === "GET") {
    const [stats, legacyManifest] = await Promise.all([
      getRegistryStats(env.DB),
      getLegacyManifest(env.LEGACY_CATALOG),
    ]);
    const total = Intl.NumberFormat("en-US").format(stats.totalFilings + (legacyManifest?.counts.totalWorks ?? 0));
    return new Response(renderOgImageSvg(total), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  if (path === "/favicon.ico") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#0E0E0C"/><circle cx="16" cy="16" r="7.5" fill="none" stroke="#F6F3EC" stroke-width="2"/><circle cx="16" cy="16" r="2.6" fill="#1B7A50"/></svg>`;
    return new Response(svg, {
      status: 200,
      headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
    });
  }

  if (path === "/artist" && request.method === "GET") {
    return Response.redirect(`${url.origin}/artist/00000001-0284-4109-8000-000000000001`, 302);
  }

  // API v1
  if (path === "/api/v1/health" && request.method === "GET") {
    const [stats, legacyCatalog] = await Promise.all([
      getRegistryStats(env.DB),
      getLegacyManifest(env.LEGACY_CATALOG),
    ]);
    return jsonResponse({
      ok: true,
      service: "origin-worker",
      runtime: "cloudflare-workers",
      database: "d1+r2",
      stats,
      legacyCatalog,
      timestamp: new Date().toISOString(),
    });
  }

  if (path === "/api/v1/search" && request.method === "GET") {
    const q = url.searchParams.get("q") || "";
    const flow = await runSearchFlow(env, q);
    return jsonResponse({
      query: q,
      queryKind: flow.queryKind,
      count: flow.results.length,
      directBadge: flow.directBadge,
      results: flow.results.map((item) => ({
        ...item,
        badge: flow.badges.get(item.mbid) || null,
      })),
      localMatches: flow.localMatches,
      error: flow.errorMessage,
    });
  }

  if (path.startsWith("/api/v1/works/") && request.method === "GET") {
    const rawId = decodeURIComponent(path.slice("/api/v1/works/".length)).trim();
    if (!rawId) return jsonResponse({ error: "Missing work identifier" }, 400);

    const badge = await resolveWork(env, rawId);

    if (!badge) {
      return jsonResponse({ error: "Work or ISRC not found", id: rawId }, 404);
    }

    const events = await getEventsForEntity(env.DB, badge.mbid);
    return jsonResponse({
      id: badge.registry_number ?? badge.mbid,
      mbid: badge.mbid,
      isrc: badge.isrc ? formatIsrc(badge.isrc) : null,
      status: badge.status === "verified" ? "registered" : badge.status,
      signatory: badge.entity_name,
      work: badge.work_title,
      attested_at: badge.updated_at,
      witness: badge.witness,
      charter: "v.2026.04",
      source: badge.source,
      badge,
      events,
    });
  }

  if (path.startsWith("/api/v1/artists/") && request.method === "GET") {
    const mbid = decodeURIComponent(path.slice("/api/v1/artists/".length)).trim();
    if (!mbid) return jsonResponse({ error: "Missing artist MBID" }, 400);

    const badge = await resolveBadge(env, mbid);
    const events = await getEventsForEntity(env.DB, mbid);
    let artist = null;
    if (!mbid.startsWith("0000000")) {
      try {
        artist = await getMusicBrainzArtist(mbid);
      } catch {
        artist = null;
      }
    }

    if (!badge && !artist) {
      return jsonResponse({ error: "Artist not found", mbid }, 404);
    }

    const lifeBegin = artist?.["life-span"]?.begin ?? badge?.release_date ?? null;
    return jsonResponse({
      mbid,
      artist,
      badge,
      inferredStatus: badge?.status ?? computeLegacyStatus(lifeBegin),
      events,
    });
  }

  if (path === "/api/v1/register" && request.method === "GET") {
    const status = url.searchParams.get("status") || "all";
    const q = url.searchParams.get("q") || "";
    const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "100", 10) || 100));
    const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0);
    const [filings, stats] = await Promise.all([
      listFilings(env.DB, { status, q, limit, offset }),
      getRegistryStats(env.DB),
    ]);
    return jsonResponse({ stats, count: filings.length, filings });
  }

  if (path === "/api/v1/export.csv" && request.method === "GET") {
    const status = url.searchParams.get("status") || "all";
    const filings = await listFilings(env.DB, { status, limit: 1000 });
    const csv = exportFilingsCsv(filings);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="origin-register.csv"',
        "Cache-Control": "no-store",
        ...CORS_HEADERS,
      },
    });
  }

  if (path === "/api/v1/claims" && request.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: "Invalid JSON request body" }, 400);
    }

    const artistMbid = String(body.artistMbid ?? body.mbid ?? "").trim();
    const artistName = String(body.artistName ?? body.name ?? "").trim();
    const signatoryName = String(body.signatoryName ?? body.claimantName ?? "").trim();
    const signatoryEmail = String(body.signatoryEmail ?? body.claimantEmail ?? "").trim();
    const witnessName = String(body.witnessName ?? "Self").trim() || "Self";
    const attestationText = String(body.attestationText ?? body.statement ?? "").trim();

    if (!artistMbid || !UUID_RE.test(artistMbid)) {
      return jsonResponse({ error: "Please select or enter a valid MusicBrainz Artist UUID (MBID)." }, 400);
    }
    if (!artistName || !signatoryName || !signatoryEmail.includes("@")) {
      return jsonResponse({ error: "Artist name, legal signatory name, and a valid email are required." }, 400);
    }
    if (attestationText.length < 20) {
      return jsonResponse({ error: "Please sign the full human-origin attestation text (at least 20 characters)." }, 400);
    }

    const result = await createClaim(env.DB, {
      artistMbid,
      artistName,
      signatoryName,
      signatoryEmail,
      witnessName,
      workTitle: body.workTitle ? String(body.workTitle).trim() : undefined,
      isrc: body.isrc ? normalizeIsrc(String(body.isrc)) : undefined,
      country: body.country ? String(body.country).trim() : undefined,
      proofUrl: body.proofUrl ? String(body.proofUrl).trim() : undefined,
      attestationText,
      spotifyUrl: body.spotifyUrl ? String(body.spotifyUrl).trim() : undefined,
      appleUrl: body.appleUrl ? String(body.appleUrl).trim() : undefined,
      youtubeUrl: body.youtubeUrl ? String(body.youtubeUrl).trim() : undefined,
    });

    return jsonResponse({ ok: true, claim: result.claim, badge: result.badge }, 201);
  }

  if (path === "/api/v1/disputes" && request.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: "Invalid JSON request body" }, 400);
    }

    const entityMbid = String(body.entityMbid ?? body.mbid ?? "").trim();
    const entityName = String(body.entityName ?? "").trim();
    const reason = String(body.reason ?? "").trim();
    const entityTypeRaw = String(body.entityType ?? "artist");
    const entityType =
      entityTypeRaw === "release_group" || entityTypeRaw === "release-group"
        ? "release_group"
        : entityTypeRaw === "recording"
          ? "recording"
          : "artist";

    if (!entityMbid || !UUID_RE.test(entityMbid)) {
      return jsonResponse({ error: "A valid MusicBrainz UUID (MBID) is required." }, 400);
    }
    if (!entityName || reason.length < 12) {
      return jsonResponse({ error: "Entity name and a detailed dispute reason (at least 12 characters) are required." }, 400);
    }

    const result = await createDispute(env.DB, {
      entityMbid,
      entityType,
      entityName,
      reason,
      evidenceUrl: body.evidenceUrl ? String(body.evidenceUrl).trim() : undefined,
      reporterName: body.reporterName ? String(body.reporterName).trim() : undefined,
    });

    return jsonResponse({ ok: true, dispute: result.dispute, badge: result.badge }, 201);
  }

  // HTML Pages (GET only)
  if (request.method !== "GET") {
    return htmlResponse(renderNotFoundPage(locale, path), 405);
  }

  if (path === "/") {
    const [stats, recentFilings, legacyManifest] = await Promise.all([
      getRegistryStats(env.DB),
      listFilings(env.DB, { limit: 12 }),
      getLegacyManifest(env.LEGACY_CATALOG),
    ]);
    return htmlResponse(renderHomePage({ locale, stats, recentFilings, legacyManifest }));
  }

  if (path === "/search") {
    const q = url.searchParams.get("q") || "";
    const flow = await runSearchFlow(env, q);
    return htmlResponse(
      renderSearchPage({
        locale,
        query: q,
        queryKind: flow.queryKind,
        results: flow.results,
        badges: flow.badges,
        directBadge: flow.directBadge,
        localMatches: flow.localMatches,
        streamingLinks: flow.streamingLinks,
        errorMessage: flow.errorMessage,
      }),
    );
  }

  if (path.startsWith("/artist/")) {
    const mbid = decodeURIComponent(path.slice("/artist/".length)).trim();
    const [badge, events, disputes] = await Promise.all([
      resolveBadge(env, mbid),
      getEventsForEntity(env.DB, mbid),
      listDisputes(env.DB),
    ]);
    let artist = null;
    if (!mbid.startsWith("0000000")) {
      try {
        artist = await getMusicBrainzArtist(mbid);
      } catch {
        artist = null;
      }
    }
    if (!badge && !artist) {
      return htmlResponse(renderNotFoundPage(locale, path), 404);
    }
    const artistName = artist?.name ?? badge?.entity_name ?? "";
    const cachedLinks = await resolveEntityLinks(env.DB, mbid, "artist", artistName, artistName, artist?.relations);
    return htmlResponse(renderEntityPage({ locale, entityType: "artist", mbid, artist, badge, events, disputes, cachedLinks }));
  }

  if (path.startsWith("/release/")) {
    const mbid = decodeURIComponent(path.slice("/release/".length)).trim();
    const [badge, events, disputes] = await Promise.all([
      resolveBadge(env, mbid),
      getEventsForEntity(env.DB, mbid),
      listDisputes(env.DB),
    ]);
    let releaseGroup = null;
    if (!mbid.startsWith("0000000")) {
      try {
        releaseGroup = await getMusicBrainzReleaseGroup(mbid);
      } catch {
        releaseGroup = null;
      }
    }
    if (!badge && !releaseGroup) {
      return htmlResponse(renderNotFoundPage(locale, path), 404);
    }
    const title = releaseGroup?.title ?? badge?.work_title ?? badge?.entity_name ?? "";
    const artistCredit = releaseGroup?.["artist-credit"]?.[0]?.name ?? badge?.entity_name ?? "";
    const cachedLinks = await resolveEntityLinks(env.DB, mbid, "release-group", title, artistCredit, releaseGroup?.relations);
    return htmlResponse(renderEntityPage({ locale, entityType: "release-group", mbid, releaseGroup, badge, events, disputes, cachedLinks }));
  }

  if (path.startsWith("/recording/")) {
    const mbid = decodeURIComponent(path.slice("/recording/".length)).trim();
    const [badge, events, disputes] = await Promise.all([
      resolveBadge(env, mbid),
      getEventsForEntity(env.DB, mbid),
      listDisputes(env.DB),
    ]);
    let recording = null;
    if (!mbid.startsWith("0000000")) {
      try {
        recording = await getMusicBrainzRecording(mbid);
      } catch {
        recording = null;
      }
    }
    if (!badge && !recording) {
      return htmlResponse(renderNotFoundPage(locale, path), 404);
    }
    const title = recording?.title ?? badge?.work_title ?? badge?.entity_name ?? "";
    const artistCredit = recording?.["artist-credit"]?.[0]?.name ?? badge?.entity_name ?? "";
    const cachedLinks = await resolveEntityLinks(env.DB, mbid, "recording", title, artistCredit, recording?.relations);
    return htmlResponse(renderEntityPage({ locale, entityType: "recording", mbid, recording, badge, events, disputes, cachedLinks }));
  }

  if (path === "/register") {
    const statusFilter = url.searchParams.get("status") || "all";
    const queryFilter = url.searchParams.get("q") || "";
    const [stats, filings, legacyManifest] = await Promise.all([
      getRegistryStats(env.DB),
      listFilings(env.DB, { status: statusFilter, q: queryFilter, limit: 150 }),
      getLegacyManifest(env.LEGACY_CATALOG),
    ]);
    return htmlResponse(renderRegisterPage({ locale, stats, filings, statusFilter, queryFilter, legacyManifest }));
  }

  if (path === "/verify") {
    return htmlResponse(
      renderVerifyPage({
        locale,
        prefillMbid: url.searchParams.get("mbid") || "",
        prefillName: url.searchParams.get("name") || "",
      }),
    );
  }

  if (path === "/disputes") {
    const disputes = await listDisputes(env.DB);
    return htmlResponse(
      renderDisputesPage({
        locale,
        disputes,
        prefillMbid: url.searchParams.get("mbid") || "",
        prefillName: url.searchParams.get("name") || "",
      }),
    );
  }

  if (path === "/audits") {
    const audits = await listAudits(env.DB);
    const featuredId = audits[0]?.id || "audit-06";
    const featured = await getAudit(env.DB, featuredId);
    return htmlResponse(renderAuditsPage({ locale, audits, featured }));
  }

  if (path === "/how") {
    return htmlResponse(renderHowPage(locale));
  }

  if (path === "/charter") {
    return htmlResponse(renderCharterPage(locale));
  }

  if (path === "/api-docs") {
    return htmlResponse(renderApiDocsPage(locale));
  }

  return htmlResponse(renderNotFoundPage(locale, path), 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      return await handleRequest(request, env);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Internal error";
      const accept = request.headers.get("accept") || "";
      if (new URL(request.url).pathname.startsWith("/api/") || accept.includes("application/json")) {
        return jsonResponse({ error: "Internal Server Error", detail: msg }, 500);
      }
      return htmlResponse(
        `<!doctype html><html><body style="font-family:system-ui;padding:40px"><h1>Service error</h1><p>${msg.replace(/</g, "&lt;")}</p></body></html>`,
        500,
      );
    }
  },
};
