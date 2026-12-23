"""Resumable, one-at-a-time Geofabrik download and reference-complete POI filter."""

import argparse
import fcntl
import hashlib
import json
import re
import resource
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from zipfile import ZipFile

import osmium

cache = Path(".cache/places")
reserve = 8 * 2**30
limit = 2**30
filters = {
    "boundary": {"national_park", "protected_area"},
    "leisure": {"park", "nature_reserve", "garden"},
    "tourism": {
        "attraction",
        "museum",
        "viewpoint",
        "zoo",
        "theme_park",
        "aquarium",
        "gallery",
    },
    "natural": {"peak", "volcano", "beach", "cave_entrance", "cape"},
    "waterway": {"waterfall"},
    "water": {"lake"},
    "place": {"island", "islet"},
    "amenity": {"arts_centre", "planetarium"},
    "historic": set(),
}


def space(extra=0):
    free = shutil.disk_usage(cache).free
    if free < reserve + extra:
        raise RuntimeError("Insufficient disk space for this batch")
    return free


def download(url, path, expected=None):
    if not url.startswith(
        ("https://download.geofabrik.de/", "https://download.geonames.org/", "https://download.openstreetmap.fr/extracts/")
    ):
        raise ValueError(url)
    tmp = path.with_suffix(".partial")
    maximum = 1152 * 2**20 if url.endswith("/sweden-latest.osm.pbf") else limit
    if url.endswith("/quebec-latest.osm.pbf"):
        maximum = 1152 * 2**20
    if url.endswith(".osm.pbf") and ("/asia/" in url or "/australia-oceania/" in url):
        maximum = 3 * limit
    space(maximum + 2**30)
    subprocess.run(
        [
            "curl",
            "-fsSL",
            "--retry",
            "3",
            "--max-filesize",
            str(maximum),
            "--max-time",
            "3600",
            url,
            "-o",
            str(tmp),
        ],
        check=True,
    )
    if not tmp.stat().st_size:
        raise ValueError("Empty download: " + url)
    if path.name=="index.json" and not json.loads(tmp.read_text()).get("features"):
        raise ValueError("Invalid region index")
    if expected and digest(tmp, "md5") != expected:
        raise ValueError("Geofabrik checksum mismatch: " + url)
    tmp.replace(path)


def digest(path, method="sha256"):
    with path.open("rb") as f:
        return hashlib.file_digest(f, method).hexdigest()


def lock_import(iso=None):
    # Keep one build in flight through the final SQLite commit and SQL export.
    cache.mkdir(parents=True, exist_ok=True)
    if iso and not re.fullmatch("[A-Z]{2}",iso): raise ValueError(iso)
    handle = (cache / (f"region-{iso}.lock" if iso else "region.lock")).open("a")
    fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    return handle


def select_parts(country, regions, iso=None):
    if iso == "SM" and country == "italy":
        regions["san-marino"] = {"urls":{"pbf":"https://download.openstreetmap.fr/extracts/europe/san_marino.osm.pbf"}}
        return ["san-marino"]

    def children(parent):
        return sorted(
            k for k, v in regions.items()
            if v.get("parent") == parent and v["urls"].get("pbf")
        )

    parts = children(country) or [country]
    if iso in ("SM","VA","AX","GG","JE","IM","XK"):
        parts = {"VA":["centro"],"SM":["san-marino"]}.get(iso,[country])
    elif country == "china":
        parts = [p for p in parts if p not in {"hong-kong","macau"}]
    elif country == "australia":
        parts = [p for p in parts if p not in {"christmas-island","cocos-islands","norfolk-island","heard-mcdonald"}]
    elif country == "canada":
        regions["yukon"]["urls"]["pbf"] = "https://download.openstreetmap.fr/extracts/north-america/canada/yukon.osm.pbf"
        districts = children("british-columbia")
        if len(parts)!=13 or len(districts)!=6:
            raise ValueError("Incomplete Canadian provinces or districts")
        north = children("nunavut")
        if north != ["kitikmeot","kivalliq","qikiqtaaluk"]:
            raise ValueError("Incomplete Nunavut coverage")
        parts = sorted((set(parts) - {"british-columbia","nunavut"}) | set(districts) | set(north))
    elif country == "france":
        parts = [p for p in parts if p not in {"guadeloupe","guyane","martinique","mayotte","reunion"}]
    elif country == "spain":
        parts.append("canary-islands")
    elif country == "portugal":
        parts.append("azores")
    elif country == "us":
        states = {
            "alabama", "alaska", "arizona", "arkansas", "california", "colorado",
            "connecticut", "delaware", "district-of-columbia", "florida", "georgia",
            "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky",
            "louisiana", "maine", "maryland", "massachusetts", "michigan",
            "minnesota", "mississippi", "missouri", "montana", "nebraska",
            "nevada", "new-hampshire", "new-jersey", "new-mexico", "new-york",
            "north-carolina", "north-dakota", "ohio", "oklahoma", "oregon",
            "pennsylvania", "rhode-island", "south-carolina", "south-dakota",
            "tennessee", "texas", "utah", "vermont", "virginia", "washington",
            "west-virginia", "wisconsin", "wyoming",
        }
        wanted = {"us/" + name for name in states}
        if not wanted.issubset(parts) or children("us/california") != ["norcal", "socal"]:
            raise ValueError("Incomplete US coverage")
        parts = sorted(wanted - {"us/california"}) + ["norcal", "socal"]
    elif country == "united-kingdom":
        # Northern Ireland is in the all-island file. Filter it by country later.
        counties = children("england")
        if len(counties) != 47 or not {"england", "scotland", "wales"}.issubset(parts):
            raise ValueError("Incomplete UK coverage")
        parts = counties + ["scotland", "wales", "ireland-and-northern-ireland"]
    elif country == "germany":
        if len(parts) != 16:
            raise ValueError("Expected 16 states")
        parts = [sub for state in parts for sub in (children(state) or [state])]
    expected = {"poland": 16, "czech-republic": 14, "slovakia": 1,
                "germany": 29, "switzerland": 1, "us": 52, "united-kingdom": 50}
    if len(set(parts)) != len(parts) or len(parts) != expected.get(country, len(parts)):
        raise ValueError(f"Unexpected Geofabrik coverage for {country}: {parts}")
    for part in parts:
        if not re.fullmatch(r"(?:us/)?[a-z0-9_-]+", part) or not regions[part]["urls"].get("pbf"):
            raise ValueError(f"Invalid region: {part}")
    return parts


