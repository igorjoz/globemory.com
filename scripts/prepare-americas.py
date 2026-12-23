"""Build validated regional artifacts for the Americas or Asia and Oceania."""
import json,os,shutil,subprocess,sys
from pathlib import Path
import region
cache=region.cache
batch=os.environ.get('PLACE_BATCH','americas')
assert batch in ('americas','asia-oceania','remaining')
targets=json.loads(Path(f'scripts/{batch}.json').read_text())
if batch=="asia-oceania":
    targets.update(region.atlas_areas)
failed=[]
for iso,key in targets.items():
    if iso=='US' or (len(sys.argv)>1 and iso not in sys.argv[1:]): continue
    root=cache/'regions'/iso
    if shutil.disk_usage(cache).free<(11 if batch!='americas' else 14)*2**30: raise RuntimeError('Low disk space')
    print(iso,'start',flush=True)
    with (cache/(iso+'-build-'+batch+'.log')).open('a') as log:
        def run(*cmd):
            return subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT).returncode==0
        if not (root/'manifest.json').exists() or not run(sys.executable,'scripts/verify-region.py',iso):
            if not run(sys.executable,'-u','scripts/places.py','--region',key,iso,'--detailed-borders'):
                failed.append(iso)
                print(iso,'failed',flush=True)
                continue
        if not run(sys.executable,'scripts/verify-region.py',iso) or not run('gzip','-t',root/'catalog.sql.gz'):
            failed.append(iso)
            print(iso,'failed',flush=True)
            continue
        print(iso,'ready',flush=True)
if failed: raise ValueError(failed)
