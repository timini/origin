import { VerifyForm } from "./VerifyForm";

export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ mbid?: string; name?: string }>;
}) {
  const params = await searchParams;
  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Verification</span>
            <span className="dotsep">/</span>
            <span>Charter § 4.2.1 — § 4.2.4</span>
          </div>
          <h1>Sign for your music.</h1>
          <p className="lede">
            Look up your MusicBrainz Artist UUID and file a permanent, public
            human-origin attestation. Free forever.
          </p>
        </div>
      </section>

      <section style={{ padding: "40px 0 80px" }}>
        <div className="wrap">
          <VerifyForm
            initialMbid={params.mbid ?? ""}
            initialName={params.name ?? ""}
          />
        </div>
      </section>
    </main>
  );
}
