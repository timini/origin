import { Button } from "@pulse/ui";
import { BadgeDownloadCard } from "./BadgeDownloadCard";

export default function CharterPage() {
  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Charter</span>
            <span className="dotsep">/</span>
            <span>Version 2026.04</span>
            <span className="dotsep">/</span>
            <span>CC0 1.0 Public Domain</span>
          </div>
          <h1>Origin Charter v.2026.04</h1>
          <p className="lede">
            Governing terms, verification clauses, CC0 open-data posture, and
            downloadable Origin seals for album artwork and press kits.
          </p>
        </div>
      </section>

      <section style={{ padding: "48px 0 80px" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div className="card bordered-ink" style={{ padding: "32px 36px", display: "flex", flexDirection: "column", gap: 18 }}>
            <h2>Core Clauses</h2>
            <p className="soft">
              <strong>§ 1. Canonical Public Identifiers.</strong> Every entity in
              Origin is keyed on its MusicBrainz UUID (MBID) and ISRC, never on
              proprietary streaming-platform IDs.
            </p>
            <p className="soft">
              <strong>§ 2. Affirmative Human Attestation.</strong> Registered
              works carry a signed public declaration affirming human composition
              and performance without generative-AI audio synthesis.
            </p>
            <p className="soft">
              <strong>§ 3. Pre-2023 Legacy Rule.</strong> Releases documented prior
              to 1 January 2023 receive automatic Legacy status, subject to
              upgrading via artist claim or flagging via public dispute.
            </p>
            <p className="soft">
              <strong>§ 4. CC0 Open Data &amp; Free Seal Reproduction.</strong> All
              MusicBrainz catalog records, verification states, and SVG seals
              may be inspected, mirrored, and reproduced freely under CC0 1.0.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
              <Button href="/verify">Claim your profile →</Button>
              <Button href="/api/v1/export.csv" variant="ghost">
                Download full register CSV
              </Button>
            </div>
          </div>

          <div>
            <h2 style={{ marginBottom: 16 }}>Press Kit &amp; Seal Downloads</h2>
            <div className="marks-grid">
              <BadgeDownloadCard
                kind="registered"
                title="Registered Seal"
                description="For claimed profiles and works with signed Charter §4.2.2 attestations."
              />
              <BadgeDownloadCard
                kind="legacy"
                title="Legacy Seal"
                description="For works confirmed as released prior to 2023-01-01."
              />
              <BadgeDownloadCard
                kind="disputed"
                title="Disputed Seal"
                description="Applied publicly during active counter-claim investigations."
              />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
