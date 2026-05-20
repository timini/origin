# Pulse — Estimated Monthly Costs

- **Date:** 2026-05-19
- **Status:** Working estimate; refresh quarterly as real traffic data arrives.
- **Author:** Tim Richardson

This document is the **authoritative cost baseline** for Pulse. It
supersedes the back-of-envelope $30/mo figure in
[ADR-0002 §Cost projection](./adr/0002-storage-topology.md) with a more
thorough, all-in breakdown across realistic growth stages.

## TL;DR

| Stage | Description | Realistic monthly | Worst case |
|---|---|---|---|
| **0 — Dev / pre-launch** | Just building. No traffic. | **~$5** | $15 |
| **1 — MVP launch** | ~100 DAU, 500 verified artists, 25M-row catalog | **~$70** | $130 |
| **2 — Early traction** | ~1k DAU, 5k verified artists | **~$130** | $230 |
| **3 — Growth** | ~10k DAU, 25k verified artists, 50M-row catalog | **~$350** | $650 |
| **4 — Scale** | ~100k DAU, 100k verified artists, 100M-row catalog | **~$1,800** | $3,500 |

Take-aways:
- **Stage 1 is comfortably under $100/mo.** The user's "extremely cheap"
  target holds with one cost-optimisation choice (Compute Engine VM
  instead of Cloud Run min-instances=1 for MeiliSearch).
- **The infrastructure scales sub-linearly with users** because the
  catalog cost is fixed; only Firestore reads and Cloud Run CPU scale
  with traffic.
- **Worst-case is roughly 2× realistic** at every stage. Worth knowing
  before signing up for SaaS commitments.
- **Spotify Extended Quota and Apple MusicKit are still $0** for v1
  (free tier + free API). MusicKit at $99/yr is the only obvious
  near-term paid third-party cost.

---

## Assumptions

Inputs you can change to re-derive the numbers below:

| Stage | DAU | Verified artists | Catalog rows (MB+Discogs) | Page views / day | Claims / day | Search queries / day |
|---|---|---|---|---|---|---|
| 0 | 0 | 0 | 25M | 0 | 0 | 0 |
| 1 | 100 | 500 | 25M | 500 | 5 | 200 |
| 2 | 1,000 | 5,000 | 30M | 5,000 | 30 | 2,000 |
| 3 | 10,000 | 25,000 | 50M | 50,000 | 150 | 20,000 |
| 4 | 100,000 | 100,000 | 100M | 500,000 | 800 | 200,000 |

Other assumptions held constant:
- 1 page view = 2 Firestore document reads on average (badge + summary)
- ISR caches 60% of page-view reads (so only 40% hit Firestore)
- 1 claim = 5 Firestore writes (claim doc, badge flip, summary rewrites)
- BigQuery scanned bytes scale with admin/B2B usage, not user traffic
- Region: `us-central1` (cheapest GCP region for our service mix)
- All prices in **USD** at **June 2026 GCP rates**

---

## GCP / Firebase services — line-by-line

### Stage 1 (MVP launch) — detailed

| Service | Configuration | Estimate |
|---|---|---|
| **BigQuery storage** | ~50 GB active, ~30 GB long-term | $1.30 |
| **BigQuery queries** | ETL ~3 TB/mo + admin/B2B ~1.5 TB/mo on-demand | $22.50 |
| **BigQuery streaming inserts** | <1k verification events/day | <$1 |
| **Firestore storage** | ~3 GB (badges + summaries + claims) | $0.55 |
| **Firestore reads** | 500 page views × 0.8 effective reads × 30 days = ~12k/day | $0.20 |
| **Firestore writes** | 5 claims × 5 writes × 30 days = 750/mo | <$0.10 |
| **Cloud Run — Next.js (App Hosting)** | 0.5 vCPU, 512 MB, request-based | $15.00 |
| **Cloud Run — MeiliSearch** | See box below | $8.00 |
| **Cloud Run jobs — MB ingest** | 2 vCPU × ~90 min × monthly | $0.50 |
| **Cloud Run jobs — Discogs ingest** | 2 vCPU × ~60 min × monthly | $0.30 |
| **Cloud Functions — writes / ETL** | ~10k invocations/mo | Free tier |
| **Cloud Functions — Firestore mirror** | 96/day × 30 = ~3k invocations/mo | Free tier |
| **Cloud Scheduler** | 5 jobs | Free (3 jobs free; ~$0.10 for 2 more) |
| **Cloud Tasks** | Link-resolution queue, ~few hundred/day | Free tier |
| **Cloud Storage (GCS)** | ~30 GB for MB/Discogs dumps + GCS exports | $0.60 |
| **Eventarc** | Mirror trigger | Free tier |
| **Firebase Auth** | <50k MAU | Free |
| **Firebase Storage** | Badge assets, ~1 GB | Free tier |
| **Cloud Logging / Monitoring** | 50 GiB free | Free |
| **Network egress** | Mostly CDN-cached by Firebase Hosting | ~$3 |
| **GCP project overhead** | — | $0 |
| **Stage 1 total — GCP** | | **~$52** |

