// Conifers. Inside the ski area every tree has a mapped position and height; beyond it, forest is scattered from aerial photos.
import * as THREE from 'three';
import { U, LOD, GLSL, rng } from './common.js';

function fir(tiers, sides, star, trunk) {
  const p = [], nn = [], s = [], ix = [];
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, y0 = .07 + .90 * f, y1 = Math.min(1, y0 + 1.75 / tiers * (1 - f * .35)), r = (1 - f) ** .85 * (1 - .03 * t) + .03, b = p.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (i + t * .5) / sides * Math.PI * 2, rr = r * (star && i % 2 ? .62 : 1), dy = star && i % 2 ? .025 : -.012;
      p.push(Math.cos(a) * rr, y0 + dy, Math.sin(a) * rr); nn.push(Math.cos(a) * .8, .6, Math.sin(a) * .8); s.push(tiers === 1 ? .62 : star ? (i % 2 ? .25 : 1) : .78);
    }
    p.push(0, y1, 0); nn.push(0, 1, 0); s.push(tiers === 1 ? .3 : t === tiers - 1 ? .8 : .15);
    for (let i = 0; i < sides; i++) ix.push(b + i, b + sides, b + (i + 1) % sides);
  }
  if (trunk) { const b = p.length / 3; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (const y of [-.06, .14]) { p.push(Math.cos(a) * .09, y, Math.sin(a) * .09); nn.push(Math.cos(a), 0, Math.sin(a)); s.push(-1); } } for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ix.push(b + i * 2, b + i * 2 + 1, b + j * 2, b + j * 2, b + i * 2 + 1, b + j * 2 + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix); return g;
}
// A tree you can ski right up to: a trunk and about a hundred drooping boughs, each a folded spray of needles
function firUpClose() {
  const p = [], nn = [], s = [], uv = [], ix = [], R = rng(5);
  const put = (x, y, z, n, t, u, v) => { p.push(x, y, z); nn.push(...n); s.push(t); uv.push(u, v); };
  for (let j = 0; j < 2; j++) for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI * 2; put(Math.cos(a) * (j ? .006 : .06), j ? .95 : -.06, Math.sin(a) * (j ? .006 : .06), [Math.cos(a), 0, Math.sin(a)], -1, 0, 0); if (!j && i < 7) ix.push(i, i + 8, i + 1, i + 1, i + 8, i + 9); }
  for (let t = 0, W = 26; t < W; t++) {
    const f = (t + .2) / W, y = .09 + .88 * f, r = (1 - f) ** .85 * (1 - .18 * f) + .04, n = Math.round(7.4 - 3.2 * f);
    for (let i = 0; i < n; i++) {
      const a = (i + t * .41 + (R() - .5) * .5) / n * Math.PI * 2, L = r * (R() < .3 ? .55 + .25 * R() : .84 + .3 * R()), w = L * (.34 + .16 * R()) + .03, y0 = y + (R() - .5) * .05, lift = .012 + .03 * f, sag = .05 * (1 - f) + .018 + .014 * R(), c = Math.cos(a), q = Math.sin(a), b = p.length / 3;
      for (let k = 0; k <= 3; k++) { const u = k / 3, o = L * (.03 + .97 * u), h = y0 + lift * Math.sin(u * 2.2) - sag * u * u; for (const e of [-1, 0, 1]) { const x = e * w * (.55 + .45 * Math.sin(u * 2.6)); put(c * o - q * x, h - Math.abs(e) * (.010 + .012 * u) + (R() - .5) * .008, q * o + c * x, [c * .45 - q * e * .45, .85, q * .45 + c * e * .45], .15 + .85 * u, u, .5 + e * .5); } }
      for (let k = 0; k < 3; k++) for (const e of [0, 1]) { const m = b + k * 3 + e; ix.push(m, m + 1, m + 3, m + 1, m + 4, m + 3); }
    }
  }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI, c = Math.cos(a) * .05, q = Math.sin(a) * .05, b = p.length / 3; for (const [e, y, u] of [[-1, .9, 0], [1, .9, 0], [-1, 1.01, 1], [1, 1.01, 1]]) put(c * e, y, q * e, [c * e * 9, .8, q * e * 9], .8, u, .5 + e * .5); ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }   // the leader at the very top
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', p, 3], ['normal', nn, 3], ['tip', s, 1], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(ix); return g;
}
// one bough from above, stem along the middle. red: needle brightness, green: where snow sits, blue: where there are needles
function spray() {
  const W = 512, H = 256, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), R = rng(9); x.fillStyle = '#500'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighten'; x.lineCap = 'round';
  const line = (a, b, d, e, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); }, needles = (a, b, d, e, len) => { const l = Math.hypot(d - a, e - b), ux = (d - a) / l, uy = (e - b) / l; for (let i = 0; i < l; i += 3.2) for (const q of [-1, 1]) { const k = len * (.7 + .5 * R()) * (1 - .45 * i / l) * (R() < .12 ? .3 : 1), px = a + ux * i, py = b + uy * i; line(px, py, px + (ux * .62 - uy * q * .78) * k, py + (uy * .62 + ux * q * .78) * k, 2, `rgb(${70 + R() * 175 | 0},0,255)`); } };
  for (let i = 0; i < 12; i++) for (const q of [-1, 1]) { const f = (i + .1 + R() * .8) / 12, a = f * W * .93, l = (18 + 112 * Math.sin(Math.min(1, f * 1.5 + .22) * Math.PI * .5) * (1 - f * .8)) * (.62 + .5 * R()), d = Math.min(W - 8, a + l * .62), e = H / 2 + q * l * (.72 + .25 * R()); needles(a, H / 2, d, Math.max(8, Math.min(H - 8, e)), 17); line(a, H / 2, d, e, 2.5, 'rgb(70,0,255)'); const few = R() < .25; for (let k = 0; k < 5; k++) { const t = .1 + .17 * k; if (few || R() < .22) continue; const g = x.createRadialGradient(a + (d - a) * t, H / 2 + (e - H / 2) * t, 0, a + (d - a) * t, H / 2 + (e - H / 2) * t, (19 - k * 1.5) * (.6 + .7 * R())); g.addColorStop(0, `rgb(0,${235 - k * 22},0)`); g.addColorStop(.55, `rgb(0,${150 - k * 15},0)`); g.addColorStop(1, 'rgb(0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); } }
  needles(0, H / 2, W - 14, H / 2, 18); line(0, H / 2, W - 20, H / 2, 4, 'rgb(60,0,255)');
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.flipY = false; return t;
}
const LODS = [fir(8, 14, true, true), fir(6, 10, true, true), fir(5, 7, false, false), fir(2, 5, false, false)], REACH = [150, 300, 700];

// only trees right by the camera need to fade out of its way; the rest skip that, which lets the graphics chip skip hidden ones
const DETAIL = { value: 0 }, MOST = 90;   // trees closer than this many meters get the close-up model, up to this many of them
const makeMaterial = (near, full) => new THREE.ShaderMaterial({ side: near ? THREE.DoubleSide : THREE.FrontSide, uniforms: near ? { ...U, detail: DETAIL, spray: { value: full ? spray() : null } } : U, defines: { ...near && { NEAR: 1 }, ...full && { FULL: 1 } },
  vertexShader: GLSL + `attribute vec4 iPos; attribute vec3 iMisc; attribute float tip; varying vec3 vN,vW,vL; varying float vTip,vSun,vSeed,vY;
    #ifdef NEAR
    uniform float detail; varying float vKeep; varying vec2 vU;
    #endif
 
  void main(){ float a=iMisc.y*6.283, c=cos(a), s=sin(a); mat2 R=mat2(c,s,-s,c); vec3 p=position; float yy=p.y;
    if(sierra>.5&&fract(a*3.7)+.5*noise(iPos.xz*.012)>.62){ float t=clamp(yy,0.,1.), k=1.22*sqrt(1.-t*.97)*smoothstep(-.25,.42,t)/(pow(1.-t,.85)+.05); if(tip<-.5) p.y=
    #ifdef FULL
    yy;
    #else
    yy>.1?.34:yy;
    #endif
    else { p.xz*=k; p.y=mix(.20*(1.-smoothstep(160.,320.,distance(iPos.xyz,cameraPosition))),.97,t); } }   // a rounder pine with a bare trunk
    p.xz=R*p.xz*iMisc.x*(1.+.25*sin(a*7.+p.y*9.)*p.y); vL=p; p.y*=iPos.w; vL.y=p.y; vec3 n=normal; n.xz=R*n.xz;
    vW=iPos.xyz+p; vN=n; vTip=tip; vSun=iMisc.z; vSeed=iMisc.y; vY=yy; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
    #ifdef NEAR
    vKeep=smoothstep(detail-9.,detail,distance(iPos.xyz,cameraPosition)); vU=vec2(0.);   // simple and close-up trees trade places across this band
    #ifdef FULL
    vU=uv; if(vKeep>=1.) gl_Position=vec4(2.,2.,2.,1.);
    #else
    if(vKeep<=0.) gl_Position=vec4(2.,2.,2.,1.);
    #endif
    #endif
  }`,
  fragmentShader: GLSL + `varying vec3 vN,vW,vL; varying float vTip,vSun,vSeed,vY;
    #ifdef NEAR
    varying float vKeep; varying vec2 vU; uniform sampler2D spray;
    #endif
 
  void main(){ vec3 n=normalize(vN); float d=distance(vW,cameraPosition);
    #ifdef NEAR
    float swap=hash(floor(gl_FragCoord.xy)+11.);
    #ifdef FULL
    if(swap<vKeep) discard; vec3 tx=texture2D(spray,vU).rgb; float load=mix(.55+1.0*noise(vW.xz*.9+vW.y*1.1)+.2*fract(vSeed*7.),.22+.3*fract(vSeed*31.),sierra), snowy=smoothstep(.30,.52,tx.g*load); bool wood=vTip<-.01; if(!wood&&max(tx.b,snowy)<.36) discard;
    #else
    if(swap>=vKeep) discard;
    #endif
    if(focus.w>0.){ vec3 r=focus.xyz-cameraPosition; float L=length(r); r/=L; vec3 v=vW-cameraPosition; float k=dot(v,r); if(k>0.&&k<L-.8&&hash(floor(gl_FragCoord.xy)+3.)>smoothstep(.5,1.7,length(v-r*k))) discard; }
    if(d<9. && hash(floor(gl_FragCoord.xy))>smoothstep(2.,9.,d)) discard;   // fade trees that block the camera
    #endif
    float f=noise(vec2(vL.x*5.+vL.y*3.1,vL.z*5.-vL.y*3.7)+vSeed*40.), f2=noise(vec2(vL.x*15.-vL.y*9.,vL.z*15.+vL.y*11.));
    vec3 a=mix(vec3(.030,.062,.050),vec3(.085,.125,.080),f*.7+.3*fract(vSeed*13.));
    float t=max(vTip,0.), nr=1.-smoothstep(80.,500.,d); float cake=.13*(1.-sierra)*(1.-smoothstep(130.,260.,d)); float sn=smoothstep(.62-cake,.98-cake,t*.62+f*.30+f2*.28+vY*.08)*mix(mix(.5,1.,sierra),1.,1.-smoothstep(60.,260.,d)); sn=mix(smoothstep(.55,1.05,t*.75+vY*.35)*.30+.07*fract(vSeed*7.),sn,nr); a=mix(mix(vec3(.026,.050,.055),vec3(.045,.072,.070),fract(vSeed*13.)),a,nr); 
    if(sierra>.5){ a=mix(vec3(.020,.040,.026),vec3(.062,.088,.045),f*.6+.4*fract(vSeed*13.)); sn*=.24*step(.35,fract(vSeed*31.))*nr; } a=mix(a,vec3(.84,.88,.94),sn*.85); if(vTip<-.01) a=vec3(.10,.075,.06);
    #if defined(NEAR) && defined(FULL)
    if(!wood){ a=mix(vec3(.026,.052,.040),vec3(.088,.135,.078),tx.r*.95-.1+.25*f)*mix(vec3(1.),vec3(.95,.92,.66),sierra*.8); if(gl_FrontFacing) a=mix(a,vec3(.84,.88,.94),snowy*.95); else { a=mix(a*.85,vec3(.62,.68,.76),snowy*.6); n=-n*.35+vec3(0.,.55,0.); } } else a=vec3(.11,.082,.064)*(1.-.5*smoothstep(.1,.3,vY))*(.6+.8*noise(vec2(atan(vL.z,vL.x)*7.,vL.y*2.5)));
    #endif
    float ao=mix(.42,1.,clamp(vTip,0.,1.)*.6+vY*.4);
    // light wraps softly through the boughs
    float l=clamp(dot(n,sunDir)*.75+.25,0.,1.); vec3 c=a*ao*(sunCol*l*vSun+skyCol*(.6+.4*n.y)*.62+.10);
    gl_FragColor=vec4(haze(c,vW),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }), material = makeMaterial(false), closeUp = makeMaterial(true), fullMat = makeMaterial(true, true);

export function buildTrees(map, img, terrain, edge) {
  const cells = new Map(), size = 150, group = new THREE.Group(), R = rng(11), C = map.coreSize / 2;
  const add = (x, z, h, lit) => { const k = Math.floor(x / size) + ',' + Math.floor(z / size); if (!cells.has(k)) cells.set(k, []); const s = R(); cells.get(k).push(x, terrain.height(x, z) - .4, z, h, Math.min(4.2, Math.max(1, h * (.125 + .06 * R()))), s, lit); };
  const d = img.trees.data, px = i => { const a = i * 6, q = b => d[((a + b) / 3 | 0) * 4 + (a + b) % 3]; return [q(0) * 256 + q(1), q(2) * 256 + q(3), q(4), q(5)]; };
  for (let i = 0; i < map.trees; i++) { const [x, z, h, l] = px(i); add(x / (map.treeScale || 18) - C, z / (map.treeScale || 18) - C, h / 5, l / 255); }
  const m = img.midTex, W = m.width, cs = map.midSize / W;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i * cs - map.midSize / 2, z = j * cs - map.midSize / 2; if (Math.max(Math.abs(x + 6), Math.abs(z + 6)) > edge || (x >= -C && x < C && z >= -C && z < C)) continue;
    const o = (j * W + i) * 4, f = m.data[o + 1] / 255; let k = f > (U.sierra.value ? .5 : .3) ? f * 1.1 : 0;
    for (; R() < k; k--) add(x + R() * cs, z + R() * cs, 13 + R() * 19, m.data[o] / 255);
  }
  // trunks in 8 m buckets, for collisions
  const W8 = Math.ceil(map.coreSize / 8), key = (x, z) => Math.floor((z + C) / 8) * W8 + Math.floor((x + C) / 8), near = new Map();
  for (const a of cells.values()) for (let i = 0; i < a.length; i += 7) { const x = a[i], z = a[i + 2]; if (Math.abs(x) >= C || Math.abs(z) >= C) continue; const k = key(x, z); near.has(k) ? near.get(k).push(x, z, a[i + 3]) : near.set(k, [x, z, a[i + 3]]); }
  for (const m of map.landmarks || []) { const k = key(...m.p); near.has(k) ? near.get(k).push(...m.p, 95) : near.set(k, [...m.p, 95]); }
  for (const [x, z, , w] of map.towers || []) { const k = key(x, z), v = [x, z, (w * .8 - .12) / .012]; near.has(k) ? near.get(k).push(...v) : near.set(k, v); }   // rock towers stop you too   // a big trunk
  const hit = (x, z, r) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const l = near.get(key(x + i * 8, z + j * 8)); if (l) for (let q = 0; q < l.length; q += 3) { const d = Math.hypot(l[q] - x, l[q + 1] - z), R = r + .12 + l[q + 2] * .012; if (d < R) return { x: l[q], z: l[q + 1], d, R, rock: l[q + 2] > 150 }; } } return null; };
  // trees are drawn a 150 m tile at a time; far off, 600 m blocks of them at once
  const blocks = new Map(), FAR = [fir(2, 5, false, false), fir(1, 4, false, false)]; let n = 0;
  function tile(a, lods) {
    const c = a.length / 7, P = new Float32Array(c * 4), M = new Float32Array(c * 3), box = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < c; i++) { const o = i * 7; for (let k = 0; k < 4; k++) P[i * 4 + k] = a[o + k]; for (let k = 0; k < 3; k++) M[i * 3 + k] = a[o + 4 + k]; box.expandByPoint(v.set(a[o], a[o + 1], a[o + 2])); v.y += 50; box.expandByPoint(v); }
    const sp = box.getBoundingSphere(new THREE.Sphere()); sp.radius += 5; const ip = new THREE.InstancedBufferAttribute(P, 4), im = new THREE.InstancedBufferAttribute(M, 3);
    const geos = lods.map(b => { const g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setAttribute('iPos', ip); g.setAttribute('iMisc', im); g.instanceCount = c; g.boundingSphere = sp; return g; });
    const mesh = new THREE.Mesh(geos.at(-1), material); mesh.matrixAutoUpdate = false; group.add(mesh); return { mesh, geos, a, cen: sp.center, r: sp.radius };
  }
  for (const [k, a] of cells) { const [i, j] = k.split(',').map(Number), id = Math.floor(i / 4) + ',' + Math.floor(j / 4); if (!blocks.has(id)) blocks.set(id, { all: [], tiles: [] }); const b = blocks.get(id); b.all.push(a); b.tiles.push(tile(a, LODS)); n += a.length / 7; }
  for (const b of blocks.values()) { b.whole = tile(b.all.flat(), FAR); b.all = null; }
  // the trees around you, in full detail
  const body = firUpClose(), full = new THREE.InstancedBufferGeometry(), fp = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), fm = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), last = new THREE.Vector3(1e9, 0, 0); full.index = body.index; for (const k in body.attributes) full.setAttribute(k, body.attributes[k]); full.setAttribute('iPos', fp); full.setAttribute('iMisc', fm); full.instanceCount = 0;
  const around = new THREE.Mesh(full, fullMat); around.frustumCulled = false; around.matrixAutoUpdate = false; around.renderOrder = -.995; group.add(around);
  function gather(cam) {
    if (last.distanceToSquared(cam) < 4) return; last.copy(cam); const reach = 50 * LOD.k, got = [];
    for (const b of blocks.values()) if (b.whole.cen.distanceTo(cam) < b.whole.r + reach) for (const t of b.tiles) if (t.cen.distanceTo(cam) < t.r + reach) for (let i = 0, a = t.a; i < a.length; i += 7) { const d = Math.hypot(a[i] - cam.x, a[i + 1] - cam.y, a[i + 2] - cam.z); if (d < reach + 2) got.push([d, a, i]); }
    got.sort((a, b) => a[0] - b[0]); DETAIL.value = got.length > MOST ? got[MOST][0] - 2 : reach; full.instanceCount = Math.min(MOST, got.length);
    for (let k = 0; k < full.instanceCount; k++) { const [, a, i] = got[k]; for (let q = 0; q < 4; q++) fp.array[k * 4 + q] = a[i + q]; for (let q = 0; q < 3; q++) fm.array[k * 3 + q] = a[i + 4 + q]; } fp.needsUpdate = fm.needsUpdate = true; around.visible = full.instanceCount > 0;
  }
  return { group, count: n, hit, update(cam) { gather(cam);
    for (const b of blocks.values()) { const w = b.whole, d = w.cen.distanceTo(cam) - w.r, far = d > 900 * LOD.k; w.mesh.visible = far; if (far) { w.mesh.geometry = w.geos[d < 1500 * LOD.k ? 0 : 1]; w.mesh.renderOrder = -.99 + d * 1e-6; }
      for (const t of b.tiles) { t.mesh.visible = !far; if (far) continue; const q = t.cen.distanceTo(cam); let l = 0; while (l < REACH.length && q > REACH[l] * (l ? LOD.k : 1)) l++; t.mesh.geometry = t.geos[l]; t.mesh.material = q < t.r + Math.max(25, DETAIL.value) ? closeUp : material; t.mesh.renderOrder = -.99 + q * 1e-6; } } }   // nearest first, after the sky and before the snow they hide
 };
}
