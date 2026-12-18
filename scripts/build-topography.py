"""Rebuild the range-readable vector archive. Run from the repository root."""
import gzip
import json
import subprocess
from pathlib import Path
from urllib.request import urlretrieve

from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import write
from shapely import make_valid, union_all
from shapely.geometry import shape, mapping

cache = Path('.cache/terrain/data')
cache.mkdir(parents=True, exist_ok=True)
base = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'


def load(name):
    path = cache / (name + '.json')
    if not path.exists():
        urlretrieve(base + 'ne_10m_' + name + '.geojson', path)
    return json.loads(path.read_text())['features']


def boundaries(name):
    return {f['properties']['ADM0_A3']: shape(f['geometry']) for f in load(name)}


countries = boundaries('admin_0_countries')
alternate = boundaries('admin_0_countries_gbr')
# Preserve the atlas assignments for Crimea, Western Sahara and Golan Heights.
for code in ['RUS', 'UKR', 'MAR', 'SAH']:
    countries[code] = alternate[code]
golan = countries['ISR'].difference(alternate['ISR'])
countries['ISR'] = alternate['ISR']
countries['SYR'] = countries['SYR'].union(golan)
for parent, parts in {
    'SOM': ['SOL'], 'CYP': ['CYN', 'CNM', 'ESB', 'WSB'], 'CUB': ['USG'],
    'KAZ': ['KAB'], 'GBR': ['GIB'], 'USA': ['UMI'], 'AUS': ['CSI'], 'FRA': ['CLP']
}.items():
    countries[parent] = union_all([countries[c] for c in [parent, *parts]])

catalog = json.loads(Path('public/geo/countries.json').read_text())['features']
for feature in catalog:
    geometry = make_valid(countries[feature['properties']['code']])
    if geometry.geom_type == 'GeometryCollection':
        geometry = union_all([g for g in geometry.geoms if 'Polygon' in g.geom_type])
    assert not geometry.is_empty
    feature['geometry'] = mapping(geometry)
    feature['bbox'] = geometry.bounds
(cache / 'land.json').write_text(json.dumps(catalog))

for name in ['ocean', 'lakes', 'lakes_europe', 'lakes_north_america', 'lakes_australia', 'rivers_lake_centerlines', 'rivers_europe', 'rivers_north_america', 'rivers_australia']:
    load(name)

dest = Path('public/geo/topography-v1.pmtiles')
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
