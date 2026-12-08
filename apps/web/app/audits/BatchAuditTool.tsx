"use client";

import { useState, type FormEvent } from "react";
import { StatusPill, type AnyOriginStatus } from "@/components/StatusPill";

interface CheckRow {
  query: string;
  signatory: string;
  work: string;
  mbid?: string | null;
  status: AnyOriginStatus;
}

const SAMPLE_LINES = [
  "SE-ABC-26-00041",
  "Radiohead",
  "Nils Frahm",
  "US-XYZ-25-09832",
  "Ambient Sleep Synth Vol 99",
].join("\n");

export function BatchAuditTool() {
  const [input, setInput] = useState(SAMPLE_LINES);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);

  async function handleRunAudit(e: FormEvent) {
    e.preventDefault();
    const lines = input
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (lines.length === 0) return;

    setLoading(true);
    try {
      const checked: CheckRow[] = [];
      for (const line of lines) {
        const isIsrc = /^[a-z]{2}-?[a-z0-9]{3}-?\d{2}-?\d{5}$/i.test(line);
        if (isIsrc) {
          const res = await fetch(
            `/api/v1/works/${encodeURIComponent(line)}`
          );
          if (res.ok) {
            const data = (await res.json()) as {
              signatory?: string;
              work?: string;
              mbid?: string;
              status?: AnyOriginStatus;
            };
            checked.push({
              query: line,
              signatory: data.signatory ?? "Unknown",
              work: data.work ?? "—",
              mbid: data.mbid,
              status: data.status ?? "unverified",
            });
            continue;
          }
        } else {
          const res = await fetch(
            `/api/v1/search?q=${encodeURIComponent(line)}&type=artist`
          );
          if (res.ok) {
            const data = (await res.json()) as {
              localMatches?: Array<{
                mbid: string;
                entity_name: string;
                work_title?: string | null;
                status: AnyOriginStatus;
              }>;
              results?: Array<{
                mbid: string;
                name: string;
                status: AnyOriginStatus;
              }>;
            };
            const local = data.localMatches?.[0];
            const remote = data.results?.[0];
            if (local) {
              checked.push({
                query: line,
                signatory: local.entity_name,
                work: local.work_title ?? "Origin D1 filing",
                mbid: local.mbid,
                status: local.status,
              });
              continue;
            }
            if (remote) {
              checked.push({
                query: line,
                signatory: remote.name,
                work: "MusicBrainz artist",
                mbid: remote.mbid,
                status: remote.status,
              });
              continue;
            }
          }
        }

        checked.push({
          query: line,
          signatory: "No match found",
          work: "—",
          mbid: null,
          status: "unverified",
        });
      }
      setRows(checked);
    } finally {
      setLoading(false);
    }
  }

  const unverifiedCount = rows.filter(
    (r) => r.status === "unverified" || r.status === "disputed" || r.status === "flagged"
  ).length;
  const pct = rows.length > 0 ? Math.round((unverifiedCount / rows.length) * 100) : 0;

  return (
    <div className="card bordered-ink" style={{ padding: "28px 32px" }}>
      <div className="mono dim" style={{ fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>
        Interactive Tool · Live Playlist &amp; Catalog Checker
      </div>
      <h3 style={{ marginBottom: 8 }}>Run a batch check against Origin + MusicBrainz</h3>
      <p className="soft" style={{ fontSize: 14.5, marginBottom: 18 }}>
        Paste up to 20 ISRCs or artist names (one per line) to check each item
        against the live D1 register and MusicBrainz cutoff rule.
      </p>

      <form onSubmit={handleRunAudit} className="origin-form" style={{ marginBottom: 24 }}>
        <div className="form-field">
          <label htmlFor="batch-audit-input">ISRCs or Artist Names</label>
          <textarea
            id="batch-audit-input"
            rows={5}
            className="mono"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </div>
        <div>
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Auditing items…" : "Run Live Audit →"}
          </button>
        </div>
      </form>

      {rows.length > 0 ? (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "12px 16px",
              background: "var(--paper-2)",
              border: "1px solid var(--ink)",
              marginBottom: 12,
              fontFamily: "var(--mono)",
              fontSize: 12.5,
            }}
          >
            <span>Checked {rows.length} entries</span>
            <strong style={{ color: unverifiedCount > 0 ? "var(--stamp-red)" : "var(--stamp-blue)" }}>
              {pct}% unverified / disputed ({unverifiedCount} of {rows.length})
            </strong>
          </div>

          <div className="table-scroll-region" tabIndex={0} role="region" aria-label="Batch audit results">
            <table className="ledger-table responsive-stack">
              <thead>
                <tr>
                  <th>Query</th>
                  <th>Matched Signatory</th>
                  <th>Source / Work</th>
                  <th className="r">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.query}-${i}`}>
                    <td className="mono" style={{ fontSize: 12.5 }} data-label="Query">
                      {r.query}
                    </td>
                    <td data-label="Signatory">
                      {r.mbid ? (
                        <a href={`/artist/${r.mbid}`} className="btn-link">
                          {r.signatory}
                        </a>
                      ) : (
                        r.signatory
                      )}
                    </td>
                    <td className="dim" data-label="Work">{r.work}</td>
                    <td className="r" data-label="Status">
                      <StatusPill status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
