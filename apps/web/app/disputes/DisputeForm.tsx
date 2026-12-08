"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function DisputeForm({
  initialMbid = "",
  initialName = "",
}: {
  initialMbid?: string;
  initialName?: string;
}) {
  const router = useRouter();
  const [entityMbid, setEntityMbid] = useState(initialMbid);
  const [entityType, setEntityType] = useState<"artist" | "release_group" | "recording">("artist");
  const [entityName, setEntityName] = useState(initialName);
  const [reporterName, setReporterName] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityMbid,
          entityType,
          entityName,
          reporterName,
          evidenceUrl,
          reason,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Unable to submit dispute.");
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setError("Network error while filing dispute.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="origin-form card bordered-ink" style={{ padding: "28px 32px" }}>
      <h3 style={{ marginBottom: 4 }}>File a Public Counter-Claim</h3>
      <p className="soft" style={{ fontSize: 13.5 }}>
        Every dispute attaches a public rationale and marks the entry{" "}
        <strong>Disputed</strong> until reviewed.
      </p>

      <div className="form-field">
        <label htmlFor="dispute-mbid">Entity MusicBrainz UUID (MBID) *</label>
        <input
          id="dispute-mbid"
          type="text"
          required
          value={entityMbid}
          onChange={(e) => setEntityMbid(e.target.value)}
          placeholder="00000001-0284-4102-8000-000000000008"
          className="mono"
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="form-field">
          <label htmlFor="dispute-type">Entity Type</label>
          <select
            id="dispute-type"
            value={entityType}
            onChange={(e) =>
              setEntityType(
                e.target.value as "artist" | "release_group" | "recording"
              )
            }
          >
            <option value="artist">Artist</option>
            <option value="release_group">Release Group</option>
            <option value="recording">Recording</option>
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="dispute-name">Artist or Work Name *</label>
          <input
            id="dispute-name"
            type="text"
            required
            value={entityName}
            onChange={(e) => setEntityName(e.target.value)}
            placeholder="Entity name"
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="form-field">
          <label htmlFor="dispute-reporter">Your Name / Organization</label>
          <input
            id="dispute-reporter"
            type="text"
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="Optional auditor or artist name"
          />
        </div>
        <div className="form-field">
          <label htmlFor="dispute-evidence">Evidence URL</label>
          <input
            id="dispute-evidence"
            type="url"
            value={evidenceUrl}
            onChange={(e) => setEvidenceUrl(e.target.value)}
            placeholder="https://..."
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="dispute-reason">Public Rationale *</label>
        <textarea
          id="dispute-reason"
          rows={3}
          required
          minLength={12}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Explain clearly why this record should be reviewed…"
        />
      </div>

      {error ? (
        <div role="alert" style={{ color: "var(--stamp-red)", fontSize: 13 }}>
          {error}
        </div>
      ) : null}

      {done ? (
        <div role="status" style={{ color: "var(--stamp-blue)", fontSize: 13.5, fontWeight: 600 }}>
          Dispute filed and published to the public register.
        </div>
      ) : null}

      <button type="submit" className="btn" disabled={submitting}>
        {submitting ? "Submitting…" : "Publish Dispute →"}
      </button>
    </form>
  );
}
