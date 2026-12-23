"""Build the offline atlas catalog. Run from repository root on the import host."""

import argparse
import csv
import gzip
import hashlib
import json
import math
import re
import sqlite3
import subprocess
import tempfile
import unicodedata
import urllib.request
import zipfile
from collections import Counter
from itertools import groupby
from pathlib import Path

import osmium
import region as regional
from shapely import from_wkb
from shapely.errors import GEOSException
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

cache = Path(".cache/places")
cache.mkdir(exist_ok=True, parents=True)
parser = argparse.ArgumentParser()
parser.add_argument("--pbf", type=Path, default=cache / "planet-latest.osm.pbf")
parser.add_argument("--sample", help="ISO2 regional smoke test, never published")
parser.add_argument("--region", nargs=2, metavar=("GEOFABRIK_ID", "ISO2"))
parser.add_argument("--detailed-borders", action="store_true")
parser.add_argument("--refresh", action="store_true")
args = parser.parse_args()
if (
    args.region
    and (args.sample or args.pbf != cache / "planet-latest.osm.pbf")
    or args.refresh
    and not args.region
):
    parser.error("Use --region COUNTRY ISO2 [--refresh] alone")
sample = args.region[1] if args.region else args.sample
if sample and not re.fullmatch("[A-Z]{2}", sample):
    parser.error("Expected an ISO2 code")
if not args.region and not args.pbf.is_file():
    parser.error("Supply a local OSM PBF with --pbf")
lock = regional.lock_import() if args.region and sample not in regional.atlas_areas else None
country_lock = regional.lock_import(sample) if args.region else None
atlas_area = regional.atlas_areas.get(sample) if args.region else None
if atlas_area:
    if args.region[0] != atlas_area or args.refresh or not args.detailed_borders:
        parser.error("Use a verified atlas area and detailed borders")
    inputs = regional.atlas_inputs(sample)
    out = cache / "regions" / sample
else:
    inputs = regional.prepare(*args.region, args.refresh) if args.region else [args.pbf]
    out = inputs[0].parent if args.region else cache / (sample or "global")
if args.region:
    regional.space(2**30)
out.mkdir(exist_ok=True)
geo = sample or "allCountries"
geo_archive = out / "geo.zip" if args.region else cache / (geo + ".zip")
for filename in (
    ([] if args.region else [geo + ".zip"])
    + ["countryInfo.txt", "admin1CodesASCII.txt"]
    + ([] if sample else ["alternateNamesV2.zip"])
):
    path = cache / filename
    if not path.exists():
        tmp = path.with_suffix(".part")
        urllib.request.urlretrieve(
            "https://download.geonames.org/export/dump/" + filename, tmp
        )
        tmp.replace(path)


def rows(name):
    with (cache / name).open(encoding="utf-8") as f:
        for line in f:
            if line.strip() and not line.startswith("#"):
                yield line.rstrip("\n").split("\t")


def normalize(value):
    decomposed = unicodedata.normalize("NFD", value.lower())
    plain = "".join(
        c for c in decomposed if not unicodedata.category(c).startswith("M")
    )
    return " ".join(re.findall(r"[^\W_]+", plain.replace("ł", "l").replace("ø", "o")))


regions = {r[0]: r[1] for r in rows("admin1CodesASCII.txt")}
if sample == "PL":
    for number, name in enumerate(
        [
            "dolnośląskie",
            "kujawsko-pomorskie",
            "łódzkie",
            "lubelskie",
            "lubuskie",
            "małopolskie",
            "mazowieckie",
            "opolskie",
            "podkarpackie",
            "podlaskie",
            "pomorskie",
            "śląskie",
            "świętokrzyskie",
            "warmińsko-mazurskie",
            "wielkopolskie",
            "zachodniopomorskie",
        ],
        72,
    ):
        regions[f"PL.{number}"] = name
countries = {r[0]: r[1] for r in rows("countryInfo.txt")}
countries.update(
    AX="ALD",
    BQ="NLD",
    BV="NOR",
    CC="AUS",
    CX="AUS",
    EH="SAH",
    GF="FRA",
    GI="GBR",
    GP="FRA",
    XK="KOS",
    MQ="FRA",
    PS="PSX",
    RE="FRA",
    SS="SDS",
    SJ="NOR",
    TK="NZL",
    UM="USA",
    YT="FRA",
)
if atlas_area:
    countries[sample] = atlas_area
