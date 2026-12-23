#!/usr/bin/env bash
# From the repository root, against a populated local development catalog.
set -euo pipefail
unset PLUS_LAB
out=.cache/places/lab
mkdir -p "$out"
if test -e "$out/metrics.jsonl"; then echo "Archive the previous lab output first" >&2; exit 1;fi
test "$(df --output=avail -B1 .|tail -1)" -gt 15032385536
run_lab() { node --env-file=server/local.env --import tsx "scripts/catalog-lab/$1.mjs" "${@:2}"; }
docker exec -i globemory-local-db-1 psql -XqAt -v ON_ERROR_STOP=1 -U globemory -d globemory_dev <scripts/catalog-lab/checksum.sql >"$out/globemory_dev.txt"
if test -s "$out/globemory.txt";then cmp "$out/globemory_dev.txt" "$out/globemory.txt";fi
bash scripts/catalog-lab/stage.sh >"$out/stage.log"
for v in ref a b c d;do
 run_lab build "$v" >"$out/$v.log"
 run_lab import "$v" --check >"$out/$v-check.log"
 run_lab quality "$v" >"$out/$v-quality.log"
 run_lab build "$v" --ve >"$out/$v-ve.log"
 run_lab venezuela "$v" --ve >>"$out/$v-ve.log"
done
run_lab live-shape ref >"$out/original.log"
bash scripts/catalog-lab/measure.sh
node scripts/catalog-lab/summary.mjs
