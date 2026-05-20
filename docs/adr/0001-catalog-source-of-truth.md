# 0001 — Catalog source of truth: MusicBrainz, not Spotify

- **Status:** Accepted
- **Date:** 2026-05-19
- **Deciders:** Tim Richardson
- **Supersedes:** the implicit "Spotify is the catalog" assumption in
  [`specs/product_spec_v3_final.md` §4.4–4.5](../../specs/product_spec_v3_final.md).

## Context

Pulse needs a permanent, license-clean, high-coverage catalog of
recorded music — every artist, every album, every track — to attach
verification status to. Two things constrain the choice:

1. **The catalog's primary key must outlive any single streaming
   service.** Pulse's job is to be a registry, not a fanout of a DSP.
   If our IDs are Spotify IDs, a Spotify rug-pull breaks the product.

2. **Spotify just rug-pulled.** In February 2026 Spotify removed ISRC
   codes from the Web API responses on the Dev/Free tier. ISRCs are now
   only returned on the paid Extended Quota tier (subject to
   production-app approval that can take weeks and may be denied or
   later revoked). v3 of the product spec had assumed Spotify would be
   the live catalog passthrough; that assumption no longer holds. We
   cannot match a Spotify search result against our verification status
   without the ISRC join key.

A third concern: Spotify's developer ToS is ambiguous about long-term
caching of metadata outside a small grey zone. Building the warehouse
on a vendor whose ToS we cannot fully verify is a liability.

## Decision

**MusicBrainz becomes the canonical catalog.** Every artist, release,
release-group, and recording in Pulse is keyed on its MusicBrainz ID
(MBID — a UUID). ISRC is the secondary join key. Spotify, Apple Music,
and YouTube Music IDs become *outbound link attributes* on the
MusicBrainz entity, never primary keys.

Concretely:

- **Primary identifiers:** `artist.mbid`, `release_group.mbid`,
  `release.mbid`, `recording.mbid`.
- **Secondary identifier:** `recording.isrc` (one recording can have
  several; an ISRC can be reused across re-issues — store the array).
- **External IDs:** an `external_ids ARRAY<STRUCT<service STRING, id
  STRING, source STRING, confidence FLOAT64>>` column on the relevant
  tables, populated by the link-resolution pipeline (see
  [ADR-0003](./0003-deep-link-resolution.md)).

### Datasets we will ingest

| Source | Licence | Cadence | Role |
|---|---|---|---|
| **MusicBrainz** | CC0 (main DB), CC-BY-NC-SA for some derived | Monthly Postgres dumps | Primary catalog spine |
| **Discogs** | CC0 (data dumps) | Monthly XML dumps | Supplements physical-release detail; pressings, labels |
| **Cover Art Archive** | Permissive (per-image) | On demand | Album art for MB entities |
| **Wikidata** | CC0 | Weekly SPARQL pulls | Cross-references MB ↔ Spotify ↔ Apple ↔ YouTube IDs |
| **ISNI** | Free public search | On demand | Artist disambiguation, cross-DB matching |

### Spotify is downgraded — not removed

- If we obtain Extended Quota approval, Spotify becomes an additional
  enrichment source for `external_ids`. Until/unless approval comes
  through, we treat the Spotify Web API as **best-effort name-search
  only**, with confidence-gated matches.
- Spotify can never become a load-bearing dependency. If their API
  disappears tomorrow, we lose some outbound links and nothing else.

## Consequences

**Positive**
- Permanent ID space (MBIDs are UUIDs and won't change).
- Legal posture is clean: CC0 data in BigQuery is republishable as a
  B2B export later. No vendor lawyer letters.
- ISRC coverage is acceptable from MusicBrainz alone (~7M ISRCs in the
  2026 dump) and grows as the community adds them.
- Discogs adds depth for the pre-streaming long tail that Spotify
  never indexed.

**Negative**
- **MusicBrainz lag on recent releases.** Brand-new releases (hours to
  weeks old) may not appear in MusicBrainz yet. Mitigation: a
  user-submitted "missing track" queue (`mb_lookup_queue`) that either
  triggers a manual MB edit or creates a local stub row that MB later
  reconciles. Document this in [ADR-0004](./0004-etl-pipeline.md).
- **Album art is sparse in MusicBrainz directly.** We resolve via
  Cover Art Archive + Wikidata P18. Some entities will have no art —
  the design tolerates this (the prototype already uses striped
  placeholder slots).
- **Search ranking is now our problem.** We can't free-ride on
  Spotify's popularity ranking. See
  [ADR-0005](./0005-api-surface-and-search.md) for MeiliSearch.

**Neutral**
- We become more entangled with the MetaBrainz Foundation's release
  cadence. If they raise commercial tier prices significantly we'll
  have to consider donating to a paid tier (currently $100–$1,500/mo).
  Acceptable cost at any scale we reach.

## Alternatives considered

- **Spotify-first with Extended Quota.** Rejected. The whole point of
  ADR-0001 is that we just learned how fragile that path is. Approval
  is at Spotify's discretion and revocable.
- **Apple Music as spine.** Rejected. Apple has no bulk dump; the
  catalog is reachable only through MusicKit API calls. We'd be
  vendor-locked to a different vendor with no escape hatch.
- **Discogs as spine.** Rejected. Discogs is release-centric, not
  recording-centric; ISRC coverage is sparse; the XML schema is
  awkward for join-heavy work.
- **Build our own catalog from distributor feeds (DDEX).** Rejected
  for v1 — DDEX is the industry standard for metadata exchange but
  participating requires distributor relationships we don't have. May
  revisit as we earn relationships with labels.

## Next steps

- Create `infra/bigquery/ddl/0001_musicbrainz_schema.sql` with the
  MB-derived table set: `artists`, `releases`, `release_groups`,
  `recordings`, `isrcs`, `urls` (link relationships).
- Drop the `artist_id STRING (Spotify ID, primary)` line from
  [v3 spec §4.3](../../specs/product_spec_v3_final.md); primary key
  is now `mbid STRING` clustered.
- Replace `tracks.spotify_track_id` with the polymorphic
  `external_ids` STRUCT array.
- Write the `mb_ingest_monthly` Cloud Run job ([ADR-0004](./0004-etl-pipeline.md)).
- Document the CC0 licence claim in our public footer.

## References

- [MusicBrainz Database / Download](https://musicbrainz.org/doc/MusicBrainz_Database/Download)
- [MusicBrainz Schema](https://musicbrainz.org/doc/MusicBrainz_Database/Schema)
- [Discogs Data](https://data.discogs.com/)
- [Spotify Web API — February 2026 changes](https://developer.spotify.com/documentation/web-api/references/changes/february-2026)
- [ISNI](https://isni.org/)
- [Wikidata MusicBrainz properties](https://www.wikidata.org/wiki/Wikidata:WikiProject_Music)
