#!/usr/bin/env bash
set -eo pipefail
out=.cache/places/lab
run_lab() { node --env-file=server/local.env --import tsx "scripts/catalog-lab/$1.mjs" "${@:2}"; }
for v in ref a b c d;do
  test -s "$out/$v-before.json"
  test -s "$out/$v-diff.json"
done
for round in 1 2 3;do
 case $round in
  1) order="ref a b c d";;
  2) order="c d ref a b";;
  3) order="b a d c ref";;
 esac
 for v in $order; do
  run_lab bench "$v" "$round" >"$out/$v-bench-$round.log" 2>&1
 done
done
for v in ref a b c d;do
 run_lab import "$v" >"$out/$v-import.log" 2>&1
done
