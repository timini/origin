# Origin — Cloudflare Infrastructure (Terraform)

Defines the `$0/month` production Cloudflare resources for Origin:

- **D1 (`origin-db`)**: Hot mutable ledger (`badges`, `claims`, `disputes`, `verification_events`, `streaming_links`, `audits`, `audit_tracks`).
- **R2 (`origin-legacy-catalog`)**: Sharded gzipped prefix index of all MusicBrainz works released before `2023-01-01` (`mbid/<hex3>.tsv.gz`, `isrc/<prefix3>.tsv.gz`, and `manifest.json`).
- **Worker (`origin-music`)**: Single-bundle `@origin/worker` bound to both `DB` (D1) and `LEGACY_CATALOG` (R2).

## Validate

```sh
pnpm --filter @origin/worker build
terraform -chdir=infra/terraform/cloudflare init -backend=false
terraform -chdir=infra/terraform/cloudflare validate
```

## Importing already-provisioned resources

```sh
export CLOUDFLARE_API_TOKEN="..."
terraform -chdir=infra/terraform/cloudflare import cloudflare_d1_database.origin_db 5f9aed870aa35487a4fa7037f88fc5d7/c023eead-1b67-4c01-9481-ead01e3885e0
terraform -chdir=infra/terraform/cloudflare import cloudflare_r2_bucket.legacy_catalog 5f9aed870aa35487a4fa7037f88fc5d7/origin-legacy-catalog
terraform -chdir=infra/terraform/cloudflare import cloudflare_workers_script.origin_music 5f9aed870aa35487a4fa7037f88fc5d7/origin-music
```
