// Three nested height grids: the ski area (2 m), the valley (12 m) and the horizon out to Mt. Rainier (160 m).
import * as THREE from 'three';
import { LOD, U, GLSL, dataTexture } from './common.js';
import { MOGUL, WIND, makeMoguls, makeWind, makeTracks, makePasses } from './snow.js';

export function decodeHeights(img, { lo, scale, n }) {
  const h = new Float32Array(n * n), d = img.data;
  for (let i = 0; i < h.length; i++) h[i] = lo + (d[i * 4] * 256 + d[i * 4 + 1]) * scale;
  return h;
}
export function sampler(h, n, size) {   // same triangles as the mesh, so skis sit on the drawn snow
  const s = (n - 1) / size;
  return (x, z) => {
    const u = Math.min(Math.max((x + size / 2) * s, 0), n - 1.001), v = Math.min(Math.max((z + size / 2) * s, 0), n - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
    return a + b < 1 ? h[k] + a * (h[k + 1] - h[k]) + b * (h[k + n] - h[k]) : h[k + n + 1] + (1 - a) * (h[k + n] - h[k + n + 1]) + (1 - b) * (h[k + 1] - h[k + n + 1]);
  };
}
function normalTexture(h, n, step) {
  const d = new Uint16Array(n * n * 2), F = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const l = Math.max(i - 1, 0), r = Math.min(i + 1, n - 1), t = Math.max(j - 1, 0), b = Math.min(j + 1, n - 1), k = (j * n + i) * 2;
    d[k] = F((h[j * n + r] - h[j * n + l]) / ((r - l) * step)); d[k + 1] = F((h[b * n + i] - h[t * n + i]) / ((b - t) * step));
  }
  const x = new THREE.DataTexture(d, n, n, THREE.RGFormat, THREE.HalfFloatType);
  x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 2; x.needsUpdate = true;
  return x;
}

