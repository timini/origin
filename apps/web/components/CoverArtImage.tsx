"use client";

import { useState } from "react";

export function CoverArtImage({
  src,
  alt,
  label,
}: {
  src: string;
  alt: string;
  label?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="cover-frame">
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="mono dim"
          style={{
            fontSize: 11,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            textAlign: "center",
            padding: 12,
            background: "rgba(250,250,246,0.92)",
            border: "1px solid var(--line)",
          }}
        >
          {label ?? "No cover art"}
        </span>
      )}
    </div>
  );
}
