import { NextResponse } from "next/server";
import {
  getBadge,
  getCachedStreamingLinks,
  getEventsForEntity,
} from "@/lib/db";
import { extractLinksFromRelations } from "@/lib/deeplinks";
import {
  computeLegacyStatus,
  getMusicBrainzArtist,
} from "@/lib/musicbrainz";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ mbid: string }> }
) {
  const { mbid } = await context.params;
  const cleanMbid = decodeURIComponent(mbid).trim();

  const [badge, mbArtist, cachedLinks, events] = await Promise.all([
    getBadge(cleanMbid),
    getMusicBrainzArtist(cleanMbid),
    getCachedStreamingLinks(cleanMbid),
    getEventsForEntity(cleanMbid),
  ]);

  if (!badge && !mbArtist) {
    return NextResponse.json(
      { error: "Artist not found", mbid: cleanMbid },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const effectiveStatus =
    badge?.status ?? computeLegacyStatus(mbArtist?.["life-span"]?.begin);
  const mbLinks = extractLinksFromRelations(mbArtist?.relations);

  return NextResponse.json(
    {
      mbid: cleanMbid,
      name: mbArtist?.name ?? badge?.entity_name ?? "Unknown artist",
      country: mbArtist?.country ?? badge?.country ?? null,
      isnis: mbArtist?.isnis ?? [],
      lifeSpan: mbArtist?.["life-span"] ?? null,
      status: effectiveStatus,
      registryNumber: badge?.registry_number ?? null,
      witness: badge?.witness ?? null,
      attestationText: badge?.attestation_text ?? null,
      releaseGroups: (mbArtist?.["release-groups"] ?? []).slice(0, 20),
      streamingLinks:
        cachedLinks.length > 0
          ? cachedLinks.filter((l) => l.resolution_status === "ok" && l.url)
          : mbLinks,
      events,
      charter: "v.2026.04",
      license: "CC0 1.0",
    },
    { headers: CORS_HEADERS }
  );
}
