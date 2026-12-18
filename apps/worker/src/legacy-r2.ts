import type { BadgeRow } from "./db";
import type { R2Bucket } from "./env";

export interface LegacyCatalogManifest {
  version: number;
  cutoffDate: string;
  dumpVersion: string;
  generatedAt: string;
  counts: {
    artists: number;
    releaseGroups: number;
    recordings: number;
    isrcs: number;
    totalWorks: number;
  };
  shardPrefixLen: number;
  format: string;
}

const HEX3_RE = /^[0-9a-f]{3}$/;
const ALNUM3_RE = /^[A-Z0-9]{3}$/;
const MANIFEST_TTL_MS = 5 * 60 * 1000;

let cachedManifest: { value: LegacyCatalogManifest | null; fetchedAt: number } | null = null;

async function readGzipText(bucket: R2Bucket, key: string): Promise<string | null> {
  const obj = await bucket.get(key);
  if (!obj) return null;
  if (typeof DecompressionStream === "function" && obj.body) {
    const stream = obj.body.pipeThrough(
      new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>,
    );
    return await new Response(stream).text();
  }
  return await obj.text();
}

function mapEntityCode(code: string): "artist" | "release_group" | "recording" {
  if (code === "a") return "artist";
  if (code === "g") return "release_group";
  return "recording";
}

function parseMbidLine(line: string): BadgeRow | null {
  const parts = line.split("\t");
  if (parts.length < 4) return null;
  const [mbid = "", typeCode = "r", date = "", name = "", artistCredit = "", country = ""] = parts;
  if (!mbid || !name) return null;
  const entityType = mapEntityCode(typeCode);
  return {
    mbid,
    entity_type: entityType,
    entity_name: entityType === "artist" ? name : artistCredit || name,
    work_title: entityType === "artist" ? null : name,
    isrc: null,
    release_date: date || null,
    country: country || null,
    status: "legacy",
    witness: "MusicBrainz Pre-2023 Archive",
    registry_number: `LGC-${mbid.slice(0, 8).toUpperCase()}`,
    attestation_text: null,
    updated_at: date ? `${date}T00:00:00Z` : "2022-12-31T00:00:00Z",
    source: "etl",
  };
}

function parseIsrcLine(line: string): BadgeRow | null {
  const parts = line.split("\t");
  if (parts.length < 4) return null;
  const [isrc = "", mbid = "", date = "", title = "", artistCredit = ""] = parts;
  if (!isrc || !mbid || !title) return null;
  return {
    mbid,
    entity_type: "recording",
    entity_name: artistCredit || title,
    work_title: title,
    isrc,
    release_date: date || null,
    country: null,
    status: "legacy",
    witness: "MusicBrainz Pre-2023 Archive",
    registry_number: `LGC-${mbid.slice(0, 8).toUpperCase()}`,
    attestation_text: null,
    updated_at: date ? `${date}T00:00:00Z` : "2022-12-31T00:00:00Z",
    source: "etl",
  };
}

/**
 * Fetches `manifest.json` from the pre-2023 R2 archive with a short isolate cache.
 */
export async function getLegacyManifest(bucket?: R2Bucket): Promise<LegacyCatalogManifest | null> {
  if (!bucket) return null;
  const now = Date.now();
  if (cachedManifest && now - cachedManifest.fetchedAt < MANIFEST_TTL_MS) {
    return cachedManifest.value;
  }
  try {
    const obj = await bucket.get("manifest.json");
    if (!obj) {
      cachedManifest = { value: null, fetchedAt: now };
      return null;
    }
    const parsed = (await obj.json()) as LegacyCatalogManifest;
    cachedManifest = { value: parsed, fetchedAt: now };
    return parsed;
  } catch {
    return null;
  }
}

export function resetLegacyManifestCache(): void {
  cachedManifest = null;
}

export async function lookupLegacyByMbid(bucket: R2Bucket | undefined, rawMbid: string): Promise<BadgeRow | null> {
  if (!bucket) return null;
  const mbid = rawMbid.trim().toLowerCase();
  if (mbid.length < 8) return null;
  const prefix = mbid.slice(0, 3);
  if (!HEX3_RE.test(prefix)) return null;

  const text = await readGzipText(bucket, `mbid/${prefix}.tsv.gz`).catch(() => null);
  if (!text) return null;

  const needle = `${mbid}\t`;
  let pos = 0;
  while (pos < text.length) {
    const nl = text.indexOf("\n", pos);
    const end = nl === -1 ? text.length : nl;
    if (text.startsWith(needle, pos)) {
      return parseMbidLine(text.slice(pos, end));
    }
    if (nl === -1) break;
    pos = nl + 1;
  }
  return null;
}

export async function lookupLegacyByIsrc(bucket: R2Bucket | undefined, rawIsrc: string): Promise<BadgeRow | null> {
  if (!bucket) return null;
  const isrc = rawIsrc.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  if (isrc.length < 12) return null;
  const prefix = isrc.slice(0, 3);
  if (!ALNUM3_RE.test(prefix)) return null;

  const text = await readGzipText(bucket, `isrc/${prefix}.tsv.gz`).catch(() => null);
  if (!text) return null;

  const needle = `${isrc}\t`;
  let pos = 0;
  while (pos < text.length) {
    const nl = text.indexOf("\n", pos);
    const end = nl === -1 ? text.length : nl;
    if (text.startsWith(needle, pos)) {
      return parseIsrcLine(text.slice(pos, end));
    }
    if (nl === -1) break;
    pos = nl + 1;
  }
  return null;
}

export async function lookupLegacyBatch(bucket: R2Bucket | undefined, mbids: string[]): Promise<Map<string, BadgeRow>> {
  const result = new Map<string, BadgeRow>();
  if (!bucket || mbids.length === 0) return result;

  const byPrefix = new Map<string, Set<string>>();
  for (const raw of mbids) {
    const mbid = raw.trim().toLowerCase();
    const prefix = mbid.slice(0, 3);
    if (!HEX3_RE.test(prefix) || mbid.length < 8) continue;
    let set = byPrefix.get(prefix);
    if (!set) {
      set = new Set();
      byPrefix.set(prefix, set);
    }
    set.add(mbid);
  }

  await Promise.all(
    Array.from(byPrefix.entries()).map(async ([prefix, targets]) => {
      const text = await readGzipText(bucket, `mbid/${prefix}.tsv.gz`).catch(() => null);
      if (!text) return;
      let pos = 0;
      while (pos < text.length && targets.size > 0) {
        const nl = text.indexOf("\n", pos);
        const end = nl === -1 ? text.length : nl;
        const tab = text.indexOf("\t", pos);
        if (tab > pos && tab < end) {
          const mbid = text.slice(pos, tab);
          if (targets.has(mbid)) {
            const parsed = parseMbidLine(text.slice(pos, end));
            if (parsed) result.set(mbid, parsed);
            targets.delete(mbid);
          }
        }
        if (nl === -1) break;
        pos = nl + 1;
      }
    }),
  );

  return result;
}
