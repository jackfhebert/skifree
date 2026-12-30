"""Canopy height (metres) on the core square, 1 m grid, north-up. usage: canopy.py CONFIG.json RAW_DIR
Source: Meta/WRI Global Canopy Height Map v2 (from satellite imagery), falling back to v1."""
import json, sys, os, math, numpy as np
if os.path.exists('/root/.ccr/ca-bundle.crt'): os.environ.setdefault('CURL_CA_BUNDLE', '/root/.ccr/ca-bundle.crt')
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_NUM_THREADS='4')
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from pyproj import Transformer
C = json.load(open(sys.argv[1])); RAW = sys.argv[2]
cx, cy = C['center_utm']; h = C['core_size'] / 2; n = C['core_size']
t = Transformer.from_crs(C['epsg'], 3857, always_xy=True)
P = [t.transform(x, y) for x in (cx-h, cx+h) for y in (cy-h, cy+h)]
X0, X1 = min(p[0] for p in P)-30, max(p[0] for p in P)+30; Y0, Y1 = min(p[1] for p in P)-30, max(p[1] for p in P)+30
R = 20037508.342789244
def tiles(z):
    s = 2*R/2**z
    for x in range(int((X0+R)/s), int((X1+R)/s)+1):
        for y in range(int((R-Y1)/s), int((R-Y0)/s)+1):
            yield ''.join(str(((x >> i) & 1) + 2*((y >> i) & 1)) for i in range(z-1, -1, -1))
B = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/'
for ver, z, path in (('v2', 10, 'v2/global/dinov3_global_chm_v2_ml3/chm/'), ('v1', 9, 'v1/alsgedi_global_v6_float/chm/')):
    out = np.zeros((n, n), 'f4')
    try:
        for q in tiles(z):
            with rasterio.open(B+path+q+'.tif') as r:
                w = from_bounds(X0, Y0, X1, Y1, r.transform).round_offsets().round_lengths()
                w = w.intersection(rasterio.windows.Window(0, 0, r.width, r.height))
                a = r.read(1, window=w).astype('f4')
                if r.nodata is not None: a[a == r.nodata] = 0
                tmp = np.zeros_like(out)
                reproject(a, tmp, src_transform=r.window_transform(w), src_crs=r.crs, dst_transform=from_origin(cx-h, cy+h, 1, 1), dst_crs=C['epsg'], resampling=Resampling.bilinear)
                out = np.maximum(out, tmp)
                print(ver, q, r.dtypes, r.res, a.shape, 'pct', np.percentile(a, [10, 50, 90, 99, 100]))
        np.save(f'{RAW}/canopy_{ver}.npy', out)
    except Exception as x: print(ver, 'unavailable', x)
