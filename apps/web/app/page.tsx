import {
  GovBar,
  Masthead,
  SearchHero,
  StatItem,
  OriginStamp,
  Pill,
  KeyValue,
  Button,
} from "@pulse/ui";

const exampleQueries = [
  { label: "Móra Lindqvist", href: "/artist" },
  { label: "SE-ABC-26-00041", href: "/artist" },
  { label: "open.spotify.com/album/2K7xL…", href: "/artist" },
  { label: "bandcamp.com/album/field-notes…", href: "/artist" },
];

export default function Home() {
  return (
    <>
      <GovBar />
      <Masthead />

      <main>
        {/* Hero */}
        <section className="hero">
          <div className="wrap">
            <div className="eyebrow">
              <span className="crest" />
              <span>§ 01 · A public register</span>
              <span className="dotsep">/</span>
              <span>Volume I · entry № 1,284,109</span>
            </div>

            <h1>
              Look up<br />
              who made<br />
              the <span className="ink-blue">music</span>.
            </h1>

            <p className="lede">
              Origin is the public register of human-made music. Search any artist,
              ISRC, or streaming URL — we&apos;ll tell you who attested to it, when, and
              on whose witness.
            </p>

            <SearchHero examples={exampleQueries} />

            <div className="stats-wrap">
              <div className="stats">
                <StatItem
                  label="Records on file"
                  value="1,284,109"
                  sub="+ 427 in the past 24 hrs"
                  variant="live"
                />
                <StatItem
                  label="Verified artists"
                  value="38,402"
                  sub="across 47 countries"
                />
                <StatItem
                  label="Legacy catalog"
                  value="16.8M"
                  sub="released before 2023"
                />
                <StatItem
                  label="Disputed entries"
                  value="24"
                  sub="under review"
                  variant="disputed"
                />
                <StatItem
                  label="Last audit"
                  value="2026·04·08"
                  sub="Soil & Stem Co."
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sample result */}
        <section style={{ padding: "48px 0 64px" }}>
          <div className="wrap">
            <div
              style={{
                display: "flex",
                gap: 16,
                fontFamily: "var(--mono)",
                fontSize: 11,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "var(--ink-mute)",
                marginBottom: 14,
              }}
            >
              <span style={{ color: "var(--stamp-blue)", fontWeight: 600 }}>→</span>
              <span>Sample result</span>
              <span className="dotsep">/</span>
              <span>How records appear</span>
              <span className="dotsep">/</span>
              <span>Query: &quot;Móra Lindqvist&quot;</span>
            </div>

            <div
              style={{
                background: "var(--white)",
                border: "1.5px solid var(--ink)",
                display: "grid",
                gridTemplateColumns: "1fr 240px",
              }}
            >
              <div
                style={{
                  padding: "36px 40px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: 13,
                    letterSpacing: "0.06em",
                    color: "var(--ink-mute)",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <span>REGISTRY №</span>
                  <strong style={{ color: "var(--ink)" }}>01 · 284 · 109</strong>
                  <span className="dotsep">·</span>
                  <span>FILED L — LINDQVIST, M.</span>
                </div>
                <h2
                  style={{
                    fontSize: 52,
                    fontWeight: 700,
                    letterSpacing: "-0.035em",
                    lineHeight: 0.95,
                  }}
                >
                  Móra Lindqvist
                </h2>
                <p style={{ color: "var(--ink-soft)", fontSize: 15.5, maxWidth: "50ch", lineHeight: 1.5 }}>
                  Performer, composer. Verified human origin. Active 2017 — present.
                  Operating principally from Visby, Gotland (SE).
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Pill tone="blue" dot>Verified · Human Origin</Pill>
                  <Pill tone="ink">4 LPs · 2 EPs</Pill>
                  <Pill tone="grey">Witnessed by Norm Editions</Pill>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    borderTop: "1px solid var(--line)",
                    marginTop: 8,
                  }}
                >
                  <KeyValue label="Legal name" value="Móra Anna-Lisa Lindqvist" />
                  <KeyValue label="ISNI" value="0000 0004 8221 7193" mono />
                  <KeyValue label="Country" value="SE · Sweden" />
                  <KeyValue label="First attested" value="2024·06·08" mono />
                  <KeyValue label="Distributor" value="Norm Editions" />
                  <KeyValue label="Last filing" value="2026·04·11 · 14:22 UTC" mono />
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                  <Button href="/artist">Open full record →</Button>
                  <Button variant="ghost">Download attestation (PDF)</Button>
                </div>
              </div>
              <div
                style={{
                  borderLeft: "1px dashed var(--line)",
                  padding: "32px 28px",
                  background: "var(--paper-card)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 14,
                }}
              >
                <OriginStamp kind="registered" size={180} />
                <div
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: 11,
                    color: "var(--ink-mute)",
                    textAlign: "center",
                    lineHeight: 1.5,
                  }}
                >
                  ATTESTED 2026 · 04 · 11<br />
                  witness: Norm Editions
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three marks */}
        <section style={{ padding: "80px 0 64px" }}>
          <div className="wrap">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 48,
                alignItems: "end",
                paddingBottom: 32,
                borderBottom: "1.5px solid var(--ink)",
                marginBottom: 40,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: 11,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "var(--ink-mute)",
                    marginBottom: 14,
                  }}
                >
                  <strong style={{ color: "var(--ink)" }}>§ 02</strong>
                  <span className="dotsep">/</span>
                  <span>The Origin Mark</span>
                </div>
                <h2>
                  One mark, three states.
                  <br />
                  Each one is a public record.
                </h2>
              </div>
              <p
                style={{
                  color: "var(--ink-soft)",
                  fontSize: 15.5,
                  lineHeight: 1.55,
                  maxWidth: "50ch",
                  justifySelf: "end",
                }}
              >
                The Origin mark certifies a chain of custody, not a piece of music.
                Each state corresponds to a precise legal claim filed in the
                register. The mark may be reproduced freely under the terms of the
                Origin Charter, §4.1.
              </p>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              borderTop: "1.5px solid var(--ink)",
              borderBottom: "1.5px solid var(--ink)",
            }}
          >
            {(
              [
                { kind: "registered", title: "Registered.", tone: "var(--stamp-blue)", desc: "The artist has claimed their profile and signed a public attestation that this work was made by humans. Witnessed and dated. Most works in the register hold this state.", meta: ["1,267,886 records", "Free"] },
                { kind: "legacy", title: "Legacy.", tone: "var(--ink-mute)", desc: "Released before 1 Jan 2023 — predates the generative-AI flood. Verified by date and distribution record, automatically. Living artists may upgrade to Registered at any time.", meta: ["16.8M records", "Automatic"] },
                { kind: "disputed", title: "Disputed.", tone: "var(--stamp-red)", desc: "A counter-claim has been filed against this record, or our auditors have flagged it for review. Public reasoning is attached. Stays disputed until the original signatory responds.", meta: ["24 records", "Open dispute"] },
              ] as const
            ).map((m, i) => (
              <div
                key={m.kind}
                style={{
                  padding: "48px 36px 40px",
                  borderRight: i < 2 ? "1px solid var(--line)" : "0",
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                  <span
                    style={{
                      fontFamily: "var(--mono)",
                      fontSize: 11,
                      color: "var(--ink-mute)",
                      letterSpacing: "0.06em",
                    }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 style={{ fontSize: 24, color: m.tone }}>{m.title}</h3>
                </div>
                <div style={{ display: "flex", justifyContent: "center", padding: "8px 0 16px" }}>
                  <OriginStamp kind={m.kind} size={200} />
                </div>
                <p style={{ color: "var(--ink-soft)", fontSize: 14.5, lineHeight: 1.5, maxWidth: "32ch" }}>
                  {m.desc}
                </p>
                <div
                  style={{
                    marginTop: "auto",
                    paddingTop: 18,
                    borderTop: "1px solid var(--line)",
                    display: "flex",
                    justifyContent: "space-between",
                    fontFamily: "var(--mono)",
                    fontSize: 11,
                    color: "var(--ink-mute)",
                  }}
                >
                  <span>{m.meta[0]}</span>
                  <span>{m.meta[1]}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section
          style={{
            padding: "72px 0 88px",
            background: "var(--ink)",
            color: "var(--paper)",
          }}
        >
          <div className="wrap" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 64, alignItems: "center" }}>
            <h2 style={{ color: "var(--paper)", fontSize: 60, lineHeight: 1, maxWidth: "12ch" }}>
              If you made it,
              <br />
              <em>sign for it.</em>
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <p style={{ color: "rgba(245,241,232,0.7)", lineHeight: 1.55, maxWidth: "36ch", fontSize: 14.5 }}>
                Claiming a profile is free, takes about five minutes, and never
                expires. Once you&apos;re filed, every release you put out is signed
                for — and so is everything you&apos;ve already made.
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Button href="/verify">Verify your music →</Button>
                <Button variant="ghost" href="/artist">
                  See a sample record
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Premium CC0 Licensed Public Footer */}
      <footer className="foot">
        <div className="wrap">
          <div className="grid">
            <div className="col-brand">
              <span className="word">Origin</span>
              <div className="sub">The Public Register of Human-Made Music</div>
              <div className="cc0-notice">
                <div className="cc0-badge-row">
                  <span className="cc0-badge">CC0 Public Domain</span>
                </div>
                <p>
                  MusicBrainz catalog data is dedicated to the public domain under CC0. All mappings, schemas, and verification records are published openly without restriction.
                </p>
              </div>
            </div>

            <div>
              <h5>Catalog</h5>
              <ul>
                <li><a href="/artists">Artists</a></li>
                <li><a href="/releases">Releases</a></li>
                <li><a href="/recordings">Recordings</a></li>
                <li><a href="/isrcs">ISRC Ledger</a></li>
              </ul>
            </div>

            <div>
              <h5>Verification</h5>
              <ul>
                <li><a href="/verify">Sign Attestation</a></li>
                <li><a href="/audit">Filing Status</a></li>
                <li><a href="/disputes">Open Disputes</a></li>
              </ul>
            </div>

            <div>
              <h5>Data Sources</h5>
              <ul>
                <li><a href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer">MusicBrainz</a></li>
                <li><a href="https://metabrainz.org" target="_blank" rel="noopener noreferrer">MetaBrainz Foundation</a></li>
                <li><a href="https://wikidata.org" target="_blank" rel="noopener noreferrer">Wikidata</a></li>
              </ul>
            </div>

            <div>
              <h5>Governance</h5>
              <ul>
                <li><a href="/charter">Origin Charter</a></li>
                <li><a href="/docs/adr">ADR Ledger</a></li>
                <li><a href="https://github.com/timini/origin" target="_blank" rel="noopener noreferrer">Source Code</a></li>
              </ul>
            </div>
          </div>

          <div className="bottom">
            <div>
              <span>© 2026 Origin Project · Dedicated to the Public Domain under CC0 1.0</span>
            </div>
            <div style={{ display: "flex", alignItems: "center" }}>
              <span className="status-dot"></span>
              <span>System Operational</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
