#!/usr/bin/env bash
set -eo pipefail
export PLUS_LAB=1
out=.cache/places/plus
run_lab() { node --env-file=server/local.env --import tsx "scripts/catalog-lab/$1.mjs" "${@:2}"; }
for v in plus direct;do
  test -s "$out/$v-before.json"
  test -s "$out/$v-diff.json"
  grep -q 'VE OK' "$out/$v-ve.log"
done
test ! -e "$out/bench.jsonl"
for round in 1 2 3;do
 case $round in
  1) order="live plus direct";;
  2) order="direct live plus";;
  3) order="plus direct live";;
 esac
 for v in $order; do
  run_lab bench "$v" "$round" >"$out/$v-bench-$round.log" 2>&1
 done
done
for v in plus direct;do
 run_lab import "$v" >"$out/$v-import.log" 2>&1
done
