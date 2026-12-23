"""Load only reviewed additive files into their own staging schemas."""
from pathlib import Path
import hashlib,json,subprocess
import sys
remaining=sys.argv[1:]==["--remaining"]
manifest=json.loads(Path("docs/remaining-postgresql.json" if remaining else "docs/asia-oceania-postgresql.json").read_text())
db=['docker','exec','-i','globemory-db-1','psql','-XqAt','-v','ON_ERROR_STOP=1','-U','globemory','-d','globemory']
for iso in (['SJ','GI','BV','RE','YT'] if remaining else ['UM','XA','XS']):
    schema=('rm_' if remaining else 'ao_')+iso.lower()
    meta=manifest[iso]
    file=Path('.cache/places/regions')/iso/'catalog.sql.gz'
    if not meta['supplement'] or hashlib.sha256(file.read_bytes()).hexdigest()!=meta['sha256']:
        raise ValueError(iso)
    subprocess.run(['bash','-eo','pipefail','-c',f"""gzip -dc {file} | python3 scripts/stage-catalog.py | sed '1s/supplement_catalog/{schema}/g' | {' '.join(db)}"""],check=True)
    count=int(subprocess.check_output(db,input=f'SELECT count(*) FROM {schema}.places'.encode()))
    if count!=meta['places']:raise ValueError(iso)
    print(iso,count)
