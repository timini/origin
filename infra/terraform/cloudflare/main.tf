terraform {
  required_version = ">= 1.5.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

provider "cloudflare" {}

# Hot mutable ledger (signed claims, disputes, audit events, streaming link cache)
resource "cloudflare_d1_database" "origin_db" {
  account_id = var.cloudflare_account_id
  name       = var.d1_name
}

# Immutable pre-2023 MusicBrainz sharded lookup archive (~40M works, <5 GB gzipped TSV shards)
resource "cloudflare_r2_bucket" "legacy_catalog" {
  account_id = var.cloudflare_account_id
  name       = var.r2_bucket_name
  location   = "WEUR"
}

# Edge SSR application & public REST API Worker
resource "cloudflare_workers_script" "origin_music" {
  account_id          = var.cloudflare_account_id
  script_name         = var.worker_script_name
  content_file        = var.worker_bundle_path
  content_sha256      = fileexists(var.worker_bundle_path) ? filesha256(var.worker_bundle_path) : null
  main_module         = "worker.js"
  compatibility_date  = "2026-12-08"
  compatibility_flags = ["nodejs_compat"]

  bindings = [
    {
      name = "DB"
      type = "d1"
      id   = cloudflare_d1_database.origin_db.id
    },
    {
      name        = "LEGACY_CATALOG"
      type        = "r2_bucket"
      bucket_name = cloudflare_r2_bucket.legacy_catalog.name
    }
  ]

  observability = {
    enabled = true
  }
}
