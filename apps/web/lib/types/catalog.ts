/**
 * Represents the standard verification status for catalog entities.
 */
export type VerificationStatus = 'legacy' | 'verified' | 'unverified' | 'flagged';

/**
 * Represents an Artist record in the catalog.
 */
export interface Artist {
  /** MusicBrainz ID (UUID) for the artist */
  mbid: string;
  /** The primary display name of the artist */
  name: string;
  /** Profile or avatar image URL of the artist */
  image_url: string | null;
  /** Approximate date the artist started their career (YYYY-MM-DD format) */
  career_start_date: string | null;
  /** Verification status of the artist */
  status: VerificationStatus;
  /** Firebase Authentication UID of the claiming user */
  claim_user_id: string | null;
  /** ISO timestamp when the artist profile was claimed */
  claimed_at: string | null;
  /** Legal human-origin attestation text signed by the artist */
  attestation_text: string | null;
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}

/**
 * Represents a Release Group in the catalog (e.g. an album concept, distinct from specific releases/pressings).
 */
export interface ReleaseGroup {
  /** MusicBrainz Release Group ID (UUID) */
  mbid: string;
  /** MusicBrainz ID of the primary artist */
  artist_mbid: string;
  /** The title of the release group */
  title: string;
  /** Type of release group */
  type: 'album' | 'ep' | 'single' | 'broadcast' | 'other' | null;
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}

/**
 * Represents a specific Release (e.g. CD, vinyl, digital release) in the catalog.
 */
export interface Release {
  /** MusicBrainz Release ID (UUID) */
  mbid: string;
  /** MusicBrainz ID of the primary artist */
  artist_mbid: string;
  /** MusicBrainz ID of the parent release group */
  release_group_mbid: string;
  /** The title of this specific release */
  title: string;
  /** The release date of this specific release (YYYY-MM-DD format) */
  release_date: string | null;
  /** Cover art image URL for the release */
  cover_url: string | null;
  /** Verification status of the release */
  status: VerificationStatus;
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}

/**
 * Represents a specific audio Recording in the catalog.
 */
export interface Recording {
  /** MusicBrainz Recording ID (UUID) */
  mbid: string;
  /** Title of the recording */
  title: string;
  /** MusicBrainz ID of the primary artist */
  artist_mbid: string;
  /** Length of the audio recording in milliseconds */
  duration_ms: number | null;
  /** Verification status of the recording */
  status: VerificationStatus;
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}

/**
 * Maps an ISRC (International Standard Recording Code) to a MusicBrainz Recording ID.
 */
export interface ISRC {
  /** International Standard Recording Code (12 characters) */
  isrc: string;
  /** MusicBrainz Recording ID (UUID) associated with this ISRC */
  recording_mbid: string;
}

/**
 * Represents an external URL relationship for a MusicBrainz entity (e.g. wikidata link, discogs link).
 */
export interface Url {
  /** The absolute external URL */
  url: string;
  /** MusicBrainz ID (UUID) of the target entity */
  entity_mbid: string;
  /** The type of entity: artist | release | recording */
  entity_type: 'artist' | 'release' | 'recording';
  /** The relationship type (e.g. spotify, wikidata, discogs, bandcamp, etc.) */
  link_type: string;
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}

/**
 * Represents an individual external service identifier mapping.
 */
export interface ServiceExternalId {
  /** Streaming service: spotify | apple | youtube_music */
  service: 'spotify' | 'apple' | 'youtube_music';
  /** The service-specific identifier */
  id: string;
  /** Source of resolution: etl | claim | wikidata */
  source: 'etl' | 'claim' | 'wikidata';
  /** Resolution confidence score from 0.00 to 1.00 */
  confidence: number;
}

/**
 * Represents a polymorphic list of external service IDs mapped to a MusicBrainz entity.
 */
export interface ExternalIds {
  /** MusicBrainz ID (UUID) of the resolved entity */
  entity_mbid: string;
  /** Entity type */
  entity_type: 'artist' | 'release_group' | 'release' | 'recording';
  /** Array of resolved external identifiers from different services */
  external_ids: ServiceExternalId[];
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}

/**
 * Represents a resolved outbound streaming link for an entity, including negative caching states.
 */
export interface StreamingLink {
  /** MusicBrainz ID (UUID) of the resolved entity */
  entity_mbid: string;
  /** Entity type */
  entity_type: 'artist' | 'release_group' | 'release' | 'recording';
  /** Streaming service: spotify | apple | youtube_music */
  service: 'spotify' | 'apple' | 'youtube_music';
  /** Resolved direct outbound URL. Null represents negative caching (tried and not found) */
  url: string | null;
  /** Confidence score of the resolution */
  confidence: number | null;
  /** Status of the resolution */
  resolution_status: 'ok' | 'not_found' | 'error';
  /** Resolution resolver source */
  source: 'mb_url' | 'wikidata' | 'api_search' | 'claim';
  /** ISO timestamp when the resolution was computed */
  resolved_at: string;
}

/**
 * Represents an entry in the append-only verification audit log.
 */
export interface VerificationEvent {
  /** Unique event identifier (UUID) */
  event_id: string;
  /** MusicBrainz ID (UUID) of the subject entity */
  entity_mbid: string;
  /** Entity type */
  entity_type: 'artist' | 'release_group' | 'release' | 'recording';
  /** Newly assigned verification status */
  new_status: VerificationStatus;
  /** Optional human-readable reason or rationale for the change */
  reason: string | null;
  /** Actor who triggered the change */
  actor: 'artist_claim' | 'etl_legacy' | 'admin' | 'flag';
  /** ISO timestamp when the event occurred */
  occurred_at: string;
}

/**
 * Represents a mirrored badge status prepared for Firestore sync.
 */
export interface BadgeStaging {
  /** MusicBrainz ID (UUID) of the badged entity */
  mbid: string;
  /** The type of entity */
  entity_type: 'artist' | 'release_group' | 'release' | 'recording';
  /** Verification status */
  status: VerificationStatus;
  /** The source of truth for the badge */
  source: 'etl' | 'claim' | 'admin';
  /** Optional standard ISRC associated with the badged track (recordings only) */
  isrc: string | null;
  /** ISO timestamp when this record was last updated */
  updated_at: string;
}
