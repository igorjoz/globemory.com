#!/usr/bin/env bash
set -euo pipefail
cache=.cache/places
export OPENBLAS_NUM_THREADS=1 OSMIUM_POOL_THREADS=2
if [[ -x "$cache/osmium/usr/bin/osmium" ]]; then
 export PATH="$PWD/$cache/osmium/usr/bin:$PATH"
 export LD_LIBRARY_PATH="$PWD/$cache/osmium/usr/lib/x86_64-linux-gnu"
fi
command -v osmium >/dev/null
exec 8>"$cache/queue.lock"
flock -n 8
failed=0
for iso in $(python3 -c 'import json;print(*json.load(open("scripts/europe.json")))'); do
 key=$(python3 -c 'import json,sys;print(json.load(open("scripts/europe.json"))[sys.argv[1]])' "$iso")
 out="$cache/regions/$iso"
 log="$cache/$iso-build.log"
 verify(){ "$cache/env/bin/python" scripts/verify-region.py "$iso" && gzip -t "$out/catalog.sql.gz"; }
 if [[ -s "$out/manifest.json" ]] && verify >>"$log" 2>&1;then echo "$iso verified";continue;fi
 for try in 1 2;do
   test "$(df --output=avail -B1 .|tail -1)" -gt 13958643712
   echo "$(date -u +%FT%TZ) $iso attempt $try"
   if nice -n 15 "$cache/env/bin/python" -u scripts/places.py --region "$key" "$iso" >>"$log" 2>&1 && verify >>"$log" 2>&1;then
     echo "$(date -u +%FT%TZ) $iso ready"
     break
   fi
   tail -2 "$log"
   if [[ $try == 2 ]]; then failed=1;echo "$iso failed";else sleep 30;fi
 done
done
exit "$failed"
