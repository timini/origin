#!/usr/bin/env python3
"""Unit tests for the MusicBrainz pre-2023 ETL shard builder."""

import gzip
import json
from pathlib import Path
import tempfile
import unittest

from build_legacy_r2_shards import build_shards


def _write_base_fixtures(mbdump: Path) -> None:
    # iso_3166_1: area, code
    (mbdump / "iso_3166_1").write_text("221\tGB\n222\tUS\n", encoding="utf-8")

    # artist: 19 columns matching MusicBrainz schema (id=0, gid=1, name=2, sort=3, b_y=4, b_m=5, b_d=6, e_y=7, e_m=8, e_d=9, type=10, area=11)
    (mbdump / "artist").write_text(
        "\n".join(
            [
                # Pre-2023 artist with null begin_date, included via pre-2023 album credit
                "1\tb10bbbfc-cf9e-42e0-be17-e2c3e1d2600d\tThe Beatles\tBeatles, The\t\\N\t\\N\t\\N\t\\N\t\\N\t\\N\t2\t221\t\\N\t\\N\t0\t2020-01-01\tf\t\\N\t\\N",
                # Explicit 1985 band (Radiohead)
                "2\ta74b1b7f-71a5-4011-9441-d0b5e4122711\tRadiohead\tRadiohead\t1985\t\\N\t\\N\t\\N\t\\N\t\\N\t2\t221\t\\N\t\\N\t0\t2020-01-01\tf\t\\N\t\\N",
                # Post-AI 2024 artist -> must be excluded
                "3\tc9999999-0000-4000-8000-000000000003\tAI Band 2024\tAI Band\t2024\t05\t01\t\\N\t\\N\t\\N\t2\t222\t\\N\t\\N\t0\t2024-06-01\tf\t\\N\t\\N",
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    # artist_credit: id, name, artist_count, ref_count, created, edits_pending, gid
    (mbdump / "artist_credit").write_text(
        "10\tThe Beatles\t1\t10\t2020-01-01\t0\t00000000-0000-0000-0000-000000000010\n"
        "20\tRadiohead\t1\t10\t2020-01-01\t0\t00000000-0000-0000-0000-000000000020\n"
        "30\tAI Band 2024\t1\t1\t2024-06-01\t0\t00000000-0000-0000-0000-000000000030\n",
        encoding="utf-8",
    )

    # artist_credit_name: artist_credit, position, artist, name, join_phrase
    (mbdump / "artist_credit_name").write_text(
        "10\t0\t1\tThe Beatles\t\n"
        "20\t0\t2\tRadiohead\t\n"
        "30\t0\t3\tAI Band 2024\t\n",
        encoding="utf-8",
    )

    # release_group: id, gid, name, artist_credit, type, comment, edits_pending, last_updated
    (mbdump / "release_group").write_text(
        "100\t05d77f86-0000-4000-8000-000000000100\tAbbey Road\t10\t1\t\\N\t0\t2020-01-01\n"
        "101\ta1111111-0000-4000-8000-000000000101\tOK Computer\t20\t1\t\\N\t0\t2020-01-01\n"
        "200\td9999999-0000-4000-8000-000000000200\tFuture Prompt Album\t30\t1\t\\N\t0\t2024-06-01\n",
        encoding="utf-8",
    )
    # release_group_meta: id, release_count, first_release_date_year, month, day, ...
    (mbdump / "release_group_meta").write_text(
        "100\t50\t1969\t9\t26\t4\t50\n"
        "101\t40\t1997\t5\t21\t5\t40\n"
        "200\t1\t2024\t5\t1\t\\N\t0\n",
        encoding="utf-8",
    )

    # release: 14 columns (id=0, gid=1, name=2, artist_credit=3, release_group=4, ...)
    (mbdump / "release").write_text(
        "1001\t10000001-0000-4000-8000-000000001001\tOK Computer\t20\t101\t1\t1\t120\t28\t\\N\t\\N\t0\t-1\t2020-01-01\n"
        "1002\t10000002-0000-4000-8000-000000001002\tOK Computer (Remaster)\t20\t101\t1\t1\t120\t28\t\\N\t\\N\t0\t-1\t2024-01-01\n"
        "2001\t20000001-0000-4000-8000-000000002001\tFuture Prompt Album\t30\t200\t1\t1\t120\t28\t\\N\t\\N\t0\t-1\t2024-06-01\n",
        encoding="utf-8",
    )

    # medium: 9 columns (id=0, release=1, position=2, format=3, name=4, edits_pending=5, last_updated=6, track_count=7, gid=8)
    (mbdump / "medium").write_text(
        "5001\t1001\t1\t1\t\\N\t0\t2020-01-01\t12\t50000001-0000-4000-8000-000000005001\n"
        "5002\t1002\t1\t1\t\\N\t0\t2024-01-01\t12\t50000002-0000-4000-8000-000000005002\n"
        "6001\t2001\t1\t1\t\\N\t0\t2024-06-01\t10\t60000001-0000-4000-8000-000000006001\n",
        encoding="utf-8",
    )

    # recording: id, gid, name, artist_credit, length, comment, edits_pending, last_updated, video
    (mbdump / "recording").write_text(
        "1000\t22222222-3333-4444-5555-666666666666\tParanoid Android\t20\t387000\t\\N\t0\t2020-01-01\tf\n"
        "2000\te8888888-0000-4000-8000-000000002000\tSynth Song\t30\t180000\t\\N\t0\t2024-06-01\tf\n",
        encoding="utf-8",
    )

    # isrc: id, recording, isrc, edits_pending, created
    (mbdump / "isrc").write_text(
        "1\t1000\tGBUM71705988\t0\t2020-01-01\n"
        "2\t2000\tUSAI24000001\t0\t2024-06-01\n",
        encoding="utf-8",
    )


class TestBuildLegacyR2Shards(unittest.TestCase):
    def _assert_expected_output(self, out: Path, manifest: dict) -> None:
        self.assertEqual(manifest["counts"]["artists"], 2)
        self.assertEqual(manifest["counts"]["releaseGroups"], 2)
        self.assertEqual(manifest["counts"]["recordings"], 1)
        self.assertEqual(manifest["counts"]["isrcs"], 1)
        self.assertEqual(manifest["counts"]["totalWorks"], 5)

        beatles_shard = gzip.open(out / "mbid" / "b10.tsv.gz", "rt", encoding="utf-8").read()
        self.assertIn("b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d\ta\t1969\tThe Beatles\tThe Beatles\tGB", beatles_shard)

        rec_shard = gzip.open(out / "mbid" / "222.tsv.gz", "rt", encoding="utf-8").read()
        self.assertIn("22222222-3333-4444-5555-666666666666\tr\t1997-05-21\tParanoid Android\tRadiohead", rec_shard)

        isrc_shard = gzip.open(out / "isrc" / "GBU.tsv.gz", "rt", encoding="utf-8").read()
        self.assertIn("GBUM71705988\t22222222-3333-4444-5555-666666666666\t1997-05-21\tParanoid Android\tRadiohead", isrc_shard)

        # Excluded 2024 entities should not have shards
        self.assertFalse((out / "mbid" / "c99.tsv.gz").exists())
        self.assertFalse((out / "mbid" / "e88.tsv.gz").exists())
        self.assertFalse((out / "isrc" / "USA.tsv.gz").exists())

        written_manifest = json.loads((out / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(written_manifest["cutoffDate"], "2023-01-01")

    def test_filters_pre_2023_handles_full_track_schema(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            mbdump = root / "mbdump"
            out = root / "out"
            mbdump.mkdir()
            out.mkdir()
            _write_base_fixtures(mbdump)

            # track: 12 columns (id=0, gid=1, recording=2, medium=3, position=4, number=5, name=6, artist_credit=7, length=8, edits_pending=9, last_updated=10, is_data_track=11)
            (mbdump / "track").write_text(
                "9001\t90000001-0000-4000-8000-000000009001\t1000\t5001\t2\t2\tParanoid Android\t20\t387000\t0\t2020-01-01\tf\n"
                "9002\t90000002-0000-4000-8000-000000009002\t1000\t5002\t2\t2\tParanoid Android\t20\t387000\t0\t2024-01-01\tf\n"
                "9003\t90000003-0000-4000-8000-000000009003\t2000\t6001\t1\t1\tSynth Song\t30\t180000\t0\t2024-06-01\tf\n",
                encoding="utf-8",
            )

            manifest = build_shards(
                mbdump_dir=mbdump,
                out_dir=out,
                cutoff_year=2023,
                dump_version="test-dump",
                memory_limit="1GB",
            )
            self._assert_expected_output(out, manifest)

    def test_handles_trimmed_two_column_track_and_cleanup(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            mbdump = root / "mbdump"
            out = root / "out"
            mbdump.mkdir()
            out.mkdir()
            _write_base_fixtures(mbdump)

            # Trimmed 2-column track output from `cut -f3,4`: recording, medium
            (mbdump / "track").write_text(
                "1000\t5001\n"
                "1000\t5002\n"
                "2000\t6001\n",
                encoding="utf-8",
            )

            manifest = build_shards(
                mbdump_dir=mbdump,
                out_dir=out,
                cutoff_year=2023,
                dump_version="test-dump-trimmed",
                memory_limit="1GB",
                cleanup_mbdump=True,
            )
            self._assert_expected_output(out, manifest)
            self.assertEqual(list(mbdump.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
