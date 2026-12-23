#!/usr/bin/env bash
set -eo pipefail
stage() {
  gzip -dc "$1" | sed "1s/$2/$3/g" | docker exec -i globemory-local-db-1 psql -X -U globemory -d globemory_dev -v ON_ERROR_STOP=1
}
stage .cache/places/regions/SK/catalog.sql.gz regional_catalog lab_sk
stage .cache/places/VE/catalog.sql.gz incoming_catalog lab_ve
