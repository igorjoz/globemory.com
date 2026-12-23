"""Package the exact validated PostgreSQL files, including the complete USA snapshot."""
from pathlib import Path
import json,tarfile,hashlib,io
cache=Path('.cache/places')
import sys
remaining="--remaining" in sys.argv
ao='--asia-oceania' in sys.argv
batch='remaining' if remaining else 'asia-oceania' if ao else 'americas'
audit=cache/('rem-audit' if remaining else 'ao-audit' if ao else 'american-audit')
for name in ('shared','conflicts','missing'):
    assert not json.loads((audit/(name+'.json')).read_text())
data=json.loads((audit/(batch+'.json')).read_text())
if not (ao or remaining):data['US']={'code':'USA','version':(audit/'us-hash').read_text().strip()[:16],'places':814203,'supplement':False}
tested={r['version']:r for r in map(json.loads,(audit/'postgres.jsonl').read_text().splitlines())}
assert set(data)==set(json.loads(Path(f'scripts/{batch}.json').read_text())) | ({"XA","XS"} if ao else set())
archive=cache/(batch+'-postgresql.tar')
with tarfile.open(archive.with_suffix('.partial'),'w') as bundle:
    for iso,meta in sorted(data.items()):
        test=tested[meta['version']]
        assert test['code']==meta['code'] and test['places']==meta['places']
        src=audit/'US.sql.gz' if iso=='US' else cache/'regions'/iso/'catalog.sql.gz'
        with src.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
        assert digest.startswith(meta['version'])
        meta.update(sha256=digest,bytes=src.stat().st_size,tests=test)
        name=('supplements/' if meta['supplement'] else 'countries/')+iso+'.sql.gz'
        meta['file']=name
        bundle.add(src,arcname=name)
    for name,payload in [('manifest.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n'),('README.md',f"""# Globemory • {"Afryka, Antarktyda i pozostałe terytoria" if remaining else "Azja i Oceania" if ao else "Ameryki"}

Każdy plik SQL wymaga osobnego pustego schematu na bazie z migracjami Globemory i tabelą krajów. Pliki countries tworzą regional_catalog, a supplements tworzą supplement_catalog. Nie uruchamiaj automatycznej publikacji po załadowaniu. {"GI uzupełnia GBR, BV i SJ uzupełniają NOR, a RE i YT uzupełniają FRA." if remaining else "CC i CX uzupełniają AUS. TK uzupełnia NZL, a UM uzupełnia USA. XA i XS to wewnętrzne oznaczenia obszarów atlasu ATC i KAS z danych OSM." if ao else "Cztery suplementy wymagają połączenia z katalogami państw nadrzędnych. USA to kopia już opublikowanych danych."} Manifest zawiera sumy SHA-256, liczebności i wyniki testów. Kod kraju w nazwie pliku jest dwuliterowy.

Dane pochodzą z GeoNames (CC BY 4.0) oraz © OpenStreetMap contributors (ODbL), za pośrednictwem Geofabrik i OpenStreetMap France. https://www.geonames.org/ https://www.openstreetmap.org/copyright
""")]:
        b=payload.encode()
        t=tarfile.TarInfo(name)
        t.size=len(b)
        bundle.addfile(t,io.BytesIO(b))
with tarfile.open(archive.with_suffix('.partial')) as bundle:
    for meta in data.values():
        with bundle.extractfile(meta['file']) as f:
            assert hashlib.file_digest(f,'sha256').hexdigest()==meta['sha256']
archive.with_suffix('.partial').replace(archive)
Path(f'docs/{batch}-postgresql.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print(len(data),sum(m['places'] for m in data.values()),archive.stat().st_size)
for k in ('matched','gps','queries'):print(k,sum(m['tests'][k] for m in data.values()))
