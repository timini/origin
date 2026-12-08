"use client";

export interface AttestationPayload {
  mbid: string;
  name: string;
  registryNumber?: string | null;
  status: string;
  witness?: string | null;
  attestationText?: string | null;
  updatedAt?: string | null;
  isrc?: string | null;
  charter: string;
}

export function AttestationDownloadButton({
  payload,
}: {
  payload: AttestationPayload;
}) {
  function handleDownloadJson() {
    const content = JSON.stringify(
      {
        ...payload,
        exportedAt: new Date().toISOString(),
        license: "CC0 1.0 Universal",
      },
      null,
      2
    );
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `origin-attestation-${payload.mbid}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
      <button type="button" className="btn ghost" onClick={handlePrint}>
        Download attestation (PDF / Print)
      </button>
      <button type="button" className="btn ghost sm" onClick={handleDownloadJson}>
        Export JSON record
      </button>
    </div>
  );
}
