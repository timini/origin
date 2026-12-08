import { Button } from "@pulse/ui";
import { StatusPill } from "@/components/StatusPill";
import { getRegistryStats, listFilings } from "@/lib/db";
import { formatIsrc } from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const params = await searchParams;
  const status = (params.status ?? "all").toLowerCase();
  const q = (params.q ?? "").trim();

  const [stats, filings] = await Promise.all([
    getRegistryStats(),
    listFilings({ status, q, limit: 200 }),
  ]);

  const filterHref = (nextStatus: string) => {
    const sp = new URLSearchParams();
    if (nextStatus !== "all") sp.set("status", nextStatus);
    if (q) sp.set("q", q);
    const qs = sp.toString();
    return qs ? `/register?${qs}` : "/register";
  };

  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ The Register</span>
            <span className="dotsep">/</span>
            <span>Public Ledger</span>
            <span className="dotsep">/</span>
            <span>{stats.totalFilings} records indexed in D1</span>
          </div>
          <h1>The public register.</h1>
          <p className="lede" style={{ marginBottom: 24 }}>
            Every verified artist, pre-2023 legacy filing, and open dispute in
            Origin&apos;s edge ledger. Exportable in full as CSV or JSON under
            CC0.
          </p>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <div className="filter-tabs" role="navigation" aria-label="Filter register by status">
              {[
                { key: "all", label: `All (${stats.totalFilings})` },
                { key: "verified", label: `Registered (${stats.verifiedCount})` },
                { key: "legacy", label: `Legacy (${stats.legacyCount})` },
                { key: "disputed", label: `Disputed (${stats.disputedCount})` },
              ].map((tab) => (
                <a
                  key={tab.key}
                  href={filterHref(tab.key)}
                  className={`filter-tab ${status === tab.key || (tab.key === "verified" && status === "registered") ? "active" : ""}`}
                >
                  {tab.label}
                </a>
              ))}
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button href="/api/v1/export.csv" variant="ghost" size="sm">
                Export CSV ↓
              </Button>
              <Button href="/api/v1/register" variant="ghost" size="sm">
                JSON Feed ↗
              </Button>
              <Button href="/verify" size="sm">
                File attestation →
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: "36px 0 80px" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <form
            action="/register"
            method="get"
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            {status !== "all" ? (
              <input type="hidden" name="status" value={status} />
            ) : null}
            <label htmlFor="register-q" className="visually-hidden">
              Filter register by artist, work, ISRC, or MBID
            </label>
            <input
              id="register-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Filter by artist, work, ISRC, or MBID…"
              className="field"
              style={{ maxWidth: 420 }}
            />
            <button type="submit" className="btn sm">
              Filter
            </button>
            {q ? (
              <a href={filterHref(status)} className="btn-link">
                Clear filter
              </a>
            ) : null}
          </form>

          <div
            tabIndex={0}
            role="region"
            aria-label="Full Origin register ledger"
            className="table-scroll-region"
          >
            <table className="ledger-table responsive-stack">
              <thead>
                <tr>
                  <th style={{ width: 120 }}>№</th>
                  <th>Signatory · Work</th>
                  <th>ISRC</th>
                  <th>Witness</th>
                  <th>Updated</th>
                  <th className="r">Status</th>
                </tr>
              </thead>
              <tbody>
                {filings.length > 0 ? (
                  filings.map((row) => (
                    <tr key={row.mbid}>
                      <td className="num" data-label="№">
                        {row.registry_number ?? "—"}
                      </td>
                      <td data-label="Signatory">
                        <a
                          href={`/artist/${row.mbid}`}
                          style={{
                            fontWeight: 600,
                            textDecoration: "underline",
                            textUnderlineOffset: 3,
                          }}
                        >
                          {row.entity_name}
                        </a>
                        {row.work_title ? (
                          <span className="dim"> — {row.work_title}</span>
                        ) : null}
                      </td>
                      <td className="mono" style={{ fontSize: 12.5 }} data-label="ISRC">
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
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} style={{ padding: 28, textAlign: "center" }}>
                      No filings match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="ledger-foot">
              <span>Showing {filings.length} filings</span>
              <a href="/search" style={{ color: "var(--ink)" }}>
                Search full MusicBrainz catalog →
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
