import { StatusPill } from "@/components/StatusPill";
import { getAudit, listAudits } from "@/lib/db";
import { BatchAuditTool } from "./BatchAuditTool";

export const dynamic = "force-dynamic";

export default async function AuditsPage() {
  const audits = await listAudits();
  const featured = audits[0] ? await getAudit(audits[0].id) : null;
  const audit = featured?.audit;
  const tracks = featured?.tracks ?? [];
  const pct = audit
    ? Math.round((audit.unverified_tracks / audit.total_tracks) * 100)
    : 37;

  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Audits</span>
            <span className="dotsep">/</span>
            <span>Quarterly Streaming Checks</span>
          </div>
          <h1>Public catalog audits.</h1>
          <p className="lede">
            Each quarter, Origin audits a high-traffic streaming playlist
            against human-origin filings and MusicBrainz release dates.
          </p>
        </div>
      </section>

      <section style={{ padding: "40px 0 80px" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          {audit ? (
            <div className="audit-card">
              <div className="audit-head">
                <div>
                  <div className="label-top">
                    {audit.quarter} · published {audit.published_at} · audit №{" "}
                    {audit.audit_number}
                  </div>
                  <h3>
                    {audit.platform} ·{" "}
                    <i>&ldquo;{audit.playlist_name}&rdquo;</i>.
                    <br />
                    {audit.total_tracks} tracks. {audit.hours_analysed} hrs analysed.
                  </h3>
                </div>
                <div className="stat">
                  <div className="big">{pct}%</div>
                  <div className="meta">
                    {audit.unverified_tracks} of {audit.total_tracks} tracks
                    <br />
                    have no human signatory
                  </div>
                </div>
              </div>

              <div className="audit-rows" style={{ overflowX: "auto" }}>
                <table className="ledger-table">
                  <tbody>
                    {tracks.map((t) => (
                      <tr key={t.id}>
                        <td className="num" style={{ width: 64 }}>
                          {String(t.position).padStart(2, "0")}
                        </td>
                        <td className="title">
                          {t.mbid ? (
                            <a href={`/artist/${t.mbid}`} className="btn-link">
                              {t.title}
                            </a>
                          ) : (
                            t.title
                          )}
                          <div className="a">
                            {t.artist_credit}
                            {t.year ? ` · ${t.year}` : ""}
                          </div>
                        </td>
                        <td>
                          <StatusPill
                            status={
                              t.status === "verified" ? "verified" : "unverified"
                            }
                          />
                        </td>
                        <td className="r num">{t.plays_label ?? "—"}</td>
                        <td className="r num">{t.duration_label ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ledger-foot">
                <span>{audit.summary}</span>
                <span>Methodology: Origin Charter § 5.1</span>
              </div>
            </div>
          ) : null}

          <BatchAuditTool />
        </div>
      </section>
    </main>
  );
}