ownership = None
if args.detailed_borders:
    if not args.region:
        parser.error("Detailed borders require a regional build")
    from place_borders import Ownership
    ownership = Ownership(cache, sample)
continuity = out / "continuity.json"
prior = {"published": {}, "retain": []}
if args.region and not ownership and (out / "manifest.json").exists() and json.loads((out / "manifest.json").read_text()).get("boundaries"):
    parser.error("Use --detailed-borders for this regional refresh")
if args.region and continuity.exists():
    prior = json.loads(continuity.read_text())
features = json.loads(Path("public/geo/countries.json").read_text())["features"]
polish = json.loads(Path("src/i18n/countries.json").read_text())
codes = [f["properties"]["code"] for f in features]
borders = STRtree([shape(f["geometry"]) for f in features])
context = {
    p["code"]: " ".join([p["code"], p["name"], polish.get(p["code"], "")])
    for p in (f["properties"] for f in features)
}
for iso, code in countries.items():
    if code in context:
        context[code] += " " + iso
categories = {
    "settlement": "PPL PPLA PPLA2 PPLA3 PPLA4 PPLA5 PPLC PPLF PPLG PPLL PPLR PPLS PPLX STLMT",
    "park": "PRK PRKH AMUS",
    "reserve": "RES RESN RESW RESF PARK",
    "mountain": "MT MTS PK PKS VLC PASS",
    "island": "ISL ISLS",
    "water": "LK LKS FLLS FLLSX",
    "beach": "BCH BCHS HDLD",
    "nature": "CAVE CNYN VAL GLCR",
    "historic": "PPLH PPLW CSTL RUIN MNMT HSTS FT ARCH",
    "museum": "MUS",
    "viewpoint": "OBPT",
    "attraction": "ZOO GDN AQUA",
}
kinds = {key: k for k, keys in categories.items() for key in keys.split()}
stats = Counter()
# Only the disposable work file has journaling disabled. An aborted build
# can leave it malformed. Preserve it for inspection and rebuild from inputs.
work = out / "work.sqlite"
if args.region and work.exists():
    try:
        probe = sqlite3.connect(work.resolve().as_uri() + "?mode=ro", uri=True)
        try:
            valid = probe.execute("PRAGMA quick_check").fetchone() == ("ok",)
        finally:
            probe.close()
    except sqlite3.DatabaseError:
        valid = False
    if not valid:
        damaged = work.with_suffix(f".failed-{work.stat().st_mtime_ns}.sqlite")
        work.rename(damaged)
        print("Quarantined interrupted work file", damaged, flush=True)
db = sqlite3.connect(work)
db.executescript("""
PRAGMA journal_mode=OFF;
PRAGMA synchronous=OFF;
DROP TABLE IF EXISTS places;
DROP TABLE IF EXISTS spatial;
DROP TABLE IF EXISTS names;
DROP TABLE IF EXISTS sources;
DROP TABLE IF EXISTS wiki;
CREATE TABLE places(id INTEGER PRIMARY KEY,name,region,code,x,y,pop,kind,city);
CREATE VIRTUAL TABLE spatial USING rtree(id,x1,x2,y1,y2);
CREATE TABLE names(id INTEGER,lang,name,PRIMARY KEY(id,lang,name)) WITHOUT ROWID;
CREATE TABLE sources(source TEXT PRIMARY KEY,id INTEGER);
CREATE TABLE wiki(q TEXT PRIMARY KEY,id INTEGER);
""")
# Keep this small registry across builds, including retired OSM keys.
registry = sqlite3.connect(out / "identity.sqlite")
registry.execute(
    "CREATE TABLE IF NOT EXISTS identity(source TEXT PRIMARY KEY,id INTEGER UNIQUE)"
)
# Separate regional registries must never allocate overlapping integer keys.
offset = (
    ((ord(sample[0]) - 65) * 26 + ord(sample[1]) - 64) * 3000000 if args.region else 0
)
next_id = registry.execute(
    "SELECT coalesce(min(id),?)-1 FROM identity", (-offset,)
).fetchone()[0]


