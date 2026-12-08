import { Button, OriginStamp } from "@pulse/ui";

export default function HowItWorksPage() {
  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Methodology</span>
            <span className="dotsep">/</span>
            <span>How verification works</span>
          </div>
          <h1>Chain of custody, not black-box detection.</h1>
          <p className="lede">
            Audio AI detectors produce false positives on electronic music and
            false negatives on new models. Origin records public human
            attestations keyed to permanent MusicBrainz IDs instead.
          </p>
        </div>
      </section>

      <section className="how">
        <div className="wrap">
          <div className="how-grid">
            <div>
              <h2>Four clauses. <em>No magic.</em></h2>
              <p className="preamble">
                Every verified artist establishes identity, signs a public
                charter statement, attaches a witness or proof URL, and enters
                the append-only ledger.
              </p>
              <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Button href="/verify">Start verification →</Button>
                <Button variant="ghost" href="/charter">
                  Read Origin Charter
                </Button>
              </div>
            </div>
            <div className="steps">
              <div className="step">
                <span className="n">§ 4.2.1</span>
                <div>
                  <h4>Canonical MusicBrainz Keying</h4>
                  <p>Artists, releases, and recordings use UUID MBIDs and ISRCs so no streaming service lock-in can break the index.</p>
                </div>
                <span className="clause">ADR-0001</span>
              </div>
              <div className="step">
                <span className="n">§ 4.2.2</span>
                <div>
                  <h4>Pre-2023 Automatic Legacy Cutoff</h4>
                  <p>Works published prior to 2023-01-01 predate widespread generative music and receive Legacy status automatically.</p>
                </div>
                <span className="clause">Heuristic</span>
              </div>
              <div className="step">
                <span className="n">§ 4.2.3</span>
                <div>
                  <h4>Signed Human Attestation</h4>
                  <p>Post-2023 works require an affirmative declaration by the human signatory and a published witness or proof URL.</p>
                </div>
                <span className="clause">Verified</span>
              </div>
              <div className="step">
                <span className="n">§ 4.2.4</span>
                <div>
                  <h4>Public Counter-Claims</h4>
                  <p>Any flagged work flips publicly to Disputed with full rationale until the original signatory responds.</p>
                </div>
                <span className="clause">Audit Trail</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: "56px 0 80px" }}>
        <div className="wrap">
          <div className="marks-grid">
            <div className="mark-col">
              <OriginStamp kind="registered" size={160} />
              <h3>Registered</h3>
              <p className="soft">Signed public attestation stored in D1 with a witness.</p>
            </div>
            <div className="mark-col">
              <OriginStamp kind="legacy" size={160} />
              <h3>Legacy</h3>
              <p className="soft">Confirmed release date prior to 1 Jan 2023 via MusicBrainz.</p>
            </div>
            <div className="mark-col">
              <OriginStamp kind="disputed" size={160} />
              <h3>Disputed</h3>
              <p className="soft">Active public counter-claim or audit flag under review.</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
