"""Prepare GeoNames cities500 for a transactional import via psql."""
import csv
import json
from pathlib import Path
import unicodedata
import urllib.request
import zipfile

cache = Path(".cache/places")
cache.mkdir(exist_ok=True, parents=True)
for filename in ("cities500.zip", "countryInfo.txt", "admin1CodesASCII.txt"):
    path = cache / filename
    if not path.exists():
        tmp = path.with_suffix(".part")
        urllib.request.urlretrieve("https://download.geonames.org/export/dump/" + filename, tmp)
        tmp.replace(path)


def rows(name):
    with (cache / name).open(encoding="utf-8") as f:
        for line in f:
            if line.strip() and not line.startswith("#"):
                yield line.strip().split("\t")


def normalize(value):
    decomposed = unicodedata.normalize("NFD", value.lower().strip())
    return "".join(c for c in decomposed if not unicodedata.category(c).startswith("M")).replace("ł", "l").replace("ø", "o")


regions = {r[0]: r[1] for r in rows("admin1CodesASCII.txt")}
countries = {r[0]: r[1] for r in rows("countryInfo.txt")}
countries.update(AX="ALD", BQ="NLD", CC="AUS", CX="AUS", EH="SAH", GF="FRA",
                 GI="GBR", GP="FRA", XK="KOS", MQ="FRA", PS="PSX", RE="FRA",
                 SS="SDS", SJ="NOR", TK="NZL", YT="FRA")
codes = {f["properties"]["code"] for f in json.loads(Path("public/geo/countries.json").read_text())["features"]}
count = 0
with zipfile.ZipFile(cache / "cities500.zip") as archive, (cache / "import.tmp").open("w", encoding="utf-8") as output:
    print("""BEGIN;
CREATE TEMP TABLE incoming (LIKE places, aliases jsonb) ON COMMIT DROP;
COPY incoming FROM STDIN WITH (FORMAT csv);""", file=output)
    writer = csv.writer(output, quoting=csv.QUOTE_ALL, lineterminator="\n")
    for line in archive.open("cities500.txt"):
        row = line.decode().split("\t")
        country = countries[row[8]]
        if country not in codes:
            raise ValueError(country)
        region = regions.get(row[8] + "." + row[10], "")
        aliases = {normalize(n) for n in [row[1], row[2], *row[3].split(",")]}
        writer.writerow([row[0], row[1], region, country, row[5], row[4], row[14],
                         json.dumps(sorted(a for a in aliases if 2 <= len(a) <= 200), ensure_ascii=False)])
        count += 1
    if count < 150000:
        raise ValueError("Incomplete cities500 dataset")
    print(r"""\.
TRUNCATE place_names, places;
INSERT INTO places SELECT id,name,region,country_code,longitude,latitude,population FROM incoming;
INSERT INTO place_names SELECT jsonb_array_elements_text(aliases),id FROM incoming;
ANALYZE places;
ANALYZE place_names;
COMMIT;""", file=output)
(cache / "import.tmp").replace(cache / "import.sql")
print("Prepared", count, "places")
