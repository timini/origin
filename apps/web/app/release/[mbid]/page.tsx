import { Button, KeyValue, OriginStamp } from "@pulse/ui";
import { CoverArtImage } from "@/components/CoverArtImage";
import { StatusPill } from "@/components/StatusPill";
import { StreamingLinksBar } from "@/components/StreamingLinksBar";
import { badgeStatusToStampKind, getBadge, type BadgeStatus } from "@/lib/db";
import {
  extractLinksFromRelations,
  resolveAppleMusicLink,
} from "@/lib/deeplinks";
import {
  computeLegacyStatus,
  coverArtUrl,
  formatDurationMs,
  formatIsrc,
  getMusicBrainzReleaseGroup,
} from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

export default async function ReleasePage({
  params,
}: {
  params: Promise<{ mbid: string }>;
}) {
  const { mbid: rawMbid } = await params;
  const mbid = decodeURIComponent(rawMbid).trim();

  const [badge, rg] = await Promise.all([
    getBadge(mbid),
    getMusicBrainzReleaseGroup(mbid),
  ]);

  if (!badge && !rg) {
    return (
      <main>
        <section className="page-header">
          <div className="wrap">
            <div className="sx">
              <span>§ Release</span>
              <span className="dotsep">/</span>
              <span>404 · Not found</span>
            </div>
            <h1>Release record not found.</h1>
            <p className="lede" style={{ marginBottom: 24 }}>
              No release group was found for MusicBrainz ID{" "}
              <code className="mono">{mbid}</code>.
            </p>
            <Button href="/search">Back to search →</Button>
          </div>
        </section>
      </main>
    );
  }

  const title = rg?.title ?? badge?.work_title ?? badge?.entity_name ?? "Release";
  const artistCredit = rg?.["artist-credit"]?.[0];
  const artistName = artistCredit?.name ?? badge?.entity_name ?? "Unknown artist";
  const artistMbid = artistCredit?.artist?.id;
  const artistBadge = artistMbid ? await getBadge(artistMbid) : null;

  const releaseDate = rg?.["first-release-date"] ?? badge?.release_date ?? null;
  const effectiveStatus: BadgeStatus =
    badge?.status ??
    artistBadge?.status ??
    computeLegacyStatus(releaseDate);

  const links = extractLinksFromRelations(rg?.relations);
  if (!links.some((l) => l.service === "apple")) {
    const apple = await resolveAppleMusicLink({
      artistName,
      title,
      entityType: "album",
    });
    if (apple.status === "ok") {
      links.push({
        service: "apple",
        label: "Apple Music",
        url: apple.url,
        source: "api_search",
        confidence: apple.confidence,
      });
    }
  }

  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Release Group</span>
            <span className="dotsep">/</span>
            <span>{rg?.["primary-type"] ?? "Album"}</span>
            <span className="dotsep">/</span>
            <span>MBID {mbid}</span>
          </div>

          <div
            style={{
              display: "flex",
              gap: 32,
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <CoverArtImage
              src={coverArtUrl(mbid)}
              alt={`${title} cover art`}
              label={rg?.["primary-type"] ?? "Archival Release"}
            />

            <div style={{ flex: "1 1 340px", display: "flex", flexDirection: "column", gap: 14 }}>
              <h1 style={{ marginBottom: 4 }}>{title}</h1>
              <p className="soft" style={{ fontSize: 16 }}>
                By{" "}
                {artistMbid ? (
                  <a href={`/artist/${artistMbid}`} className="btn-link">
                    {artistName}
                  </a>
                ) : (
                  <strong>{artistName}</strong>
                )}
              </p>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <StatusPill status={effectiveStatus} />
                {releaseDate ? (
                  <span className="pill ink">Released {releaseDate}</span>
                ) : null}
              </div>

              <div className="kv-grid-2">
                <KeyValue label="Release Group MBID" value={mbid} mono />
                <KeyValue
                  label="Origin State"
                  value={
                    effectiveStatus === "legacy"
                      ? "Legacy (pre-2023 cutoff)"
                      : effectiveStatus
                  }
                />
              </div>

              <StreamingLinksBar links={links} />

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Button href={`/api/v1/works/${encodeURIComponent(mbid)}`} variant="ghost" size="sm">
                  JSON record ↗
                </Button>
                {artistMbid ? (
                  <Button
                    href={`/verify?mbid=${encodeURIComponent(artistMbid)}&name=${encodeURIComponent(artistName)}`}
                    size="sm"
                  >
                    Verify this artist →
                  </Button>
                ) : null}
              </div>
            </div>

            <div style={{ flexShrink: 0 }}>
              <OriginStamp kind={badgeStatusToStampKind(effectiveStatus)} size={150} />
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: "40px 0 80px" }}>
        <div className="wrap">
          <h2 style={{ fontSize: 26, marginBottom: 16 }}>
            Tracklist ({rg?.tracks.length ?? 0})
          </h2>
          {rg && rg.tracks.length > 0 ? (
            <div
              tabIndex={0}
              role="region"
              aria-label="Release tracklist"
              className="table-scroll-region"
            >
              <table className="ledger-table responsive-stack">
                <thead>
                  <tr>
                    <th style={{ width: 64 }}>#</th>
                    <th>Track</th>
                    <th>ISRC</th>
                    <th>Duration</th>
                    <th className="r">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rg.tracks.map((tr, idx) => {
                    const recId = tr.recording?.id;
                    const isrc = tr.recording?.isrcs?.[0];
                    return (
                      <tr key={tr.id || `${idx}-${tr.title}`}>
                        <td className="num" data-label="#">
                          {tr.number ?? idx + 1}
                        </td>
                        <td data-label="Track">
                          {recId ? (
                            <a
                              href={`/recording/${recId}`}
                              style={{
                                fontWeight: 600,
                                textDecoration: "underline",
                                textUnderlineOffset: 3,
                              }}
                            >
                              {tr.title}
                            </a>
                          ) : (
                            tr.title
                          )}
                        </td>
                        <td className="mono" style={{ fontSize: 12.5 }} data-label="ISRC">
                          {isrc ? formatIsrc(isrc) : "—"}
                        </td>
                        <td className="mono" data-label="Duration">
                          {formatDurationMs(tr.length ?? tr.recording?.length)}
                        </td>
                        <td className="r" data-label="Status">
                          <StatusPill status={effectiveStatus} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="soft">
              No detailed pressing tracklist returned by MusicBrainz for this
              release group.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
