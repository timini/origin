# 0002 — Storage topology: BigQuery cold + Firestore hot

- **Status:** Accepted
- **Date:** 2026-05-19
- **Deciders:** Tim Richardson
- **Builds on:** [0001](./0001-catalog-source-of-truth.md) (MBIDs as primary keys)
- **Supersedes:** [`product_spec_v3_final.md` §4.2–4.3](../../specs/product_spec_v3_final.md)

## Context

We need to store the catalog (25M rows at MVP, target 100M long-term)
and serve it to users with <100 ms latency on the read path.

BigQuery is the user's chosen "extremely cheap and scalable" database.
It is, in fact, both — but **only for the cold path**. Cold-query p50
latency on BigQuery on-demand is 1–3 seconds. That disqualifies it from
serving the user-facing artist / track page render. Even with cache
hits, the first query in a fresh BI Engine reservation is slow, and BI
Engine has a $30/mo minimum that exceeds our cost target if we use it
just to speed up entity reads.

Firestore reads, on the other hand, are ~50ms. Firestore is also priced
per-document-read and per-storage-GB, so it would explode in cost if we
mirrored the whole 25M-row catalog. We need a mirroring strategy that
keeps Firestore small.

A key observation: **the verification-relevant slice is a tiny fraction
of the catalog.** Of 25M MusicBrainz recordings, perhaps 5M qualify as
`legacy` (release_date < 2023-01-01 and not flagged) and a few hundred
thousand as `verified` in the first year. The other ~20M are
`unverified` and we don't need a Firestore document for them — the
*absence* of a Firestore badge doc IS the unverified state.

## Decision

A **two-tier storage topology**, with the boundary drawn by hotness:

### BigQuery — the cold warehouse

Dataset `pulse_catalog` in GCP project `pulse-prod`. Contains the full
MusicBrainz + Discogs ingest plus our derived tables. Used for:

- ETL (ingest, merge, backfill).
- B2B exports (CSV / JSON dumps of "100% human" catalog for licensors).
- Admin dashboards.
- Analytics.

**Never queried from the user critical path.** Cloud Functions and
Cloud Run jobs query BigQuery; Next.js does not.

#### Schema (key tables)

| Table | Primary key | Partition | Cluster | Notes |
|---|---|---|---|---|
| `artists` | `mbid` | — | `mbid` | Static dimension |
| `recordings` | `mbid` | — | `mbid`, `isrc` | Lookup keyed on either |
| `releases` | `mbid` | `release_date` (monthly) | `mbid`, `artist_mbid` | Date-range scans for legacy backfill |
| `release_groups` | `mbid` | — | `mbid` | Aggregates re-issues |
| `isrcs` | `(isrc, recording_mbid)` | — | `isrc` | Many-to-many |
| `external_ids` | `(entity_mbid, service)` | — | `entity_mbid`, `service` | Spotify / Apple / YT IDs |
| `streaming_links` | `(entity_mbid, service)` | `DATE(resolved_at)` daily | `entity_mbid`, `service` | TTL by partition |
| `verification_events` | `event_id` | `DATE(occurred_at)` daily | `entity_mbid` | Append-only audit log |
| `badges_staging` | `mbid` | — | `mbid`, `status` | Source of Firestore mirror |
| `mb_dump_stage_YYYYMM` | n/a | `_PARTITIONTIME` | n/a | Drop after merge |

Partitioning rationale:
- `releases` partitioned on `release_date` so the legacy-backfill
  scheduled query scans one partition (pre-2023), not the whole table.
- `streaming_links` and `verification_events` partitioned by their
  natural temporal axis so we can prune old rows with a single
  partition drop.

Clustering rationale: all hot-path columns are `mbid`-keyed, so
clustering on `mbid` makes single-entity lookups scan only the relevant
micro-partitions.

### Firestore — the hot serving layer

Project: `pulse-prod` (same as BigQuery; native IAM crossover).

We mirror **only the verification-relevant slice plus the denormalized
read models** the UI needs.

| Collection | Document key | Contents | Source |
|---|---|---|---|
| `/badges/{mbid}` | MBID | `status`, `entity_type`, `isrc`, `updated_at`, `source` | Mirror from `badges_staging` |
| `/artist_summary/{mbid}` | MBID | name, image_url, badge status, top releases (MBID list), external link map | Mirror — denormalized for SSR |
| `/album_summary/{mbid}` | MBID | title, artist info, tracklist (MBID + title only), badge, link map | Mirror — denormalized for SSR |
| `/track_summary/{mbid}` | MBID | title, artist, album, ISRC, duration, badge, link map | Mirror — denormalized for SSR |
| `/users/{uid}` | Firebase UID | email, is_artist, is_admin, created_at | Written from auth flow |
| `/claims/{uid}` | Firebase UID | artist_mbid, status, attestation, created_at | Written from claim flow |

