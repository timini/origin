# Origin — human-music monorepo

> The public register of human-made music. Independent, not-for-profit,
> audited annually.

- **Live production site:** <https://origin-music.tim-5f9.workers.dev> (Cloudflare Workers + D1 `origin-db` + R2 `origin-legacy-catalog`)
- **Public REST API:** <https://origin-music.tim-5f9.workers.dev/api-docs>

## Layout

```
human-music/
├── apps/
│   ├── web/        Next.js 15 (App Router) — local dev app & shared domain libs
│   ├── worker/     @origin/worker — single-file Cloudflare Worker + D1 edge SSR app
│   └── ui-book/    Storybook — the component gallery
├── packages/
│   └── ui/         Shared React component library (@pulse/ui) & CSS tokens
├── infra/
│   ├── d1/         Cloudflare D1 schema + seed SQL
│   └── terraform/  GCP analytical warehouse + Cloudflare IaC (`cloudflare/`)
├── scripts/
│   └── etl/        DuckDB ETL streaming MusicBrainz dumps into R2 shards
├── specs/          Product spec + branding direction
├── docs/
│   ├── adr/        Architecture Decision Records
│   └── cost-estimates.md
├── index.html      Static V3 design prototype (Origin landing)
└── origin.css      Stylesheet for the static prototype
```

The static `index.html` + `origin.css` at the project root are the V3
design prototype, preserved as a design reference. Production code
lives under `apps/` and `packages/`.

## Prereqs

- Node ≥ 20
- pnpm ≥ 9 (`npm i -g pnpm`)

## Install

```sh
pnpm install
```

## Day-to-day

| Command | What it does |
|---|---|
| `pnpm web`        | Next.js app at <http://localhost:3000> |
| `pnpm --filter @origin/worker build` | Bundle single-file Cloudflare Worker (`apps/worker/dist/worker.js`) |
| `pnpm --filter @origin/worker typecheck` | Type-check the Cloudflare Worker app |
| `pnpm storybook`  | UI book at <http://localhost:6006> |
| `pnpm test`       | Every package's tests via Turbo (`@pulse/ui`, `web`, `@origin/worker`) |
| `pnpm build`      | Build everything |
| `pnpm --filter @pulse/ui test:watch` | Watch tests in the UI package |

## Component library structure

`packages/ui` follows Atomic Design:

```
src/
├── i18n/          I18nProvider, useI18n, dictionaries (en, fr)
├── atoms/         OriginStamp, Pill, Button, TextField
├── molecules/     BrandMark, SearchHero, KeyValue, StatItem
├── organisms/     GovBar, Masthead
└── styles/        origin.css (tokens + component styles)
```

Every component ships with three companions:

| File | Purpose |
|---|---|
| `Component.tsx` | The component itself |
| `Component.test.tsx` | Vitest + RTL unit tests (run via `pnpm test`) |
| `Component.stories.tsx` | Storybook stories — at least one has a `play()` interaction test |

The `play()` functions use `@storybook/test`'s `userEvent` + `expect`
and appear in the **Interactions** tab of the Storybook UI.

## Internationalisation

The library ships with built-in dictionaries for **English** (`en`) and
**French** (`fr`). Wrap your tree in `<I18nProvider locale="fr">` and
components rendering text will switch automatically:

```tsx
import { I18nProvider, Masthead, OriginStamp } from "@pulse/ui";

export default function App() {
  return (
    <I18nProvider locale="fr">
      <Masthead />
      <OriginStamp kind="registered" />
    </I18nProvider>
  );
}
```

The Storybook toolbar has a **🌐 Locale** picker — every story re-renders
in the chosen language, so French copy is part of the review surface.

### Extending or overriding strings

```tsx
<I18nProvider
  locale="en"
  overrides={{ en: { "nav.verify": "Get verified" } }}
>
  …
</I18nProvider>
```

Components also accept text prop overrides for one-off cases (e.g.
`<SearchHero submitText="Find" />`).

### Adding a new locale

1. Create `packages/ui/src/i18n/dictionaries/<lang>.ts`, exporting a
   `DictionaryTree` mirroring `en.ts`.
2. Register it in `packages/ui/src/i18n/dictionaries/index.ts`.
3. Add it to `SUPPORTED_LOCALES` in `packages/ui/src/i18n/types.ts`.

## Adding a new component (TDD workflow)

We work red → green → refactor.

1. Pick a tier: `atoms/`, `molecules/`, or `organisms/`.
2. Create `packages/ui/src/<tier>/MyComponent/MyComponent.test.tsx`.
   Write failing assertions for the behaviour you want.
3. Run `pnpm --filter @pulse/ui test:watch` — all red.
4. Create `MyComponent.tsx` with the minimum code that turns them green.
5. Refactor with the tests still green.
6. Add `MyComponent.stories.tsx` with one or more `play()` interaction
   tests.
7. Add an `index.ts` barrel inside the component folder.
8. Export from `packages/ui/src/index.ts`.
9. Consume from `apps/web` via `import { MyComponent } from "@pulse/ui"`.

When the component renders user-facing text, call `useI18n()` for the
default strings and **add the keys to both `en.ts` and `fr.ts`**.

## Live Deployment (Cloudflare Workers + D1 + R2)

Production runs `@origin/worker` (`apps/worker/`) at <https://origin-music.tim-5f9.workers.dev>, bound to Cloudflare D1 (`origin-db`) for hot claims/disputes and Cloudflare R2 (`origin-legacy-catalog`) for the sharded pre-2023 MusicBrainz archive (`mbid/<hex3>.tsv.gz`, `isrc/<prefix3>.tsv.gz`, `manifest.json`). Infrastructure is defined in Terraform under [`infra/terraform/cloudflare/`](./infra/terraform/cloudflare/), and a monthly GitHub Actions workflow ([`.github/workflows/legacy-catalog-etl.yml`](./.github/workflows/legacy-catalog-etl.yml)) streams MusicBrainz CC0 fullexport dumps through DuckDB into R2 with zero egress cost on Cloudflare's free tier (**\$0/month**). See [ADR-0006](./docs/adr/0006-cloudflare-workers-d1-hosting.md).
