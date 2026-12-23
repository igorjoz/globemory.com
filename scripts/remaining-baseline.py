"""Combine the verified pre-release export and the staged Asia/Oceania sources."""
import gzip,sqlite3,shutil
from pathlib import Path
cache=Path('.cache/places')
parent=cache/'ao-audit'
target=cache/'rem-audit/current.tsv.gz'
if 'VERIFIED' not in (parent/'preflight.log').read_text().splitlines():
    raise RuntimeError('Production snapshot mismatch')
db=sqlite3.connect((parent/'audit.sqlite').resolve().as_uri()+'?mode=ro',uri=True)
with (parent/'live.tsv.gz').open('rb') as src,target.with_suffix('.partial').open('wb') as out:
    shutil.copyfileobj(src,out)
    with gzip.open(out,'wt',compresslevel=1) as gz:
        for source,pid,code in db.execute('select source,id,code from incoming i where not exists (select from_live.source from live from_live where from_live.source=i.source)'):
            gz.write(f'{source}\t{pid}\t{code}\n')
target.with_suffix('.partial').replace(target)
