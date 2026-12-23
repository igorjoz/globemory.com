# C+3 write and recovery rehearsals

Run from the repository root on the Globemory host. The scripts need the regional artifacts, reference API image, local PostgreSQL 17 image and saved pre-merge catalog rows. Use a quiet import window. The streaming comparison is specific to the December world journal and requires a separate tmpfs at /tmp.

```sh
python3 scripts/verify-ao-live.py --remaining --tmpfs
python3 -u scripts/catalog-lab/only/rehearse.py
```

The first command runs read-only queries against production and compares sorted COPY streams with multiplicity. The second reads only catalog DDL and saved American and world supplement tables. It starts an isolated PostgreSQL container without external networking or host ports. Its data directory is a 1400 MiB tmpfs. The API test joins this isolated network namespace. The runner stops the disposable container on exit and keeps dumps in process memory.

Both databases use the same publisher files. The trial uses scripts/c3-writer.sql, three compatibility views and empty indexed templates for incoming files. LIKE on a compatibility view omits keys. The trip table contains synthetic place references only. The API test compares compact and fallback responses across databases using the restricted journal_api role. For the global switch only, global-fixture.sql adds synthetic rows to exercise the coverage checks. The peak covers the whole temporary PostgreSQL cluster including both databases, temporary work files, WAL and rollback schemas. It excludes in-memory custom archives. Benchmark queries may be empty when the sample lacks a location.

## Full data volume

Use a private, persistent data volume with room for both archives, one restored cluster, WAL, sort files and a region-sized rollback snapshot. Plan for 40 GiB free. The runner rejects the root filesystem, tmpfs, loop devices and volumes below 30 GiB. Never share this directory. The complete database includes private accounts and journeys.

```sh
bash scripts/catalog-lab/only/full.sh /mnt/globemory-lab
```

The runner writes into a new mode-0700 directory and samples volume usage once per second. It makes a complete logical database dump, records SHA-256, restores it to a private, network-isolated PostgreSQL instance and compares the five catalog relations before and after the migration. It measures first and warmed requests, restores a second archive, refreshes the largest country from the clone, reverses that refresh and rebuilds the legacy tables. Only the clone named c3_rehearsal is eligible for the switch. No live tables are altered. The backup covers the PostgreSQL database only. It excludes external photo files, secrets and cluster-level roles. The trial creates the required roles locally.

Inspect the phase file, usage.tsv, hashes, byte counts and JSONL benchmarks before considering deployment. A completed run ends with phase complete. Peak usage is incremental filesystem use, including both dumps and other concurrent activity on the volume. The archive files and private PGDATA directory remain there after the container stops. No production switch or automatic cleanup of these files is performed.