def part_path(out, part):
    return out / (part.replace("/", "-") + ".osm.pbf")


def merge_large(paths, folder, joined):
    # Bound the number of open decoders and avoid an in-memory planet merge.
    space(4 * sum(p.stat().st_size for p in paths) + limit)
    level = 0
    while len(paths) > 1:
        batches = []
        for i in range(0, len(paths), 6):
            output = folder / f"merge-{level}-{i}.osh.pbf"
            subprocess.run(["osmium", "merge", "-H", *paths[i:i+6], "-o", output], check=True)
            batches.append(output)
        if level:
            for path in paths:
                path.unlink()
        level += 1
        paths = batches
    # Cross-border relations may lack foreign members. getid -r rejects
    # these even when other areas can be assembled. Let the area processor
    # yield only complete geometries and count the remaining relations.
    subprocess.run(["osmium", "time-filter", paths[0], "-o", joined], check=True)


# Internal IDs in the ISO user-assigned range for atlas areas without
# standalone GeoNames archives. Reuse the verified, overlapping OSM inputs.
atlas_areas = {"XA": "ATC", "XS": "KAS"}

def atlas_inputs(iso):
    parts = {"XA": [("AU", "ashmore-cartier")],
             "XS": [("IN", "northern-zone"), ("PK", "pakistan"),
                    ("CN", "tibet"), ("CN", "xinjiang")]}[iso]
    paths=[]
    for parent, key in parts:
        base=cache/"regions"/parent
        path=part_path(base,key)
        if digest(path)!=json.loads((base/"downloads.json").read_text())["sha256"][path.name]:
            raise ValueError(f"Unverified atlas input {path}")
        paths.append(path)
    return paths