def add(pid, name, region, code, x, y, pop, kind, city=""):
    db.execute(
        "INSERT INTO places VALUES(?,?,?,?,?,?,?,?,?)",
        (pid, name, region, code, x, y, pop, kind, city),
    )
    db.execute("INSERT INTO spatial VALUES(?,?,?,?,?)", (pid, x, x, y, y))
    stats[kind] += 1


def alias(pid, lang, value):
    value = value.strip()
    if 1 <= len(value) <= 200:
        db.execute("INSERT OR IGNORE INTO names VALUES(?,?,?)", (pid, lang, value))


def nearby(x, y, dx, dy):
    return db.execute(
        """SELECT p.* FROM spatial s JOIN places p ON p.id=s.id
        WHERE x1<=? AND x2>=? AND y1<=? AND y2>=?""",
        (x + dx, x - dx, y + dy, y - dy),
    )


def nearest(x, y, code):
    for radius in (0.024, 0.12, 0.6, 2):
        options = [
            p
            for p in nearby(x, y, radius, radius)
            if p[7] == "settlement" and (not code or code == p[3])
        ]
        if options:
            return min(
                options,
                key=lambda p: (
                    ((x - p[4]) * math.cos(math.radians(y))) ** 2 + (y - p[5]) ** 2
                ),
            )
    return None


# High-population districts such as Mokotów are also PPL records.
city_ids = set()
local_lang = {"CZ": "cs", "SK": "sk", "DE": "de", "GB": "en", "US": "en"}.get(sample)
if args.region and local_lang:
    admin_ids = {}
    # Use local division names, including preferred Slovak spellings with accents.
    with zipfile.ZipFile(geo_archive) as archive:
        for line in archive.open(geo + ".txt"):
            r = line.decode().split("\t")
            if r[8] == sample and r[7] == "ADM1" and r[1].strip():
                admin_ids[r[0]] = sample + "." + r[10]
                regions[admin_ids[r[0]]] = r[1].strip()
    if sample == "SK":
        with zipfile.ZipFile(out / "aliases.zip") as archive:
            for line in archive.open("SK.txt"):
                _, pid, lang, name, preferred, *_ = line.decode().split("\t")
                if pid in admin_ids and lang == "sk" and preferred == "1":
                    regions[admin_ids[pid]] = (
                        name if name.lower().endswith(" kraj") else name + " kraj"
                    )
    kinds["BDG"] = "attraction"

if not atlas_area:
    with zipfile.ZipFile(geo_archive) as archive:
        for line in archive.open(geo + ".txt"):
            r = line.decode().split("\t")
            if args.region and r[8] != sample:
                continue
            kind, code = kinds.get(r[7]), countries.get(r[8])
            if (
                args.region
                and local_lang
                and r[7] in ("AREA", "PRK", "PARK", "RESN")
                and re.search(r"\b(?:narodn[iy] park|national ?park)\b", normalize(r[1]))
            ):
                kind = "nationalPark"
            if not kind or code not in context or not r[1].strip() or len(r[1]) > 200:
                continue
            pid = int(r[0])
            if (
                args.region
                and int(r[14] or 0) >= 100000
                and (r[7].startswith("PPLA") or r[7] == "PPLC")
            ):
                city_ids.add(pid)
            if kind == "park" and re.search(
                r"national|nacional|narodowy", r[1], re.IGNORECASE
            ):
                kind = "nationalPark"
            add(
                pid,
                r[1].strip(),
                regions.get(r[8] + "." + r[10], ""),
                code,
                float(r[5]),
                float(r[4]),
                int(r[14] or 0),
                kind,
            )
            db.execute("INSERT INTO sources VALUES(?,?)", ("gn:" + r[0], pid))
            for value in {r[1], r[2], *r[3].split(",")}:
                alias(pid, "", value)
    if not sample or args.region:
        if sample not in ("UM","TF","AQ","HM","BV") and stats["settlement"] < (1 if sample else 1000000):
            raise ValueError("Incomplete GeoNames dump")
        with zipfile.ZipFile(
            out / "aliases.zip" if args.region else cache / "alternateNamesV2.zip"
        ) as archive:
            for line in archive.open(
                sample + ".txt" if args.region else "alternateNamesV2.txt"
            ):
                _, pid, lang, value, *_ = line.decode().split("\t")
                if (
                    lang in ("link", "post", "iata", "icao", "faac")
                    or not db.execute("SELECT 1 FROM places WHERE id=?", (pid,)).fetchone()
                ):
                    continue
                if lang == "wkdt":
                    db.execute("INSERT OR IGNORE INTO wiki VALUES(?,?)", (value, int(pid)))
                else:
                    alias(int(pid), lang, value)
