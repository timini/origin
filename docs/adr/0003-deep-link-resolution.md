# 0003 — Deep-link resolution to Spotify / Apple / YouTube

- **Status:** Accepted
- **Date:** 2026-05-19
- **Deciders:** Tim Richardson
- **Builds on:** [0001](./0001-catalog-source-of-truth.md), [0002](./0002-storage-topology.md)
- **Supersedes:** [`product_spec_v3_final.md` §2.3 + §4.5 deep-link sections](../../specs/product_spec_v3_final.md)

## Context

Every artist / album / track page on Pulse needs outbound links to the
big streaming services. The prototype HTML already includes the buttons.
Now we have to *resolve* them: given a MusicBrainz entity, what is the
Spotify URL? The Apple Music URL? The YouTube Music URL?

Constraints:

- **No broken links.** A page that shows a "Spotify ↗" button that
  404s is worse than no button.
- **Spotify ISRC join is gone (free tier).** We cannot reliably get a
  Spotify URL from an ISRC alone.
- **YouTube Data API has a 10k-unit/day free quota.** A search costs
  100 units, so ~100 resolutions/day for free. We need to be careful.
- **iTunes Search API is free and has no auth, but has unofficial rate
  limits (~20 calls/min per IP).** Production scale needs queueing.
- **Resolution failures will happen.** Not every entity has a Spotify
  presence. We must distinguish "haven't tried yet" from "tried and
  there isn't one."
- **Solo-founder operability.** No queue per service, no per-service
  control plane. One Cloud Tasks queue with per-service worker
  functions is the right shape.

## Decision

A **three-source, four-stage resolution pipeline** with **negative
caching** and **lazy + eager** activation.

### Sources, ranked by reliability

| Service | Primary source | Fallback | Confidence floor |
|---|---|---|---|
| **Spotify** | MusicBrainz `url` relationship table (link type `spotify`) | (1) Wikidata `P1902` artist / `P1633` release / `P2207` track; (2) Spotify Web API name search (no ISRC), fuzzy match on artist + title + year | 0.80 |
| **Apple Music** | iTunes Search API by ISRC (`https://itunes.apple.com/lookup?isrc=...&entity=song`) | (1) iTunes Search API name-search (artist + title); (2) MusicKit if/when we pay $99/yr | 0.85 |
| **YouTube Music** | YouTube Data API v3 search with `q="${artist} ${title}"` + `videoCategoryId=10` | Transform any youtube.com/watch?v=ID URL on the artist's existing Wikidata entity into `music.youtube.com/watch?v=ID` | 0.75 |

Why "MusicBrainz first" for Spotify: MB community has been hand-curating
Spotify URL relationships for a decade. About 30% of MB recordings have
a Spotify URL relationship directly, with no API call needed. For verified
artists, that number can be pushed higher by asking them to paste their
URLs during the claim attestation flow.

### Stage 1 — Eager bulk resolution for verified + legacy

When a badge flips to `verified` or `legacy` (via claim flow or ETL),
a Cloud Function `enqueueLinkResolution(mbid)` enqueues one Cloud Tasks
job per (entity, service) pair. Workers run with concurrency = 5,
exponential backoff, max attempts = 3. Worker writes a row to
`streaming_links`.

### Stage 2 — Lazy on first page view for unverified

If a user lands on `/artist/{mbid}` and our SSR check finds no
`streaming_links` rows for that entity:

- Render the page with link buttons in a *hidden* state.
- Fire a Cloud Tasks job for the missing services.
- ISR revalidate triggers within 60 s of the resolver finishing; the
  next visitor sees the buttons.

We deliberately do *not* show a "loading…" spinner on link buttons
because failed resolution is common enough that we'd be teaching users
to ignore them.

### Stage 3 — Negative caching

If a resolver finds nothing, write a `streaming_links` row with `url
= NULL`, `resolution_status = 'not_found'`, `resolved_at = NOW()`.

This row:
- prevents the same entity being re-queried for 30 days (negative
  TTL);
- causes the frontend to hide that service's button entirely (no
  broken link).

### Stage 4 — Link rot scrubber (weekly)

A scheduled Cloud Function `link_rot_scrubber_weekly` selects a 0.1%
random sample of `streaming_links` rows where `resolution_status =
'ok'`, issues an HTTP HEAD against each URL, and on 404 / 410 marks the
row as `stale`. A separate worker re-resolves stale rows.

