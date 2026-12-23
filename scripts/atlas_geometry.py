import json
from pathlib import Path
from urllib.request import urlretrieve

from shapely import make_valid, union_all
from shapely.geometry import shape, mapping

cache = Path('.cache/terrain/data')
cache.mkdir(parents=True, exist_ok=True)
version = 'v5.1.2'
base = f'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{version}/geojson/'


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
    'KAZ': ['KAB'], 'GBR': ['GIB'], 'FIN': ['ALD'], 'USA': ['UMI'], 'AUS': ['CSI'], 'FRA': ['CLP']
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
