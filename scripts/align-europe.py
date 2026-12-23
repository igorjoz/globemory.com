"""Preserve existing GeoNames IDs and isolate overlaps with published countries."""
import json
from pathlib import Path
import subprocess,sys
from collections import defaultdict

root=Path(".cache/places")
remaining="--remaining" in sys.argv
ao="--asia-oceania" in sys.argv
america="--americas" in sys.argv
audit=root/("rem-audit" if remaining else "ao-audit" if ao else "american-audit" if america else "audit")
fixed={}
links=defaultdict(set)
reverse=defaultdict(set)
files=defaultdict(lambda: {"retain":[], "published":{}})
for source,code,new,prior,old in json.loads((audit/"conflicts.json").read_text()):
    if remaining and code==prior=="NOR":
        assert source.startswith("osm:") and old<0
        fixed[source]=old
        if new>0:
            links[new].add(old)
            reverse[old].add(new)
        continue
    assert source.startswith("osm:") and code!=prior
    files[code]["published"][source]=[prior,old]
missing=json.loads((audit/"missing.json").read_text())
ids=[int(row[2]) for row in missing]
assert ids and all(row[0]=="gn:"+str(row[2]) for row in missing)
sql="""SELECT json_build_object('place',row_to_json(p),'names',
 (SELECT json_agg(json_build_array(term,aliases::json)) FROM public.place_names n WHERE n.place_id=p.id))
 FROM public.places p WHERE p.id IN ("""+",".join(map(str,ids))+")"
rows=subprocess.check_output(["docker","exec","globemory-db-1","psql","-X","-U","globemory","-Atc",sql],text=True).splitlines()
assert len(rows)==len(ids)
for line in rows:
    row=json.loads(line)
    files[row["place"]["country_code"]]["retain"].append(row)
for iso,meta in json.loads((audit/("remaining.json" if remaining else "asia-oceania.json" if ao else "americas.json" if america else "europe.json")).read_text()).items():
    if meta['code'] in files and not (ao and meta['supplement']):
        dest=root/"regions"/iso/"continuity.json"
        dest.write_text(json.dumps(files[meta["code"]],ensure_ascii=False))

if fixed:
    assert len(fixed)==1612
    import sqlite3
    live=sqlite3.connect((audit/'audit.sqlite').resolve().as_uri()+'?mode=ro',uri=True)
    merge={}
    for new,owners in links.items():
        old=min(owners)
        if len(owners)==1 and len(reverse[old])==1 and not live.execute('SELECT 1 FROM live WHERE source=?',('gn:'+str(new),)).fetchone():
            merge[new]=old
    print('SJ',len(fixed),len(set(fixed.values())),len(merge))
    (root/'regions/SJ/continuity.json').write_text(json.dumps(dict(retain=[],published={},fixed=fixed,merge=merge)))
