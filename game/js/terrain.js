// Three nested height grids: the ski area (2 m), the valley (12 m) and the horizon out to Mt. Rainier (160 m).
import * as THREE from 'three';
import { U, GLSL, dataTexture } from './common.js';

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
  x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true;
  return x;
}

const FRAG = GLSL + /* glsl */`
varying vec3 vW; uniform sampler2D slopeTex; uniform float size, texN;
#ifdef CORE
uniform sampler2D shadeTex, maskTex, bumpTex;
#endif
#ifdef MID
uniform sampler2D midTex; uniform float treeEdge;
#endif
void main(){
  vec2 uv=(vW.xz/size+.5), tuv=(uv*(texN-1.)+.5)/texN;
  vec2 g=texture2D(slopeTex,tuv).xy; float dist=distance(vW,cameraPosition);
  float big=fbm(vW.xz*.035), n1=noise(vW.xz*.45);
  float steep=1./sqrt(1.+dot(g,g)), sun=1., floorDark=0., wood=0.; vec3 snow=vec3(.90,.925,.96);
  float near=1.-smoothstep(60.,420.,dist), groom=0., bumps=0., plow=0.;
#ifdef CORE
  vec3 m=texture2D(maskTex,uv).rgb; sun=texture2D(shadeTex,uv).r; bumps=texture2D(bumpTex,uv).r; groom=m.r; plow=smoothstep(.3,.6,m.g); floorDark=m.b;
  g+=bumps*near*1.1*(vec2(noise(vW.xz*.28+3.),noise(vW.xz*.28+31.))-.5);
#endif
#ifdef MID
  vec3 m=texture2D(midTex,uv).rgb; sun=m.r; 
  float inTrees=1.-smoothstep(treeEdge-150.,treeEdge,max(abs(vW.x),abs(vW.z)));
  wood=smoothstep(.35,.7,m.g+(noise(vW.xz*.05)-.5)*.5)*mix(1.,.35,inTrees);
#endif
#ifdef FAR
  float el=vW.y; wood=smoothstep(1720.,1450.,el+big*350.+(noise(vW.xz*.002)-.5)*300.)*smoothstep(.25,.6,noise(vW.xz*.0012)*.7+noise(vW.xz*.004)*.5);
#endif
  // wind texture in the snow, only visible up close
  g+=(1.-groom)*(near*.20*(vec2(noise(vW.xz*vec2(.9,.4)),noise(vW.xz*vec2(.4,.9)+17.))-.5)+.16*(vec2(noise(vW.xz*vec2(.09,.05)),noise(vW.xz*vec2(.05,.09)+9.))-.5)*(1.-smoothstep(400.,1500.,dist)));
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 a=snow*(.95+.05*n1); a=mix(a,vec3(.95,.965,.985),groom);
#ifdef CORE
  // corduroy: ridges that fade before they shimmer
  a*=1.-groom*.10*(1.-smoothstep(12.,45.,dist))*(.5+.5*sin((vW.x*.8+vW.z*.6)*22.));
#endif
  float rk=smoothstep(.70,.54,steep+(big-.47)*.34+(n1-.5)*.08);
  // rock: broad colour, then cracks and ledges that only appear as you get close
  float along=vW.x*.7+vW.z*.7, across=vW.x*.7-vW.z*.7;
  float broad=fbm(vec2(along*.05+big*3.,vW.y*.06)), crack=fbm(vec2(along*.55,vW.y*.32+across*.2)), grit=fbm(vec2(across*2.1+along,vW.y*1.7));
  float c1=1.-smoothstep(150.,1400.,dist), c2=1.-smoothstep(20.,160.,dist);
  vec3 rock=mix(vec3(.13,.13,.135),vec3(.37,.355,.34),broad*.95+.05); rock*=mix(1.,.45+1.15*crack,c1)*mix(1.,.6+.85*grit,c2);
  rk*=1.-smoothstep(.52,.62,crack)*c1*.75*smoothstep(.25,.5,steep);   // snow caught on ledges
  n=normalize(n+rk*c1*.9*vec3(crack-.45,(grit-.45)*.6*c2,noise(vec2(vW.y*.5,along*.4))-.5));
  a=mix(a,rock,rk*.93);
  a=mix(a,vec3(.36,.37,.39)+.22*n1,plow);
  a*=1.-floorDark*.30;
  a=mix(a,mix(vec3(.055,.085,.075),vec3(.42,.48,.52),.22+.25*noise(vW.xz*.09)*big),wood*.9);
#ifdef FAR
  a=mix(a,vec3(.16,.19,.15),smoothstep(700.,250.,el)*.75); if(el<3.) a=vec3(.07,.13,.20);
#endif
  vec3 c=light(a,n,sun);
  // sparkle
  float sp=hash(floor(vW.xz*32.)+floor(cameraPosition.xz*.7)); c+=step(.998,sp)*sun*(1.-rk)*(1.-plow)*(1.-smoothstep(6.,30.,dist))*.9;
  gl_FragColor=vec4(haze(c,vW),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VERT = `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;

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
function grid({ h, n, size, chunk, strides, dists, skirt, hole, material }) {
  const step = size / (n - 1), half = size / 2, w = chunk + 1, group = new THREE.Group(), idx = strides.map(s => indexFor(chunk, s)), tiles = [];
  for (let cj = 0; cj < n - 1; cj += chunk) for (let ci = 0; ci < n - 1; ci += chunk) {
    if (hole && ci >= hole[0] && ci + chunk <= hole[1] && cj >= hole[0] && cj + chunk <= hole[1]) continue;
    const p = new Float32Array((w * w + 4 * w) * 3); let lo = 1e9, hi = -1e9;
    const put = (o, i, j, dy) => { const y = h[(cj + j) * n + ci + i]; p[o * 3] = (ci + i) * step - half; p[o * 3 + 1] = y - dy; p[o * 3 + 2] = (cj + j) * step - half; if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) put(j * w + i, i, j, 0);
    for (let k = 0; k < w; k++) { put(w * w + k, k, 0, skirt); put(w * w + w + k, k, chunk, skirt); put(w * w + 2 * w + k, 0, k, skirt); put(w * w + 3 * w + k, chunk, k, skirt); }
    const pos = new THREE.BufferAttribute(p, 3), c = new THREE.Vector3((ci + chunk / 2) * step - half, (lo + hi) / 2, (cj + chunk / 2) * step - half);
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
  return { group, update(cam) { for (const t of tiles) { const d = t.c.distanceTo(cam) - t.r; let l = 0; while (l < dists.length && d > dists[l]) l++; t.m.geometry = t.geos[l]; } } };
}

export function buildTerrain(map, img, treeEdge) {
  const H = {}, at = {}, group = new THREE.Group(), grids = [];
  for (const k of ['core', 'mid', 'far']) { H[k] = decodeHeights(img[k], map[k]); at[k] = sampler(H[k], map[k].n, map[k + 'Size']); }
  const make = (k, def, extra) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { [def]: 1 }, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { ...U, size: { value: map[k + 'Size'] }, texN: { value: map[k].n }, slopeTex: { value: normalTexture(H[k], map[k].n, map[k + 'Size'] / (map[k].n - 1)) }, ...extra } });
  const hole = (inner, outer) => { const c = map[outer].n - 1, s = map[outer + 'Size'] / c, a = (map[outer + 'Size'] - map[inner + 'Size']) / 2 / s; return [Math.round(a), Math.round(c - a)]; };
  const tex = o => ({ value: dataTexture(o) });
  grids.push(grid({ h: H.core, n: map.core.n, size: map.coreSize, chunk: 60, strides: [1, 2, 4, 12], dists: [500, 1500, 5000], skirt: 14, material: make('core', 'CORE', { shadeTex: tex(img.shade), maskTex: tex(img.mask), bumpTex: tex(img.bump) }) }));
  grids.push(grid({ h: H.mid, n: map.mid.n, size: map.midSize, chunk: 50, strides: [1, 2, 5], dists: [2500, 7000], skirt: 60, hole: hole('core', 'mid'), material: make('mid', 'MID', { midTex: tex(img.midTex), treeEdge: { value: treeEdge } }) }));
  grids.push(grid({ h: H.far, n: map.far.n, size: map.farSize, chunk: 50, strides: [1], dists: [], skirt: 300, hole: hole('mid', 'far'), material: make('far', 'FAR', {}) }));
  grids.forEach(g => group.add(g.group));
  const inn = (x, z, k) => Math.abs(x) <= map[k + 'Size'] / 2 && Math.abs(z) <= map[k + 'Size'] / 2;
  return { group, update: c => grids.forEach(g => g.update(c)), height: (x, z) => inn(x, z, 'core') ? at.core(x, z) : inn(x, z, 'mid') ? at.mid(x, z) : at.far(x, z) };
}
