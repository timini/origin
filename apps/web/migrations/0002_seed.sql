-- Seed data for Origin public register (D1)

INSERT OR IGNORE INTO badges (mbid, entity_type, entity_name, work_title, isrc, registry_number, status, source, witness, country, release_date, attestation_text, updated_at) VALUES
('00000001-0284-4109-8000-000000000001', 'artist', 'Móra Lindqvist', 'Field Notes for a Quiet Country, LP', 'SEABC2600041', '01·284·109', 'verified', 'claim', 'Norm Editions', 'SE', '2026-04-11', 'I attest that every recording issued under Móra Lindqvist, including Field Notes for a Quiet Country, was composed, performed, recorded, and mixed by human beings without generative-AI audio synthesis.', '2026-04-11T14:22:00Z'),
('00000001-0284-4108-8000-000000000002', 'artist', 'The Slow Carpenters', 'House Music for Houses, EP', 'USXYZ2509832', '01·284·108', 'verified', 'claim', 'Self', 'US', '2025-11-14', 'Attested by The Slow Carpenters: composed and recorded in Portland, Oregon with acoustic instruments and analog tape.', '2026-04-11T11:05:00Z'),
('00000001-0284-4107-8000-000000000003', 'artist', 'Yusuf Aydın Trio', 'Sessions at the Bosphorus, LP', 'TRIST1900211', '01·284·107', 'legacy', 'etl', 'Bosphorus Rec.', 'TR', '2019-06-18', NULL, '2026-04-10T09:00:00Z'),
('00000001-0284-4106-8000-000000000004', 'artist', 'Nadège Bonnier', 'Eaux Plates, LP', 'FRPAR2600118', '01·284·106', 'verified', 'claim', 'Petit Salon', 'FR', '2026-03-22', 'Toutes les œuvres publiées sous le nom Nadège Bonnier sont composées et interprétées par des musiciens humains.', '2026-04-10T16:40:00Z'),
('00000001-0284-4105-8000-000000000005', 'artist', 'Hollow Lake', 'Pinegrove Demos, EP', 'CAMTL2208109', '01·284·105', 'legacy', 'etl', 'MusicBrainz ETL', 'CA', '2022-09-02', NULL, '2026-04-09T12:00:00Z'),
('00000001-0284-4104-8000-000000000006', 'artist', 'Eulalia Quintero', 'Cancionero Cardinal, LP', 'ESMAD2600077', '01·284·104', 'verified', 'claim', 'Discos Trapecio', 'ES', '2026-02-28', 'Obra compuesta e interpretada íntegramente por músicos humanos en Madrid.', '2026-04-10T08:15:00Z'),
('00000001-0284-4103-8000-000000000007', 'artist', 'Wren Aoki Ensemble', 'Eight Studies, Two Voices, LP', 'JPTYO2600301', '01·284·103', 'verified', 'claim', 'Bookend Records', 'JP', '2026-03-04', 'Recorded live to two-track tape at Bookend Studio, Tokyo, without generative AI.', '2026-04-09T18:30:00Z'),
('00000001-0284-4102-8000-000000000008', 'release_group', 'Various — Compilation, 2024', 'Carbon Atlas Vol. 1, 14 tracks', 'XXCRB2400001', '01·284·102', 'disputed', 'dispute', 'Various', 'GB', '2024-12-02', NULL, '2026-04-09T15:10:00Z'),
('00000001-0284-4101-8000-000000000009', 'artist', 'Kasper Verlinde', 'Tweede Helft, LP', 'NLAMS2600204', '01·284·101', 'verified', 'claim', 'Vlieg Records', 'NL', '2026-01-19', 'Human-origin attestation witnessed by Vlieg Records, Amsterdam.', '2026-04-09T10:12:00Z'),
('00000001-0284-4100-8000-000000000010', 'artist', 'Tunde Akinjide Quartet', 'Iju Highlife, EP', 'NGLOS2600018', '01·284·100', 'verified', 'claim', 'Lagos Sound', 'NG', '2026-02-11', 'Recorded live in Ikeja with brass, percussion, and electric guitar.', '2026-04-08T19:45:00Z'),
('00000001-0284-4099-8000-000000000011', 'artist', 'Maja & Saskia Bauer', 'Tonband, LP', 'DEBER2100811', '01·284·099', 'legacy', 'etl', 'MusicBrainz ETL', 'DE', '2021-10-14', NULL, '2026-04-08T14:00:00Z'),
('00000001-0284-4098-8000-000000000012', 'artist', 'Auriol O''Neill', 'Stations of the Tide, LP', 'IEDUB2600091', '01·284·098', 'verified', 'claim', 'Loose Stone', 'IE', '2026-03-17', 'Composed, sung, and arranged by Auriol O''Neill in Dublin.', '2026-04-08T11:20:00Z'),
-- Canonical MusicBrainz MBIDs for live catalog lookups
('a74b1b7f-71a5-4011-9441-d0b5e4122711', 'artist', 'Radiohead', 'OK Computer / Kid A (Catalog)', NULL, '01·110·042', 'legacy', 'etl', 'MusicBrainz ETL', 'GB', '1993-02-22', NULL, '2026-04-01T00:00:00Z'),
('69158f97-4c07-4c4e-baf8-4e4ab1ed666e', 'artist', 'Boards of Canada', 'Music Has the Right to Children (Catalog)', NULL, '01·110·118', 'legacy', 'etl', 'MusicBrainz ETL', 'GB', '1998-04-20', NULL, '2026-04-01T00:00:00Z'),
('a6e008f3-89c4-46e4-9883-9456b2e5b27f', 'artist', 'Nils Frahm', 'Music for Animals', NULL, '01·284·054', 'verified', 'claim', 'LEITER', 'DE', '2022-09-23', 'Composed and performed on acoustic pianos and analog synthesizers in Berlin.', '2026-04-05T10:00:00Z'),
('aea4c9b9-9f8d-49dc-b2ca-57d6f26e8634', 'artist', 'Khruangbin', 'A LA SALA', NULL, '01·284·061', 'verified', 'claim', 'Dead Oceans', 'US', '2024-04-05', 'Performed and recorded live in Burton, Texas without generative audio models.', '2026-04-06T12:00:00Z'),
('3c591807-5a03-4539-a7b0-9a8d8c18a3f9', 'artist', 'Floating Points', 'Cascade', NULL, '01·284·072', 'verified', 'claim', 'Ninja Tune', 'GB', '2024-09-13', 'Written, programmed, and recorded on hardware synthesizers and acoustic ensembles.', '2026-04-07T09:30:00Z'),
('a94f632e-0a64-4808-8941-81a7b3b679e8', 'artist', 'Burial', 'Untrue (Catalog)', NULL, '01·110·204', 'legacy', 'etl', 'MusicBrainz ETL', 'GB', '2007-11-05', NULL, '2026-04-01T00:00:00Z');

