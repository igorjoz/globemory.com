"""Load each validated package under its own isolated local schema."""
import json,subprocess,shutil,sys
from pathlib import Path
cache=Path('.cache/places')
remaining="--remaining" in sys.argv
ao='--asia-oceania' in sys.argv
if remaining:sys.argv.remove('--remaining')
if ao:sys.argv.remove('--asia-oceania')
america='--americas' in sys.argv
if america:sys.argv.remove('--americas')
batch='remaining' if remaining else 'asia-oceania' if ao else 'americas' if america else 'europe'
audit=cache/('rem-audit' if remaining else 'ao-audit' if ao else 'american-audit' if america else 'audit')
results=audit/'postgres.jsonl'
cmd=['docker','exec','-i','globemory-local-db-1','psql','-XqAt','-v','ON_ERROR_STOP=1','-U','globemory','-d','globemory_dev']
def sql(statement):
    return subprocess.check_output(cmd,input=statement.encode()).decode().strip()
failed=[]
done={json.loads(line)['version'] for line in results.read_text().splitlines()} if results.exists() else set()
data=json.loads((audit/(batch+'.json')).read_text())
if america:
    data['US']={'code':'USA','version':(audit/'us-hash').read_text().strip()[:16],'places':814203}
for iso,meta in data.items():
    if sys.argv[1:]:
        if iso not in sys.argv[1:]: continue
    elif meta["version"] in done: continue
    assert iso.isalpha() and len(iso)==2 and iso.isascii()
    schema=('audit_rm_' if remaining else 'audit_ao_' if ao else 'audit_am_' if america else 'audit_eu_')+iso.lower()
    assert shutil.disk_usage(cache).free>(10 if remaining else 11 if ao else 14)*2**30
    assert sql(f"select current_database()='globemory_dev' and to_regnamespace('{schema}') is null")=='t'
    print(iso,'start',flush=True)
    artifact=cache/'regions'/iso/'catalog.sql.gz' if iso!='US' else audit/'US.sql.gz'
    source='supplement_catalog' if meta.get('supplement') else 'regional_catalog'
    import hashlib,gzip
    with artifact.open("rb") as f: assert hashlib.file_digest(f,"sha256").hexdigest().startswith(meta["version"])
    with gzip.open(artifact,"rt") as f: assert f.readline().strip()==f"BEGIN; CREATE SCHEMA {source}; SET LOCAL search_path={source},public;"
    subprocess.run(['bash','-eo','pipefail','-c',f"""gzip -dc {artifact} | sed '1s/{source}/{schema}/g' | {' '.join(cmd)}"""],check=True)
    try:
        row=json.loads(subprocess.check_output(['node','--env-file=server/local.env','--import','tsx','scripts/check-europe.mjs',schema,meta['code'],str(meta['places'])]))
        row['version']=meta['version']
        with results.open('a') as f: print(json.dumps(row),file=f)
        print(row,flush=True)
    except subprocess.CalledProcessError:
        failed.append(iso)
    finally:
        tables=','.join(schema+'.'+t for t in ['place_names','place_sources','place_words','place_tokens','places','regional_release'])
        sql(f'BEGIN; DROP TABLE {tables}; DROP SCHEMA {schema}; COMMIT;')
if failed: raise ValueError(failed)
