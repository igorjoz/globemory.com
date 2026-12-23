"""Generate detailed, atlas-aligned country polygons for regional attribution."""
import json
from pathlib import Path
from urllib.request import urlretrieve

from shapely import get_parts
from shapely.geometry import shape, mapping
from atlas_geometry import catalog

cache = Path(".cache/places")
cache.mkdir(exist_ok=True, parents=True)
vat = cache / "VAT.geojson"
if not vat.exists():
    urlretrieve(
        "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/VAT/ADM0/geoBoundaries-VAT-ADM0.geojson",
        vat,
    )
features = []
for f in catalog:
    code = f["properties"]["code"]
    for geometry in get_parts(shape(f["geometry"])):
        if geometry.geom_type == "Polygon":
            features.append([code, mapping(geometry)])
(cache / "borders.json").write_text(json.dumps(features, separators=(",", ":")))
