# Architecture Decision Records

This directory contains the Architecture Decision Records (ADRs) for the
Pulse backend. Each ADR captures one architecturally significant decision,
the context that forced the decision, the alternatives we considered, and
the consequences we accept.

The format follows the Michael Nygard convention. New ADRs are numbered
sequentially; superseded ADRs are not deleted — they're left in place with
their status updated and a link to whatever replaced them.

For *why* we keep ADRs at all, see [`0000-record-architecture-decisions.md`](./0000-record-architecture-decisions.md).

## Index

| № | Title | Status | Date |
|---|---|---|---|
| [0000](./0000-record-architecture-decisions.md) | Record architecture decisions | Accepted | 2026-05-19 |
| [0001](./0001-catalog-source-of-truth.md) | Catalog source of truth: MusicBrainz, not Spotify | Accepted | 2026-05-19 |
| [0002](./0002-storage-topology.md) | Storage topology: BigQuery cold + Firestore hot | Accepted | 2026-05-19 |
| [0003](./0003-deep-link-resolution.md) | Deep-link resolution to Spotify / Apple / YouTube | Accepted | 2026-05-19 |
| [0004](./0004-etl-pipeline.md) | ETL pipeline and mirror cadence | Accepted | 2026-05-19 |
| [0005](./0005-api-surface-and-search.md) | API surface and search infrastructure | Accepted | 2026-05-19 |
| [0006](./0006-cloudflare-workers-d1-hosting.md) | Cloudflare Workers + D1 hosting for ultra-cheap MVP | Accepted | 2026-12-08 |

## Status meanings

- **Proposed** — written down, not yet adopted.
- **Accepted** — adopted; reflects current architecture.
- **Deprecated** — no longer current but no successor yet.
- **Superseded by NNNN** — replaced by another ADR; the link points to the successor.

## Relationship to product specs

ADRs cover the *architecture* — durable technical decisions that are
expensive to reverse. Product specs in [`../../specs/`](../../specs/)
cover *what* we're building and *why*; ADRs cover *how* and *with what*.

When ADRs and specs disagree, the ADRs win for technical decisions. Spec
[`product_spec_v3_final.md`](../../specs/product_spec_v3_final.md) has
sections 4.2–4.5 superseded by ADRs 0001–0005.
