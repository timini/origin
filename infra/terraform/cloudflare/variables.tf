variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare account ID hosting Origin."
  default     = "5f9aed870aa35487a4fa7037f88fc5d7"
}

variable "d1_name" {
  type        = string
  description = "Cloudflare D1 database name for the mutable verification ledger."
  default     = "origin-db"
}

variable "r2_bucket_name" {
  type        = string
  description = "Cloudflare R2 bucket name for the pre-2023 MusicBrainz sharded catalog."
  default     = "origin-legacy-catalog"
}

variable "worker_script_name" {
  type        = string
  description = "Cloudflare Worker script name."
  default     = "origin-music"
}

variable "worker_bundle_path" {
  type        = string
  description = "Path to the built ESM Worker bundle (apps/worker/dist/worker.js)."
  default     = "../../../apps/worker/dist/worker.js"
}
