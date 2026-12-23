"""Rehearse the territorial merge and its reversal on isolated dev tables."""
import csv,gzip,hashlib,io,json,subprocess
from pathlib import Path
dev=['docker','exec','-i','globemory-local-db-1','psql','-XqAt','-v','ON_ERROR_STOP=1','-U','globemory','-d','globemory_dev']
prod=['docker','exec','-i','globemory-db-1','psql','-XqAt','-v','ON_ERROR_STOP=1','-U','globemory','-d','globemory']
manifest=json.load(open('docs/remaining-postgresql.json'))
sql=["BEGIN; CREATE SCHEMA trial; CREATE SCHEMA c3_trial; SET LOCAL search_path=trial,public;"]
ids=set()
for k in ('GI','BV','RE','YT','SJ'):
    path=Path('.cache/places/regions')/k/'catalog.sql.gz'
    assert hashlib.sha256(path.read_bytes()).hexdigest()==manifest[k]['sha256']
    body=gzip.open(path,'rt').read()
    assert body.startswith('BEGIN; CREATE SCHEMA supplement_catalog;') and body.endswith('COMMIT;\n')
    rows=io.StringIO(body)
    for line in rows:
        if line.startswith('COPY places('):break
    for row in csv.reader(iter(lambda:next(rows),'\\.\n')):ids.add(int(row[0]))
    sql.append(body[6:-8].replace('supplement_catalog','rm_'+k.lower(),2))
assert len(ids)==7496
sql.append('SET LOCAL search_path=trial,public;')
for t in ('places','place_sources','place_names','place_tokens','place_words'):
    sql.append(f'CREATE TABLE trial.{t} (LIKE public.{t} INCLUDING ALL);')
    if t=='place_words':continue
    key='id' if t=='places' else 'place_id'
    q=f"COPY (SELECT * FROM public.{t} WHERE {key} IN ("+','.join(map(str,sorted(ids)))+')) TO STDOUT'
    data=subprocess.check_output(prod,input=q.encode()).decode()
    sql.append(f'COPY trial.{t} FROM STDIN;\n'+data+'\\.')
for t in ('sparse_names','osm_sources','exceptions','place_tokens'):
    sql.append(f'CREATE TABLE c3_trial.{t} (LIKE catalog_c3.{t} INCLUDING ALL);')
for t in ('places','place_sources','place_names','place_tokens'):
    sql.append(f'CREATE TEMP TABLE saved_{t} AS TABLE trial.{t};')
body=Path('scripts/publish-world-supplements.sql').read_text().replace('BEGIN;','',1).replace('COMMIT;','').replace('public,pg_catalog','trial,pg_catalog').replace('public.place_tokens','trial.place_tokens').replace('catalog_c3.','c3_trial.')
sql.append(body)
sql.append("""SELECT 'merged',count(*) FROM trial.places;
SELECT 'extra_sources',count(*) FROM c3_trial.exceptions;
SELECT 'missing',count(*) FROM (TABLE saved_place_sources EXCEPT ALL TABLE trial.place_sources) d;
SELECT 'tokens_delta',count(*) FROM (TABLE trial.place_tokens EXCEPT ALL SELECT token,unnest(ids) FROM c3_trial.place_tokens) d;
DROP TABLE pg_temp.incoming,pg_temp.names,pg_temp.tokens,pg_temp.sources,pg_temp.changed_tokens,pg_temp.touched;
\\set rollback 1""")
sql.append(body)
for t in ('places','place_sources','place_names','place_tokens'):
    sql.append(f"SELECT '{t}',count(*) FROM ((TABLE saved_{t} EXCEPT ALL TABLE trial.{t}) UNION ALL (TABLE trial.{t} EXCEPT ALL TABLE saved_{t})) d;")
sql.append('ROLLBACK;')
result=subprocess.check_output(dev,input=('\n'.join(sql)+'\n').encode()).decode()
print(result)
assert result.splitlines()==['merged|7496','extra_sources|145','missing|0','tokens_delta|0','places|0','place_sources|0','place_names|0','place_tokens|0']
