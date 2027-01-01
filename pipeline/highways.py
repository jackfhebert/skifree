# Highways across the whole valley, beyond the detailed square. Optional: bake.py draws them if RAW/highways.json is there.
#   python pipeline/highways.py pipeline/stevens.json RAW
import json, subprocess, sys
from pyproj import Transformer
C = json.load(open(sys.argv[1])); cx, cy = C['center_utm']; h = C['mid_size']/2; T = Transformer.from_crs(C['epsg'], 4326, always_xy=True)
p = [T.transform(cx+a*h, cy+b*h) for a in (-1, 1) for b in (-1, 1)]
box = f"{min(q[1] for q in p):.5f},{min(q[0] for q in p):.5f},{max(q[1] for q in p):.5f},{max(q[0] for q in p):.5f}"
q = f'[out:json][timeout:25];way["highway"~"^(motorway|trunk)$"]({box});out geom tags;'
for s in ('https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems'):
    r = subprocess.run(['curl', '-sS', '-m', '28', '-A', 'ski-map-builder/1.0', '--data-urlencode', 'data='+q, s+'/api/interpreter'], capture_output=True, text=True)
    try: d = json.loads(r.stdout)
    except ValueError: continue
    json.dump(d, open(f'{sys.argv[2]}/highways.json', 'w')); print(len(d['elements']), 'highway pieces'); break
else: sys.exit('no map server answered')
