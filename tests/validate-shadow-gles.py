#!/usr/bin/env python3
"""Compare identical game render fixtures in two source trees on the same GLES driver."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

here = Path(__file__).resolve().parent
reference = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2]).resolve()
output.mkdir(parents=True, exist_ok=True)
reports = {}
draws = {}
with tempfile.TemporaryDirectory() as folder:
    raw = Path(folder)
    for label, root in [('base', reference), ('resultado', here.parent)]:
        dest = raw / label
        env = dict(os.environ, QBITS_REFERENCE_ROOT=str(root), QBITS_SHADOW_FIXTURE='1')
        subprocess.run([sys.executable, here / 'validate-culling-gles.py', dest], env=env, check=True, stdout=subprocess.DEVNULL)
        metrics = json.loads((dest / 'results.json').read_text())
        audit = json.loads(subprocess.check_output(['node', here / 'benchmark-architecture-audit.cjs'], env=env))
        draws[label] = {r['label']:r['counts']['submitDraw'] for r in audit['reports'] if 'shadow' in r['label']}
        reports[label] = {'renderer':metrics['renderer'], 'errors':metrics['gpuErrors'], 'sha256Game':audit['sourceSha256'],
            'captures':{p.stem:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(dest.glob('*.png'))}}
        hashes = reports[label]['captures']
        assert len({hashes['overlap-'+style+'-off'] for style in ('off','soft','sharp')}) == 3
        for style in ('off','soft','sharp'):
            shutil.copyfile(dest / ('overlap-'+style+'-off.png'),output / (label+'-'+style+'.png'))
assert draws['resultado']['solid-soft-shadow'] == draws['resultado']['solid-no-shadow']+1
assert draws['resultado']['solid-sharp-shadow'] == draws['resultado']['solid-no-shadow']+1
equal = reports['base']['captures'] == reports['resultado']['captures']
summary = {'scope':'GLES llvmpipe, production render stream, simulated DOM', 'width':800, 'height':600,
           'identicalCaptures':equal, 'count':len(reports['base']['captures']), 'drawCalls':draws, 'variants':reports}
(output / 'comparacion.json').write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps({k:v for k,v in summary.items() if k!='variants'}))
if not equal:
    raise SystemExit('Changed shadow pixels')
