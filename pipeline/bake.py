"""Turn raw data into the game's files. usage: bake.py CONFIG.json RAW_DIR OUT_DIR
Local frame: x = east, z = south, metres from centre; heights are metres above sea level."""
import json, sys, os, math, numpy as np, tifffile
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from pyproj import Transformer
from shapely.geometry import Point, LineString, Polygon, box
from shapely.ops import polygonize, unary_union
C = json.load(open(sys.argv[1])); RAW, OUT = sys.argv[2:4]; os.makedirs(OUT, exist_ok=True)
cx, cy = C['center_utm']; N = C['core_size']; H = N/2; rng = np.random.default_rng(7)
T = Transformer.from_crs(4326, C['epsg'], always_xy=True)
def loc(lon, lat): e, n = T.transform(lon, lat); return e-cx, cy-n

def save_h(name, z):
    lo = math.floor(z.min()); sc = (z.max()-lo+1)/65535; q = np.round((z-lo)/sc).astype('u2')
    Image.fromarray(np.dstack([q >> 8, q & 255, np.zeros_like(q)]).astype('u1')).save(f'{OUT}/{name}_h.png', optimize=True)
    return dict(lo=float(lo), scale=float(sc), n=z.shape[0])

# ---- terrain: soften as a snowpack would, but keep cliffs sharp
raw = core = tifffile.imread(f'{RAW}/dem_core.tif').astype('f4'); mid = tifffile.imread(f'{RAW}/dem_mid.tif').astype('f4'); far = tifffile.imread(f'{RAW}/dem_far.tif').astype('f4')
for z in (core, mid, far): z[~np.isfinite(z) | (z < -50)] = 0
gy, gx = np.gradient(nd.gaussian_filter(core, 1), 2); slope = np.degrees(np.arctan(np.hypot(gx, gy)))
k = np.clip((slope-38)/12, 0, 1); core = core*k + nd.gaussian_filter(core, 2.2)*(1-k)
meta = dict(name=C['name'], core=save_h('core', core), mid=save_h('mid', mid), far=save_h('far', far),
            coreSize=N, midSize=C['mid_size'], farSize=C['far_size'], sun=C['sun'])

if 'peak' in C:                                          # one far mountain worth a closer look, on its own finer grid
    z = tifffile.imread(f'{RAW}/dem_peak.tif').astype('f4'); meta.update(peak=dict(save_h('peak', z), at=C['peak']['at'], bare=C['peak'].get('bare', 0)), peakSize=C['peak']['size'])

ground = nd.zoom(core[:-1, :-1], 2, order=1, grid_mode=True, mode='nearest')   # 1 m
def at(z, step, half, x, y):
    x, y = np.broadcast_arrays(x, y); q = [(np.atleast_1d(y)+half)/step, (np.atleast_1d(x)+half)/step]
    return nd.map_coordinates(z, q, order=1, mode="nearest").reshape(x.shape)

