"""Generate the statistics catalog from unrounded topographic geometry."""
import json
from pathlib import Path

from pyproj import Geod
from shapely import STRtree, make_valid, union_all
from shapely.geometry import shape
from shapely.geometry.polygon import orient

from atlas_geometry import catalog, load, version

geod = Geod(ellps='WGS84')


def area(geometry):
    if geometry.is_empty:
        return 0
    if geometry.geom_type == 'Polygon':
        return abs(geod.geometry_area_perimeter(orient(geometry))[0]) / 1e6
    return sum(area(part) for part in getattr(geometry, 'geoms', []))


lakes = STRtree([make_valid(shape(f['geometry']))
                 for layer in ['lakes', 'lakes_europe', 'lakes_north_america', 'lakes_australia']
                 for f in load(layer)])
lands = [shape(f['geometry']) for f in catalog]
index = STRtree(lands)
countries = {}
for i, land in enumerate(lands):
    code = catalog[i]['properties']['code']
    for j in index.query(land, predicate='intersects'):
        if i < j:
            assert area(land.intersection(lands[j])) < 0.000001, (code, j)
    water = union_all(lakes.geometries.take(lakes.query(land, predicate='intersects')))
    value = area(land.difference(water))
    assert code not in countries and 0 < value <= area(land) + 0.001, code
    countries[code] = {'landAreaKm2': round(value, 6)}

data = dict(source='Natural Earth 1:10m, WGS84', sourceVersion=version,
            calculationVersion=1, countries=countries)
Path('src/data/landAreas.json').write_text(json.dumps(data, sort_keys=True, indent=2) + '\n')
