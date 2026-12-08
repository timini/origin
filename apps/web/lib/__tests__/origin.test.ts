import { beforeEach, describe, expect, it } from "vitest";
import {
  computeLegacyStatus,
  detectQueryKind,
  formatDurationMs,
  formatIsrc,
  normalizeIsrc,
} from "../musicbrainz";
import {
  extractLinksFromRelations,
  normalizeStreamingUrl,
} from "../deeplinks";
import {
  badgeStatusToStampKind,
  createClaim,
  createDispute,
  exportFilingsCsv,
  findByIsrc,
  getBadge,
  getEventsForEntity,
  getRegistryStats,
  listFilings,
  resetInMemoryStore,
  resolveBadgeConflict,
} from "../db";

describe("musicbrainz helpers", () => {
  it("detects query kinds accurately", () => {
    expect(detectQueryKind("a74b1b7f-71a5-4011-9441-d0b5e4122711")).toBe("mbid");
    expect(detectQueryKind("SE-ABC-26-00041")).toBe("isrc");
    expect(detectQueryKind("SEABC2600041")).toBe("isrc");
    expect(detectQueryKind("https://open.spotify.com/artist/123")).toBe("url");
    expect(detectQueryKind("bandcamp.com/album/test")).toBe("url");
    expect(detectQueryKind("Radiohead")).toBe("text");
  });

  it("normalizes and formats ISRCs", () => {
    expect(normalizeIsrc("se-abc-26-00041")).toBe("SEABC2600041");
    expect(formatIsrc("seabc2600041")).toBe("SE-ABC-26-00041");
  });

  it("applies the pre-2023 Legacy cutoff rule", () => {
    expect(computeLegacyStatus("2022-12-31")).toBe("legacy");
    expect(computeLegacyStatus("1997")).toBe("legacy");
    expect(computeLegacyStatus("2023-01-01")).toBe("unverified");
    expect(computeLegacyStatus("2026-04-11")).toBe("unverified");
    expect(computeLegacyStatus(null)).toBe("unverified");
  });

  it("formats durations in mm:ss", () => {
    expect(formatDurationMs(222000)).toBe("3:42");
    expect(formatDurationMs(null)).toBe("—");
  });
});

describe("deep-link normalization and extraction (ADR-0003)", () => {
  it("transforms youtube and itunes URLs to canonical music URLs", () => {
    expect(
      normalizeStreamingUrl(
        "youtube_music",
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      )
    ).toBe("https://music.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(
      normalizeStreamingUrl("youtube_music", "https://youtu.be/abc123")
    ).toBe("https://music.youtube.com/watch?v=abc123");
    expect(
      normalizeStreamingUrl("apple", "https://itunes.apple.com/us/artist/123")
    ).toBe("https://music.apple.com/us/artist/123");
  });

  it("extracts Spotify, Bandcamp, Wikidata, and YouTube Music links from MB relations", () => {
    const links = extractLinksFromRelations([
      { url: { resource: "https://open.spotify.com/artist/123" } },
      { url: { resource: "https://youtu.be/xyz" } },
      { url: { resource: "https://test.bandcamp.com" } },
      { url: { resource: "https://www.wikidata.org/wiki/Q44" } },
    ]);
    expect(links.map((l) => l.service).sort()).toEqual([
      "bandcamp",
      "spotify",
      "wikidata",
      "youtube_music",
    ]);
    const yt = links.find((l) => l.service === "youtube_music");
    expect(yt?.url).toBe("https://music.youtube.com/watch?v=xyz");
  });
});

describe("db store, conflict rules, claims, disputes, and CSV export", () => {
  beforeEach(() => {
    resetInMemoryStore();
  });

  it("enforces ADR-0004 conflict resolution", () => {
    expect(
      resolveBadgeConflict(
        { status: "verified", source: "claim" },
        { status: "legacy", source: "etl" }
      )
    ).toBe(false);
    expect(
      resolveBadgeConflict(
        { status: "legacy", source: "etl" },
        { status: "verified", source: "claim" }
      )
    ).toBe(true);
    expect(
      resolveBadgeConflict(
        { status: "verified", source: "claim" },
        { status: "disputed", source: "dispute" }
      )
    ).toBe(true);
  });

  it("queries seeded filings and ISRCs", async () => {
    const stats = await getRegistryStats();
    expect(stats.totalFilings).toBeGreaterThanOrEqual(12);
    const mora = await findByIsrc("SE-ABC-26-00041");
    expect(mora?.entity_name).toBe("Móra Lindqvist");
    expect(badgeStatusToStampKind(mora?.status)).toBe("registered");
  });

  it("records a new claim and appends an audit event", async () => {
    const mbid = "11111111-2222-3333-4444-555555555555";
    const { badge, claim } = await createClaim({
      artistMbid: mbid,
      artistName: "Test Ensemble",
      signatoryName: "Alice Tester",
      signatoryEmail: "alice@example.com",
      witnessName: "Small Label",
      isrc: "GB-TST-26-00001",
      attestationText: "Recorded live on tape without generative AI.",
    });

    expect(claim.artist_mbid).toBe(mbid);
    expect(badge.status).toBe("verified");
    const fetched = await getBadge(mbid);
    expect(fetched?.entity_name).toBe("Test Ensemble");
    const events = await getEventsForEntity(mbid);
    expect(events.length).toBe(1);
    expect(events[0]?.actor).toBe("artist_claim");
  });

  it("flips a verified entry to disputed when a counter-claim is filed", async () => {
    const mbid = "00000001-0284-4109-8000-000000000001";
    const { badge } = await createDispute({
      entityMbid: mbid,
      entityType: "artist",
      entityName: "Móra Lindqvist",
      reason: "Testing dispute escalation workflow.",
      reporterName: "Test Auditor",
    });

    expect(badge.status).toBe("disputed");
    const stored = await getBadge(mbid);
    expect(stored?.status).toBe("disputed");
  });

  it("exports RFC-compliant CSV", async () => {
    const rows = await listFilings({ limit: 5 });
    const csv = exportFilingsCsv(rows);
    expect(csv.startsWith("registry_number,mbid,entity_type,entity_name")).toBe(
      true
    );
    expect(csv.split("\r\n").length).toBe(rows.length + 1);
  });
});