def prepare(country, iso, refresh=False):
    if not re.fullmatch("[A-Z]{2}", iso):
        raise ValueError("Invalid country code")
    out = cache / "regions" / iso
    out.mkdir(parents=True, exist_ok=True)
    tempfile.tempdir = str(out.resolve())
    index = out / "index.json"
    if refresh or not index.exists() or not index.stat().st_size:
        download("https://download.geofabrik.de/index-v1-nogeom.json", index)
    regions = {
        f["properties"]["id"]: f["properties"]
        for f in json.loads(index.read_text())["features"]
    }
    if country.startswith("https://download.openstreetmap.fr/extracts/"):
        if not any(json.loads(Path(f"scripts/{batch}.json").read_text()).get(iso)==country
                   for batch in ("americas","asia-oceania","remaining")):
            raise ValueError("Unexpected regional extract")
        key = "osmfr-" + iso.lower()
        regions[key] = {"urls":{"pbf":country},"iso3166-1:alpha2":[iso]}
        country = key
    root = regions[country]
    shared = {"SM":"italy","VA":"italy","AX":"finland","GG":"guernsey-jersey",
              "JE":"guernsey-jersey","IM":"isle-of-man","XK":"kosovo","GP":"guadeloupe","MQ":"martinique"}
    shared.update({'HK': 'hong-kong', 'MO': 'macau', 'NF': 'norfolk-island', 'CC': 'cocos-islands', 'CX': 'christmas-island', 'UM': 'american-oceania'})
    shared.update(HM="heard-mcdonald",RE="reunion",YT="mayotte",SJ="svalbard-janmayen")
    if root.get("iso3166-1:alpha2") != [iso] and shared.get(iso) != country:
        raise ValueError("Select exactly one matching country")
    parts = select_parts(country, regions, iso)
    state = out / "progress.json"
    if refresh:
        # A resumed refresh must never reuse provinces from the previous release.
        state.with_suffix(".tmp").write_text("{}")
        state.with_suffix(".tmp").replace(state)
        (out / "refreshing").touch()
    for suffix in ["", "alternatenames/"]:
        archive = out / ("aliases.zip" if suffix else "geo.zip")
        if (out / "refreshing").exists() or not archive.exists():
            download(
                "https://download.geonames.org/export/dump/" + suffix + iso + ".zip",
                archive,
            )
        with ZipFile(archive) as z:
            if z.testzip():
                raise ValueError("Bad GeoNames archive")
    (out / "refreshing").unlink(missing_ok=True)
    done = json.loads(state.read_text()) if state.exists() else {}
    done = {key:val for key,val in done.items() if key in parts}
    for i, part in enumerate(parts, 1):
        url = regions[part]["urls"]["pbf"]
        print(i, len(parts), part, flush=True)
        dest = part_path(out, part)
        if (
            not refresh
            and part in done
            and done[part]["url"] == url
            and dest.exists()
            and digest(dest) == done[part]["sha256"]
        ):
            continue
        # Small countries share Geofabrik extracts. Copy the verified filtered
        # input, then classify by country again with its own GeoNames data.
        parent = {"VA":"IT", "SM":"IT", "AX":"FI", "JE":"GG", "SJ":"NO"}.get(iso)
        if parent and not refresh:
            base = out.parent / parent
            source = part_path(base, part)
            progress = base / "progress.json"
            record = json.loads(progress.read_text()).get(part) if progress.exists() else None
            if (record and record["url"] == url and source.exists()
                    and digest(source) == record["sha256"]):
                space(limit)
                shutil.copyfile(source, dest)
                done[part] = dict(record, reused=parent, seconds=0)
                state.with_suffix(".tmp").write_text(json.dumps(done, indent=2))
                state.with_suffix(".tmp").replace(state)
                continue
        available = Path("/proc/meminfo")
        if available.exists():
            free = int(available.read_text().split("MemAvailable:")[1].split()[0])
            rss = int(
                Path("/proc/self/status").read_text().split("VmRSS:")[1].split()[0]
            )
            if free + rss < 3 * 1024**2:
                raise RuntimeError("Not enough available RAM for the next OSM region")
        start = time.monotonic()
        raw = out / "download.pbf"
        space(2 * limit)
        checksum_file = out / "download.md5"
        download(url + ".md5", checksum_file)
        checksum = checksum_file.read_text().split()[0]
        if not re.fullmatch("[a-fA-F0-9]{32}", checksum):
            raise ValueError(f"Invalid checksum for {part}")
        download(url, raw, checksum)
        space(limit)
        count = 0
        with tempfile.TemporaryDirectory(dir=out) as folder:
            tmp = Path(folder) / "selected.osm.pbf"
            with osmium.BackReferenceWriter(tmp, raw, relation_depth=1) as writer:
                stream = osmium.FileProcessor(raw).with_filter(
                    osmium.filter.KeyFilter(*filters)
                )
                for obj in stream:
                    tags = obj.tags
                    if not (tags.get("name") or tags.get("name:en")):
                        continue
                    if any(
                        k in tags and (not values or tags[k] in values)
                        for k, values in filters.items()
                    ):
                        writer.add(obj)
                        count += 1
                        if count % 5000 == 0:
                            space(limit)
            if not count:
                raise ValueError("Empty region")
            tmp.replace(dest)
        done[part] = {
            "url": url,
            "md5": checksum,
            "sha256": digest(dest),
            "size": raw.stat().st_size,
            "filtered": dest.stat().st_size,
            "selected": count,
            "seconds": round(time.monotonic() - start, 1),
            "rss_kib": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
            "free": space(),
        }
        state.with_suffix(".tmp").write_text(json.dumps(done, indent=2))
        state.with_suffix(".tmp").replace(state)
        print(done[part], flush=True)
        raw.unlink()
    return [part_path(out, p) for p in parts]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("country")
    parser.add_argument("iso")
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    lock = lock_import()
    prepare(args.country, args.iso, args.refresh)
