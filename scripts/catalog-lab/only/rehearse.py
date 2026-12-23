"""Rehearse the switch on a disposable, offline PG17 in RAM. Run from repo root."""

import gzip
import hashlib
import json
import subprocess as sp
import sys
import time
from pathlib import Path

if not __debug__:
    raise SystemExit("Assertions required")
lab = Path(__file__).parent
manifest = json.loads(Path("docs/remaining-postgresql.json").read_text())
for batch in ("americas", "asia-oceania"):
    manifest.update(json.loads(Path(f"docs/{batch}-postgresql.json").read_text()))
ref, trial = "c3_reference", "c3_rehearsal"
tables = ("places", "place_names", "place_tokens", "place_sources", "place_words")
docker = ["docker", "exec", "-i"]
prod = docker + [
    "-e",
    "PGOPTIONS=-c default_transaction_read_only=on",
    "globemory-db-1",
]
psql = ["psql", "-XqAt", "-v", "ON_ERROR_STOP=1"]


def run(args, data=b"", fail=None):
    if isinstance(data, str):
        data = data.encode()
    result = sp.run(args, input=data, capture_output=True, check=False)
    if fail:
        assert result.returncode and fail.encode() in result.stderr, result.stderr[
            -900:
        ]
    elif result.returncode:
        raise RuntimeError(result.stderr[-1400:])
    return result.stdout


def sql(db, body, fail=None):
    return (
        run(docker + [container] + psql + ["-U", "postgres", "-d", db], body, fail)
        .decode()
        .strip()
    )


def package(iso):
    data = (Path(".cache/places/regions") / iso / "catalog.sql.gz").read_bytes()
    assert hashlib.sha256(data).hexdigest() == manifest[iso]["sha256"]
    body = run(
        [sys.executable, "scripts/stage-catalog.py"], gzip.decompress(data)
    ).decode()
    return body.replace("supplement_catalog", "rm_" + iso.lower(), 2)


def publish(iso=None, rollback=False):
    # Execute the same psql file for both modes.
    path = (
        "scripts/publish-region.sql" if iso else "scripts/publish-world-supplements.sql"
    )
    body = Path(path).read_text()
    return (
        (("\\set country " + manifest[iso]["code"] + "\n") if iso else "")
        + ("\\set rollback 1\n" if rollback else "")
        + body
    )


def baseline():
    sql("postgres", "CREATE ROLE journal_api LOGIN; CREATE DATABASE c3_reference;")
    schema = run(
        prod
        + ["pg_dump", "-U", "globemory", "-d", "globemory", "-s", "-O", "-x"]
        + [s for t in tables for s in ("-t", "public." + t)]
    )
    sql(
        ref,
        "CREATE EXTENSION pg_trgm; CREATE TABLE countries(code text PRIMARY KEY); CREATE TABLE trip_stops(place_id integer);",
    )
    sql(ref, schema)
    sql(ref, "DROP INDEX public.c3_shortlist, public.word_similarity;")
    sql(
        ref,
        "INSERT INTO countries VALUES ('NGA'),('ATA'),('HMD'),('SHN'),('GBR'),('NOR'),('FRA'),('NLD'),('USA'),('KAS'),('ATC');",
    )
    for iso in ("NG", "AQ"):
        sql(ref, package(iso))
        sql(ref, publish(iso))
    # No account data. Only the four catalog tables saved before the territorial merge.
    for schema in ("world_supplements", "american_supplements"):
        for t in tables[:4]:
            data = run(
                prod + psql + ["-U", "globemory", "-d", "globemory"],
                f"COPY {schema}.{t} TO STDOUT;",
            )
            sql(ref, ("COPY public." + t + " FROM STDIN;\n").encode() + data + b"\\.\n")
    sql(
        ref,
        """INSERT INTO place_words SELECT DISTINCT token FROM place_tokens WHERE length(token)>=4 ON CONFLICT DO NOTHING;
    INSERT INTO trip_stops SELECT min(id) FROM places WHERE country_code='NGA';
    GRANT SELECT ON places,place_words,place_names,place_tokens,place_sources TO journal_api;""",
    )
    sql(
        ref,
        "CREATE INDEX word_similarity ON place_words USING gist(word gist_trgm_ops);",
    )
    sql(ref, Path("scripts/install-c3.sql").read_text())
    sql("postgres", "CREATE DATABASE c3_rehearsal TEMPLATE c3_reference;")


