"""Audit complete country artifacts against an exported public source/ID/code TSV."""
import gzip
import json
import sqlite3
import subprocess
import sys
from pathlib import Path

cache = Path(".cache/places")
remaining="--remaining" in sys.argv
ao = "--asia-oceania" in sys.argv
america = "--americas" in sys.argv
batch = 'remaining' if remaining else 'asia-oceania' if ao else 'americas' if america else 'europe'
out = cache / ('rem-audit' if remaining else 'ao-audit' if ao else 'american-audit' if america else 'audit')
iso3 = {r.split("\t")[0]: r.split("\t")[1] for r in (cache/"countryInfo.txt").read_text().splitlines() if r and not r.startswith("#")}
iso3.update(AX="ALD", XK="KOS")
scope = json.loads(Path("scripts/"+batch+".json").read_text())
assert len(scope)==(63 if remaining else 76 if ao else 56 if america else 49)
if remaining:
    iso3.update(SS="SDS",EH="SAH",GI="GBR",BV="NOR",SJ="NOR",RE="FRA",YT="FRA")
if ao:
    import region
    scope.update(region.atlas_areas)
    iso3.update(region.atlas_areas)
    iso3.update(CC="AUS",CX="AUS",PS="PSX",TK="NZL",UM="USA")
if america:
    iso3.update(GF="FRA",GP="FRA",MQ="FRA",BQ="NLD")
    del scope["US"]
summary={}
con=sqlite3.connect(out/"audit.sqlite")
con.executescript("""
PRAGMA journal_mode=OFF;
PRAGMA synchronous=OFF;
PRAGMA cache_size=-128000;
DROP TABLE IF EXISTS live;
DROP TABLE IF EXISTS incoming;
CREATE TABLE live(source TEXT PRIMARY KEY,id INTEGER,code TEXT) WITHOUT ROWID;
CREATE TABLE incoming(source TEXT,id INTEGER,code TEXT);
""")
with gzip.open(out/"current.tsv.gz","rt") as lines:
    con.executemany("INSERT INTO live VALUES(?,?,?)",(line.rstrip().split("\t") for line in lines))
con.commit()
for iso in scope:
    root=cache/"regions"/iso
    manifest=json.loads((root/"manifest.json").read_text())
    assert manifest.get("boundaries"),iso
    subprocess.run([sys.executable,"scripts/verify-region.py",iso],check=True,stdout=subprocess.DEVNULL)
    subprocess.run(["gzip","-t",root/"catalog.sql.gz"],check=True)
    db=sqlite3.connect((root/"work.sqlite").resolve().as_uri()+"?mode=ro",uri=True)
    assert db.execute("PRAGMA quick_check").fetchone()==("ok",)
    code=iso3[iso]
    n,bad=db.execute("SELECT count(*),sum(code<>? OR abs(x)>180 OR abs(y)>90 OR trim(name)='') FROM places",(code,)).fetchone()
    assert n and not bad,iso
    assert not db.execute("SELECT 1 FROM sources s LEFT JOIN places p USING(id) WHERE p.id IS NULL LIMIT 1").fetchone()
    assert not db.execute("SELECT 1 FROM places p WHERE NOT EXISTS (SELECT 1 FROM names WHERE id=p.id) LIMIT 1").fetchone()
    con.executemany("INSERT INTO incoming VALUES(?,?,?)",db.execute("SELECT source,id,? FROM sources",(code,)))
    summary[iso]={"code":code,"version":manifest["version"],"places":n,"osm":manifest["counts"]["osm"],"ambiguous":manifest["counts"].get("ambiguous",0),"incomplete":manifest["counts"].get("incomplete cross-region areas",0)}
    if remaining:
        summary[iso]["supplement"]=iso in ("GI","SJ","RE","YT","BV")
    elif ao:
        summary[iso]["supplement"]=iso in ("CC","CX","TK","UM","XA","XS")
    elif america:
        summary[iso]["supplement"]=iso in ("GF","GP","MQ","BQ")
    else:
        old=sqlite3.connect((cache/"before-borders"/iso/"work.sqlite").resolve().as_uri()+"?mode=ro",uri=True)
        summary[iso]["before"]=old.execute("select count(*) from places").fetchone()[0]
        old.close()
    db.close()
    print(iso,n,flush=True)
con.execute("CREATE INDEX incoming_source ON incoming(source)")
con.commit()
for name,sql in {
    "shared":"SELECT source,group_concat(code),group_concat(id) FROM incoming GROUP BY source HAVING count(*)>1",
    "conflicts":"SELECT i.source,i.code,i.id,l.code,l.id FROM incoming i JOIN live l USING(source) WHERE i.id<>l.id OR i.code<>l.code",
    "missing":"SELECT l.source,l.code,l.id FROM live l WHERE l.code IN (SELECT DISTINCT code FROM incoming) AND NOT EXISTS(SELECT 1 FROM incoming i WHERE i.source=l.source AND i.code=l.code)"
}.items():
    if remaining and name=="missing":
        sql+=" AND l.code NOT IN ('FRA','NOR','GBR')"
    if ao and name=="missing":
        sql+=" AND l.code <> 'USA'"
    if america and name=="missing":
        sql+=" AND l.code NOT IN ('FRA','NLD')"
    rows=con.execute(sql).fetchall()
    print(name,len(rows),rows[:3])
    (out/(name+".json")).write_text(json.dumps(rows,indent=2))
(out/(batch+".json")).write_text(json.dumps(summary,indent=2))
print("total",sum(x["places"] for x in summary.values()))
