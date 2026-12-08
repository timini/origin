import { Button } from "@pulse/ui";
import { ApiPlayground } from "./ApiPlayground";

export default function ApiDocsPage() {
  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ For Developers</span>
            <span className="dotsep">/</span>
            <span>Public REST API v1</span>
            <span className="dotsep">/</span>
            <span>CC0 · CORS Enabled</span>
          </div>
          <h1>Machine-readable human provenance.</h1>
          <p className="lede">
            Query verification status by ISRC or MusicBrainz UUID, search the
            live register, or download the complete CC0 CSV ledger. No API key
            required.
          </p>
        </div>
      </section>

      <section style={{ padding: "40px 0 80px" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <div
            tabIndex={0}
            role="region"
            aria-label="Origin REST API endpoints"
            className="table-scroll-region"
          >
            <table className="ledger-table responsive-stack">
              <thead>
                <tr>
                  <th>Method &amp; Path</th>
                  <th>Purpose</th>
                  <th className="r">Try</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="mono" data-label="Endpoint">GET /api/v1/works/:id</td>
                  <td data-label="Purpose">Look up status by ISRC (e.g. SE-ABC-26-00041) or MBID</td>
                  <td className="r" data-label="Try">
                    <a href="/api/v1/works/SE-ABC-26-00041" className="btn-link">
                      JSON ↗
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="mono" data-label="Endpoint">GET /api/v1/artists/:mbid</td>
                  <td data-label="Purpose">Full artist dossier with release groups, links &amp; audit events</td>
                  <td className="r" data-label="Try">
                    <a href="/api/v1/artists/a74b1b7f-71a5-4011-9441-d0b5e4122711" className="btn-link">
                      JSON ↗
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="mono" data-label="Endpoint">GET /api/v1/search?q=...&amp;type=artist</td>
                  <td data-label="Purpose">Live MusicBrainz + Origin D1 search (MBID / ISRC / URL / text)</td>
                  <td className="r" data-label="Try">
                    <a href="/api/v1/search?q=Radiohead" className="btn-link">
                      JSON ↗
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="mono" data-label="Endpoint">GET /api/v1/register?status=verified</td>
                  <td data-label="Purpose">Paginated register filings and live counts</td>
                  <td className="r" data-label="Try">
                    <a href="/api/v1/register" className="btn-link">
                      JSON ↗
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="mono" data-label="Endpoint">GET /api/v1/export.csv</td>
                  <td data-label="Purpose">Full CC0 CSV ledger export</td>
                  <td className="r" data-label="Try">
                    <a href="/api/v1/export.csv" className="btn-link">
                      CSV ↓
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="mono" data-label="Endpoint">POST /api/v1/claims</td>
                  <td data-label="Purpose">Submit a signed Charter §4.2.2 artist attestation</td>
                  <td className="r" data-label="Try">
                    <a href="/verify" className="btn-link">
                      Form →
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="mono" data-label="Endpoint">POST /api/v1/disputes</td>
                  <td data-label="Purpose">File a public counter-claim against an entry</td>
                  <td className="r" data-label="Try">
                    <a href="/disputes" className="btn-link">
                      Form →
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <ApiPlayground />

          <div>
            <Button href="/api/v1/export.csv">Download Full CSV Ledger ↓</Button>
          </div>
        </div>
      </section>
    </main>
  );
}