def fingerprint(db):
    result = {}
    for t in (
        *tables,
        "trip_stops",
        "catalog_c3.place_tokens",
        "catalog_c3.exceptions",
    ):
        data = run(
            docker + [container] + psql + ["-U", "postgres", "-d", db],
            f"COPY (SELECT * FROM {t} ORDER BY 1"
            + (",2" if t not in ("place_words", "trip_stops") else "")
            + ") TO STDOUT;",
        )
        result[t] = (data.count(b"\n"), hashlib.sha256(data).hexdigest())
    assert (
        sql(
            db,
            "SELECT count(*) FROM trip_stops s LEFT JOIN places p ON s.place_id=p.id WHERE p.id IS NULL;",
        )
        == "0"
    )
    return result


def check(label, expected=None):
    a, b = fingerprint(ref), fingerprint(trial)
    assert a == b, [k for k in a if a[k] != b[k]]
    if expected:
        assert a == expected, [k for k in a if a[k] != expected[k]]
    print(
        label,
        {k: v[0] for k, v in a.items()},
        sql(trial, "SELECT pg_database_size(current_database())"),
        flush=True,
    )
    return a


def dump():
    return run(docker + [container, "pg_dump", "-U", "postgres", "-Fc", trial])


def restore(data):
    sql("postgres", "DROP DATABASE c3_rehearsal; CREATE DATABASE c3_rehearsal;")
    run(
        docker
        + [container, "pg_restore", "-U", "postgres", "--exit-on-error", "-d", trial],
        data,
    )


def search():
    image = (
        run(["docker", "inspect", "-f", "{{.Image}}", "globemory-api-1"])
        .decode()
        .strip()
    )
    print(
        "API",
        run(
            [
                "docker",
                "run",
                "--rm",
                "-i",
                "--read-only",
                "--network",
                "container:" + container,
                "--memory=256m",
                "--log-driver=none",
                image,
                "node",
                "--input-type=module",
                "-",
            ],
            (lab / "search.mjs").read_bytes(),
        )
        .decode()
        .strip(),
    )


def rejection_tests(full):
    # A linked place must block a reversal. The rollback schema must remain usable.
    sql(
        trial,
        "INSERT INTO trip_stops SELECT min(id) FROM places WHERE country_code='HMD';",
    )
    sql(trial, publish("HM", rollback=True), "Would orphan a trip stop")
    sql(
        trial,
        "DELETE FROM trip_stops WHERE place_id IN (SELECT id FROM places WHERE country_code='HMD');",
    )
    assert fingerprint(trial) == full
    print("linked rollback rejected, state unchanged")


