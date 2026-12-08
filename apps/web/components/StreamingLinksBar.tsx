import type { ResolvedStreamingLink } from "@/lib/deeplinks";

const SERVICE_ORDER: Record<string, number> = {
  spotify: 1,
  apple: 2,
  youtube_music: 3,
  bandcamp: 4,
  discogs: 5,
  official: 6,
  wikidata: 7,
};

export function StreamingLinksBar({
  links,
}: {
  links: ResolvedStreamingLink[];
}) {
  if (!links || links.length === 0) {
    return (
      <p className="dim" style={{ fontFamily: "var(--mono)", fontSize: 12 }}>
        No verified outbound streaming links resolved yet.
      </p>
    );
  }

  const sorted = [...links].sort(
    (a, b) => (SERVICE_ORDER[a.service] ?? 99) - (SERVICE_ORDER[b.service] ?? 99)
  );

  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
      {sorted.map((link) => (
        <a
          key={`${link.service}-${link.url}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn sm ghost"
        >
          <span>{link.label}</span>
          <span aria-hidden="true">↗</span>
        </a>
      ))}
    </div>
  );
}
