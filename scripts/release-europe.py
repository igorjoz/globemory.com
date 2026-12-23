"""Publish previously tested country artifacts. Run only on the Globemory host."""
import subprocess,json,shutil,sys,os
from pathlib import Path
import region
cache=region.cache
import fcntl
remaining=sys.argv[1:]==["--remaining","--production"]
ao=sys.argv[1:]==["--asia-oceania","--production"]
americas=sys.argv[1:]==['--americas','--production']
if not remaining and not ao and not americas and sys.argv[1:]!=['--production']:
    raise SystemExit('Expected [--americas|--asia-oceania|--remaining] --production')
if not __debug__:
    raise SystemExit('Validation requires assertions')
audit=cache/('world-audit' if remaining else 'ao-audit' if ao else 'american-audit' if americas else 'audit')
checks=cache/'rem-audit' if remaining else audit
data=json.loads(Path('docs/remaining-postgresql.json' if remaining else 'docs/asia-oceania-postgresql.json' if ao else 'docs/americas-postgresql.json' if americas else 'docs/europe-audit.json').read_text())
if americas:
    assert len(data)==56
    del data['US']
frontiers=json.loads((checks/'frontiers.json').read_text())
assert len(data)==(63 if remaining else 78 if ao else 55 if americas else 49) and set(frontiers)==set(data)
for iso,m in data.items():
    assert frontiers[iso]['separate']+frontiers[iso].get('inherited',0)==m['ambiguous']
    if remaining or americas or ao:
        assert len(frontiers[iso]['unassembled'])<=m['incomplete']
        assert region.digest(cache/'regions'/iso/'catalog.sql.gz')==m['sha256']
        assert m['tests']['version']==m['version'] and m['tests']['places']==m['places']
if remaining:
    assert 'VERIFIED' in (audit/'backup.log').read_text().splitlines()
    assert {iso for iso,m in data.items() if m['supplement']}=={'GI','SJ','BV','RE','YT'}
    data={iso:m for iso,m in data.items() if not m['supplement']}
elif ao:
    assert 'VERIFIED' in (audit/'preflight.log').read_text().splitlines()
    assert {iso for iso,m in data.items() if m['supplement']}=={'CC','CX','TK','UM','XA','XS'}
    extra={'AU':['CC','CX'],'NZ':['TK']}
    data={iso:m for iso,m in data.items() if not m['supplement']}
    for parent,parts in extra.items():
        for iso in parts:
            m=json.loads(Path('docs/asia-oceania-postgresql.json').read_text())[iso]
            assert m['code']==data[parent]['code']
            data[parent]['places']+=m['places']
elif americas:
    assert {iso for iso,m in data.items() if m['supplement']}=={'GF','GP','MQ','BQ'}
    data={iso:m for iso,m in data.items() if not m['supplement']}
for check in ['missing','shared','conflicts']:
    assert json.loads((checks/(check+'.json')).read_text())==[]
db=['docker','exec','-i','globemory-db-1','psql','-XqAt','-v','ON_ERROR_STOP=1','-U','globemory','-d','globemory']
def sql(s):
    return subprocess.check_output(db,input=s.encode()).decode().strip()
def test(code,n):
    subprocess.run(['docker','exec','-i','globemory-api-1','node','--input-type=module','-',code,str(n)],stdin=open('scripts/check-live-region.mjs'),check=True)
    subprocess.run(['curl','-fsS','http://127.0.0.1:3100/api/health'],check=True)
def publish(code,undo=False):
    subprocess.run(db+['-v','country='+code]+(['-v','rollback=1'] if undo else []),stdin=open('scripts/publish-region.sql'),check=True)
lock=(cache/'publication.lock').open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
if not (ao or americas):
    import_lock=region.lock_import()
assert sql("select current_database()='globemory' and to_regnamespace('catalog_c3') is not null")=='t'
journal=audit/'published.jsonl'
done={r['iso']:r['version'] for r in map(json.loads,journal.read_text().splitlines())} if journal.exists() else {}
for iso,m in sorted(data.items(),key=lambda x:x[1]['places'],reverse=ao or remaining):
    code=m['code']
    assert len(code)==3 and code.isalpha() and code.isupper()
    if iso in done:
        assert done[iso]==m['version']
        continue
    root=cache/'regions'/iso
    if ao or remaining:
        region.space(1100*2**20 + m['places']*3600)
    else:
        assert shutil.disk_usage(cache).free>14*2**30
    assert sql(f"select to_regnamespace('regional_catalog') is null and to_regnamespace('previous_{code.lower()}') is null")=='t'
    assert json.loads((root/'manifest.json').read_text())['version']==m['version']
    subprocess.run([sys.executable,'scripts/verify-region.py',iso],check=True,stdout=subprocess.DEVNULL)
    old=int(sql(f"select count(*) from places where country_code='{code}'"))
    print('staging',iso,code,old,m['places'],flush=True)
    subprocess.run(['bash','-eo','pipefail','-c',f"""gzip -dc {root}/catalog.sql.gz | python3 scripts/stage-catalog.py | {' '.join(db)}"""],check=True)
    if ao:
        for part in extra.get(iso,[]):
            subprocess.run(['bash','-eo','pipefail','-c',f"""gzip -dc {cache}/regions/{part}/catalog.sql.gz | python3 scripts/stage-catalog.py | {' '.join(db)}"""],check=True)
            sql("""BEGIN;
            INSERT INTO regional_catalog.places TABLE supplement_catalog.places;
            INSERT INTO regional_catalog.place_names TABLE supplement_catalog.place_names;
            INSERT INTO regional_catalog.place_tokens TABLE supplement_catalog.place_tokens;
            INSERT INTO regional_catalog.place_sources TABLE supplement_catalog.place_sources;
            INSERT INTO regional_catalog.place_words TABLE supplement_catalog.place_words ON CONFLICT DO NOTHING;
            DROP TABLE supplement_catalog.place_words,supplement_catalog.place_tokens,supplement_catalog.place_names,
             supplement_catalog.place_sources,supplement_catalog.places,supplement_catalog.regional_release;
            DROP SCHEMA supplement_catalog;
            COMMIT;""")
    assert int(sql('select count(*) from regional_catalog.places'))==m['places']
    publish(code)
    try:
        test(code,m['places'])
    except subprocess.CalledProcessError:
        publish(code,True)
        raise
    row=dict(iso=iso,version=m['version'],old=old,places=m['places'],free=shutil.disk_usage(cache).free)
    with journal.open('a') as f:
        print(json.dumps(row),file=f,flush=True)
        os.fsync(f.fileno())
    print(' published',iso,flush=True)
