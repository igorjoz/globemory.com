"""Fetch GeoNames and filtered OSM extracts. No publication or database writes."""
import json, os
import subprocess
import sys
import time
from pathlib import Path
import region

batch = os.environ.get("PLACE_BATCH","americas")
expected = {"americas":56,"asia-oceania":76,"remaining":63}[batch]
targets = json.loads(Path(f"scripts/{batch}.json").read_text())
cache = region.cache
if len(targets)!=expected:
    raise ValueError("Unexpected batch scope")
if __name__=="__main__":
    if len(sys.argv)>1:
        iso=sys.argv[1]
        lock=region.lock_import(iso) if batch=="remaining" else region.lock_import()
        files=region.prepare(targets[iso],iso)
        root=files[0].parent
        progress=json.loads((root/"progress.json").read_text())
        if len(progress)!=len(files):
            raise ValueError("Incomplete country")
        for path in files:
            if not any(path==region.part_path(root,key) and region.digest(path)==row["sha256"]
                       and row["selected"]>0 for key,row in progress.items()):
                raise ValueError(path)
        report={"iso":iso,"parts":len(files),"selected":sum(row["selected"] for row in progress.values()),
                "sourceBytes":sum(row["size"] for row in progress.values()),
                "sha256":{f.name:region.digest(f) for f in files+[root/"aliases.zip",root/"geo.zip",root/"progress.json"]}}
        (root/"downloads.json").write_text(json.dumps(report,indent=2))
    else:
        import fcntl
        handle=(cache/"queue.lock").open("a")
        fcntl.flock(handle,fcntl.LOCK_EX|fcntl.LOCK_NB)
        failed=[]
        for iso in targets:
            for attempt in range(3):
                region.space(4 * 2**30)
                print(time.strftime("%FT%TZ",time.gmtime()),iso,"attempt",attempt+1,flush=True)
                with (cache/(iso+"-fetch.log")).open("a") as log:
                    p=subprocess.run([sys.executable,"-u",__file__,iso],stdout=log,stderr=subprocess.STDOUT)
                if p.returncode==0:
                    print(iso,"verified",flush=True)
                    break
                if attempt<2:
                    time.sleep(20)
            else:
                print(iso,"failed",flush=True)
                failed.append(iso)
        if failed:
            raise RuntimeError(failed)