const FRAG = GLSL + /* glsl */`
varying vec3 vW; uniform sampler2D slopeTex; uniform vec2 mid0; uniform float size, texN, lake, ice, plaster, treeline;
#ifdef CORE
uniform sampler2D shadeTex, maskTex, bumpTex, mogulTex, windTex, trackTex, passTex;
#endif
#ifdef HOLED
uniform vec3 peakBox;
#endif
#ifdef MID
uniform sampler2D midTex; uniform float treeEdge;
#endif
void main(){
#ifdef CORE
  #if defined(PATCH)||defined(CUT)
  float pd=distance(vW.xz,fineArea.xy);
#ifdef PATCH
  if(pd>fineArea.z) discard;
#else
  if(fineArea.w>.5&&pd<=fineArea.z) discard;
#endif
#endif
#endif
#ifdef HOLED
  { vec2 q=abs(vW.xz-peakBox.xy); if(max(q.x,q.y)<peakBox.z-60.) discard; }   // the big volcano has its own, finer ground
#endif
  vec2 uv=((vW.xz-mid0)/size+.5), tuv=(uv*(texN-1.)+.5)/texN;
  vec2 g=texture2D(slopeTex,tuv).xy, g0=g; float dist=distance(vW,cameraPosition);
  float big=fbm(vW.xz*.035), n1=noise(vW.xz*.45);
  float steep=1./sqrt(1.+dot(g,g)), sun=1., floorDark=0., wood=0.; vec3 snow=vec3(.90,.925,.96)*(1.-.13*sierra);
  float near=1.-smoothstep(60.,420.,dist), crop=0., groom=0., bumps=0., plow=0., ao=1.;
#ifdef CORE
  vec3 m=texture2D(maskTex,uv).rgb; sun=texture2D(shadeTex,uv).r; vec3 bs=texture2D(bumpTex,uv).rgb; bumps=bs.r; crop=bs.b; groom=m.r; plow=smoothstep(.3,.6,m.g)*(1.-groom); floorDark=m.b;
  float lk=smoothstep(.3,.7,m.r*bs.r); groom*=1.-lk; bumps*=1.-lk;   // groomed and moguled at once means a frozen lake
  wood=smoothstep(.16,.5,m.b+(noise(vW.xz*.05)-.5)*.5)*.6*smoothstep(size*.5-620.,size*.5-60.,max(abs(vW.x),abs(vW.z)))*(1.-groom)*(1.-sierra);   // meets the far forest without a line
  // slopes of the lookups are taken first, so each one can be skipped where it would not show
  vec2 px1=dFdx(vW.xz), py1=dFdy(vW.xz); vec3 mg=vec3(.42,0.,0.), wd=vec3(.5,0.,0.); float tr=0.;
  if(bumps>.01) mg=textureGrad(mogulTex,vW.xz/MSIZE,px1/MSIZE,py1/MSIZE).xyz;
  if(dist<700.) wd=textureGrad(windTex,vW.xz/WSIZE,px1/WSIZE,py1/WSIZE).xyz;
  if(dist<350.&&bs.g>.01) tr=textureGrad(trackTex,vW.xz/48.,px1/48.,py1/48.).r;
  float loose=(1.-groom)*(1.-plow)*(1.-.85*lk);
  float far1=1.-smoothstep(120.,700.,dist), far2=1.-smoothstep(4.,28.,dist);
  g+=mg.yz*bumps*MHEIGHT*1.25+wd.yz*WHEIGHT*1.5*loose*(1.-bumps*.6)*far1*(.5+big);
  ao=mix(1.,.62+.52*mg.x,bumps*(1.-.5*smoothstep(150.,900.,dist)))*(1.-loose*far1*.10*(1.-wd.x));
  tr*=bs.g*loose*(1.-smoothstep(60.,350.,dist)); ao*=1.-tr*(.20+.05*sierra)*(1.-sierra*smoothstep(25.,120.,dist));
  if(sierra>.5){ float chop=loose*(1.-bumps)*(.35+.65*bs.g)*(1.-smoothstep(90.,500.,dist)); vec2 q=vW.xz*.55; float c0=noise(q)+.5*noise(q*2.3+5.); g+=chop*.7*(vec2(noise(q+vec2(.5,0.))+.5*noise((q+vec2(.5,0.))*2.3+5.),noise(q+vec2(0.,.5))+.5*noise((q+vec2(0.,.5))*2.3+5.))-c0); ao*=1.-chop*.22*(1.-smoothstep(.35,.95,c0)); }   // skied-up snow
  if(far2>0.) g+=loose*far2*.22*(vec2(noise(vW.xz*17.),noise(vW.xz*17.+9.))-.5);   // grain
#endif
#ifdef MID
  vec3 m=texture2D(midTex,uv).rgb; sun=m.r; 
  float inTrees=1.-smoothstep(treeEdge-150.,treeEdge,max(abs(vW.x),abs(vW.z)));
  plow=smoothstep(.25,.6,m.b); wood=smoothstep(mix(.16,.35,sierra),mix(.5,.7,sierra),m.g+(noise(vW.xz*.05)-.5)*.5)*mix(1.,mix(.82,.35,sierra),inTrees);
#endif
#ifdef FAR
  float el=vW.y; wood=smoothstep(treeline,treeline-270.,el+big*350.+(noise(vW.xz*.002)-.5)*300.)*mix(smoothstep(.02,.34,noise(vW.xz*.0012)*.7+noise(vW.xz*.004)*.5),smoothstep(.25,.6,noise(vW.xz*.0012)*.7+noise(vW.xz*.004)*.5),sierra);
#endif
  // wind texture in the snow, only visible up close
  g+=(1.-groom)*.16*(vec2(noise(vW.xz*vec2(.09,.05)),noise(vW.xz*vec2(.05,.09)+9.))-.5)*(1.-smoothstep(400.,1500.,dist));
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 a=snow*(.95+.05*n1); a=mix(a,vec3(.95,.965,.985)*(1.-.11*sierra),groom);
#ifdef CORE
  // lake ice: pale blue, with streaks of blown snow
  if(lk>.01){ float dr=smoothstep(.30,.62,fbm(vW.xz*vec2(.020,.034))+.25*noise(vW.xz*.11)); a=mix(a,mix(vec3(.16,.40,.60),snow,dr*.42),lk); n=normalize(mix(n,vec3(0.,1.,0.),lk*.8)); }
  // corduroy: ridges that fade before they shimmer
  float cp=texture2D(passTex,uv).r; if(groom>.01) a*=1.-groom*(1.-plow)*.17*(1.-smoothstep(14.,60.,dist))*(.5+.5*sin(cp*20.)); a*=1.-groom*(1.-plow)*.05*smoothstep(.93,1.,sin(cp*1.05))*(1.-smoothstep(150.,600.,dist));
#endif
  float rk=smoothstep(.70,.54,steep+plaster+(big-.47)*.34+(n1-.5)*.08); rk=max(rk,smoothstep(.40,.50,crop+(n1-.5)*.34+(big-.47)*.5)*step(.05,crop));   // steep faces, and mapped outcrops
  // rock: broad colour, then cracks and ledges that only appear as you get close
  float along=vW.x*.7+vW.z*.7, across=vW.x*.7-vW.z*.7;
  if(rk>.003){
  float broad=fbm(vec2(along*.05+big*3.,vW.y*.06)), crack=fbm(vec2(along*.55,vW.y*.32+across*.2)), grit=fbm(vec2(across*2.1+along,vW.y*1.7));
  float c1=1.-smoothstep(150.,1400.,dist), c2=1.-smoothstep(20.,160.,dist);
  vec3 rock=mix(vec3(.13,.13,.135),vec3(.37,.355,.34),broad*.95+.05); if(sierra>.5) rock=mix(vec3(.050,.030,.024),vec3(.215,.118,.080),broad*1.1)*mix(1.,.8,smoothstep(.45,.6,big)); rock*=mix(1.,.45+1.15*crack,c1)*mix(1.,.6+.85*grit,c2);
  rk*=1.-smoothstep(.52,.62,crack)*c1*.75*smoothstep(.25,.5,steep);   // snow caught on ledges
  n=normalize(n+rk*c1*.9*vec3(crack-.45,(grit-.45)*.6*c2,noise(vec2(vW.y*.5,along*.4))-.5));
  a=mix(a,rock,rk*.93); }
  a=mix(a,mix(vec3(.060,.063,.070)+.045*n1,vec3(.34,.35,.37),smoothstep(.50,.72,big+.25*n1)*.55),plow);   // wet pavement, slush in places
  a*=ao; a=mix(a*(1.-floorDark*.30),a*mix(vec3(1.),vec3(.34,.40,.47),floorDark),1.-sierra);   // deep shade under thick forest
  a=mix(a,mix(mix(vec3(.026,.046,.058),vec3(.055,.085,.075),sierra),mix(vec3(.42,.48,.52),vec3(.13,.17,.17),sierra),mix(.02,.22,sierra)+mix(.12,.25,sierra)*noise(vW.xz*.09)*big),wood*mix(.975,.9,sierra));
#ifdef FAR
  a=mix(a,vec3(.16,.19,.15),smoothstep(700.,250.,el)*.75); if(el<3.) a=vec3(.07,.13,.20);
#endif
#ifndef CORE
  // a big lake: exactly level, at a known height
  float water=(1.-smoothstep(.4,1.2,abs(vW.y-lake)))*(1.-smoothstep(.004,.02,length(g0))); if(water>0.){ a=mix(a,mix(vec3(.035,.12,.21),vec3(.93,.95,.98),ice)+.02*big,water); sun=mix(sun,1.,water*ice); n=normalize(mix(n,vec3(0.,1.,0.),water)); }
#endif
  vec3 c=light(a,n,sun);
  // sparkle
  float sp=hash(floor(vW.xz*32.)+floor(cameraPosition.xz*.7)); c+=step(.998,sp)*sun*(1.-rk)*(1.-plow)*(1.-smoothstep(6.,30.,dist))*.9;
  gl_FragColor=vec4(haze(c,vW),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VERT = `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;

