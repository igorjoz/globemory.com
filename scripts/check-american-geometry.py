"""Reassemble reviewed relations with neighbouring country fragments."""
from pathlib import Path
import osmium,region,json,tempfile,subprocess
from shapely import from_wkb
from place_borders import Ownership
import sys
ao=sys.argv[1:]==['--asia-oceania']
a=region.cache/('ao-audit' if ao else 'american-audit')
b=Ownership(region.cache,'CA')
factory=osmium.geom.WKBFactory()
ids={int(k):v for m in json.load(open(a/'frontiers.json')).values() for k,v in m['unassembled'].items()}
with tempfile.TemporaryDirectory(dir=a) as tmp:
 files=[]
 for iso in (['AU','CN','IN','PK','MM','AF','TJ','NP','RU','PG','NC','NZ'] if ao else ['US','BO','CA','BR']):
  for f in (region.cache/'regions'/iso).glob('*.osm.pbf'):
   if iso=='US' and f.name.split('-')[-1].split('.')[0] not in ('alaska','washington','montana','minnesota','idaho'):continue
   out=Path(tmp)/(iso+"-"+f.name)
   status=subprocess.run(['osmium','getid','-r','-o',out,f]+['r'+str(i) for i in ids],check=False)
   if status.returncode not in (0,1): status.check_returncode()
   if out.stat().st_size>200:files.append(out)
 print(len(files))
 joined=Path(tmp)/'joined.osm.pbf'
 region.merge_large(files,Path(tmp),joined)
 for o in osmium.FileProcessor(joined).with_locations('flex_mem').with_areas():
  if o.is_area() and not o.from_way() and o.orig_id() in ids:
   try: area=from_wkb(factory.create_multipolygon(o))
   except RuntimeError as err:
    print(err)
    continue
   p=area.representative_point()
   print(o.orig_id(),ids.pop(o.orig_id()),b.country(p),p,area.is_valid)
 print('unresolved',ids)
