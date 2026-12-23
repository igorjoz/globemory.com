"""Read-only comparison of all public and compact mappings, with bounded sort memory."""

import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

world = "--remaining" in sys.argv
ram = "--tmpfs" in sys.argv
views = "--views" in sys.argv
if (
    not __debug__
    or (views and not world)
    or set(sys.argv[1:]) - {"--remaining", "--tmpfs", "--views"}
):
    raise SystemExit("Use Python assertions and [--remaining [--views]] [--tmpfs]")
if (
    ram
    and subprocess.check_output(
        ["findmnt", "-n", "-o", "FSTYPE", "-T", "/tmp"], text=True
    ).strip()
    != "tmpfs"
):
    raise RuntimeError("Expected a separate tmpfs for sorting")
audit = Path(".cache/places/world-audit" if world else ".cache/places/ao-audit")
db = [
    "docker",
    "exec",
    "-e",
    "PGOPTIONS=-c default_transaction_read_only=on -c max_parallel_workers_per_gather=0",
    "globemory-db-1",
    "psql",
    "-XqAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "globemory",
    "-d",
    "globemory",
    "-c",
]


def sql(s):
    return subprocess.check_output(db + [s], text=True).strip()


def digest(s):
    scratch = Path("/tmp") if ram else audit
    if shutil.disk_usage(scratch).free < (2 if ram else 9 if world else 10) * 2**30:
        raise RuntimeError("Low disk space")
    with (
        subprocess.Popen(
            db + ["COPY (" + s + ") TO STDOUT"], stdout=subprocess.PIPE
        ) as export,
        subprocess.Popen(
            [
                "sort",
                "--parallel=1",
                "--compress-program=zstd",
                "-T",
                str(scratch),
                "-S",
                "160M",
            ],
            env={**os.environ, "LC_ALL": "C"},
            stdin=export.stdout,
            stdout=subprocess.PIPE,
        ) as ordered,
    ):
        export.stdout.close()
        result = hashlib.file_digest(ordered.stdout, "sha256").hexdigest()
        if ordered.wait() or export.wait():
            raise RuntimeError(s)
    return result


journal = list(map(json.loads, (audit / "published.jsonl").read_text().splitlines()))
assert len(journal) == len({r["iso"] for r in journal}) == (58 if world else 72)
expected = (9096520 + 7496 - 1695 if world else 5432946 + 101) + sum(
    r["places"] - r["old"] for r in journal
)
if world:
    assert expected == 9768961
actual = int(sql("select count(*) from places"))
assert expected == actual, (expected, actual)
print("places", actual, flush=True)
assert (
    sql(
        "select count(*) from trip_stops t where place_id is not null and not exists(select from places p where p.id=t.place_id)"
    )
    == "0"
)
print("orphan_stops", 0, flush=True)
for table, fields, compact in [
    ("place_sources", "source,place_id", "source,place_id"),
    ("place_names", "term,place_id,aliases", "term,place_id,aliases"),
    ("place_tokens", "token,place_id", "token,unnest(ids)"),
]:
    a = digest("select " + fields + " from public." + table)
    if views:
        # After cutover compare each entire view to the frozen original.
        # Reading the compact tables again would compare them to themselves.
        assert (
            sql(f"select relkind from pg_class where oid='public.{table}'::regclass")
            == "v"
        )
        b = json.loads(Path("docs/world-release.json").read_text())[
            "publicAndC3SHA256"
        ][table]
    else:
        b = digest("select " + compact + " from catalog_c3." + table)
    assert a == b, (table, a, b)
    print(table, a, flush=True)
print("verified", flush=True)