Hard TTL: 180 days. Partitioning means we drop expired rows in one
statement: `DELETE FROM streaming_links WHERE resolved_at < CURRENT_DATE() - 180`.

### Cache invalidation triggers

- **Artist claims their profile.** Cloud Function deletes all
  `streaming_links` rows for that artist's entities, then re-enqueues
  resolution (so the artist's own URLs from the claim form are picked
  up).
- **Admin flags an entity.** Resolution stops; existing rows are
  marked `do_not_serve` (frontend filters them out).
- **180-day TTL.** Old rows are deleted by partition.

### URL transformation rules

- YouTube → YouTube Music: every `youtube.com/watch?v=...` and
  `youtu.be/...` URL is rewritten to `music.youtube.com/watch?v=...`
  before serving. Done in the frontend; we store the canonical
  watch-URL in the database.
- Apple Music: `itunes.apple.com/...` is the legacy form; we rewrite
  to `music.apple.com/...` if iTunes still returns the old form.
- Spotify: store the open.spotify.com form; do not store URI form
  (`spotify:track:...`) at this layer.

## Consequences

**Positive**
- Zero hard dependency on Spotify Extended Quota; the system degrades
  gracefully.
- No broken outbound buttons (negative caching handles "no match"
  cleanly).
- Cost scales with verified-entity count and page-view rate, not with
  catalog size.
- Per-artist URL accuracy can be high because verified artists
  effectively self-curate during claim.

**Negative**
- **Spotify coverage on the unverified pre-2023 long tail will be
  ~30%.** This is the floor — the MB community URL relationship table.
  For most Pulse users this is acceptable because the verified-gold
  case is what they're looking for, and verified artists supply their
  own URLs.
- **YouTube Data API quota (10k units/day) is tight.** At 100 units
  per search, that's 100 resolutions/day per project. Mitigation: stay
  in the lazy-on-first-view bucket for unverified entities; if we hit
  quota, fall back to YouTube URLs from MB / Wikidata only and skip
  the search step that day.
- **Three resolver implementations to maintain.** Each service has its
  own quirks. We accept that as the cost of being multi-service.

**Neutral**
- We may revisit hiring a third-party resolver (Songlink/Odesli)
  later. They charge per-resolution and we'd save engineering time
  but lose control over freshness and fall-back behaviour. Not for
  v1.

## Alternatives considered

- **Resolve everything eagerly at ETL time.** Rejected. 25M × 3
  services × API quotas would take months and burn massive API
  budget on pages no user will visit.
- **Resolve on every page load (no caching).** Rejected. Kills
  latency, kills quota, hostile to the upstream APIs.
- **Songlink / Odesli vendor API.** Rejected for v1 on cost and
  dependency grounds. Worth revisiting in v2 if our internal
  resolvers prove flaky.
- **Frontend-only resolution (open the URL in a service-side
  redirector that figures it out client-side).** Rejected. Worse UX
  (extra hop), no caching benefit, leaks user IP to all three
  services on every page visit.
- **No outbound links — just claim status.** Rejected as it removes a
  primary product value (the user landed on Pulse because they want
  to hear the music).

## Next steps

- `functions/src/links/resolveSpotify.ts` — exports `(mbid, isrc,
  artistName, trackTitle) => Promise<ResolutionResult>`.
- `functions/src/links/resolveAppleMusic.ts` — same shape; uses
  iTunes Search API.
- `functions/src/links/resolveYouTubeMusic.ts` — same shape; uses
  YouTube Data API.
- `functions/src/links/orchestrator.ts` — Cloud Tasks consumer that
  picks the right resolver and writes the result row.
- `functions/src/links/types.ts` — `ResolutionResult` discriminated
  union: `{ status: 'ok', url, confidence, source }` or
  `{ status: 'not_found' }` or `{ status: 'error', retryable }`.
- BigQuery DDL additions to `streaming_links`: `confidence FLOAT64`,
  `resolution_status STRING`, `source STRING`.
- Frontend: `PulseBadge` already exists; add a `StreamingLinks` molecule
  that takes a `Record<service, url|null>` and renders only the
  non-null buttons.

## References

- [iTunes Search API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/)
- [YouTube Data API v3 quota costs](https://developers.google.com/youtube/v3/determine_quota_cost)
- [Wikidata music property reference](https://www.wikidata.org/wiki/Wikidata:WikiProject_Music/Properties)
- [Songlink/Odesli API](https://www.notion.so/API-d0ebe08a5e304a55928405eb682f6741) (potential v2 vendor)
