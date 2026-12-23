#!/usr/bin/env bash
set -euo pipefail
cache=.cache/places
export OPENBLAS_NUM_THREADS=1 OSMIUM_POOL_THREADS=2
export PATH="$PWD/$cache/osmium/usr/bin:$PATH"
export LD_LIBRARY_PATH="$PWD/$cache/osmium/usr/lib/x86_64-linux-gnu"
exec 8>"$cache/queue.lock"
flock -n 8
mkdir -p "$cache/before-borders"
failed=0
for iso in $(python3 -c 'import json; d=json.load(open("scripts/europe.json"));print(*dict.fromkeys(["VA","SM","JE","GG","AX",*d]))');do
 key=$(python3 -c 'import json,sys;print(json.load(open("scripts/europe.json"))[sys.argv[1]])' "$iso")
 out="$cache/regions/$iso"
 log="$cache/$iso-borders.log"
 if test -s "$out/manifest.json" && grep -q 'borders.json' "$out/manifest.json" && "$cache/env/bin/python" scripts/verify-region.py "$iso" >/dev/null && gzip -t "$out/catalog.sql.gz";then continue;fi
 test "$(df --output=avail -B1 .|tail -1)" -gt 13958643712
 if ! test -d "$cache/before-borders/$iso";then
  mkdir "$cache/before-borders/$iso.tmp"
  cp "$out"/{manifest.json,identity.sqlite,review.csv,catalog.sql.gz,work.sqlite} "$cache/before-borders/$iso.tmp/"
  mv "$cache/before-borders/$iso.tmp" "$cache/before-borders/$iso"
 fi
 echo "$(date -u +%FT%TZ) $iso start"
 if nice -n 15 "$cache/env/bin/python" -u scripts/places.py --region "$key" "$iso" --detailed-borders >"$log" 2>&1 && "$cache/env/bin/python" scripts/verify-region.py "$iso" >>"$log" 2>&1 && gzip -t "$out/catalog.sql.gz";then
   echo "$(date -u +%FT%TZ) $iso ready"
 else
   tail -3 "$log"
   failed=1;echo "$iso failed"
 fi
done
exit "$failed"