// Fine mesh that follows the skier. Heights match terrain.height(), so skis touch what you see.
const PVERT = GLSL + `varying vec3 vW; uniform highp sampler2D hTex; uniform sampler2D maskTex, bumpTex, mogulTex, windTex; uniform float size;
float hAt(ivec2 p){ return texelFetch(hTex,clamp(p,ivec2(0),ivec2(int(size)/2)),0).r; }
void main(){ vec2 p=position.xz+floor(fineArea.xy/2.+.5)*2.; vec2 q=(p+size*.5)/2.; ivec2 i=ivec2(floor(q)); vec2 f=q-vec2(i);
  float h=hAt(i), r=hAt(i+ivec2(1,0)), d=hAt(i+ivec2(0,1)), e=hAt(i+ivec2(1,1)); float y=f.x+f.y<1.?h+f.x*(r-h)+f.y*(d-h):e+(1.-f.x)*(d-e)+(1.-f.y)*(r-e);
  vec2 uv=p/size+.5; vec3 m=textureLod(maskTex,uv,0.).rgb; float b=textureLod(bumpTex,uv,0.).r;
  float lk=smoothstep(.3,.7,m.r*b); b*=1.-lk; m.r=max(m.r*(1.-lk),lk);
  float k=b*MHEIGHT*(textureLod(mogulTex,p/MSIZE,0.).x-MMID)+(1.-b)*(1.-m.r)*(1.-m.g)*WHEIGHT*(textureLod(windTex,p/WSIZE,0.).x-WMID);
  y+=k*(1.-smoothstep(fineArea.z*.72,fineArea.z*.95,distance(p,fineArea.xy)));
  vW=vec3(p.x,y,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
function patchGeometry(r, s) { const n = Math.ceil((r + 2) * 2 / s / 2) * 2, w = n + 1, p = new Float32Array(w * w * 3), ix = []; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { p[(j * w + i) * 3] = (i - n / 2) * s; p[(j * w + i) * 3 + 2] = (j - n / 2) * s; } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (Math.hypot(i - n / 2, j - n / 2) * s > r + 3) continue; const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); return g; }

// Each tile keeps one vertex buffer; detail levels are index lists shared by all tiles.
function indexFor(c, stride) {
  const ix = [], w = c + 1, S = w * w;
  for (let j = 0; j < c; j += stride) for (let i = 0; i < c; i += stride) {
    const a = j * w + i, b = a + stride, d = a + stride * w, e = d + stride; ix.push(a, d, b, b, d, e);
  }
  const edge = [k => k, k => c * w + k, k => k * w, k => k * w + c];
  edge.forEach((f, s) => { for (let k = 0; k < c; k += stride) { const a = f(k), b = f(k + stride), p = S + s * w + k, q = p + stride; ix.push(a, b, p, b, q, p); } });
  return new THREE.BufferAttribute(new Uint16Array(ix), 1);
}
function grid({ h, n, size, chunk, strides, dists, skirt, hole, material, at = [0, 0] }) {
  const step = size / (n - 1), half = size / 2, w = chunk + 1, group = new THREE.Group(), idx = strides.map(s => indexFor(chunk, s)), tiles = [];
  for (let cj = 0; cj < n - 1; cj += chunk) for (let ci = 0; ci < n - 1; ci += chunk) {
    if (hole && ci >= hole[0] && ci + chunk <= hole[1] && cj >= hole[0] && cj + chunk <= hole[1]) continue;
    const p = new Float32Array((w * w + 4 * w) * 3); let lo = 1e9, hi = -1e9;
    const put = (o, i, j, dy) => { const y = h[(cj + j) * n + ci + i]; p[o * 3] = (ci + i) * step - half + at[0]; p[o * 3 + 1] = y - dy; p[o * 3 + 2] = (cj + j) * step - half + at[1]; if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) put(j * w + i, i, j, 0);
    for (let k = 0; k < w; k++) { put(w * w + k, k, 0, skirt); put(w * w + w + k, k, chunk, skirt); put(w * w + 2 * w + k, 0, k, skirt); put(w * w + 3 * w + k, chunk, k, skirt); }
    const pos = new THREE.BufferAttribute(p, 3), c = new THREE.Vector3((ci + chunk / 2) * step - half + at[0], (lo + hi) / 2, (cj + chunk / 2) * step - half + at[1]);
    const sph = new THREE.Sphere(c, Math.hypot(chunk * step * .7072, (hi - lo) / 2 + skirt));
    let ids = idx;
    if (hole && ci < hole[1] && ci + chunk > hole[0] && cj < hole[1] && cj + chunk > hole[0]) {   // tile straddles the hole: cut it cell by cell
      const l = []; for (let j = 0; j < chunk; j++) for (let i = 0; i < chunk; i++) {
        if (ci + i >= hole[0] && ci + i < hole[1] && cj + j >= hole[0] && cj + j < hole[1]) continue;
        const a = j * w + i; l.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      } ids = strides.map(() => new THREE.BufferAttribute(new Uint16Array(l), 1));
    }
    const geos = ids.map(ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setIndex(ix); g.boundingSphere = sph; return g; });
    const m = new THREE.Mesh(geos[0], material); m.matrixAutoUpdate = false; group.add(m); tiles.push({ m, geos, c, r: chunk * step * .7 });
  }
  let cut = null; return { group, material, setCut(m) { cut = m; }, update(cam) { const f = U.fineArea.value; for (const t of tiles) { if (cut) t.m.material = f.w && Math.hypot(t.c.x - f.x, t.c.z - f.y) < f.z + t.r + 5 ? cut : material; const d = t.c.distanceTo(cam) - t.r; let l = 0; while (l < dists.length && d > dists[l] * LOD.k) l++; t.m.renderOrder = -.9 + Math.max(0, d) * 1e-6;   // nearest first, so hidden slopes are skipped
      t.m.geometry = t.geos[l]; } } };
}

// Unloading ramps: a short groomed ramp off the far side of each chairlift, cut into the hill where it keeps rising.
function buildRamps(map, h, at, bump) {
  const n = map.core.n, st = map.coreSize / (n - 1), half = map.coreSize / 2, sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, bs = map.coreSize / bump.width;
  for (const [l, a, b] of map.lifts.flatMap(l => l.kind !== 'chair_lift' ? [] : l.mid ? [[l, l.pts[0], l.pts[l.mid]], [l, l.pts[l.mid], l.pts.at(-1)]] : [[l, l.pts[0], l.pts.at(-1)]])) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, y0 = at(b[0], b[1]), end = l.fast || /Express/.test(l.name) ? 17 : 13;
    const each = (s, off, r, f) => { const c = v => Math.round((v + half) / s - off); for (let j = c(b[1] - r); j <= c(b[1] + r); j++) for (let i = c(b[0] - r); i <= c(b[0] + r); i++) { const x = (i + off) * s - half - b[0], z = (j + off) * s - half - b[1]; f(i, j, x * dx + z * dz, -x * dz + z * dx); } };
    each(st, 0, 44, (i, j, u, v) => { const k = j * n + i, off = Math.hypot(Math.max(0, u - end, -2 - u), Math.max(0, Math.abs(v) - 6)), w = 1 - sm(off / 18), y = y0 - .07 * Math.min(end, Math.max(0, u)); if (w > 0 && h[k] > y) h[k] += (y - h[k]) * w; });
    each(bs, .5, 34, (i, j, u, v) => { const k = (j * bump.width + i) * 4; bump.data[k] *= sm((Math.hypot(u - 6, v) - 16) / 14); }); }
}

export function buildTerrain(map, img, treeEdge) {
  const H = {}, at = {}, group = new THREE.Group(), grids = [];
  for (const k of ['core', 'mid', 'far']) { H[k] = decodeHeights(img[k], map[k]); at[k] = sampler(H[k], map[k].n, map[k + 'Size']); }
  buildRamps(map, H.core, at.core, img.bump);
  const make = (k, def, extra) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { [def]: 1 }, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { ...U, mid0: { value: new THREE.Vector2() }, size: { value: map[k + 'Size'] }, texN: { value: map[k].n }, lake: { value: map.lake ?? -999 }, ice: { value: map.ice || 0 }, plaster: { value: map.plaster || 0 }, treeline: { value: map.treeline ?? 1720 }, slopeTex: { value: normalTexture(H[k], map[k].n, map[k + 'Size'] / (map[k].n - 1)) }, ...extra } });
  const hole = (inner, outer) => { const c = map[outer].n - 1, s = map[outer + 'Size'] / c, a = (map[outer + 'Size'] - map[inner + 'Size']) / 2 / s; return [Math.round(a), Math.round(c - a)]; };
  const tex = o => ({ value: dataTexture(o) }), moguls = makeMoguls(), wind = makeWind(), glf = v => v.toFixed(4);
  const fine = { mogulTex: { value: moguls.tex }, windTex: { value: wind.tex }, trackTex: { value: makeTracks() }, passTex: { value: makePasses(map) } };
  grids.push(grid({ h: H.core, n: map.core.n, size: map.coreSize, chunk: 60, strides: [1, 2, 4, 12], dists: [150, 700, 3000], skirt: 14, material: make('core', 'CORE', { shadeTex: tex(img.shade), maskTex: tex(img.mask), bumpTex: tex(img.bump), ...fine }) }));
  const coreMat = grids[0].material; Object.assign(coreMat.defines, { MSIZE: glf(MOGUL.size), MHEIGHT: glf(MOGUL.height), MMID: glf(MOGUL.mid), WSIZE: glf(WIND.size), WHEIGHT: glf(WIND.height), WMID: glf(WIND.mid) });
  const cut = new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { ...coreMat.defines, CUT: 1 }, vertexShader: VERT, fragmentShader: FRAG, uniforms: coreMat.uniforms }); grids[0].setCut(cut);
  const hTex = new THREE.DataTexture(H.core, map.core.n, map.core.n, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true;
  const patch = new THREE.Mesh(patchGeometry(60, .4), new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { ...coreMat.defines, PATCH: 1 }, vertexShader: PVERT, fragmentShader: FRAG, uniforms: { ...coreMat.uniforms, hTex: { value: hTex } } })); patch.frustumCulled = false; patch.renderOrder = -.95; patch.visible = false; group.add(patch);
  grids.push(grid({ h: H.mid, n: map.mid.n, size: map.midSize, chunk: 50, strides: [1, 2, 5], dists: [1800, 5000], skirt: 60, hole: hole('core', 'mid'), material: make('mid', 'MID', { midTex: tex(img.midTex), treeEdge: { value: treeEdge } }) }));
  grids.push(grid({ h: H.far, n: map.far.n, size: map.farSize, chunk: 50, strides: [1, 2, 5], dists: [14000, 38000], skirt: 300, hole: hole('mid', 'far'), material: make('far', 'FAR', map.peak ? { peakBox: { value: new THREE.Vector3(...map.peak.at, map.peakSize / 2) } } : {}) }));
  if (map.peak) { grids[2].material.defines.HOLED = 1; H.peak = decodeHeights(img.peak, map.peak); grids.push(grid({ h: H.peak, n: map.peak.n, size: map.peakSize, at: map.peak.at, chunk: 50, strides: [1, 2, 5], dists: [26000, 60000], skirt: 120, material: make('peak', 'FAR', { mid0: { value: new THREE.Vector2(...map.peak.at) }, plaster: { value: map.peak.bare } }) })); }
  grids.forEach(g => group.add(g.group));
  const inn = (x, z, k) => Math.abs(x) <= map[k + 'Size'] / 2 && Math.abs(z) <= map[k + 'Size'] / 2;
  const px = (im, c) => (x, z) => { const n = im.width, u = Math.min(Math.max((x / map.coreSize + .5) * n - .5, 0), n - 1.001), v = Math.min(Math.max((z / map.coreSize + .5) * n - .5, 0), n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * n + i) * 4 + c, d = im.data; return ((d[k] * (1 - a) + d[k + 4] * a) * (1 - b) + (d[k + n * 4] * (1 - a) + d[k + n * 4 + 4] * a) * b) / 255; };
  const bump0 = px(img.bump, 0), groomAt = px(img.mask, 0), iceAt = (x, z, b) => { const t = Math.min(1, Math.max(0, (b * groomAt(x, z) - .3) / .4)); return t * t * (3 - 2 * t); }, bumpAt = (x, z) => { const b = bump0(x, z); return b && b * (1 - iceAt(x, z, b)); }, plowAt = px(img.mask, 1), cropAt = px(img.bump, 2);
  const base = (x, z) => inn(x, z, 'core') ? at.core(x, z) : inn(x, z, 'mid') ? at.mid(x, z) : at.far(x, z);
  const detail = (x, z) => { if (!inn(x, z, 'core')) return 0; const b = bumpAt(x, z); return (b ? b * MOGUL.height * (moguls.at(x, z) - MOGUL.mid) : 0) + (1 - b) * (1 - groomAt(x, z)) * (1 - plowAt(x, z)) * WIND.height * (wind.at(x, z) - WIND.mid); };
  // bare rock, 0 to 1: the same sums as the picture on the ground (see FRAG), so sparks fly where you can see rock
  const fr = v => v - Math.floor(v), mixn = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hash = (x, y) => { let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mixn(mixn(hash(i, j), hash(i + 1, j), u), mixn(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.03 + 7, y * 2.03 + 7) * .25 + noise(x * 4.1 + 3, y * 4.1 + 3) * .125 + noise(x * 8.3, y * 8.3) * .0625, cell = map.coreSize / (map.core.n - 1);
  const rock = (x, z) => { if (!inn(x, z, 'core')) return 0; const gx = (at.core(x + cell, z) - at.core(x - cell, z)) / (2 * cell), gz = (at.core(x, z + cell) - at.core(x, z - cell)) / (2 * cell), steep = 1 / Math.sqrt(1 + gx * gx + gz * gz); if (steep + (map.plaster || 0) > .9 && cropAt(x, z) < .05) return 0; const big = fbm(x * .035, z * .035), n1 = noise(x * .45, z * .45), crop = cropAt(x, z), k = Math.max(ss(.70, .54, steep + (map.plaster || 0) + (big - .47) * .34 + (n1 - .5) * .08), crop < .05 ? 0 : ss(.40, .50, crop + (n1 - .5) * .34 + (big - .47) * .5)); if (k < .02) return 0;
    return k * (1 - ss(.52, .62, fbm((x + z) * .7 * .55, base(x, z) * .32 + (x - z) * .7 * .2)) * .75 * ss(.25, .5, steep)) * (1 - ss(.3, .6, plowAt(x, z))); };
  // base: the mountain. height: the mountain plus moguls and drifts. bumps: 0 to 1, how moguled it is here
  return { group, base, rock, bumps: (x, z) => inn(x, z, 'core') ? bumpAt(x, z) : 0, height: (x, z) => base(x, z) + detail(x, z), update: c => grids.forEach(g => g.update(c)), focus(x, z, on) { U.fineArea.value.set(x, z, 60, on ? 1 : 0); patch.visible = on; } };
}