Critically: **a Firestore `/badges/{mbid}` document exists only for
entities whose status is `legacy`, `verified`, or `flagged`.** Absence
means `unverified`. This caps Firestore at ~5–10M `/badges` docs even
at 100M-catalog scale.

`*_summary` docs follow the same rule — they exist only for entities a
user might actually visit (verified, legacy, or recently searched).
Lazy-create on first SSR fetch if absent (see
[ADR-0005](./0005-api-surface-and-search.md)).

Security rules: all writes to `/badges/*` and `/{*}_summary/*` are
denied for client SDKs. Only admin SDK (Cloud Functions, Cloud Run
jobs) can write. Users can write only to `/claims/{their-uid}`.

## Cost projection

At MVP scale (~25M MB recordings, ~50 GB compressed in BigQuery,
~5M Firestore badge docs, ~5M denormalized summary docs):

| Component | Unit | Estimate |
|---|---|---|
| BigQuery storage | $0.02/GB/mo × 50 GB | $1.00 |
| BigQuery long-term storage (>90 d) | $0.01/GB/mo × 30 GB | $0.30 |
| BigQuery queries (~100 ETL/day × 500 MB + 50 admin/day × 2 GB ≈ 4.5 TB/mo) | $5/TB | $22.50 |
| BigQuery streaming inserts | <1k events/day | <$1 |
| Firestore document storage | $0.18/GB × ~3 GB | $0.55 |
| Firestore reads | ~1M/day × $0.06/100k | $1.80/day → $54/mo ⚠ |

The Firestore read estimate is the wobble point. Mitigation:

- Cache `/badges/{mbid}` reads at the Next.js ISR layer (60-min
  revalidate); most reads come from CDN, not Firestore.
- A page view should be 1–2 Firestore reads (badge + summary), not 5+.
- Realistic MVP-DAU is well below the level that produces 1M reads/day.

**Total at MVP, realistic:** ~$25–35/mo. Within the user's "extremely
cheap" target. **Worst-case headroom budget:** $80/mo before we have to
intervene (BI Engine reservation, or Firestore TTL-eviction).

## Consequences

**Positive**
- Sub-100ms entity-page reads (1 Firestore lookup, possibly served
  from ISR cache).
- BigQuery cost is bounded by *query volume*, which we control, not by
  catalog size.
- Firestore stays small enough to live mostly in the free tier through
  early growth.
- Clean separation: writes go through structured ETL or auth-gated
  Cloud Functions, never raw client writes.

**Negative**
- **Mirror drift is a real failure mode.** If
  `badges_staging` updates but the Firestore mirror function fails or
  lags, users see stale badges. Mitigation: alerting on mirror lag
  ([ADR-0004](./0004-etl-pipeline.md)).
- **Schema evolution is now double work.** A new column in BigQuery
  often requires a corresponding mirror code change. Mitigation: keep
  the mirror logic in one Cloud Function and the column-to-field map
  in one config object.
- **Denormalization causes write amplification.** A claim that flips
  one artist's badge also has to rewrite their `artist_summary` doc and
  every owning `album_summary` doc. Acceptable: claims are infrequent
  (~tens/day at MVP, ~thousands/day at scale).

**Neutral**
- We could enable BigQuery BI Engine later if analytics queries become
  user-facing (e.g. a B2B dashboard). Not needed for v1.
- We could later split BigQuery and Firestore into different GCP
  projects for blast-radius separation. Defer that until we have a
  staging environment.

## Alternatives considered

- **Single Postgres on Cloud SQL.** Rejected. A single 25–100M row
  Postgres instance forces us to choose between always-on cost
  (idle small Postgres ≈ $25/mo, beefy = $100+) and analytical
  query speed. Also: no native SQL-over-files for B2B exports, and
  Postgres ≠ cheap-and-scalable at our growth curve.
- **Firestore only.** Rejected. No joins, no SQL, no analytics. Cost
  becomes catastrophic at 100M docs.
- **BigQuery only.** Rejected. Critical-path latency is 1–3 s; UX
  unacceptable.
- **AlloyDB.** Rejected. More expensive than the BQ+Firestore split
  and a worse fit (no native columnar warehouse mode for export).
- **DynamoDB / external NoSQL.** Rejected. Crossing clouds for a
  single subsystem is a complexity tax we don't need to pay.

## Next steps

- `infra/bigquery/ddl/0002_storage_topology.sql` — table DDL above,
  with `PARTITION BY` and `CLUSTER BY` clauses.
- `infra/firestore/firestore.rules` — deny-by-default client writes;
  admin SDK only for mirrors.
- `infra/firestore/firestore.indexes.json` — composite index on
  `(entity_type, status)` for admin queries.
- `functions/src/types/Badge.ts` — shared TypeScript type used by both
  Cloud Functions and the Next.js server components.

## References

- [BigQuery pricing](https://cloud.google.com/bigquery/pricing)
- [Firestore pricing](https://firebase.google.com/docs/firestore/quotas)
- [BigQuery clustering best practices](https://cloud.google.com/bigquery/docs/clustered-tables)
