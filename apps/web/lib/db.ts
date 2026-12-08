/**
 * Origin D1 data access layer with ADR-0004 conflict resolution
 * and deterministic in-memory seeded fallback for Node/Vitest.
 */

import { normalizeIsrc } from "./musicbrainz";
import { normalizeStreamingUrl, type ResolvedStreamingLink, type StreamingService } from "./deeplinks";

export type BadgeStatus = "verified" | "legacy" | "unverified" | "flagged" | "disputed";
export type BadgeSource = "etl" | "claim" | "admin" | "dispute";

export interface BadgeRow {
  mbid: string;
  entity_type: string;
  entity_name: string;
  work_title: string | null;
  isrc: string | null;
  registry_number: string | null;
  status: BadgeStatus;
  source: BadgeSource;
  witness: string | null;
  country: string | null;
  release_date: string | null;
  attestation_text: string | null;
  updated_at: string;
}

export interface ClaimRow {
  id: string;
  artist_mbid: string;
  artist_name: string;
  signatory_name: string;
  signatory_email: string;
  witness_name: string;
  proof_url: string | null;
  attestation_text: string;
  status: string;
  registry_number: string;
  created_at: string;
}

export interface DisputeRow {
  id: string;
  entity_mbid: string;
  entity_type: string;
  entity_name: string;
  reason: string;
  evidence_url: string | null;
  reporter_name: string | null;
  status: string;
  created_at: string;
}

export interface VerificationEventRow {
  event_id: string;
  entity_mbid: string;
  entity_type: string;
  new_status: string;
  reason: string | null;
  actor: string;
  occurred_at: string;
}

export interface StreamingLinkRow {
  entity_mbid: string;
  entity_type: string;
  service: string;
  url: string | null;
  confidence: number | null;
  resolution_status: "ok" | "not_found" | "error";
  source: string;
  resolved_at: string;
}

export interface AuditRow {
  id: string;
  audit_number: string;
  quarter: string;
  published_at: string;
  platform: string;
  playlist_name: string;
  total_tracks: number;
  unverified_tracks: number;
  hours_analysed: number;
  summary: string;
}

export interface AuditTrackRow {
  id: string;
  audit_id: string;
  position: number;
  title: string;
  artist_credit: string;
  year: number | null;
  status: string;
  plays_label: string | null;
  duration_label: string | null;
  mbid: string | null;
}

export interface RegistryStats {
  totalFilings: number;
  verifiedCount: number;
  legacyCount: number;
  disputedCount: number;
  lastAuditDate: string;
  lastAuditor: string;
}

export function badgeStatusToStampKind(
  status?: BadgeStatus | null
): "registered" | "legacy" | "disputed" {
  if (status === "verified") return "registered";
  if (status === "disputed" || status === "flagged") return "disputed";
  return "legacy";
}

export function resolveBadgeConflict(
  existing: Pick<BadgeRow, "status" | "source"> | null | undefined,
  incoming: Pick<BadgeRow, "status" | "source">
): boolean {
  if (!existing) return true;
  if (incoming.status === "disputed" || incoming.status === "flagged") {
    return true;
  }
  if (existing.status === "disputed" || existing.status === "flagged") {
    return incoming.source === "admin";
  }
  if (existing.source === "claim" && incoming.source === "etl") {
    return false;
  }
  return true;
}

// ---------- Seeded in-memory store (fallback when D1 is unavailable) ----------

interface MemoryStore {
  badges: Map<string, BadgeRow>;
  claims: ClaimRow[];
  disputes: DisputeRow[];
  events: VerificationEventRow[];
  links: Map<string, StreamingLinkRow>;
  audits: AuditRow[];
  auditTracks: AuditTrackRow[];
}