# ---- OSM
E = json.load(open(f'{RAW}/osm.json'))['elements']
def pts(x): return [loc(p['lon'], p['lat']) for p in x['geometry']]
r1 = lambda P: [[round(a, 1), round(b, 1)] for a, b in P]
inside = lambda P: any(abs(a) < H-20 and abs(b) < H-20 for a, b in P)
lifts, runs, blds, roads, lots = [], [], [], [], []; NM = C.get('names', {}); LX = C.get('lifts', {})
for x in E:
    t = x['tags']
    if x['type'] != 'way': continue
    P = pts(x)
    if t.get('aerialway') in ('chair_lift', 'magic_carpet', 'gondola', 'cable_car') and inside(P) and t.get('name') not in C.get('skip_lifts', []):
        if at(core, 2, H, *P[0]) > at(core, 2, H, *P[-1]): P = P[::-1]
        if t['aerialway'] == 'gondola':                  # may run on past the edge of the detailed terrain: keep the near part
            g = LineString(P).intersection(box(-H+20, -H+20, H-20, H-20)); g = max(getattr(g, 'geoms', [g]), key=lambda q: q.length); P = list(g.coords)
        o = dict(LX.get(t.get('name'), {}))
        if o.get('mid'): turn = lambda i: abs(math.remainder(math.atan2(P[i+1][1]-P[i][1], P[i+1][0]-P[i][0])-math.atan2(P[i][1]-P[i-1][1], P[i][0]-P[i-1][0]), math.tau)); o['mid'] = max(range(1, len(P)-1), key=turn)   # the mid station is where the line bends
        for q in o.get('mids', []): q['i'] = min(range(1, len(P)-1), key=lambda i: math.dist(P[i], q['at']))   # stations along the way
        lifts.append(dict(name=t.get('name', ''), kind={'cable_car': 'tram'}.get(t['aerialway'], t['aerialway']), seats=int(t.get('aerialway:occupancy', 2)), pts=r1(P)) | o)
    elif (t.get('piste:type') == 'downhill' or C.get('connections') and t.get('piste:type') == 'connection' and 'Hike' not in t.get('name', '') or t.get('piste:type') == 'skitour' and t.get('name') == 'Lower Return to Lifts') and inside(P):   # the back bowls' way home is mapped as a tour track
        nm, df = NM.get('runs', {}).get(str(x['id']), (t.get('name', ''), t.get('piste:difficulty', '')))
        nm = NM.get('rename', {}).get(nm, nm)
        runs.append(dict(name=nm, diff=df, area=t.get('area') == 'yes' or x['id'] in NM.get('areas', []), back=t.get('piste:grooming') == 'backcountry', bumps=t.get('piste:grooming') == 'mogul', pts=r1(P)))
    elif 'building' in t and x['id'] not in C.get('drop_buildings', []) and inside(P):
        A = abs(sum(P[i][0]*P[i-1][1]-P[i-1][0]*P[i][1] for i in range(len(P))))/2
        if A < 12: continue
        # small sheds sitting on a lift terminal: the game draws its own station there
        ends = [p for w in E if w['type'] == 'way' and (w['tags'].get('aerialway') == 'chair_lift' or LX.get(w['tags'].get('name'), {}).get('ride')) for p in (loc(w['geometry'][0]['lon'], w['geometry'][0]['lat']), loc(w['geometry'][-1]['lon'], w['geometry'][-1]['lat']))]
        if A < 420 and any(math.dist(q, p) < 16 for q in ends for p in P): continue
        blds.append(dict(name=NM.get('buildings', {}).get(str(x['id']), t.get('name', '')), h=11 if A > 900 else 8 if A > 250 else 6 if A > 80 else 3.5, pts=r1(P[:-1])))
    elif t.get('amenity') == 'parking' and inside(P): lots.append(P)
    elif t.get('highway') in ('motorway', 'motorway_link', 'trunk', 'tertiary', 'secondary', 'residential', 'unclassified', 'service') and t.get('tunnel') != 'yes': roads.append((P, {'motorway': 12, 'trunk': 12, 'tertiary': 8, 'secondary': 8}.get(t['highway'], 6)))
peaks = [dict(name=x['tags']['name'], ele=x['tags'].get('ele'), p=r1([loc(x['lon'], x['lat'])])[0]) for x in E if x['type'] == 'node' and x['tags'].get('natural') in ('peak', 'saddle') and x['tags'].get('name')]
peaks = list({p['name']: p for p in peaks}.values())
runs += [dict(area=False, back=False, bumps=False) | r for r in C.get('extra_runs', [])]   # runs the map lacks, drawn on the terrain
for q in C.get('houses', []): min(blds, key=lambda b: Polygon(b['pts']).distance(Point(q['at'])))['name'] = q['name']   # houses worth a visit
# resort boundary: outer rings joined, with a little slack; runs that leave it are backcountry and dropped
rings = [LineString([loc(p['lon'], p['lat']) for p in w['geometry']]) for x in json.load(open(f'{RAW}/area.json'))['elements'] for w in x['members'] if w['role'] == 'outer']
RM = C.get('rope_margin', 60); area = unary_union([p.buffer(12) for p in polygonize(unary_union(rings))]).buffer(C.get('close_gaps', 0)).buffer(-C.get('close_gaps', 0)).intersection(box(-H+RM, -H+RM, H-RM, H-RM)); a0 = area.area   # never past the detailed terrain
if area.geom_type != 'Polygon': area = max(area.geoms, key=lambda g: g.area)
area = unary_union([area] + [LineString(r['pts']).buffer(22) for r in runs if r['name'] == 'Lower Return to Lifts'])   # the track home from the back bowls dips just outside the line
if 'rope_out' in C:                                      # stretches where the rope hangs further out than the mapped line: [x, z, metres of room] along a ridge
    ring = [Point(x, z).buffer(m) for x, z, m in C['rope_out']]; area = unary_union([area] + [unary_union([p, q]).convex_hull for p, q in zip(ring, ring[1:])]).intersection(box(-H+RM, -H+RM, H-RM, H-RM))
