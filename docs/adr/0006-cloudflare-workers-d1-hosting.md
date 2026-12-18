# 0006 — Cloudflare Workers + D1 hosting for ultra-cheap MVP

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** Tim Richardson
- **Amends (MVP deployment layer):** [0002](./0002-storage-topology.md), [0005](./0005-api-surface-and-search.md)

## Context

[ADR-0002](./0002-storage-topology.md) and [ADR-0005](./0005-api-surface-and-search.md) assumed a GCP-hosted stack (BigQuery + Firestore + Firebase App Hosting + always-on MeiliSearch VM), projected at ~$62–$70/mo at Stage 1 launch even before meaningful traffic.

For the initial public launch of **Origin**, the priority is **near-\$0/mo fixed hosting cost** while preserving the exact MusicBrainz-keyed (`mbid`) data model ([ADR-0001](./0001-catalog-source-of-truth.md)), the BigQuery Terraform warehouse definitions (`infra/terraform/`), and the four-state verification model (`registered` / `legacy` / `disputed` / `unverified`).

## Decision

1. **Compute & SSR hosting: Cloudflare Workers (`@origin/worker`).**
   Production deploys `@origin/worker` (`apps/worker/`) as a self-contained ~138 KB minified ESM Cloudflare Worker (`esbuild`) bound directly to D1 (`env.DB`), serving all SSR HTML routes (using the exact `@pulse/ui` CSS tokens, `apps/web/app/globals.css`, and EN/FR i18n dictionaries) alongside the full `/api/v1/*` JSON/CSV endpoints at **<https://origin-music.tim-5f9.workers.dev>**. This keeps fixed compute costs at **$0/mo** on Cloudflare's Workers Free tier (100k requests/day) and ~$5/mo only after crossing free-tier scale. `apps/web` remains available for local Next.js/vinext development and shares `lib/musicbrainz.ts`, `lib/deeplinks.ts`, and `lib/db.ts` domain types/helpers.
2. **Transactional hot store: Cloudflare D1 (`origin-db`).**
   Verification badges (`badges`), artist attestations (`claims`), public counter-claims (`disputes`), append-only audit logs (`verification_events`), cached outbound URLs (`streaming_links`), and quarterly playlist audits (`audits`, `audit_tracks`) live in Cloudflare D1 (SQLite at the edge, free tier up to 5M row reads/day and 5 GB storage).
   Conflict-resolution invariants from [ADR-0004](./0004-etl-pipeline.md) carry over verbatim:
   - `disputed` / `flagged` overrides `verified` and `legacy`.
   - `source = 'claim'` (`verified`) always wins over `source = 'etl'` (`legacy`).
3. **Catalog & search passthrough: Live MusicBrainz WS2 + Cover Art Archive + iTunes Search.**
   Instead of running an always-on MeiliSearch VM ($8–25/mo) and loading 25M rows into BigQuery on Day 1, global search and artist/release/recording dossiers query MusicBrainz WS2 (CC0) and Cover Art Archive live at request time, overlaid with local D1 badge status and the automatic pre-2023 `legacy` cutoff rule. Resolved Apple Music / iTunes deep links are cached in D1 `streaming_links`.
4. **Pre-2023 Legacy Archive in Cloudflare R2 (`origin-legacy-catalog`).**
   To pre-load the full pre-2023 MusicBrainz catalog at **$0/mo**, `.github/workflows/legacy-catalog-etl.yml` runs monthly on GitHub Actions, streaming official CC0 `mbdump-derived.tar.bz2` + `mbdump.tar.bz2` through DuckDB (`scripts/etl/build_legacy_r2_shards.py`) to materialize gzipped 3-char prefix TSV shards (`mbid/<hex3>.tsv.gz` and `isrc/<prefix3>.tsv.gz`) plus an atomic `manifest.json`. The Worker checks D1 first and falls back to R2 only when D1 has no row, preserving strict [ADR-0004](./0004-etl-pipeline.md) precedence (`disputed` > `verified` > `legacy`).
5. **Cloudflare Terraform IaC & GCP analytical blueprints.**
   Live Cloudflare resources (D1 `origin-db`, R2 `origin-legacy-catalog`, and Worker `origin-music`) are defined in Terraform under `infra/terraform/cloudflare/`. `infra/terraform/` root modules remain the blueprint for BigQuery / Firestore analytical workloads at higher scale.

## Consequences

**Positive**
- Launch fixed infrastructure cost drops from **~$62/mo** to **$0/mo** (Workers Free + D1 Free).
- Zero cold-start VM maintenance and lightweight single-bundle edge deploys (`pnpm --filter @origin/worker build` → `origin-music` Worker).
- Full MusicBrainz catalog coverage immediately without waiting for a 90-minute bulk dump unpack.

**Negative**
- Search and uncached MusicBrainz entity lookups are bounded by upstream MusicBrainz WS2 rate limits (mitigated by strict timeouts, D1 badge/link caching, and graceful degradation when upstream rate-limits).
- No semantic/typo-tolerant fuzzy ranking across all 25M rows until MeiliSearch or a full index is introduced at Stage 2.
