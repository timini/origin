terraform {
  required_version = ">= 1.3.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 4.50.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# ==========================================
# BigQuery Dataset
# ==========================================
resource "google_bigquery_dataset" "catalog" {
  dataset_id                  = var.dataset_id
  friendly_name               = "Pulse Catalog"
  description                 = "The permanent, clean data warehouse for the Pulse music register catalog."
  location                    = var.dataset_location
  default_table_expiration_ms = null # Tables do not expire by default

  labels = {
    env = "prod"
    app = "pulse"
  }
}

# ==========================================
# BigQuery Tables — MusicBrainz Catalog Spine
# ==========================================

# 1. Artists Table
resource "google_bigquery_table" "artists" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "artists"
  schema     = file("${path.module}/schemas/artists.json")

  clustering = ["mbid"]

  labels = {
    layer = "catalog"
  }
}

# 2. Release Groups Table
resource "google_bigquery_table" "release_groups" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "release_groups"
  schema     = file("${path.module}/schemas/release_groups.json")

  clustering = ["mbid"]

  labels = {
    layer = "catalog"
  }
}

# 3. Releases Table (Partitioned & Clustered)
resource "google_bigquery_table" "releases" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "releases"
  schema     = file("${path.module}/schemas/releases.json")

  time_partitioning {
    type  = "MONTH"
    field = "release_date"
  }

  clustering = ["mbid", "artist_mbid"]

  labels = {
    layer = "catalog"
  }
}

# 4. Recordings Table
resource "google_bigquery_table" "recordings" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "recordings"
  schema     = file("${path.module}/schemas/recordings.json")

  clustering = ["mbid"]

  labels = {
    layer = "catalog"
  }
}

# 5. ISRCs Join Table
resource "google_bigquery_table" "isrcs" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "isrcs"
  schema     = file("${path.module}/schemas/isrcs.json")

  clustering = ["isrc"]

  labels = {
    layer = "catalog"
  }
}

# 6. MusicBrainz URLs relationships Table
resource "google_bigquery_table" "urls" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "urls"
  schema     = file("${path.module}/schemas/urls.json")

  clustering = ["entity_mbid", "link_type"]

  labels = {
    layer = "catalog"
  }
}

# ==========================================
# BigQuery Tables — Storage Topology & Resolvers
# ==========================================

# 7. Polymorphic External IDs Table
resource "google_bigquery_table" "external_ids" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "external_ids"
  schema     = file("${path.module}/schemas/external_ids.json")

  clustering = ["entity_mbid", "entity_type"]

  labels = {
    layer = "storage"
  }
}

# 8. Streaming Links Cache Table (Partitioned & Clustered)
resource "google_bigquery_table" "streaming_links" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "streaming_links"
  schema     = file("${path.module}/schemas/streaming_links.json")

  time_partitioning {
    type  = "DAY"
    field = "resolved_at"
  }

  clustering = ["entity_mbid", "service"]

  labels = {
    layer = "storage"
  }
}

# 9. Verification Events Audit Log (Partitioned & Clustered)
resource "google_bigquery_table" "verification_events" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "verification_events"
  schema     = file("${path.module}/schemas/verification_events.json")

  time_partitioning {
    type  = "DAY"
    field = "occurred_at"
  }

  clustering = ["entity_mbid"]

  labels = {
    layer = "storage"
  }
}

# 10. Badges Staging Table
resource "google_bigquery_table" "badges_staging" {
  dataset_id = google_bigquery_dataset.catalog.dataset_id
  table_id   = "badges_staging"
  schema     = file("${path.module}/schemas/badges_staging.json")

  clustering = ["mbid", "status"]

  labels = {
    layer = "storage"
  }
}
