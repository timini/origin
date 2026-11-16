output "dataset_id" {
  value       = google_bigquery_dataset.catalog.dataset_id
  description = "The ID of the created BigQuery Dataset"
}

output "project_id" {
  value       = var.project_id
  description = "The GCP Project ID"
}

output "table_ids" {
  value = {
    artists             = google_bigquery_table.artists.table_id
    release_groups      = google_bigquery_table.release_groups.table_id
    releases            = google_bigquery_table.releases.table_id
    recordings          = google_bigquery_table.recordings.table_id
    isrcs               = google_bigquery_table.isrcs.table_id
    urls                = google_bigquery_table.urls.table_id
    external_ids        = google_bigquery_table.external_ids.table_id
    streaming_links     = google_bigquery_table.streaming_links.table_id
    verification_events = google_bigquery_table.verification_events.table_id
    badges_staging      = google_bigquery_table.badges_staging.table_id
  }
  description = "Map of all created BigQuery table IDs"
}
