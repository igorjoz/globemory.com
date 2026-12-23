"""Adapt legacy LIKE clauses before COPY. Pipe a verified SQL package through this filter."""

import shutil
import sys


def stage(src, dst):
    for line in src:
        if line.startswith(b"COPY "):
            dst.write(line)
            shutil.copyfileobj(src, dst)
            return
        for table in (b"place_names", b"place_sources", b"place_tokens"):
            if (
                line.strip()
                == b"CREATE TABLE "
                + table
                + b" (LIKE public."
                + table
                + b" INCLUDING ALL);"
            ):
                # LIKE on a compatibility view omits constraints and indexes.
                stmt = line.strip()
                line = (
                    b"DO $$ BEGIN IF (SELECT relkind FROM pg_class WHERE oid='public.place_tokens'::regclass)='v' THEN "
                    + stmt.replace(b"LIKE public.", b"LIKE templates.")
                    + b" ELSE "
                    + stmt
                    + b" END IF; END $$;\n"
                )
        dst.write(line)
    raise ValueError("Missing COPY in catalog package")


if __name__ == "__main__":
    stage(sys.stdin.buffer, sys.stdout.buffer)
