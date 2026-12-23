#!/usr/bin/env bash
set -eo pipefail
export PLUS_LAB=1
out=.cache/places/plus
run_lab() { node --env-file=server/local.env --import tsx "scripts/catalog-lab/$1.mjs" fast "${@:2}"; }
run_lab build >"$out/fast-build.log" 2>&1
run_lab controls >"$out/fast-control.log" 2>&1
run_lab import --check >"$out/fast-check.log" 2>&1
run_lab build --ve >"$out/fast-ve.log" 2>&1
run_lab venezuela --ve >>"$out/fast-ve.log" 2>&1
run_lab plus-quality >"$out/fast-quality.log" 2>&1
test -s "$out/direct-verified.json"
for round in 1 2 3;do
 run_lab bench "$round" >"$out/fast-bench-$round.log" 2>&1
done
run_lab import >"$out/fast-import.log" 2>&1
