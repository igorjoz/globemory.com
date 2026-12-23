"""Rebuild the uncharted island on the 404 page. Run from the repository root."""
import json
import math
from pathlib import Path

from shapely import LineString, Point, affinity, unary_union

LON, LAT = -40.4, -40.4
# One unit is a degree of latitude. The digits touch, so they form one island.
four = [(3.2, 0), (3.2, 7), (0, 2.4), (4.4, 2.4)]
zero = affinity.translate(affinity.scale(Point(0, 0).buffer(1, 48), 2, 3.5), 7.4, 3.5)
strokes = unary_union([
    LineString(four),
    zero.exterior,
    LineString([(x + 10.4, y) for x, y in four]),
])


def warp(x, y):
    # The same smooth displacement for every ring keeps the contours nested.
    dx = 0.13 * math.sin(2.1 * y + 0.7 * x) + 0.07 * math.sin(4.9 * y - 2.3 * x + 1)
    dy = 0.13 * math.sin(1.9 * x - 0.8 * y + 2) + 0.07 * math.sin(5.3 * x + 2.7 * y)
    return x + dx, y + dy


def place(x, y):
    x, y = warp(x, y)
    return (round(LON + (x - 7.4) / math.cos(math.radians(LAT)), 3), round(LAT + y - 3.5, 3))


def shape(radius):
    area = strokes.buffer(radius, 12).segmentize(0.2)
    # High contours split into separate summits. The coast must not.
    parts = getattr(area, 'geoms', [area])
    assert radius < 0.8 or len(parts) == 1, 'The island must stay in one piece'
    rings = [[place(x, y) for x, y in ring.coords]
             for part in parts for ring in (part.exterior, *part.interiors)]
    return [list(LineString(ring).simplify(0.015).coords) for ring in rings]


def feature(kind, rings, polygon=False):
    geometry = ({'type': 'Polygon', 'coordinates': rings} if polygon
                else {'type': 'MultiLineString', 'coordinates': rings})
    return {'type': 'Feature', 'properties': {'kind': kind}, 'geometry': geometry}


coast = shape(0.82)
features = [
    feature('shelf', shape(1.75)[:1], True),
    feature('depth', [*shape(1.75)[:1], *shape(1.25)[:1]]),
    feature('land', coast, True),
    feature('coast', coast),
    feature('contour', [ring for radius in (0.6, 0.4, 0.2) for ring in shape(radius)]),
]
Path('src/globe/island.json').write_text(
    json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':')) + '\n')
