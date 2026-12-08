import { OriginStamp } from "@pulse/ui";
import { StatusPill } from "@/components/StatusPill";
import { listDisputes } from "@/lib/db";
import { DisputeForm } from "./DisputeForm";

export const dynamic = "force-dynamic";

export default async function DisputesPage({
  searchParams,
}: {
  searchParams: Promise<{ mbid?: string; name?: string }>;
}) {
  const params = await searchParams;
  const disputes = await listDisputes();

  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Disputes</span>
            <span className="dotsep">/</span>
            <span>Open Counter-Claims</span>
          </div>
          <h1>Disputed entries.</h1>
          <p className="lede">
            When an auditor or rights-holder contests an entry, Origin flags the
            record publicly and preserves the complete rationale in the audit
            trail.
          </p>
        </div>
      </section>

      <section style={{ padding: "40px 0 80px" }}>
        <div
          className="wrap split-panel"
          style={{
            display: "grid",
            gridTemplateColumns: "1.3fr 1fr",
            gap: 40,
            alignItems: "start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <h2 style={{ fontSize: 24 }}>Open Cases ({disputes.length})</h2>
              <OriginStamp kind="disputed" size={84} />
            </div>

            {disputes.map((d) => (
              <article
                key={d.id}
                className="card bordered-ink"
                style={{ padding: "22px 24px", display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <a
                    href={`/artist/${encodeURIComponent(d.entity_mbid)}`}
                    style={{ fontSize: 18, fontWeight: 700, textDecoration: "underline" }}
                  >
                    {d.entity_name}
                  </a>
                  <StatusPill status="disputed" />
                </div>
                <p className="soft" style={{ fontSize: 14.5, lineHeight: 1.5 }}>
                  {d.reason}
                </p>
                <div className="mono dim" style={{ fontSize: 11.5, display: "flex", gap: 14, flexWrap: "wrap" }}>
                  <span>MBID {d.entity_mbid}</span>
                  <span>Filed by {d.reporter_name ?? "Auditor"}</span>
                  <span>{d.created_at.slice(0, 10)}</span>
                  {d.evidence_url ? (
                    <a
                      href={d.evidence_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-link"
                    >
                      Evidence ↗
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          <DisputeForm
            initialMbid={params.mbid ?? ""}
            initialName={params.name ?? ""}
          />
        </div>
      </section>
    </main>
  );
}
