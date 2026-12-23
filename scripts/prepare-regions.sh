#!/usr/bin/env bash
# Build the four approved regional artifacts without modifying any live database.
set -euo pipefail
export OPENBLAS_NUM_THREADS=1 OSMIUM_POOL_THREADS=2
cache=.cache/places
mkdir -p "$cache/regions"
if [[ -x "$cache/osmium/usr/bin/osmium" ]]; then
  export PATH="$PWD/$cache/osmium/usr/bin:$PATH"
  export LD_LIBRARY_PATH="$PWD/$cache/osmium/usr/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-/usr/lib}"
fi
command -v osmium >/dev/null
exec 8>"$cache/queue.lock"
flock -n 8
prepare_country() {
  local region=$1 iso=$2 out="$cache/regions/$2"
  local attempt
  for attempt in 1 2 3 4; do
    echo "$(date -u +%FT%TZ) $region attempt $attempt"
    if nice -n 15 "$cache/env/bin/python" -u scripts/places.py --region "$region" "$iso" >>"$cache/$iso-build.log" 2>&1; then
      gzip -t "$out/catalog.sql.gz" || return 1
      echo "$(date -u +%FT%TZ) $iso ready"
      return 0
    fi
    tail -4 "$cache/$iso-build.log"
    if (( attempt < 4 )); then sleep "$((attempt * 60))"; fi
  done
  return 1
}
failed=0
for country in "${@:-}"; do
  case "$country" in
    CH) key=switzerland;;
    DE) key=germany;;
    GB) key=united-kingdom;;
    US) key=us;;
    *) echo "Use ISO2 codes CH DE GB US" >&2; exit 2;;
  esac
  flock "$cache/region.lock" true
  if ! prepare_country "$key" "$country"; then
    echo "$(date -u +%FT%TZ) $country failed"
    failed=1
  fi
done
exit "$failed"