#### Why MeiliSearch on Cloud Run costs **more** than the ADR sketched

ADR-0005 estimated $5–10/mo for MeiliSearch. That was optimistic.
Cloud Run with `min-instances=1` and "CPU always allocated" runs ~$25/mo
for 0.5 vCPU + 512 MB:

| Option | Specs | Cost/mo | Trade-off |
|---|---|---|---|
| **Cloud Run, min-instances=1, CPU always on** | 0.5 vCPU, 512 MB | ~$25 | Predictable latency, always warm |
| **Cloud Run, min-instances=1, idle CPU discount** | 0.5 vCPU, 512 MB | ~$15 | Same as above, slightly cheaper with idle CPU rate |
| **Cloud Run, min-instances=0** | scales to zero | <$1 + per-request | Cold start kills search-as-you-type UX |
| **Compute Engine e2-micro (recommended for Stage 1)** | 0.25 vCPU burst, 1 GB | **~$8** (or $0 in always-free tier, region-limited) | Manage one VM; bursts are fine for 5M-doc index |
| **Self-hosted on Hetzner / Fly** | 1 vCPU, 2 GB | ~$5 | Off-GCP; one more vendor |

**Stage 1 recommendation:** Compute Engine e2-micro (~$8/mo, possibly
free if region rules allow). Move to Cloud Run when DAU justifies
managed scaling. Update ADR-0005 with this revision when we cut over.

---

### Service-by-service across all stages

| Service | Stage 0 | Stage 1 | Stage 2 | Stage 3 | Stage 4 |
|---|---|---|---|---|---|
| BigQuery storage | $0.30 | $1.30 | $2 | $4 | $8 |
| BigQuery queries | $0 | $22.50 | $40 | $90 | $250 |
| Firestore (storage + reads + writes) | $0 | $1 | $8 | $60 | $450 |
| Next.js on Cloud Run / App Hosting | $0 (free tier) | $15 | $25 | $80 | $350 |
| MeiliSearch (VM at Stage 1, Cloud Run after) | $0 | $8 | $25 | $80 | $250 |
| Cloud Run jobs (MB + Discogs ingest) | $0 | $1 | $1 | $2 | $5 |
| Cloud Functions | $0 | Free | $5 | $40 | $200 |
| Cloud Scheduler / Tasks / Eventarc | $0 | Free | <$1 | $5 | $25 |
| Cloud Storage (GCS) | $0.10 | $0.60 | $1 | $3 | $10 |
| Firebase Auth | $0 | $0 | $0 | $0 ($0 to 50k MAU) | $50 |
| Firebase Storage | $0 | Free | Free | $5 | $40 |
| Cloud Logging / Monitoring | $0 | Free | $2 | $15 | $80 |
| Network egress | $0 | $3 | $12 | $50 | $200 |
| **GCP subtotal** | **~$0.40** | **~$52** | **~$121** | **~$434** | **~$1,918** |

The big movers between stages:
- **Stage 1 → 2:** Firestore reads start mattering (more DAU). Cloud
  Run autoscaling kicks in.
- **Stage 2 → 3:** Network egress, Firestore reads, and BigQuery
  queries (admin + B2B) all climb 4–8×.
- **Stage 3 → 4:** Cloud Run dominates — both Next.js and MeiliSearch
  need more headroom; Firestore reads scale linearly with DAU.

