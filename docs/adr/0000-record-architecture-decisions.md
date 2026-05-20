# 0000 — Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-05-19
- **Deciders:** Tim Richardson

## Context

Pulse is a music verification registry — small team (solo founder for
now), early product, fast-moving stack (Next.js + Firebase + BigQuery).
Several backend decisions are about to be locked in, and the cost of
relitigating them later will be high: schema choices, data sources,
service boundaries. Without a written record we will:

- forget the *reasoning* behind a decision (especially under context
  switches);
- repeatedly re-examine settled questions;
- have no way to onboard a future collaborator into the system without
  a long meeting.

## Decision

We will keep a directory of Architecture Decision Records at
`docs/adr/` in this repository. Each ADR captures one architecturally
significant decision using a fixed template (below). ADRs are numbered
sequentially starting at `0001`. ADRs are never deleted: outdated ones
get their status changed to `Superseded by NNNN` with a link to the
successor.

We follow the [Michael Nygard ADR format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

### Template

```markdown
# NNNN — Short verb-phrase title

- **Status:** Proposed | Accepted | Deprecated | Superseded by NNNN
- **Date:** YYYY-MM-DD
- **Deciders:** name(s)

## Context

What is the issue motivating this decision? What constraints exist?
What forces are in play?

## Decision

What is the change we're proposing or have agreed to? Plain English,
no hedging.

## Consequences

What becomes easier? What becomes harder? What new risks are we
accepting?

## Alternatives considered

What else did we look at, and why didn't we pick it? One paragraph
each.

## Next steps

Concrete files / tickets / actions that need to happen as a result.

## References

External links, prior art, related ADRs.
```

## Consequences

**Positive**
- Future-us has a self-contained record of why the system looks the
  way it does.
- New collaborators can read the ADR set in order and arrive at the
  current architecture with the same reasoning we used.
- Public ADRs make the project credible to artists, partners, and
  potential hires.

**Negative**
- Every architecturally significant decision needs a short writing
  pass. We will accept that overhead.

**Neutral**
- ADRs are versioned with the code, in this repo. They are not
  published externally unless we decide to.

## Alternatives considered

- **No ADRs, decisions in commit messages.** Rejected: commit messages
  don't surface easily, and they're tied to *changes* rather than to
  *the live state of the system*.
- **A wiki (Notion, etc.).** Rejected: separates architecture from
  code, and the wiki tends to rot.
- **A single `ARCHITECTURE.md`.** Rejected: monolithic docs are hard
  to update one section at a time; ADR-per-decision is easier to
  supersede.

## References

- Michael Nygard, [_Documenting Architecture Decisions_](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) (2011)
- [adr.github.io](https://adr.github.io/) — convention site
