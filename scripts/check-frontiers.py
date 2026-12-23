"""Re-run assembly for split relations, and validate ambiguity decisions."""
import json,sqlite3,csv,tempfile
from pathlib import Path
import osmium
import region
import sys
remaining="--remaining" in sys.argv
ao=sys.argv[1:]==["--asia-oceania"]
americas=sys.argv[1:]==['--americas']
cache=region.cache
out=cache/('rem-audit' if remaining else 'ao-audit' if ao else 'american-audit' if americas else 'audit')
result={}
for iso,meta in json.load(open('docs/remaining-postgresql.json' if remaining else 'docs/asia-oceania-postgresql.json' if ao else 'docs/americas-postgresql.json' if americas else 'docs/europe-audit.json')).items():
    if americas and iso=='US':continue
    base=cache/'regions'/iso
    db=sqlite3.connect((base/'work.sqlite').resolve().as_uri()+'?mode=ro',uri=True)
    records=list(csv.reader(open(base/'review.csv')))
    assert len(records)==meta['ambiguous']
    inherited=0
    if remaining and iso=="SJ":
        live=sqlite3.connect((out/'audit.sqlite').resolve().as_uri()+'?mode=ro',uri=True)
    for src,name,*ids in records:
        current=db.execute('select id from sources where source=?',(src,)).fetchone()[0]
        assert current<0 and len(set(ids))>=2
        if str(current) in ids:
            # A published Norwegian OSM point and area can already share
            # one ID. The supplemental archive must preserve that exact link.
            assert remaining and iso=="SJ"
            assert live.execute("SELECT id,code FROM live WHERE source=?",(src,)).fetchone()==(current,"NOR")
            assert any(n!=str(current) for n in ids)
            inherited+=1
        for other in ids:
            row=db.execute('select code from places where id=?',(other,)).fetchone()
            if row is None and remaining and iso=='SJ':
                # A candidate GeoNames ID may now be an alias of the
                # inherited OSM entry after the reviewed one-to-one merge.
                assert json.loads((base/'continuity.json').read_text())['merge'][other]==current
                assert db.execute('select id from sources where source=?',('gn:'+other,)).fetchone()==(current,)
            else:
                assert row==(meta['code'],)
    result[iso]={'separate':len(records),'unassembled':{}}
    if remaining and iso=="SJ":
        result[iso].update(separate=len(records)-inherited, inherited=inherited)
        live.close()
    if meta['incomplete']:
        if iso in region.atlas_areas:
            files=region.atlas_inputs(iso)
        else:
            parts=json.load(open(base/'progress.json'))
            files=[region.part_path(base,k) for k in parts]
        fragments={}
        complete=set()
        def process(path):
            return osmium.FileProcessor(path).with_locations('flex_mem').with_areas().with_filter(osmium.filter.KeyFilter(*region.filters))
        for path in files:
            for obj in process(path):
                if obj.is_relation() and obj.tags.get('type') in ('multipolygon','boundary'):
                    fragments.setdefault(obj.id,[]).append((path,obj.tags.get('name','')))
                elif obj.is_area() and not obj.from_way():
                    complete.add(obj.orig_id())
        missing={i for i,parts in fragments.items() if len(parts)>1 and i not in complete}
        paths=sorted({p for i in missing for p,n in fragments[i]})
        with tempfile.TemporaryDirectory(dir=base) as folder:
            joined=Path(folder)/'boundaries.osm.pbf'
            region.merge_large(paths,Path(folder),joined)
            for obj in process(joined):
                if obj.is_area() and not obj.from_way():missing.discard(obj.orig_id())
        for rid in sorted(missing):
            assert not db.execute("select 1 from sources where source=?",('osm:r:'+str(rid),)).fetchone()
            result[iso]['unassembled'][rid]=fragments[rid][0][1]
        print(iso,meta['incomplete'],len(missing),flush=True)
    db.close()
(out/'frontiers.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
