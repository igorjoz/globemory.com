"""One-time December world conversion. Keep old relations until acceptance tests pass."""

import fcntl
import json
import subprocess as sp
import sys
import time
from pathlib import Path

audit = Path(".cache/places/c3-cutover")
cache = audit.parent
if not __debug__ or sys.argv[1:] != ["--production"]:
    raise SystemExit("Requires --production and Python assertions")
locks = [(cache / name).open("a") for name in ("publication.lock", "region.lock")]
for handle in locks:
    fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
backup = Path((audit / "backup.path").read_text().strip())


def api():
    assert (
        sp.check_output(
            ["docker", "exec", "globemory-api-1", "printenv", "CATALOG_C3"]
        ).strip()
        == b"1"
    )
    sp.run(["curl", "-fsS", "http://127.0.0.1:3100/api/health"], check=True)


api()
cmd = [
    "docker",
    "exec",
    "-i",
    "globemory-db-1",
    "psql",
    "-XqAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "globemory",
    "-d",
    "globemory",
]
with sp.Popen(cmd, stdin=sp.PIPE, stdout=sp.PIPE, text=True) as db:

    def execute(query):
        db.stdin.write(query + "\n\\echo STAGE_OK\n")
        db.stdin.flush()
        for line in db.stdout:
            if line.strip() == "STAGE_OK":
                return
        raise RuntimeError("Catalog transaction aborted")

    try:
        execute("""BEGIN;
        SET LOCAL lock_timeout='5s';
        SET LOCAL idle_in_transaction_session_timeout='25min';
        SET LOCAL search_path=public,pg_catalog;
        LOCK public.places,public.place_names,public.place_tokens,public.place_sources,public.place_words,
          catalog_c3.sparse_names,catalog_c3.place_tokens,catalog_c3.osm_sources,catalog_c3.exceptions IN SHARE MODE;""")
        print("Writers locked, reads enabled", flush=True)
        with (audit / "verified.log").open("w") as stream:
            sp.run(
                [
                    sys.executable,
                    "-u",
                    "scripts/verify-ao-live.py",
                    "--remaining",
                    "--tmpfs",
                ],
                stdout=stream,
                check=True,
            )
        result = (audit / "verified.log").read_text().splitlines()
        assert result[-1] == "verified"
        assert (
            dict(line.split() for line in result[2:5])
            == json.loads(Path("docs/world-release.json").read_text())[
                "publicAndC3SHA256"
            ]
        )
        for _ in range(120):
            if (
                backup.exists()
                and Path(str(backup) + ".sha256").exists()
                and Path(str(backup) + ".sha256").read_bytes().endswith(b"\n")
                and (audit / "before.json").stat().st_size
            ):
                break
            time.sleep(3)
        assert backup.stat().st_mode & 0o077 == 0 and backup.stat().st_size > 0
        assert len((audit / "archive-tables").read_text().splitlines()) == 7
        sp.run(["sha256sum", "-c", str(backup) + ".sha256"], check=True)
        before = json.loads((audit / "before.json").read_text())
        assert before["scope"] == before["top1"] == before["located"] == 240
        api()
        execute(
            Path("scripts/c3-cutover.sql").read_text()
            + "\n"
            + Path("scripts/c3-writer.sql").read_text()
        )
        execute("COMMIT;")
        print(
            "Compatibility views and writer committed, previous tables retained",
            flush=True,
        )
    finally:
        db.stdin.close()
