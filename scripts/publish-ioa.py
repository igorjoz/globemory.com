"""Align the two verified island extracts with the dedicated IOA atlas region."""
import argparse,csv,gzip,hashlib,io,json,subprocess
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('--production',action='store_true',required=True)
parser.add_argument('--rollback',action='store_true')
args=parser.parse_args()
db=['docker','exec','-i','globemory-db-1','psql','-X','-v','ON_ERROR_STOP=1','-U','globemory','-d','globemory']
start="""BEGIN;
SET LOCAL lock_timeout='5s';
LOCK public.places IN SHARE ROW EXCLUSIVE MODE;
"""
if args.rollback:
    sql=start+"""
DO $$
BEGIN
 IF EXISTS(SELECT FROM ioa_release.original o LEFT JOIN places p USING(id)
   WHERE p.country_code IS DISTINCT FROM 'IOA' OR EXISTS(SELECT FROM trip_stops t WHERE t.place_id=o.id))
 THEN RAISE EXCEPTION 'Review changed islands before reversal'; END IF;
 UPDATE places p SET country_code=o.country_code,context=o.context FROM ioa_release.original o WHERE p.id=o.id;
END $$;
ALTER SCHEMA ioa_release RENAME TO ioa_release_undone;
COMMIT;"""
else:
    manifest=json.loads(Path('docs/asia-oceania-postgresql.json').read_text())
    buf=io.StringIO()
    writer=csv.writer(buf,lineterminator='\n',quoting=csv.QUOTE_ALL)
    for k,n,bounds in [('CC',53,(96.80,96.94,-12.22,-11.81)),('CX',74,(105.52,105.73,-10.58,-10.40))]:
        file=Path('.cache/places/regions')/k/'catalog.sql.gz'
        if hashlib.sha256(file.read_bytes()).hexdigest()!=manifest[k]['sha256']:
            raise ValueError(k)
        with gzip.open(file,'rt') as f:
            for line in f:
                if line.startswith('COPY places('):break
            rows=list(csv.reader(iter(lambda:next(f),'\\.\n')))
        if len(rows)!=n:raise ValueError(k)
        for r in rows:
            if not (r[3]=='AUS' and bounds[0]<=float(r[4])<=bounds[1] and bounds[2]<=float(r[5])<=bounds[3]):
                raise ValueError(r[0])
            writer.writerow([r[0],r[1],r[4],r[5],r[-1],k])
    sql=start+"""CREATE TEMP TABLE islands(id int PRIMARY KEY,name text,longitude float8,latitude float8,context text,area text) ON COMMIT DROP;
COPY islands FROM STDIN CSV;
"""+buf.getvalue()+r"""\.
CREATE SCHEMA ioa_release;
CREATE TABLE ioa_release.original AS SELECT p.*,i.area FROM places p JOIN islands i USING(id,name,longitude,latitude,context) WHERE country_code='AUS';
ALTER TABLE ioa_release.original ADD PRIMARY KEY(id);
DO $$
BEGIN
 IF (SELECT count(*) FROM ioa_release.original)<>127 OR EXISTS(SELECT FROM places WHERE country_code='IOA')
 OR EXISTS(SELECT FROM trip_stops t JOIN islands i ON t.place_id=i.id)
 THEN RAISE EXCEPTION 'Changed island catalog or journey references'; END IF;
END $$;
UPDATE places p SET country_code='IOA',
 context=concat_ws(' ',p.context,'ioa indian ocean territories australijskie terytoria oceanu indyjskiego',
 CASE WHEN i.area='CC' THEN 'cocos keeling islands wyspy kokosowe' ELSE 'christmas island wyspa bozego narodzenia' END)
FROM islands i WHERE p.id=i.id;
COMMIT;"""
subprocess.run(db,input=sql.encode(),check=True)
