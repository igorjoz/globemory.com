"""Generate conservative, reversible country corrections from the live catalog."""
from place_borders import Ownership
import json,subprocess,collections
from pathlib import Path
from shapely.geometry import Point
import sys
americas=sys.argv[1:]==['--americas']
cache=Path('.cache/places')
audit=cache/('american-audit' if americas else 'audit')
sources=json.loads((audit/'previous-conflicts.json' if americas else cache/'first-audit/conflicts.json').read_text())
ids=sorted(set(int(row[4]) for row in sources))
sql="""select json_build_array(p.id,p.country_code,p.longitude,p.latitude,p.name,count(*))
from places p join place_sources s on s.place_id=p.id where id in ("""+','.join(map(str,ids))+") group by p.id"
rows={r[0]:r[1:] for r in map(json.loads,subprocess.check_output(['docker','exec','globemory-db-1','psql','-U','globemory','-XAtc',sql],text=True).splitlines())}
b=Ownership(cache,'IE')
groups=collections.defaultdict(list)
for row in sources: groups[row[4]].append(row)
count=collections.Counter()
accepted=[]
deferred=[]
for source,new,new_id,old,pid in sources:
    code,x,y,name,n=rows[pid]
    assert code==old
    point=Point(x,y)
    inside={b.codes[i] for i in b.tree.query(point) if b.shapes[i].covers(point)}
    inferred=b.country(point)
    if pid>0: reason='preserve GeoNames'
    elif n!=len(groups[pid]) or len({r[1] for r in groups[pid]})>1: reason='multiple sources'
    elif inferred!=new: reason='disputed'
    elif not inside and old in ('USA','GBR','POL','DEU','CHE','CZE','SVK'):
        # Require a clear distance advantage for points off the simplified coastline.
        nearby=b.tree.query(point.buffer(0.1))
        dist=lambda c:min((b.shapes[i].distance(point) for i in nearby if b.codes[i]==c),default=1)
        reason='move' if dist(old)>dist(new)+0.01 else 'near border'
    else: reason='move' if inside=={new} else 'near border'
    count[reason]+=1
    if reason=='move':
        if groups[pid][0][0]==source: accepted.append([pid,old,new,source])
    else:deferred.append([pid,name,old,new,source,reason])
print(count)
(audit/'moves.tsv').write_text(''.join('\t'.join(map(str,row))+'\n' for row in accepted))
(audit/'deferred.json').write_text(json.dumps(deferred,indent=2,ensure_ascii=False))
