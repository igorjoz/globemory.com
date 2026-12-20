"""Rebuild the range-readable vector archive. Run from the repository root."""
import gzip
import json
import subprocess

from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import write
from pathlib import Path
from atlas_geometry import cache, catalog, load

(cache / 'land.json').write_text(json.dumps(catalog))

for name in ['ocean', 'lakes', 'lakes_europe', 'lakes_north_america', 'lakes_australia', 'rivers_lake_centerlines', 'rivers_europe', 'rivers_north_america', 'rivers_australia']:
    load(name)

dest = Path('public/geo/topography-v2.pmtiles')
temp = cache / dest.name
with write(temp) as archive, subprocess.Popen(
    ['node', 'scripts/vector-tiles.mjs'], stdout=subprocess.PIPE, text=True
) as process:
    for line in process.stdout:
        z, x, y, data = line.split()
        archive.write_tile(zxy_to_tileid(int(z), int(x), int(y)),
                           gzip.compress(bytes.fromhex(data), mtime=0))
    if process.wait():
        raise RuntimeError('Vector tile generation failed')
    archive.finalize({'tile_type': TileType.MVT, 'tile_compression': Compression.GZIP},
                     {'vector_layers': [{'id': key} for key in ['land', 'rivers', 'lakes']]})
temp.replace(dest)
