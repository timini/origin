variable "project_id" {
  type        = string
  description = "The GCP Project ID where the resources will be deployed"
  default     = "pulse-prod"
}

variable "region" {
  type        = string
  description = "The GCP Region where the resources will be deployed"
  default     = "us-central1"
}

variable "dataset_id" {
  type        = string
  description = "The BigQuery Dataset ID for the music catalog"
  default     = "pulse_catalog"
}

variable "dataset_location" {
  type        = string
  description = "The location for the BigQuery dataset (US/EU/regional)"
  default     = "US"
}
