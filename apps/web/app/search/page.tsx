import { SearchHeroClient } from "@/components/SearchHeroClient";
import { StatusPill } from "@/components/StatusPill";
import { findByIsrc, getBadge, getBadgesBatch, listFilings } from "@/lib/db";
import {
  computeLegacyStatus,
  detectQueryKind,
  formatDurationMs,
  formatIsrc,
  lookupByIsrc,
  lookupByUrl,
  searchMusicBrainz,
} from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const typeParam = params.type ?? "artist";
  const activeType =
    typeParam === "release-group" || typeParam === "recording"
      ? typeParam
      : "artist";

  const kind = detectQueryKind(q);
  const localMatches = q
    ? await listFilings({ q, limit: 12 })
    : await listFilings({ limit: 12 });

  let directBadge = kind === "mbid" ? await getBadge(q) : null;
  if (!directBadge && kind === "isrc") {
    directBadge = await findByIsrc(q);
  }

  let artistResults: Array<{
    mbid: string;
    name: string;
    country?: string;
    disambiguation?: string;
    begin?: string;
    status: "verified" | "legacy" | "disputed" | "flagged" | "unverified";
    registryNumber?: string | null;
  }> = [];

  let releaseResults: Array<{
    mbid: string;
    title: string;
    artist: string;
    artistMbid?: string;
    primaryType?: string;
    date?: string;
    status: "verified" | "legacy" | "disputed" | "flagged" | "unverified";
  }> = [];

  let recordingResults: Array<{
    mbid: string;
    title: string;
    artist: string;
    artistMbid?: string;
    duration?: number | null;
    isrc?: string;
    date?: string;
    status: "verified" | "legacy" | "disputed" | "flagged" | "unverified";
  }> = [];

  let upstreamWarning = false;

  if (q) {
    if (kind === "isrc") {
      const hits = await lookupByIsrc(q);
      const badges = await getBadgesBatch(hits.map((h) => h.id));
      recordingResults = hits.map((rec) => {
        const b = badges.get(rec.id) ?? directBadge;
        const date = rec["first-release-date"] ?? rec.releases?.[0]?.date;
        return {
          mbid: rec.id,
          title: rec.title,
          artist: rec["artist-credit"]?.[0]?.name ?? "Unknown artist",
          artistMbid: rec["artist-credit"]?.[0]?.artist?.id,
          duration: rec.length,
          isrc: formatIsrc(q),
          date,
          status: b?.status ?? computeLegacyStatus(date),
        };
      });
    } else if (kind === "url") {
      const resolved = await lookupByUrl(q);
      const badges = await getBadgesBatch([
        ...resolved.artists.map((a) => a.id),
        ...resolved.releases.map((r) => r.id),
        ...resolved.recordings.map((r) => r.id),
      ]);
      artistResults = resolved.artists.map((a) => ({
        mbid: a.id,
        name: a.name,
        country: a.country,
        disambiguation: a.disambiguation,
        status: badges.get(a.id)?.status ?? "unverified",
        registryNumber: badges.get(a.id)?.registry_number,
      }));
      releaseResults = resolved.releases.map((r) => ({
        mbid: r.id,
        title: r.title,
        artist: "MusicBrainz release",
        date: r.date,
        status: badges.get(r.id)?.status ?? computeLegacyStatus(r.date),
      }));
      recordingResults = resolved.recordings.map((rec) => ({
        mbid: rec.id,
        title: rec.title,
        artist: "MusicBrainz recording",
        duration: rec.length,
        status: badges.get(rec.id)?.status ?? "unverified",
      }));
    } else if (kind === "mbid") {
      artistResults = directBadge
        ? [
            {
              mbid: directBadge.mbid,
              name: directBadge.entity_name,
              country: directBadge.country ?? undefined,
              status: directBadge.status,
              registryNumber: directBadge.registry_number,
            },
          ]
        : [];
    } else {
      const mb = await searchMusicBrainz(q, activeType, 15);
      if (!mb.upstreamOk) upstreamWarning = true;

      if (activeType === "artist") {
        const badges = await getBadgesBatch(mb.artists.map((a) => a.id));
        artistResults = mb.artists.map((a) => {
          const b = badges.get(a.id);
          return {
            mbid: a.id,
            name: a.name,
            country: a.country,
            disambiguation: a.disambiguation,
            begin: a["life-span"]?.begin,
            status: b?.status ?? computeLegacyStatus(a["life-span"]?.begin),
            registryNumber: b?.registry_number,
          };
        });
      } else if (activeType === "release-group") {
        const badges = await getBadgesBatch(mb.releaseGroups.map((r) => r.id));
        releaseResults = mb.releaseGroups.map((rg) => {
          const b = badges.get(rg.id);
          const date = rg["first-release-date"];
          return {
            mbid: rg.id,
            title: rg.title,
            artist: rg["artist-credit"]?.[0]?.name ?? "Unknown artist",
            artistMbid: rg["artist-credit"]?.[0]?.artist?.id,
            primaryType: rg["primary-type"],
            date,
            status: b?.status ?? computeLegacyStatus(date),
          };
        });
      } else {
        const badges = await getBadgesBatch(mb.recordings.map((r) => r.id));
        recordingResults = mb.recordings.map((rec) => {
          const b = badges.get(rec.id);
          const date = rec["first-release-date"] ?? rec.releases?.[0]?.date;
          return {
            mbid: rec.id,
            title: rec.title,
            artist: rec["artist-credit"]?.[0]?.name ?? "Unknown artist",
            artistMbid: rec["artist-credit"]?.[0]?.artist?.id,
            duration: rec.length,
            isrc: rec.isrcs?.[0] ? formatIsrc(rec.isrcs[0]) : undefined,
            date,
            status: b?.status ?? computeLegacyStatus(date),
          };
        });
      }
    }
  }

  return (
    <main>
      <section className="page-header">
        <div className="wrap">
          <div className="sx">
            <span>§ Search</span>
            <span className="dotsep">/</span>
            <span>MusicBrainz CC0 + Origin D1 Index</span>
            {q ? (
              <>
                <span className="dotsep">/</span>
                <span>Detected query kind: {kind.toUpperCase()}</span>
              </>
            ) : null}
          </div>
          <h1>Search the public register.</h1>
          <p className="lede" style={{ marginBottom: 28 }}>
            Enter an artist name, release title, 12-character ISRC, MusicBrainz
            UUID, or Spotify / Bandcamp URL.
          </p>

          <SearchHeroClient
            defaultValue={q}
            examples={[
              { label: "Radiohead", href: "/search?q=Radiohead" },
              { label: "Nils Frahm", href: "/search?q=Nils+Frahm" },
              { label: "SE-ABC-26-00041", href: "/search?q=SE-ABC-26-00041" },
              { label: "Khruangbin", href: "/search?q=Khruangbin" },
            ]}
          />
        </div>
      </section>

      <section style={{ padding: "40px 0 80px" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 32 }}>
          {q && kind === "text" ? (
            <div className="filter-tabs" role="tablist" aria-label="Search entity type">
              {(
                [
                  { id: "artist", label: "Artists" },
                  { id: "release-group", label: "Releases" },
                  { id: "recording", label: "Recordings" },
                ] as const
              ).map((tab) => (
                <a
                  key={tab.id}
                  href={`/search?q=${encodeURIComponent(q)}&type=${tab.id}`}
                  className={`filter-tab ${activeType === tab.id ? "active" : ""}`}
                >
                  {tab.label}
                </a>
              ))}
            </div>
          ) : null}

          {upstreamWarning ? (
            <div
              style={{
                padding: 16,
                border: "1.5px solid var(--stamp-red)",
                background: "var(--stamp-red-tint)",
                fontFamily: "var(--mono)",
                fontSize: 12.5,
              }}
            >
              MusicBrainz upstream API was temporarily rate-limited or
              unreachable. Showing cached Origin register matches below.
            </div>
          ) : null}

          {localMatches.length > 0 ? (
            <div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>
                {q ? "Matching Origin Register Filings" : "Featured & Recent Filings"}
              </h2>
              <div
                tabIndex={0}
                role="region"
                aria-label="Origin register matches"
                className="table-scroll-region"
              >
                <table className="ledger-table responsive-stack">
                  <thead>
                    <tr>
                      <th>№</th>
                      <th>Signatory · Work</th>
                      <th>ISRC</th>
                      <th>Witness</th>
                      <th className="r">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {localMatches.map((row) => (
                      <tr key={row.mbid}>
                        <td className="num" data-label="№">
                          {row.registry_number ?? "—"}
                        </td>
                        <td data-label="Signatory">
                          <a
                            href={`/artist/${row.mbid}`}
                            style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}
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
                        <td className="r" data-label="Status">
                          <StatusPill status={row.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {kind === "mbid" && !directBadge && q ? (
            <div className="card bordered-ink" style={{ padding: 24 }}>
              <p style={{ marginBottom: 12 }}>
                Direct MusicBrainz UUID detected: <code className="mono">{q}</code>
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a href={`/artist/${q}`} className="btn sm">
                  Open Artist Dossier →
                </a>
                <a href={`/release/${q}`} className="btn sm ghost">
                  Open as Release Group
                </a>
                <a href={`/recording/${q}`} className="btn sm ghost">
                  Open as Recording
                </a>
              </div>
            </div>
          ) : null}

          {artistResults.length > 0 ? (
            <div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>
                MusicBrainz Artists ({artistResults.length})
              </h2>
              <div
                tabIndex={0}
                role="region"
                aria-label="MusicBrainz artist search results"
                className="table-scroll-region"
              >
                <table className="ledger-table responsive-stack">
                  <thead>
                    <tr>
                      <th>Artist</th>
                      <th>Country</th>
                      <th>Active since</th>
                      <th>MBID</th>
                      <th className="r">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {artistResults.map((a) => (
                      <tr key={a.mbid}>
                        <td data-label="Artist">
                          <a
                            href={`/artist/${a.mbid}`}
                            style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}
                          >
                            {a.name}
                          </a>
                          {a.disambiguation ? (
                            <span className="dim"> ({a.disambiguation})</span>
                          ) : null}
                        </td>
                        <td className="mono" data-label="Country">
                          {a.country ?? "—"}
                        </td>
                        <td className="mono" data-label="Active">
                          {a.begin ?? "—"}
                        </td>
                        <td className="mono dim" style={{ fontSize: 12 }} data-label="MBID">
                          {a.mbid.slice(0, 13)}…
                        </td>
                        <td className="r" data-label="Status">
                          <StatusPill status={a.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {releaseResults.length > 0 ? (
            <div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>
                MusicBrainz Releases ({releaseResults.length})
              </h2>
              <div
                tabIndex={0}
                role="region"
                aria-label="MusicBrainz release search results"
                className="table-scroll-region"
              >
                <table className="ledger-table responsive-stack">
                  <thead>
                    <tr>
                      <th>Release</th>
                      <th>Artist</th>
                      <th>Format</th>
                      <th>First released</th>
                      <th className="r">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {releaseResults.map((rg) => (
                      <tr key={rg.mbid}>
                        <td data-label="Release">
                          <a
                            href={`/release/${rg.mbid}`}
                            style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}
                          >
                            {rg.title}
                          </a>
                        </td>
                        <td data-label="Artist">
                          {rg.artistMbid ? (
                            <a href={`/artist/${rg.artistMbid}`} className="btn-link">
                              {rg.artist}
                            </a>
                          ) : (
                            rg.artist
                          )}
                        </td>
                        <td className="mono" data-label="Format">
                          {rg.primaryType ?? "Release"}
                        </td>
                        <td className="mono" data-label="Released">
                          {rg.date ?? "—"}
                        </td>
                        <td className="r" data-label="Status">
                          <StatusPill status={rg.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {recordingResults.length > 0 ? (
            <div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>
                MusicBrainz Recordings ({recordingResults.length})
              </h2>
              <div
                tabIndex={0}
                role="region"
                aria-label="MusicBrainz recording search results"
                className="table-scroll-region"
              >
                <table className="ledger-table responsive-stack">
                  <thead>
                    <tr>
                      <th>Recording</th>
                      <th>Artist</th>
                      <th>ISRC</th>
                      <th>Duration</th>
                      <th className="r">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recordingResults.map((rec) => (
                      <tr key={rec.mbid}>
                        <td data-label="Recording">
                          <a
                            href={`/recording/${rec.mbid}`}
                            style={{ fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}
                          >
                            {rec.title}
                          </a>
                        </td>
                        <td data-label="Artist">
                          {rec.artistMbid ? (
                            <a href={`/artist/${rec.artistMbid}`} className="btn-link">
                              {rec.artist}
                            </a>
                          ) : (
                            rec.artist
                          )}
                        </td>
                        <td className="mono" style={{ fontSize: 12.5 }} data-label="ISRC">
                          {rec.isrc ?? "—"}
                        </td>
                        <td className="mono" data-label="Duration">
                          {formatDurationMs(rec.duration)}
                        </td>
                        <td className="r" data-label="Status">
                          <StatusPill status={rec.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {q &&
          localMatches.length === 0 &&
          artistResults.length === 0 &&
          releaseResults.length === 0 &&
          recordingResults.length === 0 &&
          !upstreamWarning ? (
            <div className="card bordered-ink" style={{ padding: 28 }}>
              <h3 style={{ marginBottom: 8 }}>No records found for &ldquo;{q}&rdquo;</h3>
              <p className="soft" style={{ marginBottom: 16 }}>
                If you are this artist and already have a MusicBrainz ID, you can
                submit a claim directly to add your work to the Origin register.
              </p>
              <a href="/verify" className="btn sm">
                Verify your music →
              </a>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
