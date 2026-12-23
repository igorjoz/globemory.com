#!/usr/bin/env bash
# Full rehearsal only on a separate local data volume. No incoming network or host ports.
set -euo pipefail
umask 077
target=$(realpath -e -- "${1:?Supply the mounted data directory}")
lab=scripts/catalog-lab/only
test -f "$lab/switch.sql"
fs=$(findmnt -no FSTYPE -T "$target")
source_device=$(findmnt -no SOURCE -T "$target")
if [[ "$fs" != ext4 && "$fs" != xfs && "$fs" != btrfs ]] ||
   [[ $(stat -c %d "$target") == $(stat -c %d /) || "$source_device" == /dev/loop* || "$target" == *,* ]]; then
    echo "A separate persistent data filesystem is required" >&2
    exit 2
fi
available() { df -B1 --output=avail "$target" | tail -1 | tr -d ' '; }
initial=$(available)
if (( initial < 30*1024**3 )); then echo 'Insufficient space for restore, indexes, WAL and archives' >&2; exit 2; fi
out=$(mktemp -d "$target/globemory-XXXXXXXX")
echo "Private rehearsal directory $out"
cluster=
sampler=
cleanup() {
    if [[ -n "$sampler" ]]; then kill "$sampler" 2>/dev/null || true; wait "$sampler" 2>/dev/null || true; fi
    if [[ -n "$cluster" ]]; then docker stop -t 60 "$cluster" >/dev/null; fi
    if [[ -s "$out/usage.tsv" ]]; then
        awk '{if($2>high) high=$2} END {printf "Peak additional bytes %.0f\n",high}' "$out/usage.tsv"
    fi
}
trap cleanup EXIT
phase() { echo "$1" | tee "$out/phase"; }
phase backup
(
    while true; do
        used=$((initial-$(available)))
        printf '%s\t%s\t%s\n' "$(date -u +%FT%TZ)" "$used" "$(cat "$out/phase")"
        sleep 1
    done
) > "$out/usage.tsv" &
sampler=$!
dump() {
    local id=$1 db=$2 label=$3
    docker exec -e PGOPTIONS='-c default_transaction_read_only=on' "$id" pg_dump -U globemory -Fc "$db" > "$out/$label.partial"
    docker exec -i "$id" pg_restore -l < "$out/$label.partial" >/dev/null
    mv "$out/$label.partial" "$out/$label.dump"
    (cd "$out"; sha256sum "$label.dump" > "$label.sha256"; sha256sum -c "$label.sha256")
}
dump globemory-db-1 globemory before
mkdir "$out/data"
image=$(docker inspect -f '{{.Image}}' globemory-api-1)
cluster=$(docker run --rm -d --network none --log-driver none --memory 3g --memory-swap 3g \
   --mount "type=bind,source=$out/data,target=/var/lib/postgresql/data" \
   -e POSTGRES_USER=globemory -e POSTGRES_DB=postgres -e POSTGRES_HOST_AUTH_METHOD=trust \
   postgres:17-alpine -c listen_addresses=127.0.0.1 -c max_parallel_workers_per_gather=0)
[[ "$cluster" =~ ^[0-9a-f]{64}$ ]]
for _ in {1..90};do
    if docker exec "$cluster" pg_isready -U globemory -d postgres -h 127.0.0.1 >/dev/null;then break;fi
    sleep 1
done
admin() { docker exec -i "$cluster" psql -XqAt -v ON_ERROR_STOP=1 -U globemory -d postgres "$@"; }
query() { docker exec -i "$cluster" psql -XqAt -v ON_ERROR_STOP=1 -U globemory -d c3_rehearsal "$@"; }
admin -c 'CREATE ROLE journal_api LOGIN'
restore() {
    phase "restore-$1"
    (cd "$out"; sha256sum -c "$1.sha256")
    admin -c 'DROP DATABASE IF EXISTS c3_rehearsal'
    admin -c 'CREATE DATABASE c3_rehearsal'
    docker exec -i "$cluster" pg_restore -U globemory -d c3_rehearsal --exit-on-error < "$out/$1.dump"
    query -c 'ANALYZE'
}
verify() {
    local label=$1 t cols
    phase "verify-$label"
    [[ $(query -c 'SELECT count(*) FROM places') == 9768961 ]]
    [[ $(query -c 'SELECT count(*) FROM trip_stops t WHERE t.place_id IS NOT NULL AND NOT EXISTS(SELECT FROM places p WHERE p.id=t.place_id)') == 0 ]]
    query -c 'SELECT pg_database_size(current_database())' >"$out/$label.bytes"
    for t in places place_names place_sources place_tokens place_words;do
        cols='*'
        if [[ "$t" == place_sources ]];then cols='source,place_id';fi
        query -c "COPY (SELECT $cols FROM public.$t) TO STDOUT" |
          LC_ALL=C sort --parallel=1 -S 160M --compress-program=zstd -T "$out" |
          sha256sum | awk -v t="$t" '{print t,$1}' >>"$out/$label.hashes"
    done
    if [[ "$label" != before ]];then cmp "$out/before.hashes" "$out/$label.hashes";fi
}
measure() {
    local mode
    for mode in first bench;do
        phase "$1-$mode"
        docker run --rm -i --network "container:$cluster" --read-only --memory 384m --log-driver none \
          -e CATALOG_C3=1 -e DATABASE_URL=postgres://journal_api@127.0.0.1:5432/c3_rehearsal \
          "$image" node --input-type=module - "$mode" < scripts/catalog-lab/global.mjs > "$out/$1-$mode.jsonl"
    done
}
restore before
verify before
measure before
phase switch
{ sed '/^COMMIT;$/d' "$lab/switch.sql"; cat scripts/c3-writer.sql; echo 'COMMIT;'; } | query
verify compact
measure compact
phase compact-dump
dump "$cluster" c3_rehearsal compact
restore compact
verify restored
phase largest-region
country=$(query -c 'SELECT country_code FROM places GROUP BY country_code ORDER BY count(*) DESC LIMIT 1')
[[ "$country" =~ ^[A-Z]{3}$ ]]
echo "$country" > "$out/region"
query -v country="$country" < "$lab/write.sql"
query -v country="$country" < scripts/publish-region.sql
verify refreshed
phase region-rollback
query -v country="$country" -v rollback=1 < scripts/publish-region.sql
verify reversed
phase legacy-recovery
query < "$lab/recover.sql"
verify recovered
phase complete
