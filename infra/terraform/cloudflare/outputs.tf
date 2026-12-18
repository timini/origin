output "d1_database_id" {
  description = "UUID of the Cloudflare D1 hot ledger database."
  value       = cloudflare_d1_database.origin_db.id
}

output "r2_bucket_name" {
  description = "Name of the Cloudflare R2 pre-2023 catalog bucket."
  value       = cloudflare_r2_bucket.legacy_catalog.name
}

output "worker_script_name" {
  description = "Name of the deployed Cloudflare Worker."
  value       = cloudflare_workers_script.origin_music.script_name
}