db.commit()
print("GeoNames", stats, flush=True)
# A district may be closer than the city centre. Include the nearby city as
# search context only, without changing the displayed address.
db.execute("CREATE TEMP TABLE city_centres(id INTEGER PRIMARY KEY)")
db.executemany("INSERT INTO city_centres VALUES(?)", ((pid,) for pid in city_ids))
cities = (
    list(
        db.execute(
            """SELECT p.name || ' ' || coalesce(group_concat(n.name, ' '), ''),x,y
            FROM places p LEFT JOIN names n ON n.id=p.id AND n.lang IN ('pl','en',?)
            WHERE kind='settlement' AND pop>=100000 AND p.id IN (SELECT id FROM city_centres) GROUP BY p.id""",
            (local_lang,),
        )
    )
    if args.region
    else []
)
city_tree = STRtree([Point(x, y) for _, x, y in cities])


def city_context(x, y):
    if not cities:
        return ""
    name, lon, lat = cities[city_tree.nearest(Point(x, y))]
    distance = math.hypot((x - lon) * math.cos(math.radians(y)), y - lat) * 111
    return name if distance < 12 else ""


tags = {
    "boundary": {"national_park": "nationalPark", "protected_area": "reserve"},
    "leisure": {"park": "park", "nature_reserve": "reserve", "garden": "park"},
    "tourism": {
        "attraction": "attraction",
        "museum": "museum",
        "viewpoint": "viewpoint",
        "zoo": "attraction",
        "theme_park": "attraction",
        "aquarium": "attraction",
        "gallery": "museum",
    },
    "natural": {
        "peak": "mountain",
        "volcano": "mountain",
        "beach": "beach",
        "cave_entrance": "nature",
        "cape": "beach",
    },
    "waterway": {"waterfall": "water"},
    "water": {"lake": "water"},
    "place": {"island": "island", "islet": "island"},
    "amenity": {"arts_centre": "attraction", "planetarium": "attraction"},
    "historic": {},
}
factory = osmium.geom.WKBFactory()
review = (out / "review.csv").open("w")
report = csv.writer(review)


# For the planet, prefilter with osmium tags-filter (including referenced nodes).
def process_pbf(path):
    processor = (
        osmium.FileProcessor(path)
        .with_locations("flex_mem" if sample else "sparse_file_array")
        .with_areas()
    )
    yield from processor.with_filter(osmium.filter.KeyFilter(*tags))


def objects():
    # A boundary relation can be present in several extracts without any
    # individual extract containing all its ways. Retry only missing areas.
    fragments = {}
    complete = set()
    for path in inputs:
        if args.region:
            regional.space(2**30)
        for obj in process_pbf(path):
            if len(inputs) > 1:
                if obj.is_relation() and obj.tags.get("type") in (
                    "multipolygon",
                    "boundary",
                ):
                    fragments.setdefault(obj.id, []).append(path)
                elif obj.is_area() and not obj.from_way():
                    complete.add(obj.orig_id())
            yield obj

    missing = {
        rid
        for rid, parts in fragments.items()
        if rid not in complete and len(parts) > 1
    }
    if not missing:
        return
    paths = sorted({path for rid in missing for path in fragments[rid]})
    regional.space(2**30)
    with tempfile.TemporaryDirectory(dir=out) as folder:
        joined = Path(folder) / "boundaries.osm.pbf"
        # Large groups are merged on disk. Keep only the newest version of
        # shared objects if the regional snapshots straddle a daily update.
        if sum(path.stat().st_size for path in paths) > 32 * 2**20:
            regional.merge_large(paths, Path(folder), joined)
        else:
            reader = osmium.MergeInputReader()
            for path in paths:
                reader.add_file(str(path))
            with osmium.SimpleWriter(joined) as writer:
                reader.apply(writer)
            del reader
        for obj in process_pbf(joined):
            if obj.is_area() and not obj.from_way() and obj.orig_id() in missing:
                missing.remove(obj.orig_id())
                stats["reassembled"] += 1
                yield obj
        stats["incomplete cross-region areas"] = len(missing)