if 'side_country' in C: area = unary_union([area, Polygon(C['side_country'])])   # ground past the mapped boundary that people do ski
area = Polygon(area.exterior).simplify(1.5); print(f'boundary grew {100 * (area.area / a0 - 1):.1f}% for the return track')
far_out = [r for r in runs if len(r['pts']) > 1 and LineString(r['pts']).intersection(area).length < .9*LineString(r['pts']).length]
gone = {r['name'] for r in far_out if r['name']}; runs = [r for r in runs if not any(r is q for q in far_out)]; print('outside boundary:', sorted(gone)); meta['boundary'] = r1(area.exterior.coords[:-1])
paths = unary_union([LineString(r['pts']) for r in runs if not r['area']]); blds = [b for b in blds if b['name'] or Polygon(b['pts']).area > 60 or Polygon(b['pts']).distance(paths) > 3.5]   # little sheds a trail would run into
def raster(f, s=1.0):
    im = Image.new('L', (int(N*s), int(N*s))); f(ImageDraw.Draw(im), lambda P: [((a+H)*s, (b+H)*s) for a, b in P]); return np.asarray(im)
plow = raster(lambda d, q: ([d.line(q(P), 255, w, joint='curve') for P, w in roads], [d.polygon(q(P), 255) for P in lots])) > 0
bmask = raster(lambda d, q: [d.polygon(q([tuple(p) for p in b['pts']]), 255) for b in blds]) > 0
liftmask = raster(lambda d, q: [d.line(q([tuple(p) for p in l['pts']]), 255, 13) for l in lifts]) > 0

# ---- trees: local maxima of the canopy map; NAIP fills forest the canopy map missed
chm = np.load(f'{RAW}/canopy_v2.npy'); chm = np.maximum(chm, 0)
clear = plow | nd.binary_dilation(bmask, iterations=3) | liftmask
# keep the middle of each run line skiable (mapped lines can clip a tree); named tree runs are left alone
for sel, w in ((('easy', 'novice', 'intermediate'), 8), (('advanced', 'expert'), 4)):
    clear |= raster(lambda d, q: [d.line(q([tuple(p) for p in r['pts']]), 255, w) for r in runs if r['diff'] in sel and not r['area'] and 'rees' not in r['name']]) > 0
clear |= raster(lambda d, q: [d.line(q([tuple(p) for p in r['pts']]), 255, r['lane'], joint='curve') for r in runs if 'lane' in r]) > 0   # a wider lane through thick forest
for q in C.get('houses', []): a, b = int(q['tub'][1]+H), int(q['tub'][0]+H); clear[a-5:a+5, b-5:b+5] = True; a, b = int(q['at'][1]+H), int(q['at'][0]+H); clear[a:a+32, b-14:b+14] = True   # and a yard to pull up in
for m in C.get('landmarks', []):                          # room around a landmark tree, which the game draws itself
    a, b = int(m['p'][1]+H), int(m['p'][0]+H); clear[a-11:a+11, b-11:b+11] = True
lakes = np.zeros((N, N), bool)                            # frozen lakes: no trees, flat ice
if C.get('ice_lakes'):
    W = [pts(x) for x in E if x['type'] == 'way' and x['tags'].get('natural') == 'water' and len(x['geometry']) > 3]; W = [p for p in W if Polygon(p).area > 500 and inside(p)]; print('lakes', len(W))
    lakes = raster(lambda d, q: [d.polygon(q(p), 255) for p in W]) > 0; clear |= lakes