def refresh_tests(expected):
    # Replace an existing country with a changed label and a shared token having >2 blocks.
    for db in (ref, trial):
        sql(db, "ALTER SCHEMA previous_hmd RENAME TO first_hmd;")
        sql(db, package("HM"))
        sql(
            db,
            """UPDATE regional_catalog.places SET name='Updated lab name' WHERE id=(SELECT min(id) FROM regional_catalog.places);
            INSERT INTO regional_catalog.place_tokens
             SELECT token, (SELECT min(id) FROM regional_catalog.places)
             FROM catalog_c3.place_tokens WHERE block>=2 AND token NOT IN (SELECT token FROM regional_catalog.place_tokens WHERE place_id=(SELECT min(id) FROM regional_catalog.places))
             ORDER BY token LIMIT 1;
             INSERT INTO regional_catalog.place_names SELECT 'fixturealias',min(id),'[]' FROM regional_catalog.places;
             INSERT INTO regional_catalog.place_tokens SELECT 'fixturealias',min(id) FROM regional_catalog.places;
             INSERT INTO regional_catalog.place_words VALUES ('fixturealias');""",
        )
        assert (
            int(
                sql(
                    db,
                    "SELECT count(*) FROM regional_catalog.place_tokens JOIN catalog_c3.place_tokens USING(token) WHERE block>=2;",
                )
            )
            > 0
        )
        if db == trial:
            bad = publish("HM")
            # Inject a failure after writing the compact tables, before cleanup and commit.
            assert bad.count("DROP VIEW removed,incoming") == 1
            sql(
                db,
                bad.replace(
                    "DROP VIEW removed,incoming",
                    "SELECT 1/0; DROP VIEW removed,incoming",
                ),
                "division by zero",
            )
            assert fingerprint(db) == expected
            print("interrupted import rolled back")
        sql(db, publish("HM"))
    changed = check("refresh")
    assert changed["place_names"] != expected["place_names"]
    for db in (ref, trial):
        sql(db, publish("HM", rollback=True))
    check("rollback refresh", expected)


def global_tests(expected):
    release = Path("scripts/publish-places.sql").read_text()
    rollback = Path("scripts/rollback-places.sql").read_text()
    sql(trial, (lab / "global-fixture.sql").read_text())
    sql(
        trial,
        "UPDATE incoming_catalog.place_sources SET place_id=3173435 WHERE source='gn:3647119';",
    )
    sql(trial, release, "Incomplete global catalog")
    assert fingerprint(trial) == expected
    sql(
        trial,
        "UPDATE incoming_catalog.place_sources SET place_id=3647119 WHERE source='gn:3647119';",
    )
    sql(trial, release)
    assert sql(trial, "SELECT count(*) FROM places;") == str(
        expected["places"][0] + 100003
    )
    assert (
        sql(
            trial,
            "SET ROLE journal_api; SELECT count(*) FROM catalog_c3.place_names WHERE term='milan' AND place_id=3173435;",
        )
        == "1"
    )
    assert (
        sql(trial, "SELECT pg_relation_filenode('word_similarity') IS NOT NULL") == "t"
    )
    sql(trial, "INSERT INTO trip_stops VALUES (3173435);")
    sql(trial, rollback, "Would orphan a trip stop")
    sql(trial, "DELETE FROM trip_stops WHERE place_id=3173435;")
    sql(trial, rollback)
    check("global rollback", expected)


def other_tests(start):
    for group, areas, prefix, script in [
        ("Pacific", ["UM", "XA", "XS"], "ao_", "publish-ao-extras"),
        ("Americas", ["GF", "MQ", "GP", "BQ"], "supp_am_", "publish-supplements"),
    ]:
        body = Path("scripts/" + script + ".sql").read_text()
        for db in (ref, trial):
            for area in areas:
                sql(
                    db,
                    package(area).replace(
                        "rm_" + area.lower(), prefix + area.lower(), 2
                    ),
                )
            sql(db, body)
        check(group)
        for db in (ref, trial):
            sql(db, "\\set rollback 1\n" + body)
        check("rollback " + group, start)


def bench():
    image = (
        run(["docker", "inspect", "-f", "{{.Image}}", "globemory-api-1"])
        .decode()
        .strip()
    )
    for db in (ref, trial):
        result = run(
            [
                "docker",
                "run",
                "--rm",
                "-i",
                "--read-only",
                "--network",
                "container:" + container,
                "--memory=256m",
                "--log-driver=none",
                "-e",
                "CATALOG_C3=1",
                "-e",
                "DATABASE_URL=postgres://journal_api@127.0.0.1:5432/" + db,
                image,
                "node",
                "--input-type=module",
                "-",
                "bench",
            ],
            Path("scripts/catalog-lab/global.mjs").read_bytes(),
        )
        for row in result.decode().splitlines():
            print("bench", db, row)


