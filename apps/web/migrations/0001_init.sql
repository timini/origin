-- Origin D1 schema (ADR 0001, 0002, 0003, 0004, 0006)

CREATE TABLE IF NOT EXISTS badges (
  mbid TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  work_title TEXT,
  isrc TEXT,
  registry_number TEXT,
  status TEXT NOT NULL CHECK(status IN ('verified','legacy','unverified','flagged','disputed')),
  source TEXT NOT NULL CHECK(source IN ('etl','claim','admin','dispute')),
  witness TEXT,
  country TEXT,
  release_date TEXT,
  attestation_text TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY,
  artist_mbid TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  signatory_name TEXT NOT NULL,
  signatory_email TEXT NOT NULL,
  witness_name TEXT NOT NULL,
  proof_url TEXT,
  attestation_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  registry_number TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS disputes (
  id TEXT PRIMARY KEY,
  entity_mbid TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  evidence_url TEXT,
  reporter_name TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_events (
  event_id TEXT PRIMARY KEY,
  entity_mbid TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  new_status TEXT NOT NULL,
  reason TEXT,
  actor TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS streaming_links (
  entity_mbid TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  service TEXT NOT NULL,
  url TEXT,
  confidence REAL,
  resolution_status TEXT NOT NULL CHECK(resolution_status IN ('ok','not_found','error')),
  source TEXT NOT NULL,
  resolved_at TEXT NOT NULL,
  PRIMARY KEY (entity_mbid, service)
);

CREATE TABLE IF NOT EXISTS audits (
  id TEXT PRIMARY KEY,
  audit_number TEXT NOT NULL,
  quarter TEXT NOT NULL,
  published_at TEXT NOT NULL,
  platform TEXT NOT NULL,
  playlist_name TEXT NOT NULL,
  total_tracks INTEGER NOT NULL,
  unverified_tracks INTEGER NOT NULL,
  hours_analysed REAL NOT NULL,
  summary TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_tracks (
  id TEXT PRIMARY KEY,
  audit_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  artist_credit TEXT NOT NULL,
  year INTEGER,
  status TEXT NOT NULL,
  plays_label TEXT,
  duration_label TEXT,
  mbid TEXT
);

CREATE INDEX IF NOT EXISTS idx_badges_isrc ON badges(isrc);
CREATE INDEX IF NOT EXISTS idx_badges_status_updated ON badges(status, updated_at);
CREATE INDEX IF NOT EXISTS idx_verification_events_entity ON verification_events(entity_mbid, occurred_at);
CREATE INDEX IF NOT EXISTS idx_disputes_entity_status ON disputes(entity_mbid, status);