chm[clear] = 0
sm = nd.gaussian_filter(chm, .7); pk = (sm == nd.maximum_filter(sm, 5)) & (sm > 3)
iy, ix = np.nonzero(pk); ht = sm[iy, ix]*1.05
nir = tifffile.imread(f'{RAW}/naip_core.tif').astype('f4'); nir = nir if len(nir) == N//2 else nd.zoom(nir, (N/2/len(nir), N/2/len(nir), 1), order=1); lum = nir[..., :3].mean(-1)
ndvi = (nir[..., 3]-nir[..., 0])/(nir[..., 3]+nir[..., 0]+1)
dark = nd.gaussian_filter(((lum < 72) & (ndvi > .12)).astype('f4'), 5); have = nd.gaussian_filter((chm > 6).astype('f4'), 14)[::2, ::2]
miss = (dark > .62) & (have < .12); my, mx = np.nonzero(miss)
if not C.get('photo_trees', True): my = mx = my[:0]          # a dark photo makes shaded meadows look like forest
if len(my):
    s = rng.random(len(my)) < 4/38; my, mx = my[s]*2+rng.integers(0, 2, s.sum()), mx[s]*2+rng.integers(0, 2, s.sum())
    ok = ~clear[my, mx]; my, mx = my[ok], mx[ok]; iy, ix, ht = np.r_[iy, my], np.r_[ix, mx], np.r_[ht, rng.uniform(9, 24, len(my))]
# dense forest hides smaller trees from above: fill canopy that has no detected tree nearby
near = nd.distance_transform_edt(~np.isin(np.arange(N*N), iy*N+ix).reshape(N, N)) if len(iy) else np.full((N, N), 99.)
fy, fx = np.nonzero((chm > 7) & (near > 2.6)); s = rng.random(len(fy)) < 1/34; fy, fx = fy[s], fx[s]
iy, ix, ht = np.r_[iy, fy], np.r_[ix, fx], np.r_[ht, chm[fy, fx]*rng.uniform(.55, .95, len(fy))]
if 'thin_scenery' in C:                                  # fewer trees well outside the boundary, where nobody skis
    ring = raster(lambda d, q: d.polygon(q(area.buffer(200).exterior.coords), 255)) > 0; s = ring[iy, ix] | (rng.random(len(ix)) < C['thin_scenery']); iy, ix, ht = iy[s], ix[s], ht[s]*np.where(ring[iy[s], ix[s]], 1, 1.12)
if C.get('photo_crowns'):                                 # single firs the canopy map missed, picked out of a 1 m aerial photo: dark, but still green (rock shade is grey, brush is bright)
    n1 = np.load(f'{RAW}/naip1.npy').astype('f4'); g1 = nd.gaussian_filter(n1, (.6, .6, 0)); l1 = g1[..., :3].mean(-1); v1 = (g1[..., 3]-g1[..., 0])/(g1[..., 3]+g1[..., 0]+1); green = (2*g1[..., 1]-g1[..., 0]-g1[..., 2])/(g1[..., :3].sum(-1)+1)
    con = (l1 < 66) & (v1 > .13) & (green > .035)
    if 'crown_texture' in C:                              # shaded grass is as dark and green as a fir, but smooth: crowns are bumpy, tip against shadow
        lr = n1[..., :3].mean(-1); m1 = nd.gaussian_filter(lr, 3); con &= np.sqrt(np.maximum(nd.gaussian_filter(lr*lr, 3)-m1*m1, 0)) > C['crown_texture']*np.maximum(m1, 18)
        for sel, w in ((('easy', 'novice', 'intermediate'), 26), (('advanced', 'expert'), 13)):   # shadows falling across a run look like crowns too
            con &= ~(raster(lambda d, q: [d.line(q([tuple(p) for p in r['pts']]), 255, w) for r in runs if r['diff'] in sel and not r['area'] and 'rees' not in r['name']]) > 0)
    q1 = nd.gaussian_filter(np.where(con, np.clip(84-n1[..., :3].mean(-1), 0, 60), 0), .8); wide = nd.gaussian_filter(con.astype('f4'), 3)
    old = np.zeros((N, N), bool); old[np.clip(iy, 0, N-1).astype(int), np.clip(ix, 0, N-1).astype(int)] = True; gap = nd.distance_transform_edt(~old)
    zone = raster(lambda d, q: d.polygon(q(area.buffer(120).exterior.coords), 255)) > 0
    py, px = np.nonzero((q1 == nd.maximum_filter(q1, 5)) & (q1 > 14) & (gap > 3) & zone & ~clear); hh = np.clip(5+13*wide[py, px]+rng.normal(0, 1.6, len(py)), 4, 22)
    print('single firs from the photo', len(py)); iy, ix, ht = np.r_[iy, py], np.r_[ix, px], np.r_[ht, np.maximum(hh, chm[py, px])]
