# Product Specification: Project Carbon (Working Title)
## Version 3.0 — Final MVP Spec (Firebase + BigQuery + Next.js)

> **⚠ Backend sections superseded by ADRs.** Section 4 (Technical
> Architecture) has been partially superseded by [`docs/adr/0001`–`0005`](../docs/adr/).
> The high-level approach is unchanged but the data layer was rethought
> after Spotify removed ISRC from the Free-tier Web API in Feb 2026.
> When this spec and the ADRs disagree on any backend detail, **the ADRs
> are authoritative.**
>
> Specifically:
> - §4.2 stack overview → still accurate at the top level; see
>   [ADR-0002](../docs/adr/0002-storage-topology.md) for the refined
>   topology.
> - §4.3 data model → primary keys changed from Spotify IDs to MBIDs;
>   see [ADR-0001](../docs/adr/0001-catalog-source-of-truth.md) and
>   [ADR-0002](../docs/adr/0002-storage-topology.md).
> - §4.4 request flow → see [ADR-0005](../docs/adr/0005-api-surface-and-search.md).
> - §4.5 ETL → see [ADR-0004](../docs/adr/0004-etl-pipeline.md).
> - Deep-link resolution (§2.3 and §4.5) → see
>   [ADR-0003](../docs/adr/0003-deep-link-resolution.md).

---

### 1. Vision
A searchable global registry of music with a **Verified Human** badge on every artist, album, and track. Each page deep-links out to the major streaming services (Spotify, Apple Music, YouTube Music). The site is the source of truth for "is this artist a human?" — Spotify for trust, not for streaming.

**MVP goal:** Ship a credible, dense, searchable database with the badge visible everywhere. **Phase 2 goal:** Browser extension that paints the badge over the Spotify and YouTube Music web UI and links back to our site.

---

### 2. MVP Scope (What ships first)

#### 2.1 Core surfaces
- **Search:** Global search bar — by artist, album, or track. Powered by Spotify Web API passthrough so the catalog feels "complete" on Day 1.
- **Artist page** (`/artist/[id]`): bio, photo, discography, **status badge** (Verified / Legacy / Unknown), outbound links to Spotify, Apple Music, YouTube Music.
- **Album page** (`/album/[id]`): tracklist, release date, **status badge**, outbound links.
- **Track page** (`/track/[id]`): metadata, ISRC, **status badge**, outbound links.
- **Artist claim flow:** "Are you this artist? Claim your profile" → Spotify OAuth → attestation form → claim recorded.

#### 2.2 Status taxonomy (MVP)
| Status | Badge | Rule |
|---|---|---|
| **Legacy Human** | Blue | Release date < 2023-01-01, cross-checked against MusicBrainz |
| **Verified Human** | Gold | Artist has claimed profile + attested post-2023 catalog |
| **Unverified** | Grey | Default state for post-2023 releases |
| **Flagged** | Red | Manually flagged by review team (e.g. known AI-generated catalog) |

Hard cryptographic / stem-based verification is **deferred to v2.0**. MVP runs on attestation + legacy heuristic.

#### 2.3 Outbound deep-linking
Every artist/album/track page must surface direct links to:
- Spotify (`https://open.spotify.com/...` — from API)
- Apple Music (resolve via iTunes Search API or ISRC lookup)
- YouTube Music (resolve via YouTube Data API search by ISRC + title)
- Optional: Bandcamp, Tidal, SoundCloud (best-effort)

Store resolved deep links in BigQuery keyed by ISRC / Spotify ID to avoid re-resolving on every page load.

---

### 3. Phase 2 Scope (Post-MVP)
- **Browser extension** (Chrome + Safari): reads currently-playing track on Spotify Web Player and YouTube Music, paints the badge inline, click-through to our artist page.
- **B2B portal:** sync-licensing customer accounts with API access + CSV export of "100% human" catalog.
- **Real Proof of Process:** stem upload, DAW project audit, identity KYC.

Out of scope for this document.

---

### 4. Technical Architecture

#### 4.1 Stack summary
| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router) |
| Hosting | **Firebase App Hosting** (server-rendered Next.js with SSR/ISR) |
| Auth | **Firebase Authentication** (Google + Spotify OAuth provider via custom token exchange) |
| Hot DB (user/claim state) | **Firestore** |
| Cold DB (catalog warehouse) | **BigQuery** |
| Functions / APIs | **Cloud Functions for Firebase** (2nd gen, runs on Cloud Run) |
| File storage | **Firebase Storage** (badge assets, future stem uploads) |
| ETL / scheduled jobs | **Cloud Scheduler** → Cloud Functions → BigQuery |
| Analytics | **Firebase Analytics** + BigQuery export |
| CDN / caching | Firebase Hosting CDN + Next.js ISR |

Everything is in one GCP project so Firebase ↔ BigQuery IAM is native.

#### 4.2 Why this split — and the BigQuery latency gotcha
BigQuery is a data warehouse, not a transactional DB. On-demand queries have **1–3 s minimum latency** — too slow for a search UI on the critical path. The architecture handles this by:

