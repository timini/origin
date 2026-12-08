import { Button, KeyValue, OriginStamp } from "@pulse/ui";
import { StatusPill } from "@/components/StatusPill";
import { StreamingLinksBar } from "@/components/StreamingLinksBar";
import { badgeStatusToStampKind, getBadge, type BadgeStatus } from "@/lib/db";
import {
  extractLinksFromRelations,
  resolveAppleMusicLink,
} from "@/lib/deeplinks";
import {
  computeLegacyStatus,
  formatDurationMs,
  formatIsrc,
  getMusicBrainzRecording,
} from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

export default async function RecordingPage({
  params,
}: {
  params: Promise<{ mbid: string }>;
}) {
  const { mbid: rawMbid } = await params;
  const mbid = decodeURIComponent(rawMbid).trim();

  const [badge, rec] = await Promise.all([
    getBadge(mbid),
    getMusicBrainzRecording(mbid),
  ]);

  if (!badge && !rec) {
    return (
      <main>
        <section className="page-header">
          <div className="wrap">
            <div className="sx">
              <span>§ Recording</span>
              <span className="dotsep">/</span>
              <span>404 · Not found</span>
            </div>
            <h1>Recording not found.</h1>
            <p className="lede" style={{ marginBottom: 24 }}>
              No recording found for MBID <code className="mono">{mbid}</code>.
            </p>
            <Button href="/search">Return to search →</Button>
          </div>
        </section>
      </main>
    );
  }

  const title = rec?.title ?? badge?.work_title ?? "Recording";
  const artistCredit = rec?.["artist-credit"]?.[0];
  const artistName = artistCredit?.name ?? badge?.entity_name ?? "Unknown artist";
  const artistMbid = artistCredit?.artist?.id;
  const artistBadge = artistMbid ? await getBadge(artistMbid) : null;

  const firstDate =
    rec?.["first-release-date"] ?? rec?.releases?.[0]?.date ?? badge?.release_date ?? null;
  const effectiveStatus: BadgeStatus =
    badge?.status ??
    artistBadge?.status ??
    computeLegacyStatus(firstDate);

  const isrcs = rec?.isrcs ?? (badge?.isrc ? [badge.isrc] : []);
  const links = extractLinksFromRelations(rec?.relations);
  if (!links.some((l) => l.service === "apple")) {
    const apple = await resolveAppleMusicLink({
      isrc: isrcs[0],
      artistName,
      title,
      entityType: "song",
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
      <section style={{ padding: "48px 0 80px" }}>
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
            <span>§ Recording</span>
            <span className="dotsep">/</span>
            <span>MBID {mbid}</span>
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
              <h1 style={{ fontSize: "clamp(32px, 4vw, 48px)", lineHeight: 1.02 }}>
                {title}
              </h1>
              <p className="soft" style={{ fontSize: 16 }}>
                Performed by{" "}
                {artistMbid ? (
                  <a href={`/artist/${artistMbid}`} className="btn-link">
                    {artistName}
                  </a>
                ) : (
                  <strong>{artistName}</strong>
                )}
              </p>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <StatusPill status={effectiveStatus} />
                {firstDate ? (
                  <span className="pill ink">First released {firstDate}</span>
                ) : null}
              </div>

              <div className="kv-grid-2">
                <KeyValue label="Recording MBID" value={mbid} mono />
                <KeyValue
                  label="ISRC"
                  value={isrcs.length > 0 ? isrcs.map(formatIsrc).join(", ") : "—"}
                  mono
                />
                <KeyValue
                  label="Duration"
                  value={formatDurationMs(rec?.length)}
                  mono
                />
                <KeyValue
                  label="Releases"
                  value={
                    rec?.releases?.[0]?.title
                      ? rec.releases.slice(0, 3).map((r) => r.title).join(" · ")
                      : "—"
                  }
                />
              </div>

              <div>
                <div
                  className="mono dim"
                  style={{ fontSize: 11, textTransform: "uppercase", marginBottom: 10 }}
                >
                  Outbound links
                </div>
                <StreamingLinksBar links={links} />
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
                <Button
                  href={`/api/v1/works/${encodeURIComponent(isrcs[0] ?? mbid)}`}
                  variant="ghost"
                  size="sm"
                >
                  JSON record ↗
                </Button>
                <Button
                  href={`/disputes?mbid=${encodeURIComponent(mbid)}&name=${encodeURIComponent(title)}`}
                  variant="ghost"
                  size="sm"
                >
                  Flag / dispute
                </Button>
              </div>
            </div>

            <div className="stamp-pane">
              <OriginStamp kind={badgeStatusToStampKind(effectiveStatus)} size={170} />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