function createInitialMemoryStore(): MemoryStore {
  const badges = new Map<string, BadgeRow>();
  const initialBadges: BadgeRow[] = [
    {
      mbid: "00000001-0284-4109-8000-000000000001",
      entity_type: "artist",
      entity_name: "Móra Lindqvist",
      work_title: "Field Notes for a Quiet Country, LP",
      isrc: "SEABC2600041",
      registry_number: "01·284·109",
      status: "verified",
      source: "claim",
      witness: "Norm Editions",
      country: "SE",
      release_date: "2026-04-11",
      attestation_text:
        "I attest that every recording issued under Móra Lindqvist, including Field Notes for a Quiet Country, was composed, performed, recorded, and mixed by human beings without generative-AI audio synthesis.",
      updated_at: "2026-04-11T14:22:00Z",
    },
    {
      mbid: "00000001-0284-4108-8000-000000000002",
      entity_type: "artist",
      entity_name: "The Slow Carpenters",
      work_title: "House Music for Houses, EP",
      isrc: "USXYZ2509832",
      registry_number: "01·284·108",
      status: "verified",
      source: "claim",
      witness: "Self",
      country: "US",
      release_date: "2025-11-14",
      attestation_text:
        "Attested by The Slow Carpenters: composed and recorded in Portland, Oregon with acoustic instruments and analog tape.",
      updated_at: "2026-04-11T11:05:00Z",
    },
    {
      mbid: "00000001-0284-4107-8000-000000000003",
      entity_type: "artist",
      entity_name: "Yusuf Aydın Trio",
      work_title: "Sessions at the Bosphorus, LP",
      isrc: "TRIST1900211",
      registry_number: "01·284·107",
      status: "legacy",
      source: "etl",
      witness: "Bosphorus Rec.",
      country: "TR",
      release_date: "2019-06-18",
      attestation_text: null,
      updated_at: "2026-04-10T09:00:00Z",
    },
    {
      mbid: "00000001-0284-4106-8000-000000000004",
      entity_type: "artist",
      entity_name: "Nadège Bonnier",
      work_title: "Eaux Plates, LP",
      isrc: "FRPAR2600118",
      registry_number: "01·284·106",
      status: "verified",
      source: "claim",
      witness: "Petit Salon",
      country: "FR",
      release_date: "2026-03-22",
      attestation_text:
        "Toutes les œuvres publiées sous le nom Nadège Bonnier sont composées et interprétées par des musiciens humains.",
      updated_at: "2026-04-10T16:40:00Z",
    },
    {
      mbid: "00000001-0284-4105-8000-000000000005",
      entity_type: "artist",
      entity_name: "Hollow Lake",
      work_title: "Pinegrove Demos, EP",
      isrc: "CAMTL2208109",
      registry_number: "01·284·105",
      status: "legacy",
      source: "etl",
      witness: "MusicBrainz ETL",
      country: "CA",
      release_date: "2022-09-02",
      attestation_text: null,
      updated_at: "2026-04-09T12:00:00Z",
    },
    {
      mbid: "00000001-0284-4104-8000-000000000006",
      entity_type: "artist",
      entity_name: "Eulalia Quintero",
      work_title: "Cancionero Cardinal, LP",
      isrc: "ESMAD2600077",
      registry_number: "01·284·104",
      status: "verified",
      source: "claim",
      witness: "Discos Trapecio",
      country: "ES",
      release_date: "2026-02-28",
      attestation_text:
        "Obra compuesta e interpretada íntegramente por músicos humanos en Madrid.",
      updated_at: "2026-04-10T08:15:00Z",
    },
    {
      mbid: "00000001-0284-4103-8000-000000000007",
      entity_type: "artist",
      entity_name: "Wren Aoki Ensemble",
      work_title: "Eight Studies, Two Voices, LP",
      isrc: "JPTYO2600301",
      registry_number: "01·284·103",
      status: "verified",
      source: "claim",
      witness: "Bookend Records",
      country: "JP",
      release_date: "2026-03-04",
      attestation_text:
        "Recorded live to two-track tape at Bookend Studio, Tokyo, without generative AI.",
      updated_at: "2026-04-09T18:30:00Z",
    },
    {
      mbid: "00000001-0284-4102-8000-000000000008",
      entity_type: "release_group",
      entity_name: "Various — Compilation, 2024",
      work_title: "Carbon Atlas Vol. 1, 14 tracks",
      isrc: "XXCRB2400001",
      registry_number: "01·284·102",
      status: "disputed",
      source: "dispute",
      witness: "Various",
      country: "GB",
      release_date: "2024-12-02",
      attestation_text: null,
      updated_at: "2026-04-09T15:10:00Z",
    },
    {
      mbid: "00000001-0284-4101-8000-000000000009",
      entity_type: "artist",
      entity_name: "Kasper Verlinde",
      work_title: "Tweede Helft, LP",
      isrc: "NLAMS2600204",
      registry_number: "01·284·101",
      status: "verified",
      source: "claim",
      witness: "Vlieg Records",
      country: "NL",
      release_date: "2026-01-19",
      attestation_text:
        "Human-origin attestation witnessed by Vlieg Records, Amsterdam.",
      updated_at: "2026-04-09T10:12:00Z",
    },
    {
      mbid: "00000001-0284-4100-8000-000000000010",
      entity_type: "artist",
      entity_name: "Tunde Akinjide Quartet",
      work_title: "Iju Highlife, EP",
      isrc: "NGLOS2600018",
      registry_number: "01·284·100",
      status: "verified",
      source: "claim",
      witness: "Lagos Sound",
      country: "NG",
      release_date: "2026-02-11",
      attestation_text:
        "Recorded live in Ikeja with brass, percussion, and electric guitar.",
      updated_at: "2026-04-08T19:45:00Z",
    },
    {
      mbid: "00000001-0284-4099-8000-000000000011",
      entity_type: "artist",
      entity_name: "Maja & Saskia Bauer",
      work_title: "Tonband, LP",
      isrc: "DEBER2100811",
      registry_number: "01·284·099",
      status: "legacy",
      source: "etl",
      witness: "MusicBrainz ETL",
      country: "DE",
      release_date: "2021-10-14",
      attestation_text: null,
      updated_at: "2026-04-08T14:00:00Z",
    },
    {
      mbid: "00000001-0284-4098-8000-000000000012",
      entity_type: "artist",
      entity_name: "Auriol O'Neill",
      work_title: "Stations of the Tide, LP",
      isrc: "IEDUB2600091",
      registry_number: "01·284·098",
      status: "verified",
      source: "claim",
      witness: "Loose Stone",
      country: "IE",
      release_date: "2026-03-17",
      attestation_text:
        "Composed, sung, and arranged by Auriol O'Neill in Dublin.",
      updated_at: "2026-04-08T11:20:00Z",
    },
    {
      mbid: "a74b1b7f-71a5-4011-9441-d0b5e4122711",
      entity_type: "artist",
      entity_name: "Radiohead",
      work_title: "OK Computer / Kid A (Catalog)",
      isrc: null,
      registry_number: "01·110·042",
      status: "legacy",
      source: "etl",
      witness: "MusicBrainz ETL",
      country: "GB",
      release_date: "1993-02-22",
      attestation_text: null,
      updated_at: "2026-04-01T00:00:00Z",
    },
    {
      mbid: "69158f97-4c07-4c4e-baf8-4e4ab1ed666e",
      entity_type: "artist",
      entity_name: "Boards of Canada",
      work_title: "Music Has the Right to Children (Catalog)",
      isrc: null,
      registry_number: "01·110·118",
      status: "legacy",
      source: "etl",
      witness: "MusicBrainz ETL",
      country: "GB",
      release_date: "1998-04-20",
      attestation_text: null,
      updated_at: "2026-04-01T00:00:00Z",
    },
    {
      mbid: "a6e008f3-89c4-46e4-9883-9456b2e5b27f",
      entity_type: "artist",
      entity_name: "Nils Frahm",
      work_title: "Music for Animals",
      isrc: null,
      registry_number: "01·284·054",
      status: "verified",
      source: "claim",
      witness: "LEITER",
      country: "DE",
      release_date: "2022-09-23",
      attestation_text:
        "Composed and performed on acoustic pianos and analog synthesizers in Berlin.",
      updated_at: "2026-04-05T10:00:00Z",
    },
    {
      mbid: "aea4c9b9-9f8d-49dc-b2ca-57d6f26e8634",
      entity_type: "artist",
      entity_name: "Khruangbin",
      work_title: "A LA SALA",
      isrc: null,
      registry_number: "01·284·061",
      status: "verified",
      source: "claim",
      witness: "Dead Oceans",
      country: "US",
      release_date: "2024-04-05",
      attestation_text:
        "Performed and recorded live in Burton, Texas without generative audio models.",
      updated_at: "2026-04-06T12:00:00Z",
    },
    {
      mbid: "3c591807-5a03-4539-a7b0-9a8d8c18a3f9",
      entity_type: "artist",
      entity_name: "Floating Points",
      work_title: "Cascade",
      isrc: null,
      registry_number: "01·284·072",
      status: "verified",
      source: "claim",
      witness: "Ninja Tune",
      country: "GB",
      release_date: "2024-09-13",
      attestation_text:
        "Written, programmed, and recorded on hardware synthesizers and acoustic ensembles.",
      updated_at: "2026-04-07T09:30:00Z",
    },
    {
      mbid: "a94f632e-0a64-4808-8941-81a7b3b679e8",
      entity_type: "artist",
      entity_name: "Burial",
      work_title: "Untrue (Catalog)",
      isrc: null,
      registry_number: "01·110·204",
      status: "legacy",
      source: "etl",
      witness: "MusicBrainz ETL",
      country: "GB",
      release_date: "2007-11-05",
      attestation_text: null,
      updated_at: "2026-04-01T00:00:00Z",
    },
  ];
  for (const row of initialBadges) badges.set(row.mbid, row);

  const links = new Map<string, StreamingLinkRow>();
  const seedLinks: StreamingLinkRow[] = [
    {
      entity_mbid: "00000001-0284-4109-8000-000000000001",
      entity_type: "artist",
      service: "bandcamp",
      url: "https://bandcamp.com",
      confidence: 0.99,
      resolution_status: "ok",
      source: "claim",
      resolved_at: "2026-04-11T14:22:00Z",
    },
    {
      entity_mbid: "00000001-0284-4109-8000-000000000001",
      entity_type: "artist",
      service: "spotify",
      url: "https://open.spotify.com",
      confidence: 0.95,
      resolution_status: "ok",
      source: "claim",
      resolved_at: "2026-04-11T14:22:00Z",
    },
    {
      entity_mbid: "00000001-0284-4109-8000-000000000001",
      entity_type: "artist",
      service: "apple",
      url: "https://music.apple.com",
      confidence: 0.92,
      resolution_status: "ok",
      source: "claim",
      resolved_at: "2026-04-11T14:22:00Z",
    },
  ];
  for (const link of seedLinks) {
    links.set(`${link.entity_mbid}:${link.service}`, link);
  }

  return {
    badges,
    claims: [
      {
        id: "claim-01284109",
        artist_mbid: "00000001-0284-4109-8000-000000000001",
        artist_name: "Móra Lindqvist",
        signatory_name: "Móra Anna-Lisa Lindqvist",
        signatory_email: "mora@normeditions.se",
        witness_name: "Norm Editions",
        proof_url: "https://normeditions.example/artists/mora-lindqvist",
        attestation_text:
          "I attest that every recording issued under Móra Lindqvist, including Field Notes for a Quiet Country, was composed, performed, recorded, and mixed by human beings without generative-AI audio synthesis.",
        status: "approved",
        registry_number: "01·284·109",
        created_at: "2026-04-11T14:22:00Z",
      },
    ],
    disputes: [
      {
        id: "dispute-0001",
        entity_mbid: "00000001-0284-4102-8000-000000000008",
        entity_type: "release_group",
        entity_name: "Various — Compilation, 2024 (Carbon Atlas Vol. 1)",
        reason:
          "Tracks 4 and 9 on the compilation lack verifiable studio credits or performer identities and match known synthetic generation artifacts.",
        evidence_url: "https://origin.example/audits/06",
        reporter_name: "Soil & Stem Co. Auditors",
        status: "open",
        created_at: "2026-04-09T15:10:00Z",
      },
    ],
    events: [
      {
        event_id: "evt-0001",
        entity_mbid: "00000001-0284-4109-8000-000000000001",
        entity_type: "artist",
        new_status: "verified",
        reason:
          "Signed Charter §4.2.2 attestation; witnessed by Norm Editions (ISNI 0000 0004 8221 7193).",
        actor: "artist_claim",
        occurred_at: "2026-04-11T14:22:00Z",
      },
      {
        event_id: "evt-0002",
        entity_mbid: "00000001-0284-4102-8000-000000000008",
        entity_type: "release_group",
        new_status: "disputed",
        reason:
          "Counter-claim filed during Q1 audit review; waiting for compiler response.",
        actor: "flag",
        occurred_at: "2026-04-09T15:10:00Z",
      },
      {
        event_id: "evt-0003",
        entity_mbid: "a74b1b7f-71a5-4011-9441-d0b5e4122711",
        entity_type: "artist",
        new_status: "legacy",
        reason:
          "First release documented prior to 2023-01-01 cutoff via MusicBrainz catalog.",
        actor: "etl_legacy",
        occurred_at: "2026-04-01T00:00:00Z",
      },
    ],
    links,
    audits: [
      {
        id: "audit-06",
        audit_number: "06",
        quarter: "Q1 / 2026",
        published_at: "2026-04-14",
        platform: "Spotify",
        playlist_name: "Ambient Sleep",
        total_tracks: 312,
        unverified_tracks: 114,
        hours_analysed: 41.0,
        summary:
          "114 of 312 tracks (37%) failed the Origin register check across 41 hours of audio analysed.",
      },
    ],
    auditTracks: [
      {
        id: "at-01",
        audit_id: "audit-06",
        position: 1,
        title: "Soft Rain for Studying, Vol. 47",
        artist_credit: '"Sleep Garden" · no claimed artist',
        year: 2024,
        status: "unverified",
        plays_label: "11.4M plays",
        duration_label: "3:02:00",
        mbid: null,
      },
      {
        id: "at-02",
        audit_id: "audit-06",
        position: 2,
        title: "Forest Lullaby (Generated, Pt. 8)",
        artist_credit: '"Aurora Sounds" · no claimed artist',
        year: 2024,
        status: "unverified",
        plays_label: "9.8M plays",
        duration_label: "2:14:18",
        mbid: null,
      },
      {
        id: "at-03",
        audit_id: "audit-06",
        position: 3,
        title: "Deep Sleep Soundscape №217",
        artist_credit: '"NightCalm" · no claimed artist',
        year: 2025,
        status: "unverified",
        plays_label: "8.1M plays",
        duration_label: "2:00:00",
        mbid: null,
      },
      {
        id: "at-04",
        audit_id: "audit-06",
        position: 4,
        title: "A Year, Without Hurry · Side A",
        artist_credit: "Móra Lindqvist",
        year: 2024,
        status: "verified",
        plays_label: "5.3M plays",
        duration_label: "22:14",
        mbid: "00000001-0284-4109-8000-000000000001",
      },
      {
        id: "at-05",
        audit_id: "audit-06",
        position: 5,
        title: "Calm Piano for Anxious Days",
        artist_credit: '"Hush Studio" · no claimed artist',
        year: 2024,
        status: "unverified",
        plays_label: "4.9M plays",
        duration_label: "1:42:08",
        mbid: null,
      },
      {
        id: "at-06",
        audit_id: "audit-06",
        position: 6,
        title: "Brown Noise Mountains (8 hrs)",
        artist_credit: '"Quiet Mind" · no claimed artist',
        year: 2025,
        status: "unverified",
        plays_label: "4.4M plays",
        duration_label: "8:00:00",
        mbid: null,
      },
    ],
  };
}

