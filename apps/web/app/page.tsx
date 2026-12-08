import {
  StatItem,
  OriginStamp,
  Pill,
  KeyValue,
  Button,
} from "@pulse/ui";
import { SearchHeroClient } from "@/components/SearchHeroClient";
import { StatusPill } from "@/components/StatusPill";
import { getAudit, getRegistryStats, listFilings } from "@/lib/db";
import { formatIsrc } from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

const exampleQueries = [
  { label: "Móra Lindqvist", href: "/artist/00000001-0284-4109-8000-000000000001" },
  { label: "SE-ABC-26-00041", href: "/search?q=SE-ABC-26-00041" },
  { label: "Radiohead", href: "/artist/a74b1b7f-71a5-4011-9441-d0b5e4122711" },
  { label: "Khruangbin", href: "/search?q=Khruangbin" },
];

export default async function Home() {
  const [stats, filings, auditData] = await Promise.all([
    getRegistryStats(),
    listFilings({ limit: 12 }),
    getAudit("audit-06"),
  ]);

  const audit = auditData?.audit;
  const auditTracks = auditData?.tracks ?? [];
  const samplePct = audit
    ? Math.round((audit.unverified_tracks / audit.total_tracks) * 100)
    : 37;

  return (
    <main>
      {/* Hero */}
      <section className="hero">
        <div className="wrap">
          <div className="eyebrow">
            <span className="crest" />
            <span>§ 01 · A public register</span>
            <span className="dotsep">/</span>
            <span>Volume I · live MusicBrainz + D1 index</span>
          </div>

          <h1>
            Look up<br />
            who made<br />
            the <span className="ink-blue">music</span>.
          </h1>

          <p className="lede">
            Origin is the public register of human-made music. Search any artist,
            ISRC, MusicBrainz UUID, or streaming URL — we&apos;ll tell you who
            attested to it, when, and on whose witness.
          </p>

          <SearchHeroClient examples={exampleQueries} />

          <div className="stats-wrap">
            <div className="stats">
              <StatItem
                label="Records in register"
                value={String(stats.totalFilings)}
                sub="MusicBrainz-keyed index"
                variant="live"
              />
              <StatItem
                label="Verified artists"
                value={String(stats.verifiedCount)}
                sub="signed attestations"
              />
              <StatItem
                label="Legacy records"
                value={String(stats.legacyCount)}
                sub="pre-2023 cutoff + 25M MB"
              />
              <StatItem
                label="Disputed entries"
                value={String(stats.disputedCount)}
                sub="open review"
                variant="disputed"
              />
              <StatItem
                label="Last audit"
                value={stats.lastAuditDate}
                sub={stats.lastAuditor}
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
              flexWrap: "wrap",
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

          <div className="sample-card">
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
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <span>REGISTRY №</span>
                <strong style={{ color: "var(--ink)" }}>01 · 284 · 109</strong>
                <span className="dotsep">·</span>
                <span>MBID 00000001…0001</span>
              </div>
              <h2
                style={{
                  fontSize: "clamp(34px, 4vw, 52px)",
                  fontWeight: 700,
                  letterSpacing: "-0.035em",
                  lineHeight: 0.98,
                }}
              >
                Móra Lindqvist
              </h2>
              <p
                style={{
                  color: "var(--ink-soft)",
                  fontSize: 15.5,
                  maxWidth: "50ch",
                  lineHeight: 1.5,
                }}
              >
                Performer, composer. Verified human origin. Active 2017 — present.
                Operating principally from Visby, Gotland (SE).
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Pill tone="blue" dot>
                  Verified · Human Origin
                </Pill>
                <Pill tone="ink">4 LPs · 2 EPs</Pill>
                <Pill tone="grey">Witnessed by Norm Editions</Pill>
              </div>
              <div className="kv-grid-2">
                <KeyValue label="Legal name" value="Móra Anna-Lisa Lindqvist" />
                <KeyValue label="ISNI" value="0000 0004 8221 7193" mono />
                <KeyValue label="Country" value="SE · Sweden" />
                <KeyValue label="ISRC sample" value="SE-ABC-26-00041" mono />
                <KeyValue label="Distributor" value="Norm Editions" />
                <KeyValue label="Last filing" value="2026·04·11 · 14:22 UTC" mono />
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
                <Button href="/artist/00000001-0284-4109-8000-000000000001">
                  Open full record →
                </Button>
                <Button
                  variant="ghost"
                  href="/api/v1/works/SE-ABC-26-00041"
                >
                  Inspect JSON record
                </Button>
              </div>
            </div>
            <div className="stamp-pane">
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
                ATTESTED 2026 · 04 · 11
                <br />
                witness: Norm Editions
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three marks */}
      <section id="mark" style={{ padding: "80px 0 64px" }}>
        <div className="wrap">
          <div className="s-head">
            <div className="left">
              <div className="sx">
                <span className="num">§ 02</span>
                <span className="dotsep">/</span>
                <span>The Origin Mark</span>
              </div>
              <h2>
                One mark, three states.
                <br />
                Each one is a public record.
              </h2>
            </div>
            <p className="right">
              The Origin mark certifies a chain of custody, not a piece of music.
              Each state corresponds to a precise legal claim filed in the
              register. The mark may be reproduced freely under the terms of the{" "}
              <a href="/charter" className="btn-link">
                Origin Charter, §4.1
              </a>
              .
            </p>
          </div>
        </div>

        <div className="marks-grid">
          {(
            [
              {
                kind: "registered",
                title: "Registered.",
                tone: "var(--stamp-blue)",
                desc: "The artist has claimed their MusicBrainz profile and signed a public attestation that this work was made by humans. Witnessed and dated.",
                meta: [`${stats.verifiedCount} verified`, "Free"],
              },
              {
                kind: "legacy",
                title: "Legacy.",
                tone: "var(--ink-mute)",
                desc: "Released before 1 Jan 2023 — predates the generative-AI flood. Verified by date against MusicBrainz automatically. Living artists may upgrade at any time.",
                meta: [`${stats.legacyCount} indexed + MB`, "Automatic"],
              },
              {
                kind: "disputed",
                title: "Disputed.",
                tone: "var(--stamp-red)",
                desc: "A counter-claim has been filed against this record, or auditors have flagged it for review. Public reasoning is attached until resolved.",
                meta: [`${stats.disputedCount} active`, "Open dispute"],
              },
            ] as const
          ).map((m, i) => (
            <div key={m.kind} className="mark-col">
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
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  padding: "8px 0 16px",
                }}
              >
                <OriginStamp kind={m.kind} size={200} />
              </div>
              <p
                style={{
                  color: "var(--ink-soft)",
                  fontSize: 14.5,
                  lineHeight: 1.5,
                  maxWidth: "34ch",
                }}
              >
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

      {/* How it works */}
      <section className="how" id="how">
        <div className="wrap">
          <div className="how-grid">
            <div>
              <div className="sx" style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: "var(--mono)", fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ink-mute)" }}>
                <span style={{ color: "var(--ink)", fontWeight: 600 }}>§ 03</span>
                <span className="dotsep">/</span>
                <span>How verification works</span>
              </div>
              <h2 style={{ marginTop: 16 }}>
                Four clauses. <em>No magic.</em>
              </h2>
              <p className="preamble">
                The register does not claim to detect AI. It records a chain of
                custody, attested by a real person with a real career and
                something to lose by lying. Set out in the{" "}
                <a href="/charter" className="btn-link">
                  Origin Charter v.2026.04
                </a>
                .
              </p>
              <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Button href="/verify">Start verification →</Button>
                <Button variant="ghost" href="/how">
                  Read methodology
                </Button>
              </div>
            </div>

            <div className="steps">
              <div className="step">
                <span className="n">§ 4.2.1</span>
                <div>
                  <h4>The signatory establishes identity.</h4>
                  <p>
                    Matched to a permanent MusicBrainz ID (MBID) alongside a
                    distributor account, official site, or label countersignature.
                  </p>
                </div>
                <span className="clause">~ 2 min</span>
              </div>
              <div className="step">
                <span className="n">§ 4.2.2</span>
                <div>
                  <h4>The signatory signs an attestation.</h4>
                  <p>
                    &ldquo;The works listed were made by human beings. No part
                    of the composition, performance, lyrics, or vocals was
                    generated by an AI system.&rdquo;
                  </p>
                </div>
                <span className="clause">~ 2 min</span>
              </div>
              <div className="step">
                <span className="n">§ 4.2.3</span>
                <div>
                  <h4>A witness countersigns.</h4>
                  <p>
                    The signatory&apos;s label, distributor, or self-published
                    proof URL is published alongside the permanent registry
                    entry.
                  </p>
                </div>
                <span className="clause">~ instant</span>
              </div>
              <div className="step">
                <span className="n">§ 4.2.4</span>
                <div>
                  <h4>The record is filed openly.</h4>
                  <p>
                    Origin assigns a registry number and exposes the record
                    across the web UI, REST API, and CC0 CSV export.
                  </p>
                </div>
                <span className="clause">~ instant</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Register today */}
      <section id="register" style={{ padding: "80px 0 64px" }}>
        <div className="wrap">
          <div className="s-head">
            <div className="left">
              <div className="sx">
                <span className="num">§ 04</span>
                <span className="dotsep">/</span>
                <span>Recent filings</span>
              </div>
              <h2>The register, today.</h2>
            </div>
            <div className="right">
              Every filing in Origin is public on the day it is made. Below: the
              latest {filings.length} entries stored in D1. Every entry may be
              exported cleanly as{" "}
              <a href="/api/v1/export.csv" className="btn-link">
                CSV
              </a>
              .
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="recent-register-caption"
            className="table-scroll-region"
          >
            <table className="ledger-table responsive-stack">
              <caption id="recent-register-caption" className="visually-hidden">
                Recent filings in the Origin public register
              </caption>
              <thead>
                <tr>
                  <th style={{ width: 130 }}>№</th>
                  <th>Signatory · Work</th>
                  <th style={{ width: 170 }}>ISRC</th>
                  <th style={{ width: 140 }}>Witness</th>
                  <th style={{ width: 120 }}>Updated</th>
                  <th style={{ width: 140 }} className="r">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {filings.map((row) => (
                  <tr key={row.mbid}>
                    <td className="num" data-label="№">
                      {row.registry_number ?? "—"}
                    </td>
                    <td data-label="Signatory">
                      <a
                        href={`/artist/${row.mbid}`}
                        style={{
                          textDecoration: "underline",
                          textUnderlineOffset: 3,
                          textDecorationColor: "var(--line-bold)",
                          fontWeight: 600,
                        }}
                      >
                        {row.entity_name}
                      </a>
                      {row.work_title ? (
                        <span className="dim"> — {row.work_title}</span>
                      ) : null}
                    </td>
                    <td className="mono" style={{ fontSize: 13 }} data-label="ISRC">
                      {row.isrc ? formatIsrc(row.isrc) : "—"}
                    </td>
                    <td data-label="Witness">{row.witness ?? "—"}</td>
                    <td className="mono" style={{ fontSize: 12.5 }} data-label="Updated">
                      {row.updated_at.slice(0, 10).replaceAll("-", "·")}
                    </td>
                    <td className="r" data-label="Status">
                      <StatusPill status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ledger-foot">
              <span>
                Showing {filings.length} of {stats.totalFilings} local filings ·
                ordered by update timestamp (desc.)
              </span>
              <a href="/register" style={{ color: "var(--ink)", fontWeight: 600 }}>
                Open the full ledger →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Public audits */}
      <section id="audits" style={{ padding: "40px 0 80px" }}>
        <div className="wrap">
          <div className="s-head">
            <div className="left">
              <div className="sx">
                <span className="num">§ 05</span>
                <span className="dotsep">/</span>
                <span>Public audits</span>
              </div>
              <h2>What the streamers won&apos;t tell you.</h2>
            </div>
            <div className="right">
              Each quarter, Origin&apos;s auditors run major streaming playlists
              through the register and publish the unverified share. You can also{" "}
              <a href="/audits" className="btn-link">
                audit any ISRC batch live
              </a>
              .
            </div>
          </div>

          <div className="audit-card">
            <div className="audit-head">
              <div>
                <div className="label-top">
                  {audit?.quarter ?? "Q1 / 2026"} · published{" "}
                  {audit?.published_at ?? "2026-04-14"} · audit №{" "}
                  {audit?.audit_number ?? "06"}
                </div>
                <h3>
                  {audit?.platform ?? "Spotify"} ·{" "}
                  <i>&ldquo;{audit?.playlist_name ?? "Ambient Sleep"}&rdquo;</i>.
                  <br />
                  {audit?.total_tracks ?? 312} tracks. We checked each one.
                </h3>
              </div>
              <div className="stat">
                <div className="big">{samplePct}%</div>
                <div className="meta">
                  {audit?.unverified_tracks ?? 114} of{" "}
                  {audit?.total_tracks ?? 312} tracks
                  <br />
                  have no human signatory
                </div>
              </div>
            </div>

            <div className="audit-rows" style={{ overflowX: "auto" }}>
              <table className="ledger-table">
                <tbody>
                  {auditTracks.map((t) => (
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
              <span>{audit?.summary}</span>
              <a href="/audits" style={{ color: "var(--ink)", fontWeight: 600 }}>
                Open audit &amp; batch checker →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* For Developers / Safe Harbour */}
      <section id="api" style={{ padding: "20px 0 80px" }}>
        <div className="wrap">
          <div className="s-head">
            <div className="left">
              <div className="sx">
                <span className="num">§ 06</span>
                <span className="dotsep">/</span>
                <span>Use the data</span>
              </div>
              <h2>A public registry should be machine-readable.</h2>
            </div>
            <div className="right">
              Every record in Origin is live on a public REST API and bulk CSV
              export under CC0. Built natively on MusicBrainz UUIDs, ISRCs, and
              Cloudflare edge infrastructure.
            </div>
          </div>
        </div>

        <div className="columns-2">
          <div className="col-pane">
            <span className="label">For licensors</span>
            <h3>Safe-harbour licensing.</h3>
            <p className="soft">
              Check human-origin status before syncing catalog works in film,
              advertising, or broadcast, and download verifiable public
              attestation records.
            </p>
            <ul className="feats">
              <li>
                <span className="num">01</span>
                <span>Full public ledger export</span>
                <span className="meta">CSV · JSON</span>
              </li>
              <li>
                <span className="num">02</span>
                <span>Canonical MusicBrainz keys</span>
                <span className="meta">MBID · ISRC</span>
              </li>
              <li>
                <span className="num">03</span>
                <span>Automatic pre-2023 legacy heuristic</span>
                <span className="meta">LIVE + D1</span>
              </li>
              <li>
                <span className="num">04</span>
                <span>Public counter-claim audit log</span>
                <span className="meta">APPEND-ONLY</span>
              </li>
            </ul>
            <div style={{ marginTop: 12, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Button href="/api/v1/export.csv">Download register CSV ↓</Button>
              <Button variant="ghost" href="/register">
                Browse ledger
              </Button>
            </div>
          </div>

          <div className="col-pane">
            <span className="label">For developers</span>
            <h3>Live public API.</h3>
            <p className="soft">
              Query any ISRC or MusicBrainz MBID directly. CORS-enabled, zero API
              key required.
            </p>
            <div className="api-block">
              <span className="c-comment"># Look up an ISRC on this deployment</span>
              <br />
              <span className="c-method">GET</span> /api/v1/works/
              <span className="c-string">SE-ABC-26-00041</span>
              <br />
              <span className="c-comment"># → 200 OK</span>
              <br />
              {"{"}
              <br />
              &nbsp;&nbsp;<span className="c-key">&quot;id&quot;</span>:{" "}
              <span className="c-string">&quot;01·284·109&quot;</span>,<br />
              &nbsp;&nbsp;<span className="c-key">&quot;status&quot;</span>:{" "}
              <span className="c-string">&quot;registered&quot;</span>,<br />
              &nbsp;&nbsp;<span className="c-key">&quot;signatory&quot;</span>:{" "}
              <span className="c-string">&quot;Móra Lindqvist&quot;</span>,<br />
              &nbsp;&nbsp;<span className="c-key">&quot;witness&quot;</span>:{" "}
              <span className="c-string">&quot;Norm Editions&quot;</span>,<br />
              &nbsp;&nbsp;<span className="c-key">&quot;charter&quot;</span>:{" "}
              <span className="c-string">&quot;v.2026.04&quot;</span>
              <br />
              {"}"}
            </div>
            <div style={{ marginTop: 12, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Button href="/api-docs">Try API playground →</Button>
              <Button variant="ghost" href="/api/v1/works/SE-ABC-26-00041">
                Open live JSON
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-band">
        <div className="wrap">
          <div className="grid">
            <h2 style={{ color: "var(--paper)", fontSize: "clamp(40px, 5vw, 60px)", lineHeight: 1, maxWidth: "12ch" }}>
              If you made it,
              <br />
              <em>sign for it.</em>
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <p
                style={{
                  color: "rgba(245,241,232,0.75)",
                  lineHeight: 1.55,
                  maxWidth: "36ch",
                  fontSize: 15,
                }}
              >
                Claiming your MusicBrainz profile is free, takes minutes, and
                becomes an open public record.
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Button href="/verify">Verify your music →</Button>
                <Button
                  variant="ghost"
                  href="/artist/00000001-0284-4109-8000-000000000001"
                >
                  See a sample record
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