---

## Third-party APIs

| API | Stage 0–1 | Stage 2–3 | Stage 4 |
|---|---|---|---|
| **Spotify Web API (free tier)** | $0 | $0 | $0 |
| **Spotify Extended Quota** (if approved) | $0 | $0 | $0 |
| **iTunes Search API** | $0 | $0 | $0 |
| **Apple MusicKit** (optional upgrade) | $0 (use iTunes Search) | $99/yr ≈ $8.25/mo | $99/yr ≈ $8.25/mo |
| **YouTube Data API v3** | Free (10k units/day) | Free until ~25k resolutions/day | Need to apply for quota increase or pay-per-query if Google changes policy. Budget $50/mo as headroom. |
| **MusicBrainz dumps** | Free (CC0) | Free | Free; consider $100/mo MetaBrainz supporter tier |
| **Discogs dumps** | Free (CC0) | Free | Free |
| **ISNI lookup** | Free public search | Free or Quansic API at scale (~$0.001/call) | $50/mo headroom for Quansic |
| **Songlink/Odesli** (optional fallback) | — | $0 or pay-per-call (~$0.002/call) | — |
| **Third-party APIs subtotal** | **$0** | **~$10** | **~$110** |

The whole point of [ADR-0001](./adr/0001-catalog-source-of-truth.md)
is that we don't depend on any commercial API. Third-party API costs
remain ≈$0 forever unless we choose otherwise.

---

## Other operational costs

| Item | One-off | Recurring monthly |
|---|---|---|
| Domain (`pulse.fm` or similar) | $50–500 (premium domains vary) | $1–2 |
| Email — transactional (Postmark / Resend) | — | Free tier through ~3k emails/mo |
| Error tracking (Sentry, GlitchTip, or self-hosted) | — | Free tier or $26/mo for Sentry team |
| Status page (Better Stack, Instatus, or self-hosted on Pulse) | — | Free tier (and stays at Stage 4) |
| Uptime monitoring (UptimeRobot free, or built-in GCP) | — | Free |
| Analytics — privacy-first (Plausible / self-hosted Umami) | — | $9/mo Plausible, or self-hosted free |
| **Backup / off-GCP redundancy** (recommended Stage 3+) | — | $5–20/mo |
| **Operational subtotal** | $50–500 | **~$10/mo at MVP, ~$60/mo at scale** |

---

## All-in totals (recommended config)

| Stage | GCP | Third-party APIs | Operational | **All-in monthly** |
|---|---|---|---|---|
| **0 — Dev** | $0 | $0 | $1 (domain) | **~$1** |
| **1 — MVP launch** | $52 | $0 | $10 | **~$62** |
| **2 — Early traction** | $121 | $10 | $20 | **~$151** |
| **3 — Growth** | $434 | $30 | $45 | **~$509** |
| **4 — Scale** | $1,918 | $110 | $60 | **~$2,088** |

Stage 1 is **~$62/mo all-in.** Comfortably inside any reasonable
"build a side project" budget.

Stage 4 is **~$2k/mo** — at 100k DAU that's $0.02 per user, which is
viable on any business model that monetises (B2B subscription, ads, or
even a low conversion of artists to paid tiers).

---

## What makes the bill grow? (sensitivity analysis)

Sorted by impact at scale:

1. **Firestore reads.** Linear in DAU × page views per user.
   Mitigation: aggressive ISR caching (currently 60% hit rate); raise
   to 80% before considering paid layers.
2. **Cloud Run CPU (Next.js).** Linear in DAU. Mitigation: keep
   server components fast, pre-render everything that can be
   pre-rendered.
3. **BigQuery queries.** Linear in admin / B2B usage. Mitigation:
   partition + cluster on every analytical column; set a per-day
   bytes-scanned quota (see "Cost guardrails" below).
4. **Network egress.** Linear in page views and image sizes. Mitigation:
   serve all album art / artist images through Firebase Hosting CDN.
5. **MeiliSearch CPU.** Linear in search QPS, not catalog size.
   Mitigation: cache top-100 query results at the Next.js layer.