let memoryStore: MemoryStore = createInitialMemoryStore();

export function resetInMemoryStore(): void {
  memoryStore = createInitialMemoryStore();
}

async function getD1(): Promise<D1Database | null> {
  try {
    const cf = await import("cloudflare:workers");
    const db = (cf?.env as { DB?: D1Database } | undefined)?.DB;
    return db ?? null;
  } catch {
    return null;
  }
}

function makeRegistryNumber(seqHint: number): string {
  const num = 110 + Math.max(0, seqHint);
  const block2 = Math.floor(284 + Math.floor(num / 1000));
  const block3 = String(num % 1000).padStart(3, "0");
  return `01·${block2}·${block3}`;
}

export async function getRegistryStats(): Promise<RegistryStats> {
  const db = await getD1();
  if (db) {
    try {
      const counts = await db
        .prepare(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) AS verified,
             SUM(CASE WHEN status = 'legacy' THEN 1 ELSE 0 END) AS legacy,
             SUM(CASE WHEN status IN ('disputed', 'flagged') THEN 1 ELSE 0 END) AS disputed
           FROM badges`
        )
        .first<{
          total: number;
          verified: number | null;
          legacy: number | null;
          disputed: number | null;
        }>();
      const latestAudit = await db
        .prepare(`SELECT published_at FROM audits ORDER BY published_at DESC LIMIT 1`)
        .first<{ published_at: string }>();

      return {
        totalFilings: counts?.total ?? 0,
        verifiedCount: counts?.verified ?? 0,
        legacyCount: counts?.legacy ?? 0,
        disputedCount: counts?.disputed ?? 0,
        lastAuditDate: (latestAudit?.published_at ?? "2026-04-14").replaceAll("-", "·"),
        lastAuditor: "Soil & Stem Co.",
      };
    } catch {
      // Fall through to in-memory store if tables aren't migrated yet
    }
  }

  const all = Array.from(memoryStore.badges.values());
  return {
    totalFilings: all.length,
    verifiedCount: all.filter((b) => b.status === "verified").length,
    legacyCount: all.filter((b) => b.status === "legacy").length,
    disputedCount: all.filter((b) => b.status === "disputed" || b.status === "flagged").length,
    lastAuditDate: "2026·04·14",
    lastAuditor: "Soil & Stem Co.",
  };
}

export async function listFilings(opts?: {
  status?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<BadgeRow[]> {
  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 500);
  const offset = Math.max(opts?.offset ?? 0, 0);
  const statusFilter = opts?.status?.trim().toLowerCase();
  const query = opts?.q?.trim().toLowerCase();

  const db = await getD1();
  if (db) {
    try {
      const clauses: string[] = [];
      const params: unknown[] = [];

      if (statusFilter && statusFilter !== "all") {
        if (statusFilter === "registered" || statusFilter === "verified") {
          clauses.push(`status = 'verified'`);
        } else if (statusFilter === "disputed" || statusFilter === "flagged") {
          clauses.push(`status IN ('disputed', 'flagged')`);
        } else {
          clauses.push(`status = ?`);
          params.push(statusFilter);
        }
      }

      if (query) {
        const cleanIsrc = normalizeIsrc(query);
        clauses.push(
          `(LOWER(entity_name) LIKE ? OR LOWER(COALESCE(work_title,'')) LIKE ? OR LOWER(mbid) = ? OR UPPER(COALESCE(isrc,'')) = ?)`
        );
        params.push(`%${query}%`, `%${query}%`, query, cleanIsrc);
      }

      const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      const sql = `SELECT * FROM badges ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`;
      const res = await db
        .prepare(sql)
        .bind(...params, limit, offset)
        .all<BadgeRow>();
      return res.results ?? [];
    } catch {
      // Fallback below
    }
  }

  let rows = Array.from(memoryStore.badges.values());
  if (statusFilter && statusFilter !== "all") {
    rows = rows.filter((r) => {
      if (statusFilter === "registered" || statusFilter === "verified") {
        return r.status === "verified";
      }
      if (statusFilter === "disputed" || statusFilter === "flagged") {
        return r.status === "disputed" || r.status === "flagged";
      }
      return r.status === statusFilter;
    });
  }
  if (query) {
    const cleanIsrc = normalizeIsrc(query);
    rows = rows.filter(
      (r) =>
        r.entity_name.toLowerCase().includes(query) ||
        (r.work_title ?? "").toLowerCase().includes(query) ||
        r.mbid.toLowerCase() === query ||
        (r.isrc ?? "").toUpperCase() === cleanIsrc
    );
  }

  return rows
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(offset, offset + limit);
}

export async function getBadge(mbid: string): Promise<BadgeRow | null> {
  const key = mbid.trim();
  if (!key) return null;

  const db = await getD1();
  if (db) {
    try {
      const row = await db
        .prepare(`SELECT * FROM badges WHERE mbid = ? LIMIT 1`)
        .bind(key)
        .first<BadgeRow>();
      return row ?? null;
    } catch {
      // Fallback
    }
  }
  return memoryStore.badges.get(key) ?? null;
}

export async function getBadgesBatch(
  mbids: string[]
): Promise<Map<string, BadgeRow>> {
  const unique = Array.from(new Set(mbids.map((m) => m.trim()).filter(Boolean)));
  const map = new Map<string, BadgeRow>();
  if (unique.length === 0) return map;

  const db = await getD1();
  if (db) {
    try {
      const placeholders = unique.map(() => "?").join(", ");
      const res = await db
        .prepare(`SELECT * FROM badges WHERE mbid IN (${placeholders})`)
        .bind(...unique)
        .all<BadgeRow>();
      for (const row of res.results ?? []) {
        map.set(row.mbid, row);
      }
      return map;
    } catch {
      // Fallback
    }
  }

  for (const id of unique) {
    const found = memoryStore.badges.get(id);
    if (found) map.set(id, found);
  }
  return map;
}

export async function findByIsrc(isrc: string): Promise<BadgeRow | null> {
  const clean = normalizeIsrc(isrc);
  if (!clean) return null;

  const db = await getD1();
  if (db) {
    try {
      const row = await db
        .prepare(`SELECT * FROM badges WHERE UPPER(isrc) = ? LIMIT 1`)
        .bind(clean)
        .first<BadgeRow>();
      return row ?? null;
    } catch {
      // Fallback
    }
  }

  for (const row of memoryStore.badges.values()) {
    if ((row.isrc ?? "").toUpperCase() === clean) return row;
  }
  return null;
}

export interface CreateClaimInput {
  artistMbid: string;
  artistName: string;
  signatoryName: string;
  signatoryEmail: string;
  witnessName: string;
  workTitle?: string;
  isrc?: string;
  country?: string;
  proofUrl?: string;
  attestationText: string;
  spotifyUrl?: string;
  appleUrl?: string;
  youtubeUrl?: string;
}

export async function createClaim(input: CreateClaimInput): Promise<{
  claim: ClaimRow;
  badge: BadgeRow;
}> {
  const now = new Date().toISOString();
  const claimId = `claim-${crypto.randomUUID().slice(0, 8)}`;
  const eventId = `evt-${crypto.randomUUID().slice(0, 8)}`;
  const cleanIsrc = input.isrc?.trim() ? normalizeIsrc(input.isrc) : null;
  const existing = await getBadge(input.artistMbid);
  const existingClaimsCount = (await listClaimsCount()) + 1;
  const registryNumber =
    existing?.registry_number ?? makeRegistryNumber(existingClaimsCount);

  const nextStatus: BadgeStatus =
    existing && !resolveBadgeConflict(existing, { status: "verified", source: "claim" })
      ? existing.status
      : "verified";

  const claim: ClaimRow = {
    id: claimId,
    artist_mbid: input.artistMbid.trim(),
    artist_name: input.artistName.trim(),
    signatory_name: input.signatoryName.trim(),
    signatory_email: input.signatoryEmail.trim(),
    witness_name: input.witnessName.trim() || "Self",
    proof_url: input.proofUrl?.trim() || null,
    attestation_text: input.attestationText.trim(),
    status: "approved",
    registry_number: registryNumber,
    created_at: now,
  };

  const badge: BadgeRow = {
    mbid: input.artistMbid.trim(),
    entity_type: "artist",
    entity_name: input.artistName.trim(),
    work_title: input.workTitle?.trim() || existing?.work_title || null,
    isrc: cleanIsrc || existing?.isrc || null,
    registry_number: registryNumber,
    status: nextStatus,
    source: nextStatus === "verified" ? "claim" : existing?.source ?? "claim",
    witness: input.witnessName.trim() || "Self",
    country: input.country?.trim() || existing?.country || null,
    release_date: existing?.release_date ?? now.slice(0, 10),
    attestation_text: input.attestationText.trim(),
    updated_at: now,
  };

  const suppliedLinks: ResolvedStreamingLink[] = [];
  if (input.spotifyUrl?.trim()) {
    suppliedLinks.push({
      service: "spotify",
      label: "Spotify",
      url: normalizeStreamingUrl("spotify", input.spotifyUrl),
      source: "claim",
      confidence: 1.0,
    });
  }
  if (input.appleUrl?.trim()) {
    suppliedLinks.push({
      service: "apple",
      label: "Apple Music",
      url: normalizeStreamingUrl("apple", input.appleUrl),
      source: "claim",
      confidence: 1.0,
    });
  }
  if (input.youtubeUrl?.trim()) {
    suppliedLinks.push({
      service: "youtube_music",
      label: "YouTube Music",
      url: normalizeStreamingUrl("youtube_music", input.youtubeUrl),
      source: "claim",
      confidence: 1.0,
    });
  }

  const db = await getD1();
  if (db) {
    await db
      .prepare(
        `INSERT INTO claims (id, artist_mbid, artist_name, signatory_name, signatory_email, witness_name, proof_url, attestation_text, status, registry_number, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        claim.id,
        claim.artist_mbid,
        claim.artist_name,
        claim.signatory_name,
        claim.signatory_email,
        claim.witness_name,
        claim.proof_url,
        claim.attestation_text,
        claim.status,
        claim.registry_number,
        claim.created_at
      )
      .run();

    await db
      .prepare(
        `INSERT INTO badges (mbid, entity_type, entity_name, work_title, isrc, registry_number, status, source, witness, country, release_date, attestation_text, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(mbid) DO UPDATE SET
           entity_name = excluded.entity_name,
           work_title = COALESCE(excluded.work_title, badges.work_title),
           isrc = COALESCE(excluded.isrc, badges.isrc),
           registry_number = excluded.registry_number,
           status = excluded.status,
           source = excluded.source,
           witness = excluded.witness,
           country = COALESCE(excluded.country, badges.country),
           attestation_text = excluded.attestation_text,
           updated_at = excluded.updated_at`
      )
      .bind(
        badge.mbid,
        badge.entity_type,
        badge.entity_name,
        badge.work_title,
        badge.isrc,
        badge.registry_number,
        badge.status,
        badge.source,
        badge.witness,
        badge.country,
        badge.release_date,
        badge.attestation_text,
        badge.updated_at
      )
      .run();

    await db
      .prepare(
        `INSERT INTO verification_events (event_id, entity_mbid, entity_type, new_status, reason, actor, occurred_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        eventId,
        badge.mbid,
        "artist",
        badge.status,
        `Signed Charter §4.2.2 attestation by ${claim.signatory_name}; witnessed by ${claim.witness_name}.`,
        "artist_claim",
        now
      )
      .run();
  } else {
    memoryStore.claims.unshift(claim);
    memoryStore.badges.set(badge.mbid, badge);
    memoryStore.events.unshift({
      event_id: eventId,
      entity_mbid: badge.mbid,
      entity_type: "artist",
      new_status: badge.status,
      reason: `Signed Charter §4.2.2 attestation by ${claim.signatory_name}; witnessed by ${claim.witness_name}.`,
      actor: "artist_claim",
      occurred_at: now,
    });
  }

  if (suppliedLinks.length > 0) {
    await saveStreamingLinks(badge.mbid, "artist", suppliedLinks);
  }

  return { claim, badge };
}

async function listClaimsCount(): Promise<number> {
  const db = await getD1();
  if (db) {
    try {
      const row = await db
        .prepare(`SELECT COUNT(*) AS cnt FROM claims`)
        .first<{ cnt: number }>();
      return row?.cnt ?? 0;
    } catch {
      // Fallback
    }
  }
  return memoryStore.claims.length;
}

export interface CreateDisputeInput {
  entityMbid: string;
  entityType: "artist" | "release_group" | "recording";
  entityName: string;
  reason: string;
  evidenceUrl?: string;
  reporterName?: string;
}

export async function createDispute(input: CreateDisputeInput): Promise<{
  dispute: DisputeRow;
  badge: BadgeRow;
}> {
  const now = new Date().toISOString();
  const id = `dispute-${crypto.randomUUID().slice(0, 8)}`;
  const eventId = `evt-${crypto.randomUUID().slice(0, 8)}`;
  const existing = await getBadge(input.entityMbid);
  const registryNumber =
    existing?.registry_number ??
    makeRegistryNumber(memoryStore.badges.size + 10);

  const dispute: DisputeRow = {
    id,
    entity_mbid: input.entityMbid.trim(),
    entity_type: input.entityType,
    entity_name: input.entityName.trim(),
    reason: input.reason.trim(),
    evidence_url: input.evidenceUrl?.trim() || null,
    reporter_name: input.reporterName?.trim() || "Public submission",
    status: "open",
    created_at: now,
  };

  const badge: BadgeRow = {
    mbid: input.entityMbid.trim(),
    entity_type: input.entityType,
    entity_name: input.entityName.trim(),
    work_title: existing?.work_title ?? null,
    isrc: existing?.isrc ?? null,
    registry_number: registryNumber,
    status: "disputed",
    source: "dispute",
    witness: existing?.witness ?? dispute.reporter_name,
    country: existing?.country ?? null,
    release_date: existing?.release_date ?? now.slice(0, 10),
    attestation_text: existing?.attestation_text ?? null,
    updated_at: now,
  };

  const db = await getD1();
  if (db) {
    await db
      .prepare(
        `INSERT INTO disputes (id, entity_mbid, entity_type, entity_name, reason, evidence_url, reporter_name, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        dispute.id,
        dispute.entity_mbid,
        dispute.entity_type,
        dispute.entity_name,
        dispute.reason,
        dispute.evidence_url,
        dispute.reporter_name,
        dispute.status,
        dispute.created_at
      )
      .run();

    await db
      .prepare(
        `INSERT INTO badges (mbid, entity_type, entity_name, work_title, isrc, registry_number, status, source, witness, country, release_date, attestation_text, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(mbid) DO UPDATE SET
           status = 'disputed',
           source = 'dispute',
           updated_at = excluded.updated_at`
      )
      .bind(
        badge.mbid,
        badge.entity_type,
        badge.entity_name,
        badge.work_title,
        badge.isrc,
        badge.registry_number,
        badge.status,
        badge.source,
        badge.witness,
        badge.country,
        badge.release_date,
        badge.attestation_text,
        badge.updated_at
      )
      .run();

    await db
      .prepare(
        `INSERT INTO verification_events (event_id, entity_mbid, entity_type, new_status, reason, actor, occurred_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        eventId,
        badge.mbid,
        badge.entity_type,
        "disputed",
        dispute.reason,
        "flag",
        now
      )
      .run();
  } else {
    memoryStore.disputes.unshift(dispute);
    memoryStore.badges.set(badge.mbid, badge);
    memoryStore.events.unshift({
      event_id: eventId,
      entity_mbid: badge.mbid,
      entity_type: badge.entity_type,
      new_status: "disputed",
      reason: dispute.reason,
      actor: "flag",
      occurred_at: now,
    });
  }

  return { dispute, badge };
}

export async function listDisputes(): Promise<DisputeRow[]> {
  const db = await getD1();
  if (db) {
    try {
      const res = await db
        .prepare(`SELECT * FROM disputes ORDER BY created_at DESC LIMIT 100`)
        .all<DisputeRow>();
      return res.results ?? [];
    } catch {
      // Fallback
    }
  }
  return [...memoryStore.disputes].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
}

export async function getEventsForEntity(
  mbid: string
): Promise<VerificationEventRow[]> {
  const key = mbid.trim();
  const db = await getD1();
  if (db) {
    try {
      const res = await db
        .prepare(
          `SELECT * FROM verification_events WHERE entity_mbid = ? ORDER BY occurred_at DESC LIMIT 25`
        )
        .bind(key)
        .all<VerificationEventRow>();
      return res.results ?? [];
    } catch {
      // Fallback
    }
  }
  return memoryStore.events
    .filter((e) => e.entity_mbid === key)
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function getCachedStreamingLinks(
  mbid: string
): Promise<StreamingLinkRow[]> {
  const key = mbid.trim();
  const db = await getD1();
  if (db) {
    try {
      const res = await db
        .prepare(`SELECT * FROM streaming_links WHERE entity_mbid = ?`)
        .bind(key)
        .all<StreamingLinkRow>();
      return res.results ?? [];
    } catch {
      // Fallback
    }
  }
  const rows: StreamingLinkRow[] = [];
  for (const row of memoryStore.links.values()) {
    if (row.entity_mbid === key) rows.push(row);
  }
  return rows;
}

export async function saveStreamingLinks(
  mbid: string,
  entityType: string,
  links: Array<{
    service: StreamingService;
    url: string | null;
    source: string;
    confidence?: number;
    resolutionStatus?: "ok" | "not_found" | "error";
  }>
): Promise<void> {
  if (links.length === 0) return;
  const now = new Date().toISOString();
  const db = await getD1();

  for (const link of links) {
    const row: StreamingLinkRow = {
      entity_mbid: mbid,
      entity_type: entityType,
      service: link.service,
      url: link.url,
      confidence: link.confidence ?? null,
      resolution_status:
        link.resolutionStatus ?? (link.url ? "ok" : "not_found"),
      source: link.source,
      resolved_at: now,
    };

    if (db) {
      try {
        await db
          .prepare(
            `INSERT INTO streaming_links (entity_mbid, entity_type, service, url, confidence, resolution_status, source, resolved_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(entity_mbid, service) DO UPDATE SET
               url = excluded.url,
               confidence = excluded.confidence,
               resolution_status = excluded.resolution_status,
               source = excluded.source,
               resolved_at = excluded.resolved_at`
          )
          .bind(
            row.entity_mbid,
            row.entity_type,
            row.service,
            row.url,
            row.confidence,
            row.resolution_status,
            row.source,
            row.resolved_at
          )
          .run();
        continue;
      } catch {
        // Fallback
      }
    }
    memoryStore.links.set(`${mbid}:${link.service}`, row);
  }
}

export async function listAudits(): Promise<AuditRow[]> {
  const db = await getD1();
  if (db) {
    try {
      const res = await db
        .prepare(`SELECT * FROM audits ORDER BY published_at DESC`)
        .all<AuditRow>();
      return res.results ?? [];
    } catch {
      // Fallback
    }
  }
  return [...memoryStore.audits];
}

export async function getAudit(
  id: string
): Promise<{ audit: AuditRow; tracks: AuditTrackRow[] } | null> {
  const db = await getD1();
  if (db) {
    try {
      const audit = await db
        .prepare(`SELECT * FROM audits WHERE id = ? LIMIT 1`)
        .bind(id)
        .first<AuditRow>();
      if (!audit) return null;
      const tracks = await db
        .prepare(
          `SELECT * FROM audit_tracks WHERE audit_id = ? ORDER BY position ASC`
        )
        .bind(id)
        .all<AuditTrackRow>();
      return { audit, tracks: tracks.results ?? [] };
    } catch {
      // Fallback
    }
  }
  const audit = memoryStore.audits.find((a) => a.id === id);
  if (!audit) return null;
  return {
    audit,
    tracks: memoryStore.auditTracks
      .filter((t) => t.audit_id === id)
      .sort((a, b) => a.position - b.position),
  };
}

function escapeCsvCell(value: string | null | undefined): string {
  const str = value ?? "";
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function exportFilingsCsv(filings: BadgeRow[]): string {
  const header = [
    "registry_number",
    "mbid",
    "entity_type",
    "entity_name",
    "work_title",
    "isrc",
    "status",
    "source",
    "witness",
    "country",
    "release_date",
    "updated_at",
  ].join(",");

  const lines = filings.map((f) =>
    [
      escapeCsvCell(f.registry_number),
      escapeCsvCell(f.mbid),
      escapeCsvCell(f.entity_type),
      escapeCsvCell(f.entity_name),
      escapeCsvCell(f.work_title),
      escapeCsvCell(f.isrc),
      escapeCsvCell(f.status),
      escapeCsvCell(f.source),
      escapeCsvCell(f.witness),
      escapeCsvCell(f.country),
      escapeCsvCell(f.release_date),
      escapeCsvCell(f.updated_at),
    ].join(",")
  );

  return [header, ...lines].join("\r\n");
}