for obj in objects():
    if not (obj.is_node() or obj.is_area()):
        continue
    t = dict(obj.tags)
    name = t.get("name", t.get("name:en", "")).strip()
    if not name or len(name) > 200:
        continue
    kind = next(
        (values[t[k]] for k, values in tags.items() if t.get(k) in values), None
    )
    if t.get("historic") and t["historic"] != "no" and kind in (None, "attraction"):
        kind = "historic"
    if not kind:
        continue
    if (
        args.region
        and local_lang
        and kind in ("reserve", "park")
        and re.search(r"\b(?:narodn[iy] park|national ?park)\b", normalize(name))
    ):
        kind = "nationalPark"
    area = None
    if obj.is_node():
        source = "osm:n:" + str(obj.id)
        point = Point(obj.location.lon, obj.location.lat)
    else:
        source = ("osm:w:" if obj.from_way() else "osm:r:") + str(obj.orig_id())
        try:
            area = from_wkb(factory.create_multipolygon(obj))
            point = area.representative_point()
        except (RuntimeError, ValueError, GEOSException):
            stats["invalid geometry"] += 1
            continue
    if source in prior["published"]:
        stats["already published"] += 1
        continue
    if db.execute("SELECT 1 FROM sources WHERE source=?", (source,)).fetchone():
        stats["overlap"] += 1
        continue
    x, y = point.x, point.y
    code = countries.get(t.get("addr:country", "").upper())
    if ownership:
        code = ownership.country(point, code)
        if atlas_area == "ATC":
            # The dedicated extract includes all islands and marine reserves.
            code = "ATC"
        # Match the existing country assignments of the GeoNames settlements.
        if sample in ("CC","CX") and code == "IOA":
            code = "AUS"
        # Tiny outer islands are sometimes absent from the atlas polygons.
        # Only accept unmatched points in single-jurisdiction island extracts.
        if not code and sample in ("BV","HM","CC","CX","TK","MH","FM","KI","TV","FJ","CK","PN","WF","PW","NR","NU","TO","WS","VU","SB","IO","MV","NF"):
            code = countries[sample]
        if not code:
            stats["unmapped"] += 1
            continue
    elif code not in context:
        code = next(
            (codes[i] for i in borders.query(point, predicate="intersects")), None
        )
    if args.region and code and code != countries[sample]:
        stats["outside"] += 1
        continue
    town = nearest(x, y, code)
    if not code and town:
        code = town[3]
    if code not in context:
        stats["unmapped"] += 1
        continue
    names = [("", name)]
    for key, val in t.items():
        if key.split(":")[0] in (
            "name",
            "official_name",
            "alt_name",
            "old_name",
            "loc_name",
            "short_name",
        ):
            names.extend((key.partition(":")[2], v.strip()) for v in val.split(";"))
    terms = {normalize(v) for _, v in names}
    direct = db.execute(
        "SELECT id FROM sources WHERE source=? UNION SELECT id FROM wiki WHERE q=?",
        ("gn:" + t.get("geonames:id", t.get("geonames", "")), t.get("wikidata", "")),
    ).fetchall()
    ids = {i for (i,) in direct}
    if not ids:
        dx = dy = 0.002
        if area is not None:
            a, b, c, d = area.bounds
            dx, dy = max(dx, x - a, c - x), max(dy, y - b, d - y)
        for pid, title, _, country, lon, lat, _, category, _ in nearby(x, y, dx, dy):
            if country != code or not (
                category == kind
                or {category, kind} <= {"park", "reserve", "nationalPark"}
            ):
                continue
            distance = (
                math.hypot((x - lon) * math.cos(math.radians(y)), y - lat) * 111000
            )
            if distance > 100 and (area is None or not area.covers(Point(lon, lat))):
                continue
            if any(
                normalize(v) in terms
                for (v,) in db.execute("SELECT name FROM names WHERE id=?", (pid,))
            ):
                ids.add(pid)
    old = registry.execute(
        "SELECT id FROM identity WHERE source=?", (source,)
    ).fetchone()
    if len(ids) > 1:
        report.writerow([source, name, *sorted(ids)])
        stats["ambiguous"] += 1
    if source in prior.get("fixed", {}):
        pid = prior["fixed"][source]
        if sample != "SJ" or pid >= 0:
            raise ValueError("Invalid inherited Norwegian ID")
    elif len(ids) == 1:
        pid = ids.pop()
        stats["merged"] += 1
    else:
        if not old:
            if args.region and next_id < -offset - 3000000:
                raise ValueError("Regional ID range exhausted")
            registry.execute("INSERT INTO identity VALUES(?,?)", (source, next_id))
            old = (next_id,)
            next_id -= 1
        pid = old[0]
    city = t.get("addr:city") or (town[1] if town else "")
    if not db.execute("SELECT 1 FROM places WHERE id=?", (pid,)).fetchone():
        add(
            pid,
            name,
            t.get("addr:state") or (town[2] if town else ""),
            code,
            x,
            y,
            0,
            kind,
            city,
        )
    elif city:
        db.execute("UPDATE places SET city=? WHERE id=? AND city=''", (city, pid))
    db.execute("INSERT INTO sources VALUES(?,?)", (source, pid))
    if t.get("wikidata"):
        db.execute("INSERT OR IGNORE INTO wiki VALUES(?,?)", (t["wikidata"], pid))
    for lang, val in names:
        alias(pid, lang, val)
    stats["osm"] += 1
