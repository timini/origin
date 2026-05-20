# 0005 — API surface and search infrastructure

- **Status:** Accepted
- **Date:** 2026-05-19
- **Deciders:** Tim Richardson
- **Builds on:** [0002](./0002-storage-topology.md), [0004](./0004-etl-pipeline.md)

## Context

We need to define **how Next.js reads data** and **how full-text search
works**. Both are user-critical-path concerns and both need to clear
the <100 ms latency budget on warm reads.

The shape of the question:

- Next.js 15 (App Router) can SSR via React Server Components and
  speak directly to GCP services using `firebase-admin` and `@google-cloud/*`
  SDKs. Do we use that capability or front everything with Cloud
  Function APIs?
- Search-as-you-type wants ≤50 ms response. BigQuery is too slow
  (1–3 s cold). Firestore can't do full-text. So search needs its own
  index.
- The user has asked specifically whether **BigQuery search** can do
  the job (it can't, at least not within our cost target — see below).

## Decision

### Read path: Next.js server components → Firestore directly

Next.js 15 server components, running on Firebase App Hosting, use
`firebase-admin` to read Firestore directly. No tRPC, no GraphQL, no
intermediate API layer for reads. Pages compose with the `@pulse/ui`
component library.

BigQuery is **only** queried from Cloud Functions and Cloud Run jobs.
Next.js never touches BigQuery directly. The only paths into BigQuery
from the application are:

- **Admin endpoints** (`/api/admin/*`) — Cloud Functions behind an
  `is_admin` auth gate. 1–3 s latency acceptable.
- **B2B exports** (`/api/b2b/export`) — Cloud Function spawns a
  BigQuery extract job, polls for completion, returns a signed GCS
  URL. Async by design.

### Page-level data shape

Each entity page reads at most **two Firestore documents** (one badge
doc + one summary doc):

| Page | Firestore reads | Latency budget |
|---|---|---|
| `/artist/[mbid]` | `/badges/{mbid}`, `/artist_summary/{mbid}` | <100 ms (ISR cached most of the time) |
| `/album/[mbid]` | `/badges/{mbid}`, `/album_summary/{mbid}` | <100 ms |
| `/track/[mbid]` | `/badges/{mbid}`, `/track_summary/{mbid}` | <100 ms |
| `/search?q=` | MeiliSearch query + N badge fetches | <250 ms |

The denormalized `*_summary` docs are populated by the mirror function
([ADR-0004](./0004-etl-pipeline.md)). They contain everything the page
needs:

```ts
// /artist_summary/{mbid}
{
  mbid: string;
  name: string;
  image_url: string | null;
  badge: { status, source, updated_at };
  top_releases: { mbid, title, year, badge_status }[];  // up to 12
  streaming_links: { spotify, apple, ytm }; // url | null
  isni?: string;
  short_bio?: string;
}
```

Doc size cap: **100 KB.** If an artist's discography needs more, we
spill into a subcollection (`/artist_summary/{mbid}/releases/*`) loaded
on demand from the page (still server-side, but a paginated read).

ISR revalidation:
- 1 hour default for entity pages.
- On-demand revalidate (`revalidatePath`) called by the mirror Cloud
  Function whenever it writes an updated badge or summary doc.
- Cache stampede mitigation: ISR's built-in stale-while-revalidate.

### Cloud Function endpoints (writes + privileged reads)

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/claim` | Firebase Auth ID token | Create a claim record (writes Firestore `/claims/{uid}` + flips `/badges/{mbid}`) |
| `POST /api/admin/flag` | `is_admin` custom claim | Set `status = 'flagged'` on an entity |
| `POST /api/admin/unflag` | `is_admin` | Reverse the above |
| `GET /api/admin/queries/:name` | `is_admin` | Run a named BigQuery query for the admin dash |
| `POST /api/b2b/export` | `is_licensor` | Spawn a B2B export job |
| `POST /api/revalidate` | Service-to-service HMAC | Mirror function calls this to nudge ISR after a write |

These are Cloud Functions 2nd gen (Cloud Run under the hood). They live
in `functions/src/api/*.ts` and are deployed alongside the ETL functions.

### Search: MeiliSearch on Cloud Run

A self-hosted MeiliSearch instance, deployed on Cloud Run with
`min-instances=1` to keep it warm.

- **Index contents:** verified + legacy entities + popular long-tail
  ("popular" = sourced from ListenBrainz play counts or
  Discogs-collection counts; threshold tuned later). ~5M docs at
  MVP. Total index size ~1.5 GB.
- **Refresh:** the mirror function additionally pushes diffed badge
  rows into MeiliSearch every 15 min (one job, two destinations:
  Firestore + Meili).
- **Cost:** ~$5–10/mo (Cloud Run min-instance-1 + 1–2 GB memory),
  inside the budget.
- **API:** server-side only. Next.js server components POST search
  queries to MeiliSearch over a private VPC connector with a
  master-key auth header. Users never talk to MeiliSearch directly.

#### Why not BigQuery for search?

BigQuery has had native `SEARCH()` indexes since 2022. We considered
using them:

| Aspect | BigQuery SEARCH | MeiliSearch on Cloud Run |
|---|---|---|
| Cold latency | 1–3 s | <50 ms (warm) |
| Warm latency | ~500 ms | <50 ms |
| Typo tolerance | Limited | Yes (built-in) |
| Relevance ranking | Basic (BM25-ish) | Tunable |
| Cost at MVP | $5–15/mo + $30/mo if we want BI Engine for sub-second | $5–10/mo |
| Operational complexity | Zero (managed) | Low (one container) |

The killer is cold latency on search-as-you-type. BigQuery's
`SEARCH()` is for analytic workloads, not user-facing autocomplete.
BI Engine would fix the latency but its $30/mo minimum reservation
blows our cost target for a single feature. MeiliSearch at $5/mo
on Cloud Run is cheaper and faster.

#### Why not Algolia?

Considered. Algolia's free tier caps at 10,000 records, and we need to
index 5M. The paid tier starts at ~$50/mo at our record count. Worse
on cost than MeiliSearch and we'd lose control of the index.

## Consequences

**Positive**
- Single auth surface (Firebase Auth tokens passed to server
  components via cookies / headers).
- No tRPC/GraphQL ceremony. Server components ARE the API for reads.
- Sub-100 ms entity reads, sub-250 ms search.
- Cloud Functions exist only for writes, admin, B2B, and ETL —
  fewer endpoints to secure.

**Negative**
- **Denormalized summary docs duplicate data.** A claim that flips a
  badge has to also rewrite the artist_summary and every owning
  album_summary. Mitigation: the mirror function handles this in one
  place (~one transaction per affected entity); cost is bounded by
  the claim rate, which is low.
- **MeiliSearch adds a new piece of infrastructure** (a Cloud Run
  service to monitor). We accept this for the latency win. Operator
  burden: monitor restart count + tail latency; both alertable.
- **Search index drift.** If the mirror function fails to update
  Meili, search results become stale. Alert on it; also have a daily
  full-index rebuild from BigQuery as a backstop.

**Neutral**
- We can later move search behind a Cloud Function if we want to add
  auth-gated search (e.g. licensor-only views). Currently public
  search is fine.
- We can later swap MeiliSearch for Typesense or self-hosted
  ElasticSearch if needed. The index-rebuild backstop makes the
  swap mechanical.

## Alternatives considered

- **tRPC layer.** Rejected. Too much ceremony for a solo founder
  and forces a client-side wrapper we don't need with server
  components.
- **GraphQL layer (Apollo, etc.).** Same as tRPC, more weight.
- **Direct client-side Firestore reads from the browser.** Rejected.
  Exposes the database surface, makes auth checks harder, costs more
  (every page view is a billed read, no ISR caching of badges).
- **BigQuery + BI Engine for search.** Rejected on cost — the $30/mo
  BI Engine reservation alone exceeds the value of the search feature
  at our DAU.
- **Algolia.** Rejected on record-count cost.
- **Elasticsearch.** Rejected on operational burden vs MeiliSearch
  for the same feature surface.

## Next steps

- `apps/web/lib/firebase-admin.ts` — server-side admin SDK init.
- `apps/web/app/artist/[mbid]/page.tsx` — server component, reads
  Firestore directly.
- `apps/web/app/album/[mbid]/page.tsx`, `track/[mbid]/page.tsx` —
  same pattern.
- `apps/web/app/api/revalidate/route.ts` — webhook the mirror
  function calls.
- `functions/src/api/*.ts` — write/admin/B2B endpoints.
- `infra/cloud-run/meilisearch.yaml` — Cloud Run service config with
  `min-instances=1`, master-key env var.
- Daily backstop job: `infra/scheduler/jobs/meili_full_rebuild.yaml`.
- ISR revalidation glue: the mirror function calls
  `/api/revalidate?path=/artist/{mbid}` after every summary doc
  update.

## References

- [Next.js 15 server components data fetching](https://nextjs.org/docs/app/getting-started/fetching-data)
- [Firebase App Hosting](https://firebase.google.com/docs/app-hosting)
- [MeiliSearch on Cloud Run](https://docs.meilisearch.com/learn/cookbooks/cloud_run.html)
- [BigQuery SEARCH function](https://cloud.google.com/bigquery/docs/reference/standard-sql/search_functions)
- [BigQuery BI Engine pricing](https://cloud.google.com/bigquery/pricing#bi_engine)
