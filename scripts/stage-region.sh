#!/usr/bin/env bash
# Stage a verified artifact on the local dev database only.
set -euo pipefail
iso=$1
case "$iso" in
  CH) country=CHE;;
  DE) country=DEU;;
  GB) country=GBR;;
  US) country=USA;;
  *) exit 2;;
esac
out=.cache/places/regions/$iso
dev_db() {
  docker exec -i globemory-local-db-1 psql -X -v ON_ERROR_STOP=1 -U globemory -d globemory_dev -v country="$country" "$@"
}
test "$(df --output=avail -B1 .|tail -1)" -gt 17179869184
.cache/places/env/bin/python scripts/verify-region.py "$iso"
test "$(dev_db -qAtc "select to_regnamespace('regional_catalog') is null")" = t
gzip -t "$out/catalog.sql.gz"
gzip -dc "$out/catalog.sql.gz" | python3 scripts/stage-catalog.py | dev_db
dev_db < scripts/retain-regional-places.sql
dev_db -c "select country_code, count(*), count(*) filter(where id<0) as osm from regional_catalog.places group by 1"
node_modules/.bin/tsx --env-file=server/local.env scripts/check-region.ts "$country" --stage
