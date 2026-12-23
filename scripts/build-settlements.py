"""Build the regional label archive from the GeoNames cities500 extract."""
from base64 import b64decode
import gzip
import json
import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import write

# A single tile level keeps the archive small. MapLibre filters labels on overzoom.
zoom = 7
extent = 8192
tiles = {}
base = {}
for feature in json.loads(Path("public/geo/detail.json").read_text())["features"]:
    if feature["geometry"]["type"] == "Point":
        base.setdefault(feature["properties"]["name"], []).append(feature["geometry"]["coordinates"])

with ZipFile(".cache/places/cities500.zip") as source, source.open("cities500.txt") as rows:
    for row in rows:
        fields = row.decode().split("\t")
        name, kind, pop = fields[1], fields[7], int(fields[14])
        lat, lon = float(fields[4]), float(fields[5])
        if kind not in {"PPL", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLA5", "PPLC"} or abs(lat) > 85:
            continue
        if any(abs(x-lon) < .12 and abs(y-lat) < .12 for x, y in base.get(name, [])):
            continue
        if kind in {"PPLC", "PPLA", "PPLA2"} or pop >= 30000:
            start = 7
        elif pop >= 8000 or kind == "PPLA3":
            start = 8
        elif pop >= 2000 or kind == "PPLA4":
            start = 9
        elif pop >= 500:
            start = 10
        else:
            continue
        x = (lon + 180) / 360 * 2**zoom
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2**zoom
        tile = zxy_to_tileid(zoom, int(x), int(y))
        tiles.setdefault(tile, []).append([
            int(x * extent) % extent, int(y * extent) % extent, name, start, pop
        ])

encoder = """
import vtpbf from 'vt-pbf'
import {createInterface} from 'node:readline'
for await (const line of createInterface({input:process.stdin})) {
  const features = JSON.parse(line).map(([x,y,name,start,pop]) => ({
    type:1, geometry:[[x,y]], tags:{name,start,pop}
  }))
  console.log(Buffer.from(vtpbf.fromGeojsonVt({settlements:{features}},
    {version:2,extent:8192})).toString('base64'))
}
"""

dest = Path("public/geo/settlements-v1.pmtiles")
with TemporaryDirectory(dir=dest.parent) as tmp:
    source = Path(tmp) / "points"
    with source.open("w") as data:
        for tile in sorted(tiles):
            print(json.dumps(tiles[tile]), file=data)
    target = Path(tmp) / dest.name
    with source.open() as data, write(target) as archive, subprocess.Popen(
        ["node", "--input-type=module", "-e", encoder], stdin=data, stdout=subprocess.PIPE
    ) as process:
        for tile, line in zip(sorted(tiles), process.stdout, strict=True):
            archive.write_tile(tile, gzip.compress(b64decode(line), mtime=0))
        if process.wait():
            raise RuntimeError("Could not encode settlements")
        archive.finalize({"tile_type": TileType.MVT, "tile_compression": Compression.GZIP},
                         {"vector_layers": [{"id": "settlements"}]})
    target.replace(dest)
print(sum(map(len, tiles.values())), "settlements in", len(tiles), "tiles")
