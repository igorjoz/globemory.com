"""Rehydrate archived, previously published country files without overwriting newer builds."""
from pathlib import Path
import hashlib, json, os, sys, tarfile
base=Path('.cache/places')
for batch in ('americas','asia-oceania'):
    with tarfile.open(base/(batch+'-postgresql.tar')) as t:
        for iso,row in json.load(open('docs/'+batch+'-postgresql.json')).items():
            f=base/'regions'/iso/'catalog.sql.gz' if iso!='US' else base/'american-audit/US.sql.gz'
            if iso not in sys.argv[1:] and '--all' not in sys.argv:continue
            if f.exists():continue
            with t.extractfile(row['file']) as src:
                data=src.read()
            if hashlib.sha256(data).hexdigest()!=row['sha256']:raise ValueError(iso)
            tmp=f.with_suffix('.restore')
            with tmp.open('xb') as out:
                out.write(data)
                out.flush()
                os.fsync(out.fileno())
            os.link(tmp,f)
            tmp.unlink()