def exercise():
    baseline()
    start = check("baseline")
    original = dump()
    sql(
        trial,
        (lab / "switch.sql")
        .read_text()
        .replace("COMMIT;", Path("scripts/c3-writer.sql").read_text() + "COMMIT;"),
    )
    assert (
        sql(
            trial,
            "SELECT count(*) FROM pg_views WHERE schemaname='public' AND viewname IN ('place_names','place_tokens','place_sources');",
        )
        == "3"
    )
    check("views", start)
    other_tests(start)
    for db in (ref, trial):
        for iso in ("GI", "BV", "SJ", "RE", "YT"):
            sql(db, package(iso))
        sql(db, publish())
    merged = check("supplements")
    assert merged["catalog_c3.exceptions"][0] == 145
    for db in (ref, trial):
        sql(db, package("HM"))
        sql(db, publish("HM"))
    full = check("HM")
    search()
    bench()
    rejection_tests(full)
    archive = dump()
    sql(trial, "\\set country NGA\n" + (lab / "write.sql").read_text())
    sql(trial, publish("NG"))
    check("largest refresh", full)
    sql(trial, publish("NG", rollback=True))
    check("largest reversal", full)
    global_tests(full)
    restore(archive)
    check("restored", full)
    search()
    for db in (ref, trial):
        sql(db, publish("HM", rollback=True))
    check("rollback HM", merged)
    for db in (ref, trial):
        sql(db, publish(rollback=True))
    check("rollback supplements", start)
    restore(archive)
    sql(ref, "ALTER SCHEMA world_supplements_undone RENAME TO first_undo;")
    sql(ref, publish())
    sql(ref, package("HM"))
    sql(ref, publish("HM"))
    check("reimport", full)
    refresh_tests(full)
    sql(trial, (lab / "recover.sql").read_text())
    assert fingerprint(trial) == full
    assert (
        sql(
            trial,
            "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND tablename IN ('place_names','place_tokens','place_sources');",
        )
        == "6"
    )
    print("legacy recovery OK")
    # Prove a recovered installation accepts the unmodified dual-write publisher.
    sql(trial, package("HM"))
    sql(trial, publish("HM"))
    check("legacy publisher", full)
    sql(trial, publish("HM", rollback=True))
    check("legacy rollback", full)
    search()
    restore(original)
    assert fingerprint(trial) == start
    print("original dump OK")


if __name__ == "__main__":
    available = int(
        Path("/proc/meminfo").read_text().split("MemAvailable:")[1].split()[0]
    )
    if available < 3 * 1024**2:
        raise SystemExit("Insufficient RAM")
    container = (
        run(
            [
                "docker",
                "run",
                "-d",
                "--rm",
                "--network",
                "none",
                "--memory=1750m",
                "--memory-swap=1750m",
                "--tmpfs",
                "/var/lib/postgresql/data:rw,size=1400m",
                "--log-driver=none",
                "-e",
                "POSTGRES_HOST_AUTH_METHOD=trust",
                "postgres:17-alpine",
                "-c",
                "shared_buffers=32MB",
                "-c",
                "max_wal_size=128MB",
                "-c",
                "min_wal_size=32MB",
                "-c",
                "jit=off",
            ]
        )
        .decode()
        .strip()
    )
    try:
        for i in range(60):
            if (
                sp.run(
                    docker
                    + [container, "pg_isready", "-U", "postgres", "-h", "127.0.0.1"],
                    capture_output=True,
                    check=False,
                ).returncode
                == 0
            ):
                break
            time.sleep(1)
        with sp.Popen(
            docker
            + [
                container,
                "sh",
                "-c",
                "while true; do df -k /var/lib/postgresql/data | tail -1 | awk '{print $3}'; sleep 0.5; done",
            ],
            stdout=sp.PIPE,
        ) as meter:
            try:
                exercise()
            finally:
                meter.terminate()
                samples = [
                    int(n)
                    for n in meter.communicate(timeout=10)[0].splitlines()
                    if n.isdigit()
                ]
                print(
                    "cluster peak KiB", max(samples, default=0), "samples", len(samples)
                )
    finally:
        sp.run(["docker", "stop", "-t", "5", container], check=True)