ht = ht*np.where(ht > 8, C.get('tree_height', 1), 1)   # the canopy map runs short on tall old firs; checked against lift towers in photos
tx = ix+rng.random(len(ix))-H; tz = iy+rng.random(len(iy))-H; ht = np.clip(ht, 3, 50)
print('trees', len(tx), 'of which filled from photo', len(my), 'height pct', np.percentile(ht, [5, 50, 95]).round(1))

# ---- sun shadows by doubling: highest thing toward the sun, less the ray's rise
az, al = map(math.radians, (C['sun']['azimuth'], C['sun']['altitude'])); dx, dy, tan = math.sin(az), -math.cos(az), math.tan(al)
def horizon(z, step, reach):
    s = z.copy(); d = 1.0
    while d*step < reach:
        a, b = int(round(dy*d)), int(round(dx*d)); m = np.full_like(s, -1e4); n = s.shape[0]
        m[max(0, -a):n-max(0, a), max(0, -b):n-max(0, b)] = s[max(0, a):n+min(0, a), max(0, b):n+min(0, b)]
        s = np.maximum(s, m-math.hypot(a, b)*step*tan); d *= 2
    return s
mh = horizon(mid, 12, 6000)
g = np.arange(N)+.5-H; mhc = at(mh, 12, C['mid_size']/2, *np.meshgrid(g, g)).astype('f4')
terr = np.maximum(horizon(ground, 1, 1400), mhc-12)
surf = ground.copy(); rad = np.clip(ht*.15, .9, 3.6)
for r in range(-4, 5):                                   # stamp cones so tree shadows are tree-shaped
    for c in range(-4, 5):
        d = math.hypot(r, c); m = d <= rad+.3; a, b = iy[m]+r, ix[m]+c; o = (a >= 0) & (b >= 0) & (a < N) & (b < N)
        np.maximum.at(surf, (a[o], b[o]), ground[iy[m][o], ix[m][o]]+ht[m][o]*(1-.92*d/(rad[m][o]+.4)))
