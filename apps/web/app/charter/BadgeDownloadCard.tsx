"use client";

import { OriginStamp, type StampKind } from "@pulse/ui";

export function BadgeDownloadCard({
  kind,
  title,
  description,
}: {
  kind: StampKind;
  title: string;
  description: string;
}) {
  function downloadSvg() {
    const el = document.querySelector(
      `svg[data-badge-export="${kind}"]`
    ) as SVGSVGElement | null;
    if (!el) return;
    const serializer = new XMLSerializer();
    const raw = serializer.serializeToString(el);
    const blob = new Blob([raw], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `origin-seal-${kind}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mark-col">
      <div style={{ display: "flex", justifyContent: "center" }}>
        <OriginStamp kind={kind} size={180} data-badge-export={kind} />
      </div>
      <h3>{title}</h3>
      <p className="soft" style={{ fontSize: 14 }}>{description}</p>
      <div style={{ marginTop: "auto" }}>
        <button type="button" className="btn ghost sm" onClick={downloadSvg}>
          Download SVG seal ↓
        </button>
      </div>
    </div>
  );
}
