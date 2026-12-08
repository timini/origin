import { NextResponse } from "next/server";
import { findByIsrc, getBadge } from "@/lib/db";
import {
  computeLegacyStatus,
  detectQueryKind,
  formatIsrc,
  getMusicBrainzRecording,
  lookupByIsrc,
} from "@/lib/musicbrainz";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decoded = decodeURIComponent(id).trim();
  const kind = detectQueryKind(decoded);

  if (kind === "isrc") {
    const badge = await findByIsrc(decoded);
    if (badge) {
      return NextResponse.json(
        {
          id: badge.registry_number ?? badge.mbid,
          mbid: badge.mbid,
          isrc: badge.isrc ? formatIsrc(badge.isrc) : formatIsrc(decoded),
          status: badge.status === "verified" ? "registered" : badge.status,
          signatory: badge.entity_name,
          work: badge.work_title,
          attested_at: badge.updated_at,
          witness: badge.witness,
          charter: "v.2026.04",
          source: badge.source,
        },
        { headers: CORS_HEADERS }
      );
    }

    const hits = await lookupByIsrc(decoded);
    const top = hits[0];
    if (top) {
      const topBadge = await getBadge(top.id);
      const date = top["first-release-date"] ?? top.releases?.[0]?.date ?? null;
      const status =
        topBadge?.status ?? computeLegacyStatus(date);
      return NextResponse.json(
        {
          id: topBadge?.registry_number ?? top.id,
          mbid: top.id,
          isrc: formatIsrc(decoded),
          status: status === "verified" ? "registered" : status,
          signatory:
            topBadge?.entity_name ??
            top["artist-credit"]?.[0]?.name ??
            "Unknown artist",
          work: top.title,
          attested_at: topBadge?.updated_at ?? null,
          witness: topBadge?.witness ?? (status === "legacy" ? "MusicBrainz ETL" : null),
          charter: "v.2026.04",
          source: topBadge?.source ?? "musicbrainz",
        },
        { headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      { error: "Work or ISRC not found", query: decoded },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const badge = await getBadge(decoded);
  if (badge) {
    return NextResponse.json(
      {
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
      },
      { headers: CORS_HEADERS }
    );
  }

  const rec = await getMusicBrainzRecording(decoded);
  if (rec) {
    const date = rec["first-release-date"] ?? rec.releases?.[0]?.date ?? null;
    const status = computeLegacyStatus(date);
    return NextResponse.json(
      {
        id: rec.id,
        mbid: rec.id,
        isrc: rec.isrcs?.[0] ? formatIsrc(rec.isrcs[0]) : null,
        status,
        signatory: rec["artist-credit"]?.[0]?.name ?? "Unknown artist",
        work: rec.title,
        attested_at: null,
        witness: status === "legacy" ? "MusicBrainz ETL" : null,
        charter: "v.2026.04",
        source: "musicbrainz",
      },
      { headers: CORS_HEADERS }
    );
  }

  return NextResponse.json(
    { error: "Work not found", query: decoded },
    { status: 404, headers: CORS_HEADERS }
  );
}
