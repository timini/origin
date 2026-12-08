/**
 * Deep-link resolution & URL normalization (ADR-0003).
 */

import type { MbRelation } from "./musicbrainz";
import { normalizeIsrc } from "./musicbrainz";

export type StreamingService =
  | "spotify"
  | "apple"
  | "youtube_music"
  | "bandcamp"
  | "discogs"
  | "wikidata"
  | "official";

export interface ResolvedStreamingLink {
  service: StreamingService;
  label: string;
  url: string;
  source: "mb_url" | "wikidata" | "api_search" | "claim";
  confidence: number;
}

export type AppleResolutionResult =
  | {
      status: "ok";
      url: string;
      confidence: number;
      source: "api_search";
    }
  | { status: "not_found" }
  | { status: "error"; retryable: boolean };

/**
 * Normalizes streaming URLs per ADR-0003 rules:
 * - youtube.com/watch?v= and youtu.be/ -> music.youtube.com/watch?v=
 * - itunes.apple.com -> music.apple.com
 * - canonical open.spotify.com
 */
export function normalizeStreamingUrl(
  service: StreamingService,
  rawUrl: string
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );

    if (service === "youtube_music") {
      if (parsed.hostname === "youtu.be") {
        const videoId = parsed.pathname.replace(/^\//, "");
        if (videoId) {
          return `https://music.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
        }
      }
      if (
        parsed.hostname.includes("youtube.com") &&
        parsed.pathname === "/watch" &&
        parsed.searchParams.get("v")
      ) {
        return `https://music.youtube.com/watch?v=${encodeURIComponent(
          parsed.searchParams.get("v")!
        )}`;
      }
      if (parsed.hostname === "www.youtube.com" || parsed.hostname === "youtube.com") {
        parsed.hostname = "music.youtube.com";
      }
      return parsed.toString();
    }

    if (service === "apple") {
      if (parsed.hostname === "itunes.apple.com") {
        parsed.hostname = "music.apple.com";
      }
      return parsed.toString();
    }

    if (service === "spotify") {
      if (parsed.hostname === "play.spotify.com") {
        parsed.hostname = "open.spotify.com";
      }
      return parsed.toString();
    }

    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function extractLinksFromRelations(
  relations?: MbRelation[]
): ResolvedStreamingLink[] {
  if (!relations || relations.length === 0) return [];
  const byService = new Map<StreamingService, ResolvedStreamingLink>();

  for (const rel of relations) {
    const resource = rel.url?.resource;
    if (!resource) continue;
    const lower = resource.toLowerCase();

    if (lower.includes("open.spotify.com")) {
      if (!byService.has("spotify")) {
        byService.set("spotify", {
          service: "spotify",
          label: "Spotify",
          url: normalizeStreamingUrl("spotify", resource),
          source: "mb_url",
          confidence: 0.98,
        });
      }
    } else if (
      lower.includes("music.apple.com") ||
      lower.includes("itunes.apple.com")
    ) {
      if (!byService.has("apple")) {
        byService.set("apple", {
          service: "apple",
          label: "Apple Music",
          url: normalizeStreamingUrl("apple", resource),
          source: "mb_url",
          confidence: 0.96,
        });
      }
    } else if (
      lower.includes("music.youtube.com") ||
      lower.includes("youtube.com") ||
      lower.includes("youtu.be")
    ) {
      if (!byService.has("youtube_music")) {
        byService.set("youtube_music", {
          service: "youtube_music",
          label: "YouTube Music",
          url: normalizeStreamingUrl("youtube_music", resource),
          source: "mb_url",
          confidence: 0.92,
        });
      }
    } else if (lower.includes("bandcamp.com")) {
      if (!byService.has("bandcamp")) {
        byService.set("bandcamp", {
          service: "bandcamp",
          label: "Bandcamp",
          url: normalizeStreamingUrl("bandcamp", resource),
          source: "mb_url",
          confidence: 0.98,
        });
      }
    } else if (lower.includes("discogs.com")) {
      if (!byService.has("discogs")) {
        byService.set("discogs", {
          service: "discogs",
          label: "Discogs",
          url: normalizeStreamingUrl("discogs", resource),
          source: "mb_url",
          confidence: 0.98,
        });
      }
    } else if (lower.includes("wikidata.org")) {
      if (!byService.has("wikidata")) {
        byService.set("wikidata", {
          service: "wikidata",
          label: "Wikidata",
          url: normalizeStreamingUrl("wikidata", resource),
          source: "wikidata",
          confidence: 0.99,
        });
      }
    } else if (rel.type === "official homepage" && !byService.has("official")) {
      byService.set("official", {
        service: "official",
        label: "Official site",
        url: normalizeStreamingUrl("official", resource),
        source: "mb_url",
        confidence: 0.95,
      });
    }
  }

  return Array.from(byService.values());
}

/**
 * Resolves an Apple Music URL via the free iTunes Search API (ADR-0003).
 * Checks ISRC first, then falls back to artist + title search.
 */
export async function resolveAppleMusicLink(params: {
  isrc?: string | null;
  artistName: string;
  title?: string | null;
  entityType?: "artist" | "album" | "song";
}): Promise<AppleResolutionResult> {
  try {
    const cleanIsrc = params.isrc ? normalizeIsrc(params.isrc) : "";
    if (cleanIsrc.length === 12) {
      const res = await fetch(
        `https://itunes.apple.com/lookup?isrc=${encodeURIComponent(cleanIsrc)}&entity=song&limit=1`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ trackViewUrl?: string; collectionViewUrl?: string }>;
        };
        const hit = data.results?.[0];
        const rawUrl = hit?.trackViewUrl || hit?.collectionViewUrl;
        if (rawUrl) {
          return {
            status: "ok",
            url: normalizeStreamingUrl("apple", rawUrl),
            confidence: 0.95,
            source: "api_search",
          };
        }
      }
    }

    const term = [params.artistName, params.title].filter(Boolean).join(" ").trim();
    if (!term) return { status: "not_found" };

    const entity =
      params.entityType === "album"
        ? "album"
        : params.entityType === "song"
          ? "song"
          : "musicArtist";
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=${entity}&limit=3`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) {
      return { status: "error", retryable: res.status >= 500 || res.status === 429 };
    }
    const data = (await res.json()) as {
      results?: Array<{
        artistName?: string;
        artistLinkUrl?: string;
        collectionViewUrl?: string;
        trackViewUrl?: string;
      }>;
    };
    const normArtist = params.artistName.trim().toLowerCase();
    const match =
      data.results?.find((r) =>
        (r.artistName ?? "").trim().toLowerCase().includes(normArtist)
      ) ?? null;
    if (!match) return { status: "not_found" };

    const url =
      match.trackViewUrl || match.collectionViewUrl || match.artistLinkUrl;
    if (!url) return { status: "not_found" };

    return {
      status: "ok",
      url: normalizeStreamingUrl("apple", url),
      confidence: 0.87,
      source: "api_search",
    };
  } catch {
    return { status: "error", retryable: true };
  }
}