INSERT OR IGNORE INTO claims (id, artist_mbid, artist_name, signatory_name, signatory_email, witness_name, proof_url, attestation_text, status, registry_number, created_at) VALUES
('claim-01284109', '00000001-0284-4109-8000-000000000001', 'Móra Lindqvist', 'Móra Anna-Lisa Lindqvist', 'mora@normeditions.se', 'Norm Editions', 'https://normeditions.example/artists/mora-lindqvist', 'I attest that every recording issued under Móra Lindqvist, including Field Notes for a Quiet Country, was composed, performed, recorded, and mixed by human beings without generative-AI audio synthesis.', 'approved', '01·284·109', '2026-04-11T14:22:00Z'),
('claim-01284108', '00000001-0284-4108-8000-000000000002', 'The Slow Carpenters', 'Hannah Miller', 'band@slowcarpenters.example', 'Self', 'https://slowcarpenters.example', 'Attested by The Slow Carpenters: composed and recorded in Portland, Oregon with acoustic instruments and analog tape.', 'approved', '01·284·108', '2026-04-11T11:05:00Z');

INSERT OR IGNORE INTO disputes (id, entity_mbid, entity_type, entity_name, reason, evidence_url, reporter_name, status, created_at) VALUES
('dispute-0001', '00000001-0284-4102-8000-000000000008', 'release_group', 'Various — Compilation, 2024 (Carbon Atlas Vol. 1)', 'Tracks 4 and 9 on the compilation lack verifiable studio credits or performer identities and match known synthetic generation artifacts.', 'https://origin.example/audits/06', 'Soil & Stem Co. Auditors', 'open', '2026-04-09T15:10:00Z');

