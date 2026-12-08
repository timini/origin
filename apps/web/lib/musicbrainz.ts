/**
 * Live MusicBrainz WS2 + Cover Art Archive client (ADR-0001, ADR-0006).
 * Safe to run inside Cloudflare Workers (workerd) and Vitest.
 */

export const MB_USER_AGENT =
  "OriginRegistry/1.0 (+https://github.com/timini/origin)";

export type QueryKind = "mbid" | "isrc" | "url" | "text";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISRC_RE = /^[a-z]{2}-?[a-z0-9]{3}-?\d{2}-?\d{5}$/i;

export function detectQueryKind(rawQuery: string): QueryKind {
  const q = rawQuery.trim();
  if (!q) return "text";
  if (UUID_RE.test(q)) return "mbid";
  if (ISRC_RE.test(q)) return "isrc";
  if (
    /^https?:\/\//i.test(q) ||
    /(open\.spotify\.com|music\.apple\.com|itunes\.apple\.com|music\.youtube\.com|youtube\.com|youtu\.be|bandcamp\.com|discogs\.com|musicbrainz\.org)/i.test(
      q
    )
  ) {
    return "url";
  }
  return "text";
}

export function normalizeIsrc(input: string): string {
  return input.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function formatIsrc(input: string): string {
  const clean = normalizeIsrc(input);
  if (clean.length !== 12) return input.trim().toUpperCase();
  return `${clean.slice(0, 2)}-${clean.slice(2, 5)}-${clean.slice(5, 7)}-${clean.slice(7, 12)}`;
}

/**
 * Computes automatic Legacy Human status (pre-2023-01-01 cutoff rule).
 */
export function computeLegacyStatus(
  date?: string | null
): "legacy" | "unverified" {
  if (!date) return "unverified";
  const trimmed = date.trim();
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(trimmed);
  if (!match) return "unverified";
  const year = Number(match[1]);
  if (!Number.isFinite(year) || year <= 0) return "unverified";
  return year < 2023 ? "legacy" : "unverified";
}

export function normalizeSearchUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function coverArtUrl(releaseGroupMbid: string): string {
  return `https://coverartarchive.org/release-group/${releaseGroupMbid}/front-250`;
}

export function formatDurationMs(ms?: number | null): string {
  if (!ms || ms <= 0) return "—";
  const totalSeconds = Math.round(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export interface MbRelation {
  type?: string;
  url?: { id?: string; resource?: string };
  artist?: { id: string; name: string; disambiguation?: string; country?: string };
  release?: { id: string; title: string; date?: string };
  recording?: { id: string; title: string; length?: number | null };
  "target-type"?: string;
}

export interface MbArtistSearchHit {
  id: string;
  name: string;
  country?: string;
  disambiguation?: string;
  "life-span"?: { begin?: string; end?: string; ended?: boolean };
  score?: number;
}

export interface MbReleaseGroupSearchHit {
  id: string;
  title: string;
  "primary-type"?: string;
  "first-release-date"?: string;
  "artist-credit"?: Array<{ name?: string; artist?: { id: string; name: string } }>;
  score?: number;
}

export interface MbRecordingSearchHit {
  id: string;
  title: string;
  length?: number | null;
  isrcs?: string[];
  "first-release-date"?: string;
  "artist-credit"?: Array<{ name?: string; artist?: { id: string; name: string } }>;
  releases?: Array<{ id: string; title: string; date?: string; "release-group"?: { id: string } }>;
  score?: number;
}

export interface MbArtistDetail {
  id: string;
  name: string;
  "sort-name"?: string;
  type?: string;
  country?: string;
  disambiguation?: string;
  isnis?: string[];
  "life-span"?: { begin?: string; end?: string; ended?: boolean };
  relations?: MbRelation[];
  "release-groups"?: Array<{
    id: string;
    title: string;
    "primary-type"?: string;
    "first-release-date"?: string;
  }>;
  tags?: Array<{ count: number; name: string }>;
}

export interface MbReleaseTrack {
  id: string;
  position?: number;
  number?: string;
  title: string;
  length?: number | null;
  recording?: {
    id: string;
    title: string;
    length?: number | null;
    isrcs?: string[];
  };
}

export interface MbReleaseGroupDetail {
  id: string;
  title: string;
  "primary-type"?: string;
  "first-release-date"?: string;
  "artist-credit"?: Array<{ name?: string; artist?: { id: string; name: string } }>;
  relations?: MbRelation[];
  releases?: Array<{
    id: string;
    title: string;
    date?: string;
    country?: string;
    status?: string;
  }>;
  tracks: MbReleaseTrack[];
}

export interface MbRecordingDetail {
  id: string;
  title: string;
  length?: number | null;
  isrcs?: string[];
  "first-release-date"?: string;
  "artist-credit"?: Array<{ name?: string; artist?: { id: string; name: string } }>;
  relations?: MbRelation[];
  releases?: Array<{
    id: string;
    title: string;
    date?: string;
    country?: string;
    "release-group"?: { id: string; title?: string; "primary-type"?: string };
  }>;
}

async function fetchMbJson<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": MB_USER_AGENT,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function searchMusicBrainz(
  query: string,
  type: "artist" | "release-group" | "recording" = "artist",
  limit = 12
): Promise<{
  artists: MbArtistSearchHit[];
  releaseGroups: MbReleaseGroupSearchHit[];
  recordings: MbRecordingSearchHit[];
  upstreamOk: boolean;
}> {
  const q = query.trim();
  if (!q) {
    return { artists: [], releaseGroups: [], recordings: [], upstreamOk: true };
  }
  const encoded = encodeURIComponent(q);

  if (type === "artist") {
    const data = await fetchMbJson<{ artists?: MbArtistSearchHit[] }>(
      `https://musicbrainz.org/ws/2/artist?query=${encoded}&limit=${limit}&fmt=json`
    );
    return {
      artists: data?.artists ?? [],
      releaseGroups: [],
      recordings: [],
      upstreamOk: data !== null,
    };
  }

  if (type === "release-group") {
    const data = await fetchMbJson<{ "release-groups"?: MbReleaseGroupSearchHit[] }>(
      `https://musicbrainz.org/ws/2/release-group?query=${encoded}&limit=${limit}&fmt=json`
    );
    return {
      artists: [],
      releaseGroups: data?.["release-groups"] ?? [],
      recordings: [],
      upstreamOk: data !== null,
    };
  }

  const data = await fetchMbJson<{ recordings?: MbRecordingSearchHit[] }>(
    `https://musicbrainz.org/ws/2/recording?query=${encoded}&limit=${limit}&fmt=json`
  );
  return {
    artists: [],
    releaseGroups: [],
    recordings: data?.recordings ?? [],
    upstreamOk: data !== null,
  };
}

export async function lookupByIsrc(isrc: string): Promise<MbRecordingSearchHit[]> {
  const clean = normalizeIsrc(isrc);
  if (!clean) return [];
  const data = await fetchMbJson<{ recordings?: MbRecordingSearchHit[] }>(
    `https://musicbrainz.org/ws/2/isrc/${encodeURIComponent(clean)}?inc=artists+releases&fmt=json`
  );
  return data?.recordings ?? [];
}

export async function lookupByUrl(rawUrl: string): Promise<{
  artists: Array<{ id: string; name: string; country?: string; disambiguation?: string }>;
  releases: Array<{ id: string; title: string; date?: string }>;
  recordings: Array<{ id: string; title: string; length?: number | null }>;
}> {
  const target = normalizeSearchUrl(rawUrl);
  const data = await fetchMbJson<{ relations?: MbRelation[] }>(
    `https://musicbrainz.org/ws/2/url?resource=${encodeURIComponent(target)}&inc=artist-rels+release-rels+recording-rels&fmt=json`
  );
  const artists: Array<{ id: string; name: string; country?: string; disambiguation?: string }> = [];
  const releases: Array<{ id: string; title: string; date?: string }> = [];
  const recordings: Array<{ id: string; title: string; length?: number | null }> = [];

  for (const rel of data?.relations ?? []) {
    if (rel.artist && !artists.some((a) => a.id === rel.artist!.id)) {
      artists.push(rel.artist);
    }
    if (rel.release && !releases.some((r) => r.id === rel.release!.id)) {
      releases.push(rel.release);
    }
    if (rel.recording && !recordings.some((r) => r.id === rel.recording!.id)) {
      recordings.push(rel.recording);
    }
  }
  return { artists, releases, recordings };
}

export async function getMusicBrainzArtist(
  mbid: string
): Promise<MbArtistDetail | null> {
  if (!UUID_RE.test(mbid)) return null;
  return fetchMbJson<MbArtistDetail>(
    `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(mbid)}?inc=url-rels+release-groups+tags+aliases&fmt=json`
  );
}

export async function getMusicBrainzReleaseGroup(
  mbid: string
): Promise<MbReleaseGroupDetail | null> {
  if (!UUID_RE.test(mbid)) return null;
  const rg = await fetchMbJson<Omit<MbReleaseGroupDetail, "tracks">>(
    `https://musicbrainz.org/ws/2/release-group/${encodeURIComponent(mbid)}?inc=artist-credits+releases+url-rels&fmt=json`
  );
  if (!rg) return null;

  let tracks: MbReleaseTrack[] = [];
  const officialRelease =
    rg.releases?.find((r) => r.status === "Official") ?? rg.releases?.[0];
  if (officialRelease?.id) {
    const relDetail = await fetchMbJson<{
      media?: Array<{ tracks?: MbReleaseTrack[] }>;
    }>(
      `https://musicbrainz.org/ws/2/release/${encodeURIComponent(officialRelease.id)}?inc=recordings+isrcs&fmt=json`
    );
    tracks =
      relDetail?.media?.flatMap((m) => m.tracks ?? []) ?? [];
  }

  return { ...rg, tracks };
}

export async function getMusicBrainzRecording(
  mbid: string
): Promise<MbRecordingDetail | null> {
  if (!UUID_RE.test(mbid)) return null;
  return fetchMbJson<MbRecordingDetail>(
    `https://musicbrainz.org/ws/2/recording/${encodeURIComponent(mbid)}?inc=artist-credits+releases+isrcs+url-rels&fmt=json`
  );
}