What *doesn't* grow with traffic:
- BigQuery storage (catalog size is fixed-ish).
- Cloud Run jobs (MB / Discogs ingest are monthly).
- Firebase Auth (50k MAU free, then linear).
- Third-party APIs (we cap them, see ADR-0003).

---

## Cost guardrails — set these up Day 1

Before any user hits the system, enable these GCP guardrails. They
turn a runaway-cost incident into a "we get an alert" incident.

1. **GCP-wide budget alert** at $100/mo, doubling each stage. Notify
   email at 80%, 100%, 150%.
2. **BigQuery custom quota** — set `Query usage per day` to 500 GB at
   Stage 1, raise as we measure real usage.
3. **Firestore daily spend cap** at $10 (raise per stage).
4. **Cloud Run max-instances cap** on every service (Next.js: 5 at
   MVP, MeiliSearch: 3). Avoids autoscale runaways.
5. **YouTube Data API quota** is hard-capped by Google at 10k
   units/day on the free tier; no further config needed but worth
   monitoring usage.
6. **Cloud Logging exclusion filters** — exclude high-volume noisy
   logs (e.g. health checks) so Logging stays in the free tier.
7. **Cloud Build / artifact storage TTL** — Cloud Build retains
   artifacts indefinitely by default; set a 30-day TTL on the
   artifacts bucket.

---

## Cost optimisation playbook (when you need to cut $)

In rough order of "least painful first":

1. **Increase ISR cache TTL** from 60 min to 6 hr for entity pages.
   Cuts Firestore reads ~80%. Cost: badges go stale for up to 6 hr.
2. **Lower MeiliSearch instance size** (or move to a Hetzner VM at
   $5/mo). Cuts ~$15/mo.
3. **Move Next.js from Firebase App Hosting to Cloud Run direct**
   with smaller resources. Saves ~$5/mo. Worth it only when you've
   automated deploys.
4. **Switch BigQuery to flat-rate slots** above ~10 TB/mo scanned.
   Slots start at $1,700/mo so this only pays off at Stage 3+.
5. **Drop Discogs ingest.** Saves ~$0.30/mo at MVP but loses
   physical-release data depth.
6. **Defer denormalised summary docs** — read base tables on every
   render. Saves Firestore storage but doubles read count. Probably
   wrong trade-off.
7. **Pause MusicBrainz monthly ingest** if catalog freshness lags
   are tolerable. Saves ~$1/mo at MVP. Probably wrong trade-off.

In rough order of "most painful":

8. **Drop search.** Saves $8–80/mo. Awful UX trade.
9. **Drop the verify flow.** No.

---

## What this document does NOT cover

- **Engineering time costs.** Operationally, all of the above is
  designed to be a solo-founder workload (~2–4 hrs/week of ops at
  Stage 1, ~1 day/week at Stage 4). Putting a dollar value on that
  time is left to the reader.
- **Marketing / customer acquisition costs.** Different document.
- **Legal / compliance.** GDPR data export tooling will be a small
  Cloud Function; SOC 2 if we ever sell to enterprise licensors is a
  $25k–60k/yr undertaking. Out of scope for now.
- **Multi-region failover.** Single-region (us-central1) is fine for
  MVP. Multi-region BigQuery and Firestore roughly 2× the storage
  cost; defer until B2B contracts require an SLA.
- **Insurance.** N/A at this scale.

---

## When to refresh this document

- Every quarter, against real BigQuery / Firestore billing reports.
- Whenever GCP changes a price (rare but happens — last big change
  was the Logging price update in 2024).
- After every stage transition (when we cross a DAU threshold), to
  recalibrate the assumption table at the top.
- If any third-party API changes terms (Spotify-style rug-pull).

## References

- [GCP Pricing Calculator](https://cloud.google.com/products/calculator)
- [BigQuery pricing](https://cloud.google.com/bigquery/pricing)
- [Firestore pricing](https://firebase.google.com/docs/firestore/quotas)
- [Cloud Run pricing](https://cloud.google.com/run/pricing)
- [Firebase App Hosting pricing](https://firebase.google.com/docs/app-hosting/billing)
- [YouTube Data API quota costs](https://developers.google.com/youtube/v3/determine_quota_cost)
- [MetaBrainz supporter tiers](https://metabrainz.org/supporters/tiers/)