INSERT OR IGNORE INTO verification_events (event_id, entity_mbid, entity_type, new_status, reason, actor, occurred_at) VALUES
('evt-0001', '00000001-0284-4109-8000-000000000001', 'artist', 'verified', 'Signed Charter §4.2.2 attestation; witnessed by Norm Editions (ISNI 0000 0004 8221 7193).', 'artist_claim', '2026-04-11T14:22:00Z'),
('evt-0002', '00000001-0284-4102-8000-000000000008', 'release_group', 'disputed', 'Counter-claim filed during Q1 audit review; waiting for compiler response.', 'flag', '2026-04-09T15:10:00Z'),
('evt-0003', 'a74b1b7f-71a5-4011-9441-d0b5e4122711', 'artist', 'legacy', 'First release documented prior to 2023-01-01 cutoff via MusicBrainz catalog.', 'etl_legacy', '2026-04-01T00:00:00Z');

INSERT OR IGNORE INTO streaming_links (entity_mbid, entity_type, service, url, confidence, resolution_status, source, resolved_at) VALUES
('00000001-0284-4109-8000-000000000001', 'artist', 'bandcamp', 'https://bandcamp.com', 0.99, 'ok', 'claim', '2026-04-11T14:22:00Z'),
('00000001-0284-4109-8000-000000000001', 'artist', 'spotify', 'https://open.spotify.com', 0.95, 'ok', 'claim', '2026-04-11T14:22:00Z'),
('00000001-0284-4109-8000-000000000001', 'artist', 'apple', 'https://music.apple.com', 0.92, 'ok', 'claim', '2026-04-11T14:22:00Z');

INSERT OR IGNORE INTO audits (id, audit_number, quarter, published_at, platform, playlist_name, total_tracks, unverified_tracks, hours_analysed, summary) VALUES
('audit-06', '06', 'Q1 / 2026', '2026-04-14', 'Spotify', 'Ambient Sleep', 312, 114, 41.0, '114 of 312 tracks (37%) failed the Origin register check across 41 hours of audio analysed.');

INSERT OR IGNORE INTO audit_tracks (id, audit_id, position, title, artist_credit, year, status, plays_label, duration_label, mbid) VALUES
('at-01', 'audit-06', 1, 'Soft Rain for Studying, Vol. 47', '"Sleep Garden" · no claimed artist', 2024, 'unverified', '11.4M plays', '3:02:00', NULL),
('at-02', 'audit-06', 2, 'Forest Lullaby (Generated, Pt. 8)', '"Aurora Sounds" · no claimed artist', 2024, 'unverified', '9.8M plays', '2:14:18', NULL),
('at-03', 'audit-06', 3, 'Deep Sleep Soundscape №217', '"NightCalm" · no claimed artist', 2025, 'unverified', '8.1M plays', '2:00:00', NULL),
('at-04', 'audit-06', 4, 'A Year, Without Hurry · Side A', 'Móra Lindqvist', 2024, 'verified', '5.3M plays', '22:14', '00000001-0284-4109-8000-000000000001'),
('at-05', 'audit-06', 5, 'Calm Piano for Anxious Days', '"Hush Studio" · no claimed artist', 2024, 'unverified', '4.9M plays', '1:42:08', NULL),
('at-06', 'audit-06', 6, 'Brown Noise Mountains (8 hrs)', '"Quiet Mind" · no claimed artist', 2025, 'unverified', '4.4M plays', '8:00:00', NULL);
