# 0004 — ETL pipeline and mirror cadence

- **Status:** Accepted
- **Date:** 2026-05-19
- **Deciders:** Tim Richardson
- **Builds on:** [0001](./0001-catalog-source-of-truth.md), [0002](./0002-storage-topology.md), [0003](./0003-deep-link-resolution.md)

## Context

We need to:

1. **Ingest the MusicBrainz monthly dump** into BigQuery (~3–6 GB
   compressed, ~25M recordings).
2. **Ingest the Discogs monthly dump** into BigQuery.
3. **Compute the `legacy` badge** for every entity with
   `release_date < 2023-01-01`.
4. **Mirror the verification-relevant slice into Firestore** within a
   reasonable lag (target: ≤15 min for ETL changes, ≤2 s for claim
   changes).
5. **Maintain the deep-link cache** (see ADR-0003).
6. **Be operable by a solo founder.** No bespoke orchestrator. Stick
   to GCP-native primitives.

Constraints:

- Cloud Functions have a 60-minute timeout (sufficient for most
  things, but not for unpacking a multi-GB Postgres dump).
- Cloud Run jobs have a 24-hour timeout (suits the MB ingest).
- BigQuery scheduled queries can run SQL transformations on a cron
  but can't call external APIs.
- Eventarc + Firestore triggers + Cloud Scheduler cover every
  orchestration pattern we need without bringing in Dataflow.

## Decision

**Five scheduled jobs plus one event-driven mirror.** All jobs are
idempotent (safe to rerun on partial failure). All state lives in
BigQuery or Firestore — no in-memory job state to lose.

### Job 1: `mb_ingest_monthly` — Cloud Run job

- **Trigger:** Cloud Scheduler, 1st of month, 03:00 UTC.
- **Runtime:** Cloud Run job (not Cloud Function — Functions timeout
  at 60 min, MB unpack can take 90+).
- **Pipeline:**
  1. Download latest MB Postgres dump tarballs from
     `data.metabrainz.org` to a GCS bucket.
  2. Stream the relevant tables (`artist`, `recording`, `release`,
     `release_group`, `isrc`, `url`) to newline-delimited JSON in GCS.
  3. `bq load --replace` into `mb_dump_stage_YYYYMM` partition.
  4. Run a `MERGE` SQL that upserts into canonical `artists`,
     `recordings`, `releases`, `release_groups`, `isrcs`, `urls`
     tables. The merge key is `mbid`; we track `mb_last_seen_at`.
  5. Run a soft-delete sweep: any row in canonical tables with
     `mb_last_seen_at < @run_start - INTERVAL 90 DAY` is marked
     `deleted = TRUE`. (MusicBrainz occasionally retires entities.)
  6. Drop the staging partition.
- **Idempotency:** the staging table partition is keyed on `YYYYMM`,
  so reruns overwrite cleanly. The MERGE only updates fields, never
  appends.
- **Alerting:** PagerDuty (later — for now, Cloud Logging alert to
  email) on any failure, plus a "row count delta" guardrail —
  unexpected ±20% delta on canonical row counts pages the operator.

### Job 2: `discogs_ingest_monthly` — Cloud Run job

Same pipeline shape, different source XML. Discogs releases monthly
data dumps via S3-style URLs. We load `releases`, `masters`, `artists`,
`labels`. Cluster on `mbid` is N/A here — Discogs uses its own IDs.
Cross-references to MusicBrainz come via the `mb_release_discogs_link`
table we maintain.

### Job 3: `legacy_backfill_daily` — BigQuery scheduled query

- **Trigger:** BigQuery scheduled query, daily at 04:00 UTC.
- **Query (simplified):**
  ```sql
  MERGE badges_staging T
  USING (
    SELECT r.mbid, 'release_group' AS entity_type,
           'legacy' AS status,
           'etl' AS source,
           CURRENT_TIMESTAMP() AS updated_at
    FROM release_groups r
    JOIN releases rel ON rel.release_group_mbid = r.mbid
    WHERE rel.release_date < '2023-01-01'
      AND NOT EXISTS (
        SELECT 1 FROM badges_staging b
        WHERE b.mbid = r.mbid
          AND b.source = 'claim'
      )
  ) S
  ON T.mbid = S.mbid AND T.entity_type = S.entity_type
  WHEN NOT MATCHED THEN INSERT ROW
  WHEN MATCHED AND T.source != 'claim' THEN UPDATE
    SET status = S.status, updated_at = S.updated_at;
  ```
- **Why daily, not just once after MB ingest:** we also want to catch
  flag-status reversals (admin unflags an entity → it returns to
  legacy if pre-2023). Cheap enough to run daily.
- **The `NOT MATCHED ... source != 'claim'` clause is the conflict
  rule** — see "Conflict resolution" below.

### Job 4: `firestore_mirror` — Cloud Function (Eventarc)

- **Trigger:** Cloud Scheduler runs a BigQuery scheduled query every
  15 minutes that exports the `badges_staging` diff (changed since
  last run) to GCS as newline-delimited JSON. Eventarc fires a Cloud
  Function on bucket-write.
- **Function logic:**
  1. Read the diff file.
  2. For each row, batch-write to `/badges/{mbid}` (Firestore Admin
     SDK; up to 500 docs per batch).
  3. For rows with status flip to `verified` or `legacy`, also
     enqueue link resolution (see [ADR-0003](./0003-deep-link-resolution.md))
     and trigger a denormalized `*_summary` doc rebuild.
  4. Write the high-watermark `last_mirror_run_at` to Firestore at
     `/system/mirror_state` for the next diff query to read.
