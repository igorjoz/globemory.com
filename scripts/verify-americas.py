"""Recheck local files without downloading anything or publishing a catalog."""
import json, os
from pathlib import Path
from zipfile import ZipFile
import region

batch = os.environ.get("PLACE_BATCH","americas")
expected_size = {"americas":56,"asia-oceania":76,"remaining":63}[batch]
targets = json.loads(Path(f"scripts/{batch}.json").read_text())
assert len(targets)==expected_size
report={}
for iso,key in targets.items():
    root=region.cache/"regions"/iso
    summary=json.loads((root/"downloads.json").read_text())
    assert summary["iso"]==iso
    for name in ("geo.zip","aliases.zip"):
        with ZipFile(root/name) as archive:
            assert iso+".txt" in archive.namelist() and archive.testzip() is None
    index={f["properties"]["id"]:f["properties"] for f in json.loads((root/"index.json").read_text())["features"]}
    if key.startswith("https://"):
        index["osmfr-"+iso.lower()]={"urls":{"pbf":key}}
        key="osmfr-"+iso.lower()
    parts=region.select_parts(key,index,iso)
    progress=json.loads((root/"progress.json").read_text())
    assert set(parts)==set(progress) and summary["parts"]==len(parts)
    expected={"geo.zip","aliases.zip","progress.json"}
    for part in parts:
        name=region.part_path(root,part).name
        expected.add(name)
        row=progress[part]
        assert row["url"]==index[part]["urls"]["pbf"] and row["selected"]>0
        assert summary["sha256"][name]==row["sha256"]
    assert expected==set(summary["sha256"])
    for name in expected:
        assert region.digest(root/name)==summary["sha256"][name],(iso,name)
    report[iso]={k:summary[k] for k in ("parts","sourceBytes","selected")}
    report[iso]["storedBytes"]=sum((root/name).stat().st_size for name in expected)
    report[iso]["reused"]=iso=="US" or all(row.get("reused") for row in progress.values())
    print(iso,len(parts),flush=True)
(region.cache/"audit"/(batch+".json")).write_text(json.dumps(report,indent=2))
