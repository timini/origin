import { NextResponse } from "next/server";
import {
  findByIsrc,
  getBadge,
  getBadgesBatch,
  listFilings,
} from "@/lib/db";
import {
  computeLegacyStatus,
  detectQueryKind,
  lookupByIsrc,
  lookupByUrl,
  searchMusicBrainz,
} from "@/lib/musicbrainz";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const typeParam = searchParams.get("type") ?? "artist";
  const type =
    typeParam === "release-group" || typeParam === "recording"
      ? typeParam
      : "artist";

  if (!q) {
    const recent = await listFilings({ limit: 12 });
    return NextResponse.json(
      { query: "", kind: "text", localMatches: recent, results: [] },
      { headers: CORS_HEADERS }
    );
  }

  const kind = detectQueryKind(q);
  const localMatches = await listFilings({ q, limit: 12 });

  if (kind === "mbid") {
    const badge = await getBadge(q);
    return NextResponse.json(
      { query: q, kind, localMatches, badge },
      { headers: CORS_HEADERS }
    );
  }

  if (kind === "isrc") {
    const localIsrc = await findByIsrc(q);
    const recordings = await lookupByIsrc(q);
    const badges = await getBadgesBatch(recordings.map((r) => r.id));
    const results = recordings.map((rec) => {
      const badge = badges.get(rec.id) ?? localIsrc;
      const date = rec["first-release-date"] ?? rec.releases?.[0]?.date ?? null;
      return {
        mbid: rec.id,
        entityType: "recording",
        title: rec.title,
        artist: rec["artist-credit"]?.[0]?.name ?? "Unknown artist",
        artistMbid: rec["artist-credit"]?.[0]?.artist?.id ?? null,
        date,
        status: badge?.status ?? computeLegacyStatus(date),
        source: badge?.source ?? "musicbrainz",
      };
    });
    return NextResponse.json(
      { query: q, kind, localMatches, localIsrc, results },
      { headers: CORS_HEADERS }
    );
  }

  if (kind === "url") {
    const resolved = await lookupByUrl(q);
    const mbids = [
      ...resolved.artists.map((a) => a.id),
      ...resolved.releases.map((r) => r.id),
      ...resolved.recordings.map((rec) => rec.id),
    ];
    const badges = await getBadgesBatch(mbids);
    return NextResponse.json(
      {
        query: q,
        kind,
        localMatches,
        resolved: {
          artists: resolved.artists.map((a) => ({
            ...a,
            status: badges.get(a.id)?.status ?? "unverified",
          })),
          releases: resolved.releases.map((r) => ({
            ...r,
            status: badges.get(r.id)?.status ?? computeLegacyStatus(r.date),
          })),
          recordings: resolved.recordings.map((rec) => ({
            ...rec,
            status: badges.get(rec.id)?.status ?? "unverified",
          })),
        },
      },
      { headers: CORS_HEADERS }
    );
  }

  const mb = await searchMusicBrainz(q, type, 15);
  if (type === "artist") {
    const badges = await getBadgesBatch(mb.artists.map((a) => a.id));
    return NextResponse.json(
      {
        query: q,
        kind,
        type,
        upstreamOk: mb.upstreamOk,
        localMatches,
        results: mb.artists.map((a) => {
          const badge = badges.get(a.id);
          return {
            mbid: a.id,
            entityType: "artist",
            name: a.name,
            country: a.country ?? null,
            disambiguation: a.disambiguation ?? null,
            beginDate: a["life-span"]?.begin ?? null,
            status: badge?.status ?? computeLegacyStatus(a["life-span"]?.begin),
            registryNumber: badge?.registry_number ?? null,
          };
        }),
      },
      { headers: CORS_HEADERS }
    );
  }

  if (type === "release-group") {
    const badges = await getBadgesBatch(mb.releaseGroups.map((r) => r.id));
    return NextResponse.json(
      {
        query: q,
        kind,
        type,
        upstreamOk: mb.upstreamOk,
        localMatches,
        results: mb.releaseGroups.map((rg) => {
          const badge = badges.get(rg.id);
          const date = rg["first-release-date"] ?? null;
          return {
            mbid: rg.id,
            entityType: "release_group",
            title: rg.title,
            primaryType: rg["primary-type"] ?? null,
            artist: rg["artist-credit"]?.[0]?.name ?? "Unknown artist",
            artistMbid: rg["artist-credit"]?.[0]?.artist?.id ?? null,
            date,
            status: badge?.status ?? computeLegacyStatus(date),
          };
        }),
      },
      { headers: CORS_HEADERS }
    );
  }

  const badges = await getBadgesBatch(mb.recordings.map((r) => r.id));
  return NextResponse.json(
    {
      query: q,
      kind,
      type,
      upstreamOk: mb.upstreamOk,
      localMatches,
      results: mb.recordings.map((rec) => {
        const badge = badges.get(rec.id);
        const date = rec["first-release-date"] ?? rec.releases?.[0]?.date ?? null;
        return {
          mbid: rec.id,
          entityType: "recording",
          title: rec.title,
          artist: rec["artist-credit"]?.[0]?.name ?? "Unknown artist",
          artistMbid: rec["artist-credit"]?.[0]?.artist?.id ?? null,
          isrcs: rec.isrcs ?? [],
          date,
          status: badge?.status ?? computeLegacyStatus(date),
        };
      }),
    },
    { headers: CORS_HEADERS }
  );
}
