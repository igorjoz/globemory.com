"""Verify the frozen country artifact before staging it or copying its registry."""
import json
import sys
from pathlib import Path

import region

iso = sys.argv[1]
country = {"CH": "switzerland", "DE": "germany", "GB": "united-kingdom", "US": "us", **json.loads(Path("scripts/europe.json").read_text()), **json.loads(Path("scripts/americas.json").read_text()), **json.loads(Path("scripts/asia-oceania.json").read_text()), **json.loads(Path("scripts/remaining.json").read_text()), **region.atlas_areas}[iso]
out = region.cache / "regions" / iso
manifest = json.loads((out / "manifest.json").read_text())
if manifest["scope"] != iso or not manifest["counts"]["osm"]:
    raise ValueError("Invalid country artifact")
if (out / "continuity.json").exists() and "continuity.json" not in manifest["sha256"]:
    raise ValueError("Continuity data not yet included")
for name, checksum in manifest.get("boundaries", {}).items():
    path = Path(name)
    if not path.resolve().is_relative_to(region.cache.resolve()) or region.digest(path) != checksum:
        raise ValueError(f"Invalid boundary input {name}")
atlas_files = {}
if iso in region.atlas_areas:
    atlas_files = {p.name:p for p in region.atlas_inputs(iso)}
    parts = list(atlas_files)
    if not set(parts).issubset(manifest["sha256"]):
        raise ValueError("Missing atlas inputs")
else:
    index = {
        f["properties"]["id"]: f["properties"]
        for f in json.loads((out / "index.json").read_text())["features"]
    }
    if country.startswith("https://download.openstreetmap.fr/extracts/"):
        key="osmfr-"+iso.lower()
        index[key]={"urls":{"pbf":country}}
        country=key
    parts = region.select_parts(country, index, iso)
    progress = json.loads((out / "progress.json").read_text())
    if set(parts) != set(progress):
        raise ValueError("Incomplete coverage")
    for name in parts:
        path = region.part_path(out, name)
        if progress[name]["url"] != index[name]["urls"]["pbf"] or progress[name]["sha256"] != manifest["sha256"][path.name]:
            raise ValueError(name)
for name in ["catalog.sql.gz", "identity.sqlite"] + ([] if atlas_files else ["geo.zip", "aliases.zip", "progress.json"]):
    if name not in manifest["sha256"]:
        raise ValueError(name)
for name, expected in manifest["sha256"].items():
    if name in ("public/geo/countries.json", "src/i18n/countries.json"):
        path = Path(name)
    elif name in ("countryInfo.txt", "admin1CodesASCII.txt"):
        path = region.cache / name
    elif name in atlas_files:
        path = atlas_files[name]
    elif Path(name).name == name:
        path = out / name
    else:
        raise ValueError(name)
    if region.digest(path) != expected:
        raise ValueError(f"Checksum mismatch: {path}")
print(iso, manifest["version"], len(parts), "parts", manifest["counts"])
