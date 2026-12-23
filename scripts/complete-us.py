"""Combine the tested US artifact and six retained historical records for staging."""
import gzip,json,subprocess,shutil
import region
root=region.cache/'regions'/'US'
out=region.cache/'american-audit'
ids='4556483,5561194,4849708,4714259,5039796,5053593'
sql=f"""SELECT count(*) FROM public.places WHERE id IN ({ids}) AND country_code='USA'"""
def query(sql):
    return subprocess.check_output(['docker','exec','globemory-db-1','psql','-X','-v','ON_ERROR_STOP=1','-U','globemory','-qAtc',sql])
assert query(sql).strip()==b'6'
assert region.digest(root/'catalog.sql.gz')==json.loads((root/'manifest.json').read_text())['sha256']['catalog.sql.gz']
with gzip.open(root/'catalog.sql.gz','rb') as src,gzip.open(out/'US.sql.gz','wb',compresslevel=3) as dest:
    while True:
        line=src.readline()
        if line==b'COMMIT;\n' and src.peek(1)==b'':break
        assert line
        dest.write(line)
    for table,key in [('places','id'),('place_names','place_id'),('place_sources','place_id'),('place_tokens','place_id')]:
        dest.write(f'COPY {table} FROM STDIN CSV;\n'.encode())
        dest.write(query(f'COPY (SELECT * FROM public.{table} WHERE {key} IN ({ids})) TO STDOUT CSV'))
        dest.write(b'\\.\n')
    dest.write(f"""INSERT INTO place_words SELECT DISTINCT token FROM place_tokens
      WHERE place_id IN ({ids}) AND length(token)>=4 ON CONFLICT DO NOTHING;
COMMIT;
""".encode())
print(region.digest(out/'US.sql.gz'))