1. **BigQuery = source of truth.** Hosts the full ingested catalog (MusicBrainz dumps, Spotify metadata, deep-link cache, verification history). Cheap, scales to billions of rows, pay only for bytes scanned. Used for ETL, analytics, B2B exports, and serving cold-path reads (album/track pages where 1–2 s is fine).
2. **Firestore = serving index.** A small, hot subset is mirrored from BigQuery into Firestore for low-latency lookups: verified ISRCs, claimed artist IDs, badge status. ~100 ms reads, scales to millions of docs cheaply.
3. **Spotify Web API = catalog passthrough.** Real-time search results come from Spotify; we only join with our Firestore lookup table to paint the badge. No need to host 100M tracks.

This way: BigQuery does the heavy thinking, Firestore answers the UI, Spotify provides the long-tail catalog.

#### 4.3 Data model

**BigQuery (warehouse — partitioned + clustered tables)**

```
dataset: pulse_catalog

table: artists
  mbid STRING (MusicBrainz UUID, primary)
  name STRING
  image_url STRING NULLABLE
  career_start_date DATE NULLABLE
  status STRING                  -- legacy | verified | unverified | flagged
  claim_user_id STRING NULLABLE  -- Firebase UID if claimed
  claimed_at TIMESTAMP NULLABLE
  attestation_text STRING NULLABLE
  updated_at TIMESTAMP
  clustered by mbid

table: release_groups
  mbid STRING (MusicBrainz UUID, primary)
  artist_mbid STRING
  title STRING
  type STRING NULLABLE           -- album | ep | single | other
  updated_at TIMESTAMP
  clustered by mbid

table: releases
  mbid STRING (MusicBrainz UUID, primary)
  artist_mbid STRING
  release_group_mbid STRING
  title STRING
  release_date DATE NULLABLE
  cover_url STRING NULLABLE
  status STRING
  updated_at TIMESTAMP
  partitioned monthly by release_date
  clustered by mbid, artist_mbid

table: recordings
  mbid STRING (MusicBrainz UUID, primary)
  title STRING
  artist_mbid STRING
  duration_ms INT64 NULLABLE
  status STRING
  updated_at TIMESTAMP
  clustered by mbid

table: isrcs
  isrc STRING (secondary index join key)
  recording_mbid STRING (Foreign Key to recordings)
  clustered by ISRC

table: urls
  url STRING
  entity_mbid STRING
  entity_type STRING             -- artist | release | recording
  link_type STRING               -- spotify | wikidata | discogs | bandcamp | etc.
  updated_at TIMESTAMP
  clustered by entity_mbid, link_type

table: external_ids
  entity_mbid STRING (MusicBrainz UUID)
  entity_type STRING
  external_ids ARRAY<STRUCT<
    service STRING,              -- spotify | apple | youtube_music
    id STRING,
    source STRING,               -- etl | claim | wikidata
    confidence FLOAT64
  >>
  updated_at TIMESTAMP
  clustered by entity_mbid, entity_type

table: streaming_links
  entity_mbid STRING (MusicBrainz UUID)
  entity_type STRING
  service STRING                 -- spotify | apple | youtube_music
  url STRING NULLABLE            -- Null representing negative cache
  confidence FLOAT64 NULLABLE
  resolution_status STRING       -- ok | not_found | error
  source STRING
  resolved_at TIMESTAMP
  partitioned daily by DATE(resolved_at)
  clustered by entity_mbid, service

table: verification_events
  event_id STRING (UUID, primary)
  entity_mbid STRING (MusicBrainz UUID)
  entity_type STRING
  new_status STRING
  reason STRING NULLABLE
  actor STRING                   -- artist_claim | etl_legacy | admin | flag
  occurred_at TIMESTAMP
  partitioned daily by DATE(occurred_at)
  clustered by entity_mbid

table: badges_staging
  mbid STRING (MusicBrainz UUID, primary)
  entity_type STRING
  status STRING
  source STRING
  isrc STRING NULLABLE
  updated_at TIMESTAMP
  clustered by mbid, status
```

**Firestore (serving — hot path)**

```
/badges/{mbid}
  status: "verified" | "legacy" | "unverified" | "flagged"
  entity_type: "artist" | "album" | "track"
  isrc: string | null
  updated_at: timestamp

/claims/{firebaseUid}
  artist_mbid: string
  status: "pending" | "approved" | "rejected"
  attestation: string
  created_at: timestamp

/users/{firebaseUid}
  email, display_name, created_at
  is_artist: bool
  is_admin: bool
```

Sync direction: BigQuery (`badges_staging`) → GCS diff → Firestore via scheduled Cloud Function (Job 4, every 15 min). Artist claims write to Firestore first, then mirror to BigQuery via trigger.

#### 4.4 Request flow

**Search query (`/search?q=...`)**
1. Next.js server component calls Spotify Web API search.
2. For each result hit, batch-read `/badges/{id}` from Firestore (single multi-get).
3. Render results with badge inline.

