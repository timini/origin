import { Button, KeyValue, OriginStamp } from "@pulse/ui";
import { AttestationDownloadButton } from "@/components/AttestationDownloadButton";
import { StatusPill } from "@/components/StatusPill";
import { StreamingLinksBar } from "@/components/StreamingLinksBar";
import {
  badgeStatusToStampKind,
  getBadge,
  getCachedStreamingLinks,
  getEventsForEntity,
  listDisputes,
  saveStreamingLinks,
  type BadgeStatus,
} from "@/lib/db";
import {
  extractLinksFromRelations,
  resolveAppleMusicLink,
  type ResolvedStreamingLink,
  type StreamingService,
} from "@/lib/deeplinks";
import {
  computeLegacyStatus,
  formatIsrc,
  getMusicBrainzArtist,
} from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

export default async function ArtistDossierPage({
  params,
}: {
  params: Promise<{ mbid: string }>;
}) {
  const { mbid: rawMbid } = await params;
  const mbid = decodeURIComponent(rawMbid).trim();

  const [badge, mbArtist, cachedLinks, events, allDisputes] = await Promise.all([
    getBadge(mbid),
    getMusicBrainzArtist(mbid),
    getCachedStreamingLinks(mbid),
    getEventsForEntity(mbid),
    listDisputes(),
  ]);

  const entityDisputes = allDisputes.filter((d) => d.entity_mbid === mbid);

  if (!badge && !mbArtist) {
    return (
      <main>
        <section className="page-header">
          <div className="wrap">
            <div className="sx">
              <span>§ Dossier</span>
              <span className="dotsep">/</span>
              <span>404 · Record not found</span>
            </div>
            <h1>No artist record found.</h1>
            <p className="lede" style={{ marginBottom: 24 }}>
              No local Origin filing or MusicBrainz artist exists for MBID{" "}
              <code className="mono">{mbid}</code>.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Button href="/search">Return to search →</Button>
              <Button variant="ghost" href="/register">
                Browse register
              </Button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const artistName = mbArtist?.name ?? badge?.entity_name ?? "Unknown artist";
  const lifeBegin = mbArtist?.["life-span"]?.begin ?? badge?.release_date ?? null;
  const effectiveStatus: BadgeStatus =
    badge?.status ?? computeLegacyStatus(lifeBegin);
  const stampKind = badgeStatusToStampKind(effectiveStatus);
  const country = mbArtist?.country ?? badge?.country ?? "—";
  const isni = mbArtist?.isnis?.[0] ?? null;

  // Merge streaming links: D1 cache + MusicBrainz rels + lazy iTunes Apple Music lookup
  const mergedLinks = new Map<StreamingService, ResolvedStreamingLink>();
  for (const row of cachedLinks) {
    if (row.resolution_status === "ok" && row.url) {
      const svc = row.service as StreamingService;
      const labels: Record<string, string> = {
        spotify: "Spotify",
        apple: "Apple Music",
        youtube_music: "YouTube Music",
        bandcamp: "Bandcamp",
        discogs: "Discogs",
        wikidata: "Wikidata",
        official: "Official site",
      };
      mergedLinks.set(svc, {
        service: svc,
        label: labels[svc] ?? svc,
        url: row.url,
        source:
          row.source === "claim" ||
          row.source === "wikidata" ||
          row.source === "api_search"
            ? row.source
            : "mb_url",
        confidence: row.confidence ?? 0.9,
      });
    }
  }

  for (const relLink of extractLinksFromRelations(mbArtist?.relations)) {
    if (!mergedLinks.has(relLink.service)) {
      mergedLinks.set(relLink.service, relLink);
    }
  }

  const hasNegativeAppleCache = cachedLinks.some(
    (c) => c.service === "apple" && c.resolution_status === "not_found"
  );
  if (!mergedLinks.has("apple") && !hasNegativeAppleCache && artistName !== "Unknown artist") {
    const appleResolved = await resolveAppleMusicLink({
      isrc: badge?.isrc,
      artistName,
      entityType: "artist",
    });
    if (appleResolved.status === "ok") {
      mergedLinks.set("apple", {
        service: "apple",
        label: "Apple Music",
        url: appleResolved.url,
        source: "api_search",
        confidence: appleResolved.confidence,
      });
      await saveStreamingLinks(mbid, "artist", [
        {
          service: "apple",
          url: appleResolved.url,
          source: "api_search",
          confidence: appleResolved.confidence,
          resolutionStatus: "ok",
        },
      ]);
    } else if (appleResolved.status === "not_found") {
      await saveStreamingLinks(mbid, "artist", [
        {
          service: "apple",
          url: null,
          source: "api_search",
          resolutionStatus: "not_found",
        },
      ]);
    }
  }

  const releaseGroups = (mbArtist?.["release-groups"] ?? [])
    .slice()
    .sort((a, b) =>
      (b["first-release-date"] ?? "").localeCompare(a["first-release-date"] ?? "")
    )
    .slice(0, 24);

  return (
    <main>
      <section style={{ padding: "48px 0 36px" }}>
        <div className="wrap">
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              fontFamily: "var(--mono)",
              fontSize: 11,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--ink-mute)",
              marginBottom: 14,
            }}
          >
            <span>§ Public Dossier</span>
            <span className="dotsep">/</span>
            <span>MBID {mbid}</span>
            {badge?.registry_number ? (
              <>
                <span className="dotsep">/</span>
                <span>Registry № {badge.registry_number}</span>
              </>
            ) : null}
          </div>

          <div className="sample-card">
            <div
              style={{
                padding: "36px 40px",
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <h1 style={{ fontSize: "clamp(34px, 4.4vw, 56px)", lineHeight: 0.98 }}>
                {artistName}
              </h1>

              <p className="soft" style={{ fontSize: 15.5, maxWidth: "56ch", lineHeight: 1.55 }}>
                {mbArtist?.disambiguation
                  ? `${mbArtist.disambiguation}. `
                  : ""}
                {badge?.work_title ? `Featured filing: ${badge.work_title}. ` : ""}
                {effectiveStatus === "verified"
                  ? "Claimed profile with a signed public human-origin attestation."
                  : effectiveStatus === "legacy"
                    ? "Verified Legacy Human under the pre-2023 release cutoff rule."
                    : effectiveStatus === "disputed" || effectiveStatus === "flagged"
                      ? "Active public dispute attached to this registry entry."
                      : "Unverified in the Origin register. If you represent this artist, claim this profile below."}
              </p>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <StatusPill status={effectiveStatus} />
                {badge?.witness ? (
                  <span className="pill grey">Witness: {badge.witness}</span>
                ) : null}
                {mbArtist?.tags?.slice(0, 3).map((tag) => (
                  <span key={tag.name} className="pill ink">
                    {tag.name}
                  </span>
                ))}
              </div>

              <div className="kv-grid-2">
                <KeyValue label="MusicBrainz ID" value={mbid} mono />
                <KeyValue label="ISNI" value={isni ?? "—"} mono />
                <KeyValue label="Country" value={country} />
                <KeyValue
                  label="Active / Founded"
                  value={
                    mbArtist?.["life-span"]?.begin
                      ? `${mbArtist["life-span"].begin}${mbArtist["life-span"].end ? ` — ${mbArtist["life-span"].end}` : " — present"}`
                      : badge?.release_date ?? "—"
                  }
                  mono
                />
                <KeyValue
                  label="Registry №"
                  value={badge?.registry_number ?? "Unassigned"}
                  mono
                />
                <KeyValue
                  label="Sample ISRC"
                  value={badge?.isrc ? formatIsrc(badge.isrc) : "—"}
                  mono
                />
              </div>

              {badge?.attestation_text ? (
                <blockquote
                  style={{
                    margin: "8px 0 0",
                    padding: "16px 20px",
                    background: "var(--paper-2)",
                    borderLeft: "3px solid var(--stamp-blue)",
                    fontSize: 14.5,
                    lineHeight: 1.55,
                    color: "var(--ink)",
                  }}
                >
                  <div
                    className="mono dim"
                    style={{ fontSize: 11, textTransform: "uppercase", marginBottom: 6 }}
                  >
                    Signed Charter §4.2.2 Attestation
                  </div>
                  &ldquo;{badge.attestation_text}&rdquo;
                </blockquote>
              ) : null}

              {entityDisputes.length > 0 ? (
                <div
                  style={{
                    padding: "16px 20px",
                    background: "var(--stamp-red-tint)",
                    border: "1px solid var(--stamp-red)",
                    fontSize: 14,
                  }}
                >
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      textTransform: "uppercase",
                      color: "var(--stamp-red)",
                      fontWeight: 600,
                      marginBottom: 6,
                    }}
                  >
                    Open Public Dispute
                  </div>
                  {entityDisputes.map((d) => (
                    <p key={d.id} style={{ marginBottom: 6 }}>
                      <strong>{d.reporter_name ?? "Auditor"}:</strong> {d.reason}
                    </p>
                  ))}
                </div>
              ) : null}

              <div style={{ marginTop: 8 }}>
                <div
                  className="mono dim"
                  style={{
                    fontSize: 11,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    marginBottom: 10,
                  }}
                >
                  Outbound streaming &amp; reference links (ADR-0003)
                </div>
                <StreamingLinksBar links={Array.from(mergedLinks.values())} />
              </div>

              <div
                className="no-print"
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 14,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <Button
                  href={`/verify?mbid=${encodeURIComponent(mbid)}&name=${encodeURIComponent(artistName)}`}
                >
                  {effectiveStatus === "verified"
                    ? "Update attestation →"
                    : "Claim & verify this profile →"}
                </Button>
                <Button
                  variant="ghost"
                  href={`/disputes?mbid=${encodeURIComponent(mbid)}&name=${encodeURIComponent(artistName)}`}
                >
                  File a dispute
                </Button>
                <AttestationDownloadButton
                  payload={{
                    mbid,
                    name: artistName,
                    registryNumber: badge?.registry_number,
                    status: effectiveStatus,
                    witness: badge?.witness,
                    attestationText: badge?.attestation_text,
                    updatedAt: badge?.updated_at,
                    isrc: badge?.isrc,
                    charter: "v.2026.04",
                  }}
                />
                <a
                  href={`/api/v1/artists/${encodeURIComponent(mbid)}`}
                  className="btn-link"
                >
                  JSON API ↗
                </a>
              </div>
            </div>

            <div className="stamp-pane">
              <OriginStamp
                kind={stampKind}
                serial={
                  badge?.registry_number
                    ? `№ ${badge.registry_number}`
                    : undefined
                }
                date={
                  badge?.updated_at
                    ? badge.updated_at.slice(0, 10).replaceAll("-", " · ")
                    : undefined
                }
                size={180}
              />
              <div
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: 11,
                  color: "var(--ink-mute)",
                  textAlign: "center",
                  lineHeight: 1.5,
                }}
              >
                {effectiveStatus === "verified"
                  ? `WITNESSED BY ${badge?.witness ?? "SELF"}`
                  : effectiveStatus === "legacy"
                    ? "PRE-2023 CUTOFF RULE"
                    : effectiveStatus === "disputed"
                      ? "UNDER PUBLIC REVIEW"
                      : "NO SIGNATORY ON FILE"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {releaseGroups.length > 0 ? (
        <section style={{ padding: "24px 0 48px" }}>
          <div className="wrap">
            <h2 style={{ fontSize: 28, marginBottom: 16 }}>
              Discography ({releaseGroups.length})
            </h2>
            <div
              tabIndex={0}
              role="region"
              aria-label="Artist discography"
              className="table-scroll-region"
            >
              <table className="ledger-table responsive-stack">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Format</th>
                    <th>First release date</th>
                    <th className="r">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {releaseGroups.map((rg) => {
                    const rgStatus =
                      effectiveStatus === "verified" ||
                      effectiveStatus === "disputed"
                        ? effectiveStatus
                        : computeLegacyStatus(rg["first-release-date"]);
                    return (
                      <tr key={rg.id}>
                        <td data-label="Title">
                          <a
                            href={`/release/${rg.id}`}
                            style={{
                              fontWeight: 600,
                              textDecoration: "underline",
                              textUnderlineOffset: 3,
                            }}
                          >
                            {rg.title}
                          </a>
                        </td>
                        <td className="mono" data-label="Format">
                          {rg["primary-type"] ?? "Release"}
                        </td>
                        <td className="mono" data-label="Released">
                          {rg["first-release-date"] ?? "—"}
                        </td>
                        <td className="r" data-label="Status">
                          <StatusPill status={rgStatus} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}

      {events.length > 0 ? (
        <section style={{ padding: "16px 0 72px" }}>
          <div className="wrap">
            <h2 style={{ fontSize: 24, marginBottom: 16 }}>
              Verification Audit Trail ({events.length})
            </h2>
            <div className="table-scroll-region" tabIndex={0} role="region" aria-label="Verification event history">
              <table className="ledger-table responsive-stack">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Reason</th>
                    <th className="r">Assigned status</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.event_id}>
                      <td className="mono" style={{ fontSize: 12.5 }} data-label="Timestamp">
                        {ev.occurred_at.slice(0, 19).replace("T", " ")} UTC
                      </td>
                      <td className="mono" data-label="Actor">
                        {ev.actor}
                      </td>
                      <td data-label="Reason">{ev.reason ?? "—"}</td>
                      <td className="r" data-label="Status">
                        <StatusPill
                          status={
                            ev.new_status === "verified" ||
                            ev.new_status === "legacy" ||
                            ev.new_status === "disputed" ||
                            ev.new_status === "flagged"
                              ? ev.new_status
                              : "unverified"
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
