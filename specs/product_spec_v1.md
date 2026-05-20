# Product Specification: Project Carbon (Working Title)
## Anti-AI Music Verification & Provenance Registry

### 1. Vision & Problem Statement
The music industry is facing a "saturation crisis" due to generative AI (Suno, Udio, etc.). This creates two major problems:
1. **Listeners:** "AI fatigue" and the inability to find authentic human connection in music.
2. **B2B (Licensing):** Legal liability and copyright uncertainty (AI music is currently uncopyrightable in the US).

**Project Carbon** is a "Fair Trade" style certification and searchable database that guarantees human origin through a "Proof of Process" verification pipeline.

---

### 2. Core Product Features
#### A. The Global Registry (Search Engine)
- **API Passthrough:** Leverages the Spotify Web API to provide a "full-world" searchable interface without hosting 100M tracks.
- **Dynamic Labeling:** Overlays "Certified Human" or "Unverified" status onto search results by matching ISRC (International Standard Recording Code) fingerprints.

#### B. The Two-Tier Verification System
1. **Tier 1: Legacy Authenticated (Blue Badge)**
   - Automatic verification for any track with a release date prior to Jan 1, 2023.
   - Bootstrapped using MusicBrainz and Discogs metadata.
2. **Tier 2: Active Verified (Gold Badge)**
   - For post-2023 releases. Requires manual/algorithmic "Proof of Process" audit.

#### C. Verification Pipeline ("Proof of Process")
- **DAW Audit:** Artists must provide project file snapshots or exports.
- **Stem Submission:** Uploading of isolated raw stems (vocals, drums, etc.) which are difficult for current generative models to fake with coherent phase/timing.
- **Identity KYC:** Linkage to real-world identities to prevent "faceless" AI bot accounts.

#### D. Distribution & Display
- **The Badge:** A trademarked digital seal for album art and social media.
- **The Extension:** Browser-based overlay (Chrome/Safari) for Spotify/YouTube Web Players to show real-time verification status to listeners.

---

### 3. Technical Requirements (MVP)
- **Frontend:** Next.js or React for the search interface and Artist Portal.
- **Backend:** Node.js/Python with Supabase (PostgreSQL) for storing verified ISRCs and metadata.
- **Integrations:**
  - Spotify Web API (Search & Auth)
  - MusicBrainz Database (Open-source metadata bootstrap)
  - Stripe (For B2B subscription management)
- **Storage:** S3-compatible storage for verifying stems/DAW artifacts (not for streaming).

---

### 4. Business Model
- **B2C:** Free for listeners. Free/Low-cost verification for independent artists (to drive viral growth).
- **B2B:** Monthly subscription for Sync Licensing agencies and ad firms to access the "Safe Harbor" database of 100% human-copyrightable music.
