#!/usr/bin/env python3
"""Stream official MusicBrainz CC0 Postgres TSV dumps, filter to works released
before the AI cutoff (default < 2023-01-01), and emit gzipped 3-char prefix
shards for $0/mo Cloudflare R2 edge serving.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import datetime as dt
import gzip
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import urllib.request

try:
    import duckdb
except ImportError as exc:  # pragma: no cover
    raise SystemExit(
        "duckdb package is required. Install with: pip install duckdb"
    ) from exc


FULLEXPORT_BASE = "https://data.metabrainz.org/pub/musicbrainz/data/fullexport"

DERIVED_MEMBERS = [
    "mbdump/release_group_meta",
]

MAIN_MEMBERS = [
    "mbdump/iso_3166_1",
    "mbdump/artist",
    "mbdump/artist_credit",
    "mbdump/artist_credit_name",
    "mbdump/release_group",
    "mbdump/release",
    "mbdump/medium",
    "mbdump/track",
    "mbdump/recording",
    "mbdump/isrc",
]


def fetch_latest_dump_version() -> str:
    with urllib.request.urlopen(f"{FULLEXPORT_BASE}/LATEST", timeout=30) as resp:
        return resp.read().decode("utf-8").strip()


def _is_gnu_tar() -> bool:
    try:
        res = subprocess.run(["tar", "--version"], capture_output=True, text=True, check=False)
        return "GNU tar" in res.stdout
    except OSError:
        return False


def stream_tar_bz2(url: str, dest_dir: Path, members: list[str], trim_track: bool = False) -> None:
    """Streams a remote .tar.bz2 directly through pbzip2/bzip2 and tar without storing the archive."""
    dest_dir.mkdir(parents=True, exist_ok=True)
    decompressor = "pbzip2" if shutil.which("pbzip2") else "bzip2"
    tar_args = " ".join(members)
    env = os.environ.copy()

    if trim_track and _is_gnu_tar():
        env["ETL_DEST"] = str(dest_dir)
        to_cmd = (
            'mkdir -p "$ETL_DEST/$(dirname "$TAR_FILENAME")" && '
            'if [ "$TAR_FILENAME" = "mbdump/track" ]; then '
            'cut -f3,4 > "$ETL_DEST/$TAR_FILENAME"; '
            'else cat > "$ETL_DEST/$TAR_FILENAME"; fi'
        )
        cmd = (
            f'curl -fsSL --retry 5 --retry-delay 5 "{url}" '
            f"| {decompressor} -dc "
            f"| tar --to-command='{to_cmd}' -xf - {tar_args}"
        )
    else:
        cmd = (
            f'curl -fsSL --retry 5 --retry-delay 5 "{url}" '
            f"| {decompressor} -dc "
            f'| tar -xf - -C "{dest_dir}" {tar_args}'
        )
    print(f"[etl] Streaming {url} ({decompressor}) -> {', '.join(members)}", flush=True)
    subprocess.run(["bash", "-o", "pipefail", "-c", cmd], check=True, env=env)


def _tsv_expr(path: Path) -> str:
    safe_path = str(path).replace("'", "''")
    return (
        f"read_csv('{safe_path}', delim='\\t', header=false, nullstr='\\\\N', "
        f"quote='', escape='', all_varchar=true, auto_detect=true, sample_size=2000)"
    )


def _clean_sql(expr: str) -> str:
    return f"TRIM(REPLACE(REPLACE(REPLACE(COALESCE({expr}, ''), chr(9), ' '), chr(10), ' '), chr(13), ' '))"


def _tsv_cols(con: "duckdb.DuckDBPyConnection", path: Path) -> list[str]:
    return [r[0] for r in con.execute(f"DESCRIBE SELECT * FROM {_tsv_expr(path)}").fetchall()]


def _fmt_date_sql(y_col: str, m_col: str, d_col: str) -> str:
    return (
        f"CASE "
        f"WHEN TRY_CAST({y_col} AS INTEGER) IS NULL THEN '' "
        f"WHEN TRY_CAST({m_col} AS INTEGER) BETWEEN 1 AND 12 AND TRY_CAST({d_col} AS INTEGER) BETWEEN 1 AND 31 "
        f"  THEN printf('%04d-%02d-%02d', TRY_CAST({y_col} AS INTEGER), TRY_CAST({m_col} AS INTEGER), TRY_CAST({d_col} AS INTEGER)) "
        f"WHEN TRY_CAST({m_col} AS INTEGER) BETWEEN 1 AND 12 "
        f"  THEN printf('%04d-%02d', TRY_CAST({y_col} AS INTEGER), TRY_CAST({m_col} AS INTEGER)) "
        f"ELSE printf('%04d', TRY_CAST({y_col} AS INTEGER)) "
        f"END"
    )


def build_shards(
    mbdump_dir: Path,
    out_dir: Path,
    cutoff_year: int,
    dump_version: str,
    memory_limit: str = "10GB",
    cleanup_mbdump: bool = False,
) -> dict:
    """Queries MusicBrainz TSV tables in DuckDB and writes mbid/<hex3>.tsv.gz + isrc/<prefix3>.tsv.gz."""
    required = [
        "release_group_meta",
        "iso_3166_1",
        "artist",
        "artist_credit",
        "artist_credit_name",
        "release_group",
        "release",
        "medium",
        "track",
        "recording",
        "isrc",
    ]
    for name in required:
        p = mbdump_dir / name
        if not p.is_file():
            raise FileNotFoundError(f"Missing extracted MusicBrainz table: {p}")

    db_path = out_dir / "_etl_tmp.duckdb"
    tmp_dir = out_dir / "_duckdb_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()

    con = duckdb.connect(str(db_path))
    con.execute(f"PRAGMA memory_limit='{memory_limit}'")
    con.execute(f"PRAGMA temp_directory='{str(tmp_dir).replace(chr(39), chr(39)*2)}'")

    try:
        rgm = _tsv_cols(con, mbdump_dir / "release_group_meta")
        rg_c = _tsv_cols(con, mbdump_dir / "release_group")
        rel_c = _tsv_cols(con, mbdump_dir / "release")
        med_c = _tsv_cols(con, mbdump_dir / "medium")
        trk_c = _tsv_cols(con, mbdump_dir / "track")
        ac_c = _tsv_cols(con, mbdump_dir / "artist_credit")
        rec_c = _tsv_cols(con, mbdump_dir / "recording")
        acn_c = _tsv_cols(con, mbdump_dir / "artist_credit_name")
        a_c = _tsv_cols(con, mbdump_dir / "artist")
        iso_c = _tsv_cols(con, mbdump_dir / "iso_3166_1")
        isrc_c = _tsv_cols(con, mbdump_dir / "isrc")

        if len(trk_c) == 2:
            trk_rec, trk_med = trk_c[0], trk_c[1]
        elif len(trk_c) >= 4:
            trk_rec, trk_med = trk_c[2], trk_c[3]
        else:
            raise ValueError(f"Unexpected track column count: {len(trk_c)}")

        # 1. Pre-AI release groups
        print("[etl] Materializing pre_release_groups...", flush=True)
        con.execute(f"""
            CREATE TABLE pre_rg AS
            SELECT
                LOWER(TRIM(rg.{rg_c[1]})) AS mbid,
                TRY_CAST(rg.{rg_c[0]} AS BIGINT) AS rg_id,
                TRY_CAST(rg.{rg_c[3]} AS BIGINT) AS ac_id,
                {_clean_sql(f'rg.{rg_c[2]}')} AS name,
                {_clean_sql(f'ac.{ac_c[1]}')} AS artist_credit,
                TRY_CAST(m.{rgm[2]} AS INTEGER) AS rel_year,
                {_fmt_date_sql(f'm.{rgm[2]}', f'm.{rgm[3]}', f'm.{rgm[4]}')} AS rel_date
            FROM {_tsv_expr(mbdump_dir / 'release_group_meta')} m
            JOIN {_tsv_expr(mbdump_dir / 'release_group')} rg
              ON TRY_CAST(rg.{rg_c[0]} AS BIGINT) = TRY_CAST(m.{rgm[0]} AS BIGINT)
            LEFT JOIN {_tsv_expr(mbdump_dir / 'artist_credit')} ac
              ON TRY_CAST(ac.{ac_c[0]} AS BIGINT) = TRY_CAST(rg.{rg_c[3]} AS BIGINT)
            WHERE TRY_CAST(m.{rgm[2]} AS INTEGER) >= 1800
              AND TRY_CAST(m.{rgm[2]} AS INTEGER) < {cutoff_year}
              AND LENGTH(TRIM(rg.{rg_c[1]})) >= 32
        """)

        # 2. Derive earliest pre-AI release date per recording via track -> medium -> release -> pre_rg
        print("[etl] Deriving pre_rec_date via release -> medium -> track...", flush=True)
        con.execute(f"""
            CREATE TABLE pre_release AS
            SELECT
                TRY_CAST(r.{rel_c[0]} AS BIGINT) AS release_id,
                pg.rel_year,
                pg.rel_date
            FROM {_tsv_expr(mbdump_dir / 'release')} r
            JOIN pre_rg pg
              ON TRY_CAST(r.{rel_c[4]} AS BIGINT) = pg.rg_id
        """)

        con.execute(f"""
            CREATE TABLE pre_medium AS
            SELECT
                TRY_CAST(m.{med_c[0]} AS BIGINT) AS medium_id,
                pr.rel_year,
                pr.rel_date
            FROM {_tsv_expr(mbdump_dir / 'medium')} m
            JOIN pre_release pr
              ON TRY_CAST(m.{med_c[1]} AS BIGINT) = pr.release_id
        """)

        con.execute(f"""
            CREATE TABLE pre_rec_date AS
            SELECT
                TRY_CAST(t.{trk_rec} AS BIGINT) AS rec_id,
                MIN(pm.rel_year) AS rel_year,
                arg_min(
                    pm.rel_date,
                    (
                        pm.rel_year,
                        CASE
                            WHEN LENGTH(pm.rel_date) = 10 THEN 0
                            WHEN LENGTH(pm.rel_date) = 7 THEN 1
                            ELSE 2
                        END,
                        pm.rel_date
                    )
                ) AS rel_date
            FROM {_tsv_expr(mbdump_dir / 'track')} t
            JOIN pre_medium pm
              ON TRY_CAST(t.{trk_med} AS BIGINT) = pm.medium_id
            WHERE TRY_CAST(t.{trk_rec} AS BIGINT) IS NOT NULL
            GROUP BY 1
        """)

        con.execute("DROP TABLE pre_medium")
        con.execute("DROP TABLE pre_release")
        if cleanup_mbdump:
            for name in ("track", "medium", "release"):
                p = mbdump_dir / name
                if p.exists():
                    p.unlink()

        print("[etl] Materializing pre_recordings...", flush=True)
        con.execute(f"""
            CREATE TABLE pre_rec AS
            SELECT
                LOWER(TRIM(r.{rec_c[1]})) AS mbid,
                TRY_CAST(r.{rec_c[0]} AS BIGINT) AS rec_id,
                TRY_CAST(r.{rec_c[3]} AS BIGINT) AS ac_id,
                {_clean_sql(f'r.{rec_c[2]}')} AS name,
                {_clean_sql(f'ac.{ac_c[1]}')} AS artist_credit,
                fd.rel_year,
                fd.rel_date
            FROM pre_rec_date fd
            JOIN {_tsv_expr(mbdump_dir / 'recording')} r
              ON TRY_CAST(r.{rec_c[0]} AS BIGINT) = fd.rec_id
            LEFT JOIN {_tsv_expr(mbdump_dir / 'artist_credit')} ac
              ON TRY_CAST(ac.{ac_c[0]} AS BIGINT) = TRY_CAST(r.{rec_c[3]} AS BIGINT)
            WHERE LENGTH(TRIM(r.{rec_c[1]})) >= 32
        """)
        con.execute("DROP TABLE pre_rec_date")

        # 3. Pre-AI artists (begin_date_year < cutoff OR end_date_year < cutoff OR credited on pre-AI work)
        print("[etl] Materializing pre_artists...", flush=True)
        con.execute(f"""
            CREATE TABLE credited_pre_artist AS
            SELECT acn_artist AS artist_id, MIN(rel_year) AS min_year
            FROM (
                SELECT TRY_CAST(acn.{acn_c[2]} AS BIGINT) AS acn_artist, rg.rel_year
                FROM pre_rg rg
                JOIN {_tsv_expr(mbdump_dir / 'artist_credit_name')} acn
                  ON TRY_CAST(acn.{acn_c[0]} AS BIGINT) = rg.ac_id
                UNION ALL
                SELECT TRY_CAST(acn.{acn_c[2]} AS BIGINT) AS acn_artist, rec.rel_year
                FROM pre_rec rec
                JOIN {_tsv_expr(mbdump_dir / 'artist_credit_name')} acn
                  ON TRY_CAST(acn.{acn_c[0]} AS BIGINT) = rec.ac_id
            )
            GROUP BY 1
        """)

        con.execute(f"""
            CREATE TABLE pre_artist AS
            SELECT
                LOWER(TRIM(a.{a_c[1]})) AS mbid,
                {_clean_sql(f'a.{a_c[2]}')} AS name,
                UPPER(TRIM(COALESCE(iso.{iso_c[1]}, ''))) AS country,
                CASE
                    WHEN TRY_CAST(a.{a_c[4]} AS INTEGER) BETWEEN 1500 AND {cutoff_year - 1}
                        THEN {_fmt_date_sql(f'a.{a_c[4]}', f'a.{a_c[5]}', f'a.{a_c[6]}')}
                    WHEN TRY_CAST(a.{a_c[7]} AS INTEGER) BETWEEN 1500 AND {cutoff_year - 1}
                        THEN {_fmt_date_sql(f'a.{a_c[7]}', f'a.{a_c[8]}', f'a.{a_c[9]}')}
                    WHEN ca.min_year IS NOT NULL
                        THEN printf('%04d', ca.min_year)
                    ELSE ''
                END AS rel_date
            FROM {_tsv_expr(mbdump_dir / 'artist')} a
            LEFT JOIN credited_pre_artist ca
              ON TRY_CAST(a.{a_c[0]} AS BIGINT) = ca.artist_id
            LEFT JOIN {_tsv_expr(mbdump_dir / 'iso_3166_1')} iso
              ON TRY_CAST(a.{a_c[11]} AS BIGINT) = TRY_CAST(iso.{iso_c[0]} AS BIGINT)
            WHERE (
                (TRY_CAST(a.{a_c[4]} AS INTEGER) >= 1500 AND TRY_CAST(a.{a_c[4]} AS INTEGER) < {cutoff_year})
                OR (TRY_CAST(a.{a_c[7]} AS INTEGER) >= 1500 AND TRY_CAST(a.{a_c[7]} AS INTEGER) < {cutoff_year})
                OR ca.artist_id IS NOT NULL
            )
              AND LENGTH(TRIM(a.{a_c[1]})) >= 32
        """)
        con.execute("DROP TABLE credited_pre_artist")

        # 4. Pre-AI ISRCs mapped to pre_rec
        print("[etl] Materializing pre_isrcs...", flush=True)
        con.execute(f"""
            CREATE TABLE pre_isrc AS
            SELECT
                UPPER(TRIM(i.{isrc_c[2]})) AS isrc,
                rec.mbid AS mbid,
                rec.rel_date AS rel_date,
                rec.name AS title,
                rec.artist_credit AS artist_credit
            FROM {_tsv_expr(mbdump_dir / 'isrc')} i
            JOIN pre_rec rec
              ON TRY_CAST(i.{isrc_c[1]} AS BIGINT) = rec.rec_id
            WHERE LENGTH(TRIM(i.{isrc_c[2]})) = 12
        """)

        if cleanup_mbdump:
            for item in mbdump_dir.iterdir():
                if item.is_file():
                    item.unlink()

        artists_count = con.execute("SELECT COUNT(*) FROM pre_artist").fetchone()[0]
        rg_count = con.execute("SELECT COUNT(*) FROM pre_rg").fetchone()[0]
        rec_count = con.execute("SELECT COUNT(*) FROM pre_rec").fetchone()[0]
        isrc_count = con.execute("SELECT COUNT(*) FROM pre_isrc").fetchone()[0]
        print(
            f"[etl] Counts: artists={artists_count:,}, release_groups={rg_count:,}, "
            f"recordings={rec_count:,}, isrcs={isrc_count:,}",
            flush=True,
        )

        # Stream MBID shards (sorted by 3-char hex prefix, one open gzip file at a time)
        mbid_dir = out_dir / "mbid"
        mbid_dir.mkdir(parents=True, exist_ok=True)
        mbid_cursor = con.execute("""
            SELECT
                SUBSTR(mbid, 1, 3) AS prefix,
                mbid,
                kind,
                rel_date,
                name,
                artist_credit,
                country
            FROM (
                SELECT mbid, 'a' AS kind, rel_date, name, name AS artist_credit, country FROM pre_artist
                UNION ALL
                SELECT mbid, 'g' AS kind, rel_date, name, artist_credit, '' AS country FROM pre_rg
                UNION ALL
                SELECT mbid, 'r' AS kind, rel_date, name, artist_credit, '' AS country FROM pre_rec
            )
            WHERE regexp_matches(SUBSTR(mbid, 1, 3), '^[0-9a-f]{3}$')
            ORDER BY 1, 2
        """)

        mbid_shards = 0
        current_prefix = None
        current_fh = None
        while True:
            batch = mbid_cursor.fetchmany(50_000)
            if not batch:
                break
            for prefix, mbid, kind, rel_date, name, artist_credit, country in batch:
                if prefix != current_prefix:
                    if current_fh is not None:
                        current_fh.close()
                    current_prefix = prefix
                    current_fh = gzip.open(mbid_dir / f"{prefix}.tsv.gz", "wt", encoding="utf-8", compresslevel=6)
                    mbid_shards += 1
                current_fh.write(f"{mbid}\t{kind}\t{rel_date}\t{name}\t{artist_credit}\t{country}\n")
        if current_fh is not None:
            current_fh.close()

        # Stream ISRC shards (sorted by 3-char alnum prefix)
        isrc_dir = out_dir / "isrc"
        isrc_dir.mkdir(parents=True, exist_ok=True)
        isrc_cursor = con.execute("""
            SELECT
                SUBSTR(isrc, 1, 3) AS prefix,
                isrc,
                mbid,
                rel_date,
                title,
                artist_credit
            FROM pre_isrc
            WHERE regexp_matches(SUBSTR(isrc, 1, 3), '^[A-Z0-9]{3}$')
            ORDER BY 1, 2
        """)

        isrc_shards = 0
        current_prefix = None
        current_fh = None
        while True:
            batch = isrc_cursor.fetchmany(50_000)
            if not batch:
                break
            for prefix, isrc, mbid, rel_date, title, artist_credit in batch:
                if prefix != current_prefix:
                    if current_fh is not None:
                        current_fh.close()
                    current_prefix = prefix
                    current_fh = gzip.open(isrc_dir / f"{prefix}.tsv.gz", "wt", encoding="utf-8", compresslevel=6)
                    isrc_shards += 1
                current_fh.write(f"{isrc}\t{mbid}\t{rel_date}\t{title}\t{artist_credit}\n")
        if current_fh is not None:
            current_fh.close()

    finally:
        con.close()
        if db_path.exists():
            db_path.unlink()
        shutil.rmtree(tmp_dir, ignore_errors=True)

    manifest = {
        "version": 1,
        "cutoffDate": f"{cutoff_year}-01-01",
        "dumpVersion": dump_version,
        "generatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "counts": {
            "artists": artists_count,
            "releaseGroups": rg_count,
            "recordings": rec_count,
            "isrcs": isrc_count,
            "totalWorks": artists_count + rg_count + rec_count,
        },
        "shards": {
            "mbid": mbid_shards,
            "isrc": isrc_shards,
        },
        "shardPrefixLen": 3,
        "format": "tsv-gz-v1",
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[etl] Wrote manifest.json ({mbid_shards} mbid shards, {isrc_shards} isrc shards)", flush=True)
    return manifest


def upload_directory_to_r2(out_dir: Path) -> None:
    """Uploads mbid/*.tsv.gz, isrc/*.tsv.gz, and finally manifest.json to Cloudflare R2."""
    import boto3
    from botocore.config import Config

    account_id = os.environ["R2_ACCOUNT_ID"].strip()
    bucket = os.environ["R2_BUCKET"].strip()
    access_key = os.environ["R2_ACCESS_KEY_ID"].strip()
    secret_key = os.environ["R2_SECRET_ACCESS_KEY"].strip()

    s3 = boto3.client(
        "s3",
        endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
        config=Config(max_pool_connections=64, retries={"max_attempts": 5, "mode": "standard"}),
    )

    shard_files: list[tuple[Path, str]] = []
    for sub in ("mbid", "isrc"):
        sub_dir = out_dir / sub
        if sub_dir.is_dir():
            for f in sorted(sub_dir.glob("*.tsv.gz")):
                shard_files.append((f, f"{sub}/{f.name}"))

    total = len(shard_files)
    print(f"[r2] Uploading {total} shards to r2://{bucket}...", flush=True)
    uploaded = 0

    def _put_shard(item: tuple[Path, str]) -> str:
        path, key = item
        s3.upload_file(
            str(path),
            bucket,
            key,
            ExtraArgs={"ContentType": "application/x-gzip"},
        )
        return key

    with ThreadPoolExecutor(max_workers=48) as pool:
        futures = [pool.submit(_put_shard, item) for item in shard_files]
        for fut in as_completed(futures):
            fut.result()
            uploaded += 1
            if uploaded % 500 == 0 or uploaded == total:
                print(f"[r2] Uploaded {uploaded}/{total} shards", flush=True)

    # Atomic activation: upload manifest.json last
    s3.upload_file(
        str(out_dir / "manifest.json"),
        bucket,
        "manifest.json",
        ExtraArgs={"ContentType": "application/json"},
    )
    print("[r2] Uploaded manifest.json — catalog live!", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build pre-AI MusicBrainz R2 sharded index.")
    parser.add_argument("--cutoff-year", type=int, default=2023)
    parser.add_argument("--dump-version", default=None)
    parser.add_argument("--mbdump-dir", type=Path, default=None, help="Use already-extracted mbdump/ directory")
    parser.add_argument("--out-dir", type=Path, default=None)
    parser.add_argument("--memory-limit", default="10GB")
    parser.add_argument("--upload-r2", action="store_true")
    args = parser.parse_args()

    work_tmp = Path(tempfile.mkdtemp(prefix="origin-etl-"))
    try:
        out_dir = args.out_dir or (work_tmp / "shards")
        out_dir.mkdir(parents=True, exist_ok=True)
        dump_version = args.dump_version or fetch_latest_dump_version()

        if args.mbdump_dir:
            mbdump_dir = args.mbdump_dir
        else:
            stage_root = work_tmp / "stage"
            stream_tar_bz2(f"{FULLEXPORT_BASE}/{dump_version}/mbdump-derived.tar.bz2", stage_root, DERIVED_MEMBERS)
            stream_tar_bz2(
                f"{FULLEXPORT_BASE}/{dump_version}/mbdump.tar.bz2",
                stage_root,
                MAIN_MEMBERS,
                trim_track=True,
            )
            mbdump_dir = stage_root / "mbdump"

        build_shards(
            mbdump_dir=mbdump_dir,
            out_dir=out_dir,
            cutoff_year=args.cutoff_year,
            dump_version=dump_version,
            memory_limit=args.memory_limit,
            cleanup_mbdump=(args.mbdump_dir is None),
        )

        # Free extracted TSVs before uploading shards
        if not args.mbdump_dir:
            shutil.rmtree(work_tmp / "stage", ignore_errors=True)

        if args.upload_r2:
            upload_directory_to_r2(out_dir)
    finally:
        if not args.out_dir:
            shutil.rmtree(work_tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
