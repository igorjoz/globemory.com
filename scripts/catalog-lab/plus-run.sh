#!/usr/bin/env bash
# Requires the original experiment's saved measurements on the same local dataset.
set -euo pipefail
export PLUS_LAB=1
out=.cache/places/plus
prev=.cache/places/lab
mkdir -p "$out"
test ! -e "$out/metrics.jsonl"
test "$(df --output=avail -B1 .|tail -1)" -gt 12884901888
run_lab() { node --env-file=server/local.env --import tsx "scripts/catalog-lab/$1.mjs" "${@:2}"; }
docker exec -i globemory-local-db-1 psql -XqAt -v ON_ERROR_STOP=1 -U globemory -d globemory_dev <scripts/catalog-lab/checksum.sql >"$out/local.txt"
cmp "$out/local.txt" "$prev/globemory_dev.txt"
cp "$prev/ve.json" "$out/"
bash scripts/catalog-lab/stage.sh >"$out/stage.log"
for v in plus direct;do
 run_lab build "$v" >"$out/$v-build.log"
 run_lab import "$v" --check >"$out/$v-check.log"
 run_lab build "$v" --ve >"$out/$v-ve.log"
 run_lab venezuela "$v" --ve >>"$out/$v-ve.log"
 run_lab plus-quality "$v" >"$out/$v-quality.log"
done
for v in live plus direct;do run_lab controls "$v" >"$out/$v-control.log";done
run_lab controls direct --reindex >"$out/direct-rebuilt.log"
bash scripts/catalog-lab/plus-measure.sh
bash scripts/catalog-lab/fast.sh
for v in live plus direct fast;do run_lab post-check "$v" >"$out/$v-post.log";done
node scripts/catalog-lab/plus-summary.mjs