surf[bmask] = ground[bmask]+8
tree = horizon(surf, 1, 100)
shade = np.minimum(np.clip(1-(terr-ground-.6)/4, 0, 1), 1-np.clip((tree-ground-.4)/.8, 0, 1))
shade = nd.gaussian_filter(shade.astype('f4'), .7)
dens = np.zeros((N//2, N//2), 'f4'); np.add.at(dens, (iy//2, ix//2), (rad*rad*3.1/4).astype('f4')); dens = np.clip(nd.gaussian_filter(dens, 3.5)*1.3, 0, 1)
im = Image.fromarray((shade*255).astype('u1')).convert('RGB'); im = im if N <= 4096 else im.resize((4096, 4096), Image.LANCZOS)   # some phones stop at 4096
im.save(f'{OUT}/core_shade.webp', quality=72, method=6)

# ---- skied-out width: near a run line and clear of trees
def rmask(sel, w): return raster(lambda d, q: [d.polygon(q([tuple(p) for p in r['pts']]), 255) if r['area'] else d.line(q([tuple(p) for p in r['pts']]), 255, w, joint='curve') for r in runs if sel(r)], .5) > 0
groom = rmask(lambda r: not r['back'] and r['diff'] in ('easy', 'novice', 'intermediate'), 14) & (dens < .3)
bump = rmask(lambda r: r['bumps'], 13) & (dens < .3) & ~groom
for nm_, w in C.get('mogul_width', {}).items(): bump |= rmask(lambda r: r['name'] == nm_, w) & (dens < .3) & ~groom   # wide mogul fields, from photos
skied = rmask(lambda r: r['diff'] != '', 14)
print('mogul runs:', sorted({r['name'] for r in runs if r['bumps']}))
P2 = lambda m: nd.gaussian_filter(m.astype('f4'), 1.2)
# ---- outcrops: knobs and ledges in the bare-ground survey, where the summer photo shows no plants. 0 if the map does not ask for them
crop = np.zeros_like(dens)
if 'outcrops' in C:
    d = raw[:-1, :-1]; knob = d-nd.gaussian_filter(d, 6); a, b = np.gradient(nd.gaussian_filter(d, .6), 2); st = np.hypot(a, b); bare = np.clip((.20-nd.gaussian_filter(ndvi, 1))/.10, 0, 1)
    crop = np.clip(((knob-.5)/1.6).clip(0, 1)*.75+((st-.62)/.35).clip(0, 1)*.7, 0, 1)*bare*C['outcrops']; crop[(dens > .5) | plow[::2, ::2]] = 0
    near_runs = rmask(lambda r: r['diff'] in ('easy', 'novice', 'intermediate'), 22); crop[near_runs] = 0; crop[rmask(lambda r: r['diff'] in ('advanced', 'expert', 'extreme') and not r['area'], 7)] *= .55
    crop[nd.binary_dilation(lakes[::2, ::2], iterations=4)] = 0; crop = nd.gaussian_filter(crop, .8); print('outcrops: %.1f%% of the ground' % (100*(crop > .45).mean()))
ice = lakes[::2, ::2]; bump |= ice; groom |= ice; skied &= ~ice   # nothing else is both groomed and moguled: that pair means lake ice
Image.fromarray(np.dstack([P2(bump)*255, P2(skied)*255, crop*255]).astype('u1')).save(f'{OUT}/core_bump.webp', quality=80, method=6)

# ---- surroundings
nm = tifffile.imread(f'{RAW}/naip_mid.tif').astype('f4'); l = nm[..., :3].mean(-1); v = (nm[..., 3]-nm[..., 0])/(nm[..., 3]+nm[..., 0]+1)
forest = nd.gaussian_filter((((l < 85) & (v > .1)) | (l < C.get('forest_shadow', 0))).astype('f4'), .8)
floor = dens
if C.get('keep_floor'):                                  # near the edge of the map, and well outside the boundary, the ground is forest wherever the wider photo says so, to meet the surroundings without a line
    q = (np.arange(N//2)*2+1-H)/C['mid_size']*len(forest)+len(forest)/2-.5; wide_f = nd.map_coordinates(forest, np.meshgrid(q, q, indexing='ij'), order=1)
    far_out = np.clip(nd.distance_transform_edt(~ring[::2, ::2])*2/250, 0, 1); e_ = np.minimum(np.arange(N//2), N//2-1-np.arange(N//2))*2; far_out = np.maximum(far_out, np.clip(1.15-np.minimum.outer(e_, e_)/600, 0, 1)); floor = np.maximum(dens, wide_f*far_out*~plow[::2, ::2])
Image.fromarray(np.dstack([P2(groom)*255, P2(plow[::2, ::2])*255, floor*255]).astype('u1')).save(f'{OUT}/core_mask.webp', quality=85, method=6)
ms = np.clip(1-(mh-mid-4)/25, 0, 1)[:-1, :-1]
road = np.zeros_like(forest)                             # blue: highways through the valley
if os.path.exists(f'{RAW}/highways.json'):
    k = len(forest)/C['mid_size']; im = Image.new('L', forest.shape[::-1]); d = ImageDraw.Draw(im)
    for x in json.load(open(f'{RAW}/highways.json'))['elements']:
        if x['tags'].get('tunnel') != 'yes': d.line([((a+C['mid_size']/2)*k, (b+C['mid_size']/2)*k) for a, b in (loc(p['lon'], p['lat']) for p in x['geometry'])], 255, 2, joint='curve')
    road = np.asarray(im)/255.; forest = forest*(1-road)
Image.fromarray(np.dstack([nd.gaussian_filter(ms, .6)*255, forest*255, road*255]).astype('u1')).save(f'{OUT}/mid_tex.webp', quality=88, method=6)

lit = np.clip(1-(terr[iy, ix]-ground[iy, ix]-ht*.6)/6, 0, 1)
o = np.lexsort((ix//150, iy//150)); q = lambda a: np.round(a).astype('u2')
ts = min(18, 65535//N); X, Z = q((tx+H)*ts), q((tz+H)*ts); B = np.stack([X >> 8, X & 255, Z >> 8, Z & 255, q(ht*5), q(lit*255)], 1).astype('u1')[o]
w = 1024; rows = -(-len(B)*2//w); buf = np.zeros(w*rows*3, 'u1'); buf[:B.size] = B.ravel(); Image.fromarray(buf.reshape(rows, w, 3)).save(f'{OUT}/trees.png', optimize=True)
meta.update({k: C[k] for k in ('treeline', 'lake', 'ice', 'plaster', 'landmarks', 'gates', 'houses', 'towers', 'sights', 'tents') if k in C}); meta.update(treeScale=ts, spots=[dict(name=a, diff=b, p=[x, z]) for a, b, x, z in NM.get('spots', [])], trees=len(B), lifts=lifts, runs=runs, buildings=blds, peaks=peaks)
# ---- ways out: some bowls are mapped without the slope below them. From each loose end, find the natural line down to the nearest run or lift
def ways_out():
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    s = 10; n = N//s; g = (np.arange(n)+.5)*s-H; X, Y = np.meshgrid(g, g); z = at(core, 2, H, X, Y).astype('f4')
    ok = np.asarray(Image.fromarray((raster(lambda d, q: d.polygon(q(area.buffer(-14).exterior.coords), 255)) > 0).astype('u1')*255).resize((n, n), Image.NEAREST)) > 0
    ok &= ~(nd.maximum_filter(bmask, 9)[s//2::s, s//2::s][:n, :n]); wood = nd.zoom(dens, n/dens.shape[0], order=1)[:n, :n]; R, C_, V = [], [], []; ids = np.arange(n*n).reshape(n, n)
    for a, b in ((0, 1), (1, 0), (1, 1), (1, -1), (0, -1), (-1, 0), (-1, -1), (-1, 1), (1, 2), (2, 1), (-1, 2), (2, -1), (1, -2), (-2, 1), (-1, -2), (-2, -1)):
        f = (slice(max(0, -a), n-max(0, a)), slice(max(0, -b), n-max(0, b))); t = (slice(max(0, a), n+min(0, a)), slice(max(0, b), n+min(0, b))); L = math.hypot(a, b)*s; drop = (z[f]-z[t])/L
        w = L*(1+4*wood[t]+np.where(drop < .02, 6+80*np.maximum(0, .02-drop), 0)+np.where(drop > .8, 12, 0)); m = ok[f] & ok[t]; R.append(ids[t][m]); C_.append(ids[f][m]); V.append(w[m])   # edges stored backwards, from the goal up
    cell = lambda x, y: min(n-1, max(0, int((y+H)//s)))*n+min(n-1, max(0, int((x+H)//s)))
    good = [r for r in runs if r['diff'] in ('easy', 'novice', 'intermediate')]; goal = {cell(*p) for r in good for p in LineString(r['pts']).segmentize(8).coords} | {cell(*l['pts'][0]) for l in lifts if l['kind'] == 'chair_lift' or l.get('ride')}
    G = coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(C_))), shape=(n*n, n*n)).tocsr(); cost, prev, _ = dijkstra(G, indices=sorted(goal), return_predecessors=True, min_only=True); out = []
    for a, b in C.get('joins', []):                      # a stretch the map is missing between two known points, found on the terrain
        i, e = cell(*a), cell(*b); pv = dijkstra(G, indices=e, return_predecessors=True)[1]; P = [tuple(a)]
        while i != e: i = int(pv[i]); P.append((float(g[i % n]), float(g[i//n])))
        out.append(dict(diff='intermediate', oneway=True, pts=r1(LineString(P[:-1] + [tuple(b)]).simplify(4).coords))); print('joined', a, b, round(LineString(P).length), 'm')
    ends = [(r['pts'][-1], r['diff']) for r in runs if not r['area'] and r['diff'] not in ('easy', 'novice', 'intermediate')] + [((x, y), d) for _, d, x, y in NM.get('spots', [])]
    for e, df in ends:
        i = cell(*e)
        if i in goal or not np.isfinite(cost[i]): continue
        P = [tuple(e)]
        while i not in goal: i = int(prev[i]); P.append((float(g[i % n]), float(g[i//n])))
        if len(P) > 3: out.append(dict(diff='expert' if df in ('expert', 'extreme') else 'advanced', pts=r1(LineString(P).simplify(4).coords)))
    return out
if C.get('ways_out'): meta['links'] = ways_out(); print('ways out', len(meta['links']), 'longest', max(round(LineString(p['pts']).length) for p in meta['links']))
meta['places'] = {k: r1([loc(b, a)])[0] for k, (a, b) in C.get('places', {}).items()}
json.dump(meta, open(f'{OUT}/map.json', 'w'), separators=(',', ':'))
print('lifts', [(l['name'], len(l['pts'])) for l in lifts], 'runs', len(runs), 'buildings', len(blds), 'peaks', len(peaks))
print('forest cover mid %.2f, core sunlit %.2f' % (forest.mean(), shade.mean()))
