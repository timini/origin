# Product Specification: Project Carbon (Lean MVP)
## Version 2.0 - Focus: Attestation & Seeding

### 1. Vision
A searchable registry of human music to filter out "AI Slop." For the MVP, we prioritize **speed to market** and **database density** over perfect cryptographic verification.

---

### 2. The Verification Model (MVP Only)
#### A. Tier 1: Legacy (Auto-Verified)
- **Rule:** Any track with a release date < January 1, 2023, is automatically tagged as "Human Origin."
- **Data Source:** MusicBrainz historical dumps and Spotify API release dates.
- **Safety Check:** Cross-reference ISRCs with historical databases to ensure the date hasn't been "spoofed" on a new upload.

#### B. Tier 2: Active (Attestation-Based)
- **Rule:** Post-2023 releases are "Unverified" by default.
- **Process:** Artists log in via Spotify OAuth and "Attest" that the track is human-composed and free of generative AI (Suno/Udio style).
- **Social Proof:** "Verified" status is granted based on the artist's reputation and the attestation. Hard verification (stems) is deferred to Version 2.0.

#### C. Tier 3: Pre-Verified (The Seed)
- **Rule:** Global superstars and established artists (pre-2023 career starts) are pre-loaded into the database via ETL.
- **Source:** Billboard Top 100, Spotify Top 500, and MusicBrainz "Famous" entities.

---

### 3. Feature Set
1. **The Search Bar:** Users search for an artist; results show "Verified" (Green), "Legacy" (Blue), or "Unknown" (Grey).
2. **The Artist Portal:** Simple "Claim your profile" flow via Spotify.
3. **The Badge:** Generated dynamically for verified artists to share.

---

### 4. Technical Architecture (MVP)
- **Database:** Supabase (Postgres)
- **Schema:** 
  - `artists`: id, spotify_id, name, status (Verified/Unknown), verification_type
  - `tracks`: id, isrc, title, release_date, status
- **ETL Tooling:** Python scripts to ingest MusicBrainz data and Billboard charts.

---

### 5. Immediate Roadmap
1. [ ] Create Supabase schema.
2. [ ] Write ETL script to seed "Top 500 Artists" from a public source.
3. [ ] Build "Search & Label" frontend demo.