# Reuse the published Norwegian place ID for a new, unambiguous GeoNames
# match. Keep every alternate name and source. Ambiguous links stay separate.
for new,existing in prior.get("merge",{}).items():
    if sample!="SJ" or not db.execute("SELECT 1 FROM places WHERE id=?", (existing,)).fetchone():
        raise ValueError("Missing Norwegian place")
    db.execute("INSERT OR IGNORE INTO names SELECT ?,lang,name FROM names WHERE id=?", (existing,new))
    db.execute("UPDATE sources SET id=? WHERE id=?", (existing,new))
    db.execute("DELETE FROM names WHERE id=?", (new,))
    db.execute("DELETE FROM spatial WHERE id=?", (new,))
    db.execute("DELETE FROM places WHERE id=?", (new,))
    stats["inherited merges"]+=1
# Preserve previously published records missing from the new national ZIP.
# Add them after matching so outlying territories cannot affect attribution.
for item in prior["retain"]:
    p = item["place"]
    pid = p["id"]
    if pid <= 0 or p["country_code"] != countries[sample]:
        raise ValueError("Invalid retained place")
    if db.execute("SELECT 1 FROM places WHERE id=?", (pid,)).fetchone():
        continue
    add(pid,p["name"],p["region"],p["country_code"],p["longitude"],p["latitude"],
        p["population"],p["kind"],p["city"])
    db.execute("INSERT INTO sources VALUES(?,?)", ("gn:"+str(pid),pid))
    alias(pid,"",p["name"])
    for term, variants in item["names"]:
        if not variants:
            alias(pid,"",term)
        for language, value in variants:
            alias(pid,language,value)
    stats["retained"] += 1
registry.commit()
db.commit()
review.close()
print("Combined", stats, flush=True)

# Stage in a separate schema. The generated artifact never changes live tables.
if not sample and stats["osm"] < 100000:
    raise ValueError("Incomplete planet extract")
