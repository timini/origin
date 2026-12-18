import type { D1Database } from "./env";
import { normalizeIsrc } from "../../web/lib/musicbrainz";
import {
  normalizeStreamingUrl,
  type ResolvedStreamingLink,
  type StreamingService,
} from "../../web/lib/deeplinks";
import {
  badgeStatusToStampKind,
  exportFilingsCsv,
  resolveBadgeConflict,
  type AuditRow,
  type AuditTrackRow,
  type BadgeRow,
  type BadgeStatus,
  type ClaimRow,
  type CreateClaimInput,
  type CreateDisputeInput,
  type DisputeRow,
  type RegistryStats,
  type StreamingLinkRow,
  type VerificationEventRow,
} from "../../web/lib/db";

export {
  badgeStatusToStampKind,
  exportFilingsCsv,
  resolveBadgeConflict,
  type AuditRow,
  type AuditTrackRow,
  type BadgeRow,
  type BadgeStatus,
  type ClaimRow,
  type CreateClaimInput,
  type CreateDisputeInput,
  type DisputeRow,
  type RegistryStats,
  type StreamingLinkRow,
  type VerificationEventRow,
};

function makeRegistryNumber(seqHint: number): string {
  const num = 110 + Math.max(0, seqHint);
  const block2 = Math.floor(284 + Math.floor(num / 1000));
  const block3 = String(num % 1000).padStart(3, "0");
  return `01·${block2}·${block3}`;
}

export async function getRegistryStats(db: D1Database): Promise<RegistryStats> {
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
}

export async function listFilings(
  db: D1Database,
  opts?: {
    status?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }
): Promise<BadgeRow[]> {
  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 500);
  const offset = Math.max(opts?.offset ?? 0, 0);
  const statusFilter = opts?.status?.trim().toLowerCase();
  const query = opts?.q?.trim().toLowerCase();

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
}

export async function getBadge(
  db: D1Database,
  mbid: string
): Promise<BadgeRow | null> {
  const key = mbid.trim();
  if (!key) return null;
  const row = await db
    .prepare(`SELECT * FROM badges WHERE mbid = ? LIMIT 1`)
    .bind(key)
    .first<BadgeRow>();
  return row ?? null;
}

export async function getBadgesBatch(
  db: D1Database,
  mbids: string[]
): Promise<Map<string, BadgeRow>> {
  const unique = Array.from(new Set(mbids.map((m) => m.trim()).filter(Boolean)));
  const map = new Map<string, BadgeRow>();
  if (unique.length === 0) return map;

  const placeholders = unique.map(() => "?").join(", ");
  const res = await db
    .prepare(`SELECT * FROM badges WHERE mbid IN (${placeholders})`)
    .bind(...unique)
    .all<BadgeRow>();
  for (const row of res.results ?? []) {
    map.set(row.mbid, row);
  }
  return map;
}

export async function findByIsrc(
  db: D1Database,
  isrc: string
): Promise<BadgeRow | null> {
  const clean = normalizeIsrc(isrc);
  if (!clean) return null;
  const row = await db
    .prepare(`SELECT * FROM badges WHERE UPPER(isrc) = ? LIMIT 1`)
    .bind(clean)
    .first<BadgeRow>();
  return row ?? null;
}

export async function createClaim(
  db: D1Database,
  input: CreateClaimInput
): Promise<{ claim: ClaimRow; badge: BadgeRow }> {
  const now = new Date().toISOString();
  const claimId = `claim-${crypto.randomUUID().slice(0, 8)}`;
  const eventId = `evt-${crypto.randomUUID().slice(0, 8)}`;
  const cleanIsrc = input.isrc?.trim() ? normalizeIsrc(input.isrc) : null;
  const existing = await getBadge(db, input.artistMbid);
  const cntRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM claims`)
    .first<{ cnt: number }>();
  const registryNumber =
    existing?.registry_number ?? makeRegistryNumber((cntRow?.cnt ?? 0) + 1);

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

  if (suppliedLinks.length > 0) {
    await saveStreamingLinks(db, badge.mbid, "artist", suppliedLinks);
  }

  return { claim, badge };
}

export async function createDispute(
  db: D1Database,
  input: CreateDisputeInput
): Promise<{ dispute: DisputeRow; badge: BadgeRow }> {
  const now = new Date().toISOString();
  const id = `dispute-${crypto.randomUUID().slice(0, 8)}`;
  const eventId = `evt-${crypto.randomUUID().slice(0, 8)}`;
  const existing = await getBadge(db, input.entityMbid);
  const cntRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM badges`)
    .first<{ cnt: number }>();
  const registryNumber =
    existing?.registry_number ?? makeRegistryNumber((cntRow?.cnt ?? 18) + 10);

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

  return { dispute, badge };
}

export async function listDisputes(db: D1Database): Promise<DisputeRow[]> {
  const res = await db
    .prepare(`SELECT * FROM disputes ORDER BY created_at DESC LIMIT 100`)
    .all<DisputeRow>();
  return res.results ?? [];
}

export async function getEventsForEntity(
  db: D1Database,
  mbid: string
): Promise<VerificationEventRow[]> {
  const res = await db
    .prepare(
      `SELECT * FROM verification_events WHERE entity_mbid = ? ORDER BY occurred_at DESC LIMIT 25`
    )
    .bind(mbid.trim())
    .all<VerificationEventRow>();
  return res.results ?? [];
}

export async function getCachedStreamingLinks(
  db: D1Database,
  mbid: string
): Promise<StreamingLinkRow[]> {
  const res = await db
    .prepare(`SELECT * FROM streaming_links WHERE entity_mbid = ?`)
    .bind(mbid.trim())
    .all<StreamingLinkRow>();
  return res.results ?? [];
}

export async function saveStreamingLinks(
  db: D1Database,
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

  for (const link of links) {
    const resolutionStatus =
      link.resolutionStatus ?? (link.url ? "ok" : "not_found");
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
        mbid,
        entityType,
        link.service,
        link.url,
        link.confidence ?? null,
        resolutionStatus,
        link.source,
        now
      )
      .run();
  }
}

export async function listAudits(db: D1Database): Promise<AuditRow[]> {
  const res = await db
    .prepare(`SELECT * FROM audits ORDER BY published_at DESC`)
    .all<AuditRow>();
  return res.results ?? [];
}

export async function getAudit(
  db: D1Database,
  id: string
): Promise<{ audit: AuditRow; tracks: AuditTrackRow[] } | null> {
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
}
