"""Download raw public data for one resort.  usage: fetch.py CONFIG.json RAW_DIR"""
import json, sys, os, subprocess, time, concurrent.futures as cf
from pyproj import Transformer
C = json.load(open(sys.argv[1])); RAW = sys.argv[2]; os.makedirs(RAW, exist_ok=True)

def curl(url, out=None, timeout=60, tries=4, data=None):
    for i in range(tries):
        a = ['curl', '-sSf', '-m', str(timeout), url] + (['-o', out] if out else [])
        if data: a += ['--data-urlencode', 'data=' + data]
        r = subprocess.run(a, capture_output=True)
        if r.returncode == 0: return r.stdout
        time.sleep(1.5 * 2 ** i)
    raise RuntimeError(f'{url[:120]}: {r.stderr.decode()[:200]}')

SERVERS = ('https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems')
cx, cy = C['center_utm']; EPSG = C['epsg']
def box(size): h = size / 2; return cx - h, cy - h, cx + h, cy + h

def dem(name, size, step):
    # n x n samples whose pixel centres sit exactly on the mesh vertices
    n = int(size / step) + 1; h = step / 2; x0, y0, x1, y1 = box(size)
    if n > 2800: return dem_tiles(name, n, step, x0 - h, y1 + h)   # the server refuses bigger ones
    curl(f'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox={x0-h},{y0-h},{x1+h},{y1+h}'
         f'&bboxSR={EPSG}&imageSR={EPSG}&size={n},{n}&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image', f'{RAW}/dem_{name}.tif', 120)
    return f'dem {name} {n}'

def dem_tiles(name, n, step, x0, y1, k=4):
    import numpy as np, tifffile
    ed = [round(i * n / k) for i in range(k + 1)]; o = np.zeros((n, n), 'f4'); f = f'{RAW}/dem_{name}_tile.tif'
    for i in range(k):
        for j in range(k):
            a, b, c, d = ed[i], ed[i+1], ed[j], ed[j+1]
            curl(f'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox={x0+a*step},{y1-d*step},{x0+b*step},{y1-c*step}'
                 f'&bboxSR={EPSG}&imageSR={EPSG}&size={b-a},{d-c}&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image', f, 60); o[c:d, a:b] = tifffile.imread(f)
    os.remove(f); tifffile.imwrite(f'{RAW}/dem_{name}.tif', o); return f'dem {name} {n} (tiles)'

def naip(name, size, n):
    x0, y0, x1, y1 = box(size)
    curl(f'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={x0},{y0},{x1},{y1}'
         f'&bboxSR={EPSG}&imageSR={EPSG}&size={n},{n}&format=tiff&bandIds=0,1,2,3&f=image', f'{RAW}/naip_{name}.tif', 120)
    return f'naip {name}'

def naip1():   # the same photo at 1 m, in tiles, for picking out single trees
    import numpy as np, tifffile
    n = C['core_size']; k = 8 if n > 5600 else 4; t = n // k; x0, _, _, y1 = box(n); o = np.zeros((n, n, 4), 'u1')
    for i in range(k):
        for j in range(k):
            curl(f'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={x0+i*t},{y1-(j+1)*t},{x0+(i+1)*t},{y1-j*t}'
                 f'&bboxSR={EPSG}&imageSR={EPSG}&size={t},{t}&format=tiff&bandIds=0,1,2,3&f=image', f'{RAW}/naip1.tif', 60); o[j*t:(j+1)*t, i*t:(i+1)*t] = tifffile.imread(f'{RAW}/naip1.tif')[..., :4]
    np.save(f'{RAW}/naip1.npy', o); return 'naip 1 m'

def osm():
    t = Transformer.from_crs(EPSG, 4326, always_xy=True); x0, y0, x1, y1 = box(C['core_size'])
    w, s = t.transform(x0, y0); e, n = t.transform(x1, y1); b = f'{s},{w},{n},{e}'
    q = f'[out:json][timeout:45];(way["piste:type"]({b});nwr["aerialway"]({b});way["building"]({b});way["highway"]({b});way["amenity"="parking"]({b});way["natural"="water"]({b});way["waterway"]({b});node["natural"~"peak|saddle"]({b}););out geom tags;'
    for srv in SERVERS * 2:
        try:
            d = json.loads(curl(srv + '/api/interpreter', None, 55, 1, q))
            if len(d['elements']) > 20:
                json.dump(d, open(f'{RAW}/osm.json', 'w')); return f'osm {len(d["elements"])}'
        except Exception as x: err = x
    # Overpass busy: read the same square from OpenStreetMap itself and join the points up here
    d = json.loads(curl(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={w:.5f},{s:.5f},{e:.5f},{n:.5f}', None, 90, 2))['elements']; N = {x['id']: dict(lat=x['lat'], lon=x['lon']) for x in d if x['type'] == 'node'}
    keep = lambda t: any(k in t for k in ('piste:type', 'aerialway', 'building', 'highway', 'waterway')) or t.get('amenity') == 'parking' or t.get('natural') in ('water', 'peak', 'saddle')
    out = [dict(x, geometry=[N[i] for i in x['nodes'] if i in N]) if x['type'] == 'way' else x for x in d if x['type'] != 'relation' and keep(x.get('tags', {}))]
    json.dump(dict(elements=out), open(f'{RAW}/osm.json', 'w')); return f'osm {len(out)} (direct)'

def area():
    kind = 'relation' if 'boundary_relations' in C else 'way'; want = C.get('boundary_relations') or C['boundary_ways']
    q = f'[out:json][timeout:40];{kind}(id:{",".join(map(str, want))});out geom;'
    for srv in SERVERS * 2:
        try:
            d = json.loads(curl(srv + '/api/interpreter', None, 50, 1, q))
            for e in d['elements']: e.setdefault('members', [dict(role='outer', geometry=e.get('geometry'))])   # a single way is its own outline
            if len(d['elements']) == len(want): json.dump(d, open(f'{RAW}/area.json', 'w')); return 'boundary'
        except Exception as x: err = x
    raise RuntimeError(err)

if os.path.exists(f"{RAW}/area.json"): area = lambda: "boundary (kept)"
jobs = [lambda: dem('core', C['core_size'], 2), lambda: dem('mid', C['mid_size'], 12), lambda: dem('far', C['far_size'], 160),
        lambda: naip('core', C['core_size'], C['core_size'] // 2), lambda: naip('mid', C['mid_size'], 1200), osm, area]
if C.get('photo_crowns'): jobs.append(naip1)
if 'peak' in C:                                          # one far mountain on its own finer grid
    def peak():
        k = C['peak']; n = 401; s = k['size']/(n-1); h = k['size']/2+s/2; x, y = cx+k['at'][0], cy-k['at'][1]
        curl(f'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox={x-h},{y-h},{x+h},{y+h}'
             f'&bboxSR={EPSG}&imageSR={EPSG}&size={n},{n}&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image', f'{RAW}/dem_peak.tif', 120)
        return 'dem peak'
    jobs.append(peak)
bad = 0
with cf.ThreadPoolExecutor(7) as ex:
    for f in cf.as_completed([ex.submit(j) for j in jobs]):
        try: print(f.result(), flush=True)
        except Exception as x: bad = 1; print('FAILED', x, flush=True)
sys.exit(bad)