**Artist page (`/artist/[id]`)**
1. SSR fetch from Spotify Web API (artist + top tracks + albums).
2. Parallel fetch `/badges/{id}` and `/badges/{album_id}` etc. from Firestore.
3. Parallel BigQuery query (cached via ISR, 1 hr TTL) for `streaming_links` deep-link rows.
4. ISR revalidate every hour, on-demand revalidate on claim.

**Artist claim flow**
1. User signs in with Firebase Auth (Spotify OAuth).
2. We fetch their owned Spotify artist profile (via Spotify "for-artist" scopes if available; else manual mapping).
3. User submits attestation → write to `/claims/{uid}` in Firestore.
4. Cloud Function triggers: write `verification_events` to BigQuery, flip `/badges/{artist_id}` to `verified`, propagate status to all owned tracks.

#### 4.5 ETL — bootstrapping the database
Two seed pipelines, both as Cloud Functions on Cloud Scheduler:

1. **MusicBrainz historical dump** (one-shot + monthly delta)
   - Download Postgres dumps from MusicBrainz.
   - Load into BigQuery via `bq load`.
   - Project pre-2023 artists/albums/tracks → set `status = legacy`.
   - Push status to Firestore `/badges/*`.

2. **Spotify catalog enrichment** (continuous)
   - For each MusicBrainz entity, resolve Spotify ID via Spotify Web API search.
   - Cache result in `streaming_links`.
   - Run rate-limited (1 req/s background) to stay within Spotify API quotas.

3. **Cross-service deep-link resolver** (lazy, on-demand)
   - When a track page is first visited, kick off Apple Music + YouTube Music ID resolution (by ISRC where possible, fuzzy match by `artist + title` otherwise).
   - Persist to `streaming_links`, cached forever unless flagged stale.

---

### 5. Auth Strategy
- **Firebase Auth** primary.
- Providers: Google (default), Email/Password (admin only), **Spotify OAuth** (custom provider — implemented via Cloud Function that swaps Spotify access token for a Firebase custom token).
- Role flag stored on user doc: `is_artist`, `is_admin`. Firestore security rules enforce per-document writes.

---

### 6. Cost Posture (target: <$50/mo at MVP scale)
| Service | Estimated MVP cost |
|---|---|
| Firebase Hosting / App Hosting | Free tier sufficient (~10 GB egress) |
| Firestore | ~$0 (free tier 50k reads/day) |
| BigQuery | ~$5–20/mo (storage + minimal queries) |
| Cloud Functions | Free tier (2M invocations/mo) |
| Firebase Auth | Free up to 50k MAU |
| Spotify API | Free |
| Domain | $10/yr |

Scales linearly with users; no fixed-cost server infra.

---

### 7. Build Order (suggested 4-week MVP)

**Week 1 — Foundations**
- [ ] GCP project + Firebase project link
- [ ] BigQuery dataset + table schemas (DDL in `infra/bigquery/`)
- [ ] Firestore project + security rules
- [ ] Next.js scaffold deployed to Firebase App Hosting
- [ ] Firebase Auth with Google provider

**Week 2 — Catalog ingest**
- [ ] MusicBrainz dump → BigQuery loader (Cloud Function)
- [ ] Spotify API client library (server-side, rate-limited)
- [ ] Legacy-status backfill job → populate `/badges/*` for pre-2023 entities

**Week 3 — UI**
- [ ] Search bar + Spotify passthrough results
- [ ] Artist / Album / Track pages with badge rendering
- [ ] Outbound streaming-service deep-link resolver

**Week 4 — Artist flow + polish**
- [ ] Spotify OAuth via Firebase custom tokens
- [ ] "Claim profile" + attestation form
- [ ] Admin dashboard (basic: list claims, approve/reject, flag artist)
- [ ] Public landing page + waitlist
- [ ] Launch

---

### 8. Risks & Open Questions
- **Spotify API rate limits.** Bulk enrichment will need careful queueing. Mitigation: cache aggressively in BigQuery; use multiple app credentials if needed.
- **Apple Music API access.** Requires a paid Apple Developer account ($99/yr) for MusicKit. iTunes Search API is free but lower quality. MVP can start with iTunes Search.
- **"Claim" verification trust.** v1 is honor-system attestation. Bad actors will lie. Acceptable risk for MVP density; v2 introduces stem-based proof.
- **Spotify ToS.** Passthrough search is explicitly allowed. Storing track metadata long-term in BigQuery is a grey area — review the developer agreement before scale. MusicBrainz data has no such restriction.
- **Pre-2023 cutoff date.** Generative music existed before 2023 (e.g. early Suno, AIVA) but at scales too small to pollute catalogs. Document the cutoff as a heuristic, not a guarantee.

---

### 9. Deferred to v2.0+
- Browser extension
- Stem / DAW proof-of-process
- KYC identity verification
- B2B subscription billing (Stripe)
- "Demand verification" social-pressure feature
- Mobile native apps