- **Mirror lag SLO:** p95 ≤ 15 min.

### Job 5: `link_rot_scrubber_weekly` — Cloud Function

Already described in [ADR-0003](./0003-deep-link-resolution.md#stage-4--link-rot-scrubber-weekly).

### Event-driven: claim flow

- The user signs in via Firebase Auth (Spotify OAuth or email).
- They submit a claim through `apps/web/app/verify/...`.
- The Next.js server action writes to Firestore `/claims/{uid}` and
  updates `/badges/{mbid}` directly with `source = 'claim'`.
- A Firestore trigger (Cloud Function `onClaimWrite`) appends a row to
  BigQuery `verification_events`, kicks off link resolution, and
  triggers ISR revalidation of the affected pages.

**Firestore is authoritative for claim state.** BigQuery
`verification_events` is the audit log; it's append-only and never
read on the critical path.

### Conflict resolution

Two ETL sources can write to `badges_staging`: the daily backfill
(source `etl`) and the claim flow (source `claim`). The mirror function
also writes to Firestore `/badges/*`. Rules:

1. **Last-write-wins by `updated_at`** for same-source updates.
2. **`source = 'claim'` always wins over `source = 'etl'`.** The mirror
   function refuses to overwrite a `claim`-sourced badge with an `etl`
   one. (Reverse: an `etl` flip to `legacy` does not undo a
   `verified` claim.)
3. **`status = 'flagged'`** is admin-only and overrides everything.
   Admin sets it directly in Firestore via a Cloud Function with
   `is_admin` auth gate.
4. **Status downgrades** (verified → unverified) are allowed only on
   explicit admin action; ETL never produces a downgrade.

### Total scheduled-invocation footprint

- 1 monthly Cloud Run job (MB ingest) × 1 = 1/mo
- 1 monthly Cloud Run job (Discogs ingest) × 1 = 1/mo
- 1 daily BigQuery scheduled query (legacy backfill) × 30 = 30/mo
- 96 × 30 = ~2,880/mo Firestore mirror runs (every 15 min)
- 1 weekly Cloud Function (link rot) × 4 = 4/mo
- Event-driven claim trigger: scales with claim count, ~10s/mo at
  MVP, ~100s/mo at growth.

**Cost:** comfortably inside Cloud Functions / Cloud Run free tier.
The expensive part is BigQuery scanned bytes, modelled in
[ADR-0002](./0002-storage-topology.md).

## Consequences

**Positive**
- All ETL state lives in BigQuery + Firestore (no Redis, no Kafka).
- All jobs are idempotent and safe to rerun.
- Mirror lag ≤15 min for ETL changes is acceptable for catalog data
  (which moves monthly).
- Claim changes are <2 s end to end (write → trigger → BigQuery
  append → ISR revalidate).
- The architecture is **inspectable**: one operator can read
  BigQuery scheduled-query history + Cloud Logging and reconstruct
  any state.

**Negative**
- **Cloud Run job** is the first job-class that breaks the
  "Cloud-Functions-only" simplicity. Acceptable tradeoff for the
  MB ingest size.
- **Mirror lag visibility.** A 15-min ETL lag means a freshly-flipped
  legacy badge won't appear on the site for up to 15 min. Acceptable:
  legacy backfill is mostly a one-shot; daily delta is small.
- **Conflict-resolution complexity** lives in the mirror function.
  We accept the code complexity (~50 LOC) for the operational
  simplicity gain.

**Neutral**
- Could move to **Dataflow** if data volumes grow 10× and a single
  Cloud Run job can't finish the MB load in 24 h. Defer.
- Could move to **streaming** via Pub/Sub for sub-second mirror
  freshness if a product use case justifies. Defer.

## Alternatives considered

- **Dataflow / Apache Beam streaming pipeline.** Rejected. Way too
  much operational complexity for a solo founder; we don't need
  sub-minute freshness.
- **Pub/Sub fanout from every BigQuery write.** Rejected. Premature
  distributed-systems coordination; we'd be debugging at-least-once
  semantics instead of building product.
- **Workflow orchestration via Cloud Workflows / Airflow.** Rejected.
  Adds a service to learn. Cloud Scheduler is enough at this
  fan-out.
- **Single nightly batch.** Rejected for the mirror specifically:
  15-min cadence is essentially free here and avoids the "I just
  signed up and my badge isn't showing yet" UX failure.

## Next steps

- `functions/src/etl/ingestMusicBrainz.ts` (Cloud Run job entrypoint;
  see Dockerfile and `cloudbuild.yaml`).
- `functions/src/etl/ingestDiscogs.ts`.
- `infra/bigquery/scheduled-queries/legacy_backfill_daily.sql`.
- `functions/src/mirror/applyBadgesToFirestore.ts` (Eventarc-triggered).
- `functions/src/triggers/onClaimWrite.ts` (Firestore trigger).
- `functions/src/links/scrubber.ts` (weekly link rot).
- `infra/scheduler/jobs.yaml` — declarative job definitions deployed
  with the rest of the infra.
- Cloud Logging alert policies: BigQuery scheduled-query failure,
  Cloud Run job failure, Firestore mirror lag >30 min.

## References

- [Cloud Run jobs](https://cloud.google.com/run/docs/create-jobs)
- [Eventarc with Cloud Storage triggers](https://cloud.google.com/eventarc/docs/triggers)
- [BigQuery scheduled queries](https://cloud.google.com/bigquery/docs/scheduling-queries)
- [Firestore triggers in Cloud Functions](https://firebase.google.com/docs/functions/firestore-events)