tables = ["places", "place_names", "place_sources", "place_tokens", "place_words"]
tmp = out / "catalog.partial"
with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=3) as f:

    def sql(statement):
        print(statement, file=f)

    writer = csv.writer(f, quoting=csv.QUOTE_ALL, lineterminator="\n")
    schema = "regional_catalog" if args.region else "incoming_catalog"
    # These inputs supplement existing parent countries. Do not expose them
    # to the country replacement script as full French or Dutch releases.
    if atlas_area or args.region and sample in ("GF","GP","MQ","BQ","TK","UM","CC","CX","GI","SJ","RE","YT","BV"):
        schema = "supplement_catalog"
    sql(f"BEGIN; CREATE SCHEMA {schema}; SET LOCAL search_path={schema},public;")
    if args.region:
        code = countries[sample]
        if not re.fullmatch("[A-Z]{3}", code) or stats["osm"] == 0:
            raise ValueError("Invalid region")
        sql(
            f"CREATE TABLE regional_release(code text PRIMARY KEY); INSERT INTO regional_release VALUES ('{code}');"
        )
    for table in tables:
        sql(f"CREATE TABLE {table} (LIKE public.{table} INCLUDING ALL);")
    sql(
        "COPY places(id,name,region,country_code,longitude,latitude,population,kind,city,context) FROM STDIN CSV;"
    )
    for pid, name, region, code, x, y, pop, kind, city in db.execute(
        "SELECT * FROM places"
    ):
        if not city and kind != "settlement":
            town = nearest(x, y, code)
            if town:
                city = town[1]
        writer.writerow(
            [
                pid,
                name,
                region,
                code,
                x,
                y,
                pop,
                kind,
                city,
                " ".join(
                    dict.fromkeys(
                        normalize(
                            " ".join([city, region, context[code], city_context(x, y)])
                        ).split()
                    )
                ),
            ]
        )
    sql(r"\.")
    sql("COPY place_names(term,place_id,aliases) FROM STDIN CSV;")

    for pid, group in groupby(
        db.execute("SELECT id,lang,name FROM names ORDER BY id"), key=lambda row: row[0]
    ):
        variants = {}
        for _, lang, value in group:
            term = normalize(value)
            if term:
                variants.setdefault(term, []).append((lang, value))
        for term, values in variants.items():
            localized = {v for lang, v in values if lang}
            values = [(lang, v) for lang, v in values if lang or v not in localized]
            writer.writerow([term, pid, json.dumps(values, ensure_ascii=False)])
    sql(r"\.")
    sql("COPY place_sources(source,place_id) FROM STDIN CSV;")
    writer.writerows(db.execute("SELECT * FROM sources"))
    sql(r"\.")
    sql("""
      INSERT INTO place_tokens SELECT DISTINCT token,place_id FROM place_names
        CROSS JOIN LATERAL unnest(string_to_array(term,' ')) token WHERE length(token)>=2;
      INSERT INTO place_words SELECT DISTINCT token FROM place_tokens WHERE length(token)>=4;
      ALTER TABLE places ADD FOREIGN KEY(country_code) REFERENCES public.countries(code);
      ALTER TABLE place_names ADD FOREIGN KEY(place_id) REFERENCES places(id) ON DELETE CASCADE;
      ALTER TABLE place_sources ADD FOREIGN KEY(place_id) REFERENCES places(id);
      ALTER TABLE place_tokens ADD FOREIGN KEY(place_id) REFERENCES places(id);
    """)
    for table in tables:
        sql(f"ANALYZE {table};")
    if not sample:
        sql(
            "CREATE TABLE global_release (built_at timestamptz DEFAULT now()); INSERT INTO global_release DEFAULT VALUES;"
        )
    sql("COMMIT;")
artifact = out / "catalog.sql.gz"
tmp.replace(artifact)


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


files = [
    *inputs,
    *([] if atlas_area else [geo_archive]),
    cache / "countryInfo.txt",
    cache / "admin1CodesASCII.txt",
    Path("public/geo/countries.json"),
    Path("src/i18n/countries.json"),
    artifact,
    out / "identity.sqlite",
    out / "review.csv",
]
if args.region:
    if not atlas_area:
        files.extend([out / "aliases.zip", out / "progress.json"])
    if continuity.exists():
        files.append(continuity)
if not sample:
    files.append(cache / "alternateNamesV2.zip")
(out / "manifest.json").write_text(
    json.dumps(
        {
            "scope": sample or "planet",
            "boundaries": {str(p):digest(p) for p in ownership.files} if ownership else {},
            "version": digest(artifact)[:16],
            "counts": stats,
            "sha256": {
                str(p) if p.name == "countries.json" else p.name: digest(p)
                for p in files
            },
        },
        indent=2,
    )
)
print("Ready", artifact)
