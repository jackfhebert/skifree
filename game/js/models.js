// Detailed models: sculpted shapes, and a material that knows cloth from plastic, fur, bark and leaves.
import * as THREE from 'three';
import { U, GLSL, rng } from './common.js';

export const CLOTH = 0, HARD = 1, LENS = 2, FUR = 3, PLAIN = 4, BARK = 5, LEAF = 6;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

export const detailMaterial = (o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, sunK: o.sunK || { value: 1 }, snowAmt: { value: o.snow || 0 } }, vertexColors: true, side: THREE.DoubleSide,
  vertexShader: `attribute float kind; varying vec3 vN,vW,vC,vL; varying float vK;
    #include <skinning_pars_vertex>
    void main(){ mat4 m=modelMatrix; vec3 transformed=position, objectNormal=normal;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vC=color; vK=kind; vL=position; vN=mat3(m)*objectNormal; vec4 w=m*vec4(transformed,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + `varying vec3 vN,vW,vC,vL; varying float vK; uniform float sunK,snowAmt;
  float n3(vec3 p){ float i=floor(p.z), f=fract(p.z); f=f*f*(3.-2.*f); return mix(noise(p.xy+i*17.3),noise(p.xy+(i+1.)*17.3),f); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float d=distance(vW,cameraPosition), near=1.-smoothstep(6.,26.,d); int k=int(vK+.5); vec3 a=vC, v=normalize(cameraPosition-vW);
    float h=0., amp=0., spec=0., pw=20., rim=.10;
    if(k==0){ h=n3(vL*vec3(9.,15.,9.)); amp=.006; a*=.97+.06*n3(vL*60.)*near; spec=.06; pw=14.; rim=.2; }
    else if(k==1){ spec=.55; pw=70.; rim=.18; }
    else if(k==3){ vec3 q=vec3(vL.x*26.,vL.y*6.,vL.z*26.); h=n3(q)+.5*n3(q*2.1); amp=.05; a*=.72+.42*n3(q*1.3); rim=.38; }
    else if(k==4){ spec=.08; }
    else if(k==5){ float t=atan(vL.x,vL.z); vec3 q=vec3(vL.x*4.2+vL.y*.5,vL.y*.55,vL.z*4.2); h=n3(q)+.4*n3(q*2.7); amp=.13; a*=.5+.8*n3(q*1.6); }
    else if(k==7){ float q=fract(vL.y*4.6), e=1.-smoothstep(20.,90.,d); a*=1.-.38*e*(1.-smoothstep(0.,.13,q)); a*=.84+.3*n3(vL*vec3(3.,22.,3.)); }   // boards
    else if(k==8){ float q=fract((abs(n.x)>.7?vL.z:vL.x)*3.4), e=1.-smoothstep(16.,70.,d); a*=1.-.24*e*smoothstep(.55,.75,q)*(1.-smoothstep(.85,1.,q)); spec=.12; }   // ribbed metal
    else if(k==6){ vec3 q=vL*3.2; h=n3(q)+.7*n3(q*2.6); amp=.16; float g=n3(q*2.2)*.6+n3(q*4.6)*.4*near+.2*(1.-near); a*=.4+1.*g; rim=.05; }
    if(amp>0.){ float fade=k>=5?1.-smoothstep(12.,60.,d):near; vec3 X=dFdx(vW),Y=dFdy(vW),r1=cross(Y,n),r2=cross(n,X); float det=dot(X,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*amp; n=normalize(mix(n,normalize(abs(det)*n-g+n*1e-9),fade)); }
    a=mix(a,vec3(.93,.95,.98),smoothstep(.5,.75,n.y)*snowAmt);
    float s=k==3||k==6?clamp(dot(n,sunDir)*.7+.3,0.,1.):max(dot(n,sunDir),0.);
    vec3 c=a*(sunCol*s*sunK+skyCol*(.62+.38*n.y)*.62+vec3(.62,.70,.84)*max(-n.y*.7+.25,0.)*(.35+.65*sunK)*.55+.06);   // sun, sky, and light bouncing off the snow
    float fr=pow(1.-max(dot(n,v),0.),4.); vec3 H=normalize(v+sunDir); c+=sunCol*spec*pow(max(dot(n,H),0.),pw)*sunK; c+=skyCol*fr*rim*(k==3?a*2.:vec3(1.));
    if(k==1) c+=skyColor(reflect(-v,n))*(.04+.35*fr);
    if(k==2){ vec3 r=reflect(-v,n); vec3 e=r.y>0.?skyColor(r):vec3(.75,.82,.92)*(.5+.5*sunK); c=mix(a*.5,a,.5+.5*n.y)*e*1.25+sunCol*2.*pow(max(dot(n,H),0.),160.)*sunK+e*fr*.5; }
    gl_FragColor=vec4(haze(c,vW),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

// parts: [geometry, colour or (position) => colour, kind, matrix]
export function build(parts) {
  const p = [], n = [], c = [], kinds = [], q = V(0, 0, 0), col = new THREE.Color();
  for (const [g0, color, kind, m] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, P0 = g.attributes.position.array.slice(); if (m) g.applyMatrix4(m); const P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) { if (typeof color === 'function') col.set(color(q.set(P0[i], P0[i + 1], P0[i + 2]))); else if (!i) col.set(color); p.push(P[i], P[i + 1], P[i + 2]); n.push(N[i], N[i + 1], N[i + 2]); c.push(col.r, col.g, col.b); kinds.push(kind); } }
  const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('position', p, 3); f('normal', n, 3); f('color', c, 3); f('kind', kinds, 1); return g;
}
let Q = 1;   // how finely round things are divided
export const rough = (q, make) => { Q = q; const r = make(); Q = 1; return r; };
export const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, Math.max(6, Math.round(w * Q)), Math.max(4, Math.round(h * Q)));
// a smooth limb through points [x, y, z, half width, half depth], rounded at both ends
export function limb(P, rings = 24, sides = 18) {
  rings = Math.max(P.length, Math.round(rings * Q)); sides = Math.max(5, Math.round(sides * Q));
  const pos = [], ix = [], curve = new THREE.CatmullRomCurve3(P.map(p => V(p[0], p[1], p[2])), false, 'centripetal'), M = P.length - 1, t = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), c = V(0, 0, 0);
  const rad = (u, k) => { const f = u * M, i = Math.min(M - 1, Math.floor(f)), w = f - i, a = P[Math.max(0, i - 1)][k], b = P[i][k], d = P[i + 1][k], e = P[Math.min(M, i + 2)][k]; return .5 * (2 * b + (d - a) * w + (2 * a - 5 * b + 4 * d - e) * w * w + (3 * b - a - 3 * d + e) * w * w * w); };
  const us = [[0, 0], [0, .6], [0, .88]]; for (let i = 0; i <= rings; i++) us.push([i / rings, 1]); us.push([1, .88], [1, .6], [1, 0]);
  us.forEach(([u, k], j) => { curve.getPoint(u, c); curve.getTangent(u, t); side.set(1, 0, 0).addScaledVector(t, -t.x); if (side.lengthSq() < .05) side.set(0, 0, 1).addScaledVector(t, -t.z); side.normalize(); up.crossVectors(t, side); const a = rad(u, 3), b = rad(u, 4), off = k < 1 ? Math.sqrt(1 - k * k) * Math.min(a, b) * .55 * (u ? 1 : -1) : 0;
    for (let i = 0; i < sides; i++) { const w = i / sides * Math.PI * 2, x = Math.cos(w) * a * k, y = Math.sin(w) * b * k; pos.push(c.x + side.x * x + up.x * y + t.x * off, c.y + side.y * x + up.y * y + t.y * off, c.z + side.z * x + up.z * y + t.z * off); if (j) { const q = (j - 1) * sides, r = j * sides, e = (i + 1) % sides; ix.push(q + i, q + e, r + i, r + i, q + e, r + e); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const tube = (pts, r, sides = 8, rings = 12) => limb(pts.map(p => [...p, r, r]), rings, sides);
export function rbox(w, h, d, r = .02, k = Q < 1 ? 1 : 3) {   // a box with rounded edges
  const g = new THREE.BoxGeometry(2, 2, 2, k * 2 + 1, k * 2 + 1, k * 2 + 1), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], n = k * 2 + 1;
  for (let i = 0; i < P.count; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)].map((v, j) => { const s = Math.round((v + 1) / 2 * n), a = s <= k ? -1 : 1, e = s <= k ? k - s : s - k - 1; return [a * (H[j] - r), a * Math.tan(e / k * Math.PI / 4)]; }); const l = Math.hypot(q[0][1], q[1][1], q[2][1]) || 1; P.setXYZ(i, q[0][0] + q[0][1] / l * r, q[1][0] + q[1][1] / l * r, q[2][0] + q[2][1] / l * r); N.setXYZ(i, q[0][1] / l, q[1][1] / l, q[2][1] / l); }
  return g;
}
function ski() {   // sidecut, turned-up tip, thin edge
  const L = 44, pos = [], ix = [], W = t => .043 + .017 * Math.abs(t * 2 - 1) ** 1.7, z = t => -.98 + t * 1.76, y = t => .012 + (t < .16 ? ((.16 - t) / .16) ** 2 * .15 : t > .95 ? ((t - .95) / .05) ** 2 * .02 : 0), end = t => Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (.07 - t) / .07) ** 2)) + .04) * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .97) / .03) ** 2)) + .35);
  for (let i = 0; i <= L; i++) { const t = i / L, w = W(t) * end(t); for (const [x, h] of [[-w, 0], [-w, .014], [-w * .8, .019], [w * .8, .019], [w, .014], [w, 0]]) pos.push(x, y(t) + h, z(t)); if (i) for (let k = 0; k < 6; k++) { const a = (i - 1) * 6 + k, b = (i - 1) * 6 + (k + 1) % 6; ix.push(a, a + 6, b, b, a + 6, b + 6); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
function board() {   // twin tips, both kicked up
  const L = 48, pos = [], ix = [], X = [-1, -.92, -.45, 0, .45, .92, 1];
  for (let i = 0; i <= L; i++) { const t = i / L * 2 - 1, a = Math.abs(t), w = (.118 + .022 * Math.min(1, a / .78) ** 2) * Math.sqrt(Math.max(.0004, 1 - Math.max(0, (a - .74) / .26) ** 2.2)), y = .01 + (a > .76 ? ((a - .76) / .24) ** 2 * .085 : 0); for (const x of X) pos.push(x * w, y + (Math.abs(x) === 1 ? .006 : .015), t * .78); for (const x of [1, -1]) pos.push(x * w, y, t * .78); if (i) for (let k = 0; k < 9; k++) { const p = (i - 1) * 9 + k, q = (i - 1) * 9 + (k + 1) % 9; ix.push(p, p + 9, q, q, p + 9, q + 9); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
// repainted in the player's colours: coat, coat trim, pants, pants stripe, helmet
export const PAINT = { coat: [0xffffff, [1, 1, 1]], trim: [0xff00ff, [1, 0, 1]], pants: [0x00ffff, [0, 1, 1]], seam: [0x00ff00, [0, 1, 0]], helmet: [0xffff00, [1, 1, 0]] };
const COAT = PAINT.coat[0], TRIM = PAINT.trim[0], PANTS = PAINT.pants[0], SEAM = PAINT.seam[0], SHELL = PAINT.helmet[0];
export function skierParts() {
  const boot = 0x20242b, grey = 0x8d96a3, skis = [-1, 1].map(() => build([
    [ski(), p => p.y < .012 ? 0x15181d : p.z < -.62 ? COAT : p.z < -.56 ? 0xffffff : p.z > .52 ? COAT : Math.abs(p.x) < .012 ? COAT : 0x2a303c, HARD, at(0, .008, 0)],
    [rbox(.075, .03, .16, .01), 0x23262c, HARD, at(0, .05, -.17)], [rbox(.08, .05, .13, .015), 0x23262c, HARD, at(0, .06, .2)], [rbox(.03, .02, .1, .008), COAT, HARD, at(0, .09, .24, -.4)]])),   // with bindings
    plank = build([[board(), p => p.y < .012 ? 0x15181d : Math.abs(p.z) > .6 ? COAT : Math.abs(p.z) > .56 ? 0xf3f3ef : Math.abs(p.x + p.z * .35) < .03 ? COAT : 0x20252e, HARD, at(0, .008, 0)], ...[-.27, .27].flatMap(z => [[rbox(.27, .035, .13, .012), 0x23262c, HARD, at(0, .045, z)], [limb([[-.1, .06, z, .06, .02], [-.125, .2, z, .06, .016], [-.155, .33, z, .045, .012]], 10, 10), 0x2c323c, HARD], ...[[.1, .125, .075], [.045, .2, .085]].map(([x, y, w]) => [tube([[x, .06, z - w * .8], [x + .03, y, z - w * .55], [x + .035, y + .02, z], [x + .03, y, z + w * .55], [x, .06, z + w * .8]], .011, 6, 14), 0x3a424e, HARD])])]),
    legs = [-1, 1].map(s => build([
    [limb([[0, .085, -.19, .035, .02], [0, .11, -.14, .055, .04], [0, .13, -.04, .06, .062], [0, .13, .07, .056, .062], [0, .12, .12, .04, .045]], 18, 16), boot, HARD], [limb([[0, .13, .035, .064, .075], [0, .2, .022, .056, .066], [0, .28, .0, .046, .05]], 16, 18), boot, HARD],
    ...[[.13, -.1], [.19, -.048]].map(([y, z]) => [rbox(.07, .018, .022, .006), grey, HARD, at(s * .012, y + .005, z, -.25)])]).scale(1.16, 1.06, 1.12));
  // hair under the helmet: short, or two braids
  const HAIR = 0x5a3820, nape = low => limb([[0, low, -.03, .07, .05], [0, low + .03, -.035, .092, .075], [0, .72, -.045, .108, .1], [0, .78, -.05, .1, .1]], 14, 20);
  const hair = [build([[nape(.665), HAIR, CLOTH]]), build([[nape(.64), HAIR, CLOTH], ...[-1, 1].flatMap(s => { const P = []; for (let i = 0; i <= 42; i++) { const u = i / 42, r = .03 * (1 - u * .35) * (.8 + .3 * Math.abs(Math.sin(u * 22))); P.push([s * (.10 + .045 * Math.sin(u * 2.2)), .70 - .42 * u ** 1.5, .0 + .27 * Math.sin(Math.min(1, u * 1.5) * 1.57), r * 1.15, r * 1.15]); } return [[limb(P, 84, 12), HAIR, CLOTH], [new THREE.TorusGeometry(.02, .009, 8, 14), COAT, CLOTH, at(s * .136, .285, .27, Math.PI / 2)], [limb([[s * .136, .285, .27, .02, .02], [s * .137, .25, .275, .028, .028], [s * .137, .205, .28, .007, .007]], 10, 10), HAIR, CLOTH]]; })])];
  const lens = (r, a, b, t0, t1) => new THREE.SphereGeometry(r, 28, 12, Math.PI * 1.5 - a, a + b, t0, t1 - t0);
  const head = build([
    [new THREE.SphereGeometry(.152, 32, 18, 0, Math.PI * 2, 0, 1.75), SHELL, HARD, at(0, .745, -.055, .12, 0, 0, .96, 1.03, 1.08)], ...[-1, 1].flatMap(s => [[ball(.06, 14, 10), 0x15181d, CLOTH, at(s * .118, .68, -.045, 0, 0, 0, .5, 1.15, .95)], [rbox(.02, .012, .07, .005), 0x07090c, PLAIN, at(s * .062, .884, -.06, .04, 0, -s * .42)], [rbox(.02, .012, .06, .005), 0x07090c, PLAIN, at(s * .058, .869, .03, .5, 0, -s * .42)]]),
    [new THREE.TorusGeometry(.1, .012, 8, 24, Math.PI), 0x15181d, HARD, at(0, .775, -.15, -1.35, 0, 0, 1.15, .75, 1)],
    [lens(.162, 1.05, 1.05, 1.3, 2.08), 0x0d0f13, HARD, at(0, .74, -.055, 0, 0, 0, .96, 1, 1.05)], [lens(.169, .95, .95, 1.36, 2.01), 0xff9d2e, LENS, at(0, .74, -.057, 0, 0, 0, .96, 1, 1.06)], [new THREE.SphereGeometry(.1585, 36, 6, 0, Math.PI * 2, 1.44, .22), p => Math.abs(p.y) < .004 ? 0xffb52e : 0x2a2f39, CLOTH, at(0, .745, -.055, .06, 0, 0, .97, 1.03, 1.08)], [rbox(.05, .032, .014, .006), 0x0d0f13, HARD, at(0, .738, .118)]]);
  // ski poles, held at the origin
  const poles = [-1, 1].map(s => build([[tube([[0, .075, -.06], [0, -.06, .05]], .017, 10, 6), 0x1a1f28, HARD], [ball(.021, 12, 8), COAT, HARD, at(0, .08, -.064)], [tube([[0, -.05, .04], [s * .05, -.66, .72]], .0095, 8, 4), p => p.z > .6 ? COAT : 0x4a5362, HARD], [new THREE.CylinderGeometry(.052, .046, .01, 16), COAT, HARD, at(s * .047, -.625, .68, -.8)]]));
  // the hood, lying folded behind the neck
  const hood = build([[limb([[-.115, -.045, -.10, .022, .03], [-.135, .0, -.03, .042, .04], [-.095, .018, .055, .055, .05], [0, .012, .098, .062, .062], [.095, .018, .055, .055, .05], [.135, .0, -.03, .042, .04], [.115, -.045, -.10, .022, .03]], 40, 18), COAT, CLOTH]]);
  const frill = (y, r, drop, waves, off) => { const N = Math.round(waves * 10), pos = [], ix = [], M = 5; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, w = Math.sin(a * waves + off); for (let k = 0; k <= M; k++) { const u = k / M, q = .03 + (r - .03) * u; pos.push(Math.sin(a) * q * 1.08, y - drop * u * u + w * .034 * u, Math.cos(a) * q * .94 + .004); } if (i) for (let k = 0; k < M; k++) { const p = (i - 1) * (M + 1) + k, n = p + M + 1; ix.push(p, p + 1, n, n, p + 1, n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const tutu = build([[frill(1.03, .41, .05, 17, 0), 0xffb3dc, CLOTH], [frill(1.01, .39, .1, 15, 1), 0xff86c6, CLOTH], [frill(.99, .36, .15, 13, 2), 0xf75fb0, CLOTH]]);
  const horn = build([[(() => { const P = []; for (let i = 0; i <= 60; i++) { const u = i / 60, r = .034 * (1 - u) + .002, a = u * 26; P.push([Math.cos(a) * r * .45, u * .27, Math.sin(a) * r * .45, r * .8, r * .8]); } return limb(P, 90, 14); })(), p => p.y > .2 ? 0xffe9a8 : 0xffc93c, HARD, at(0, .872, -.13, -.5)], [new THREE.TorusGeometry(.036, .011, 8, 18), 0xf75fb0, HARD, at(0, .878, -.132, Math.PI / 2 - .5)]]);
  return { skis, plank, legs, head, hair, poles, hood, tutu, horn };
}

export function yetiParts(shaggy = true, tiny = false) {
  const R = rng(21), fur = 0x9fcbea, pale = 0xdcf0fb, skin = 0x46759f, dark = 0x2d5277, tufts = (g, col, n, len, keep) => { if (!shaggy) return []; const P = g.attributes.position, N = g.attributes.normal, out = [], y = V(0, 1, 0), c = new THREE.Color(); for (let i = 0; i < n; i++) { const k = (R() * P.count) | 0, p = V(P.getX(k), P.getY(k), P.getZ(k)); if (!keep(p)) continue; const d = V(N.getX(k), N.getY(k) - .85, N.getZ(k)).add(V(R() - .5, R() - .5, R() - .5).multiplyScalar(.5)).normalize(), l = len * (.7 + R() * .7), cone = new THREE.ConeGeometry(l * .3, l, 5, 1, true); c.set(col).multiplyScalar(.86 + R() * .3); out.push([cone, c.getHex(), FUR, new THREE.Matrix4().compose(p.addScaledVector(d, l * .3), new THREE.Quaternion().setFromUnitVectors(y, d), V(1, 1, 1))]); } return out; };
  const torso = limb([[0, .55, 0, .5, .46], [0, .85, -.02, .7, .62], [0, 1.25, -.02, .74, .64], [0, 1.65, .0, .66, .52], [0, 1.95, -.02, .52, .42], [0, 2.15, -.05, .4, .38]], 26, 26), skull = ball(.53, 26, 18).applyMatrix4(at(0, 2.42, -.04, 0, 0, 0, 1, 1.05, .98)), thigh = s => limb([[s * .32, .7, 0, .27, .28], [s * .34, .4, -.02, .25, .26], [s * .34, .16, -.03, .24, .25]], 12, 16), eye = (x, r) => [[ball(r), 0xf8fafc, HARD, at(x, 2.53, -.5)], [ball(r * .52, 14, 10), 0x0c1016, HARD, at(x * .93, 2.525, -.5 - r * .7)], [ball(r * .17, 8, 6), 0xffffff, PLAIN, at(x * .93 + .03, 2.56, -.5 - r * 1.12)]];
  const face = p => !(p.z < -.18 && p.y > 2.1 && p.y < 2.74 && Math.abs(p.x) < .4), belly = p => p.z < -.3 && Math.abs(p.x) < .4 && p.y > .8 && p.y < 1.8, legs = [-1, 1].map(thigh);
  if (tiny) return { body: build([[torso, p => belly(p) ? pale : fur, FUR], [skull, fur, FUR], ...legs.map(g => [g, fur, FUR]), [ball(.39), skin, PLAIN, at(0, 2.4, -.27, 0, 0, 0, 1, .86, .72)], ...[-.155, .165].map(x => [ball(.14), 0xf8fafc, HARD, at(x, 2.53, -.5)]), ...[-1, 1].map(s => [new THREE.ConeGeometry(.1, .4, 5), 0xf6ecd2, HARD, at(s * .36, 2.95, -.02, 0, 0, -s * .4)])]), arm: build([[limb([[0, .12, 0, .2, .22], [0, -.5, -.02, .21, .22], [0, -1.2, -.06, .16, .16]]), fur, FUR]]) };
  const body = build([[torso, p => belly(p) ? pale : fur, FUR], [skull, fur, FUR], ...legs.map(g => [g, fur, FUR]), ...tufts(torso, fur, 420, .26, p => !belly(p)), ...tufts(torso, pale, 260, .2, belly), ...tufts(skull, fur, 260, .22, face), ...legs.flatMap(g => tufts(g, fur, 90, .2, () => true)),
    [ball(.39, 24, 16), skin, PLAIN, at(0, 2.4, -.27, 0, 0, 0, 1, .86, .72)], ...eye(-.155, .125), ...eye(.165, .155), [ball(.085, 16, 12), dark, HARD, at(0, 2.4, -.565, 0, 0, 0, 1.25, .8, .8)], [limb([[-.29, 2.67, -.45, .035, .04], [-.15, 2.715, -.52, .05, .05], [-.04, 2.68, -.51, .03, .035]], 10, 10), pale, FUR], [limb([[.04, 2.7, -.52, .03, .035], [.17, 2.77, -.51, .05, .05], [.32, 2.71, -.42, .035, .04]], 10, 10), pale, FUR],
    [limb([[-.24, 2.29, -.47, .012, .012], [-.13, 2.215, -.53, .05, .03], [0, 2.195, -.545, .07, .03], [.13, 2.215, -.53, .05, .03], [.24, 2.29, -.47, .012, .012]], 20, 12), 0x5a1624, PLAIN], [limb([[-.08, 2.165, -.555, .02, .02], [0, 2.15, -.575, .035, .025], [.08, 2.165, -.555, .02, .02]], 10, 10), 0xe06a7c, PLAIN], ...[[-.13, 1], [-.045, .6], [.045, .6], [.13, 1]].map(([x, k]) => [new THREE.ConeGeometry(.03, .1 * k, 8), 0xfffbee, HARD, at(x, 2.245 - .03 * k, -.565, Math.PI)]),
    ...[-1, 1].flatMap(s => [[limb([[s * .27, 2.78, -.02, .1, .1], [s * .38, 2.93, -.02, .075, .075], [s * .42, 3.1, -.06, .012, .012]], 14, 12), p => ((p.y * 22) | 0) % 2 ? 0xf6ecd2 : 0xd9c79d, HARD], [ball(.11, 14, 10), skin, PLAIN, at(s * .53, 2.42, 0, 0, 0, 0, .55, 1, .9)], [limb([[s * .34, .1, .12, .17, .09], [s * .35, .1, -.12, .22, .1], [s * .36, .08, -.34, .23, .08]], 12, 16), skin, PLAIN], ...[-.13, 0, .13].map(o => [ball(.095, 12, 10), skin, PLAIN, at(s * .36 + o, .08, -.44)]), ...[-.13, 0, .13].map(o => [new THREE.ConeGeometry(.03, .09, 7), 0xf6ecd2, HARD, at(s * .36 + o, .075, -.545, -1.6)])]),
    ...[-.24, -.12, 0, .12, .24].map(x => [new THREE.ConeGeometry(.07, .4 - Math.abs(x) * .5, 6), pale, FUR, at(x, 3.02 - Math.abs(x) * .3, .02, .2 - R() * .5, 0, -x * 1.6)])]);
  // far away: torso, head, legs, face, eyes and horns are enough
  const a = limb([[0, .12, 0, .2, .22], [0, -.15, 0, .23, .24], [0, -.5, -.02, .2, .21], [0, -.85, -.05, .2, .2], [0, -1.0, -.06, .16, .16]], 18, 16), arm = build([[a, fur, FUR], ...tufts(a, fur, 220, .22, () => true), [ball(.2, 18, 12), skin, PLAIN, at(0, -1.1, -.06, 0, 0, 0, 1, .95, .65)], ...[-.14, -.05, .05, .14].map(x => [limb([[x, -1.18, -.07, .055, .055], [x * 1.25, -1.34, -.1, .045, .045]], 5, 10), skin, PLAIN]), [limb([[.15, -1.05, -.08, .055, .055], [.27, -1.14, -.13, .045, .045]], 5, 10), skin, PLAIN]]);
  return { body, arm };
}

export function broccoli() {
  const R = rng(3), parts = [], bark = 0x9a5d3a, tips = [], twist = P => limb(P, 26, 20), clump = r => { const g = new THREE.IcosahedronGeometry(r, 3).deleteAttribute('uv'), P = g.attributes.position, o = R() * 50, q = V(0, 0, 0); const f = v => Math.sin(v.x * 3.1 + o) * Math.sin(v.y * 3.7 + o * 2) * Math.sin(v.z * 3.3 + o * 3), s = v => Math.sin(v.x * 7.3 + o) * Math.sin(v.y * 6.9 - o) * Math.sin(v.z * 7.7); for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i); q.multiplyScalar(1 + f(q) * .24 + s(q) * .13); P.setXYZ(i, q.x, q.y, q.z); }
    const N = g.attributes.normal, near = V(0, 0, 0); for (let i = 0; i < P.count; i++) { near.fromBufferAttribute(P, i).normalize(); N.setXYZ(i, near.x, near.y, near.z); } return g; };
  parts.push([twist([[0, -1.6, 0, 1.9, 1.7], [0, -.2, 0, 1.55, 1.35], [.05, 1.4, 0, 1.2, 1.08], [.1, 3.3, 0, 1.15, 1.0]]), bark, BARK]); for (let i = 0; i < 6; i++) { const a = i * 1.05, c = Math.cos(a), s = Math.sin(a); parts.push([twist([[c * 2.6, -1.1, s * 2.6, .25, .25], [c * 1.5, -.1, s * 1.5, .45, .42], [c * .8, 1.2, s * .8, .4, .4]]), bark, BARK]); }
  for (let i = 0; i < 7; i++) { const a = i * .9 + .3, r = 3 + R() * 1.6, y = 6.8 + R() * 2, c = Math.cos(a), s = Math.sin(a), b = R() * .8 - .4; parts.push([twist([[c * .4, 2.2, s * .4, .7, .65], [c * (r * .38 + b * .3), 4.1, s * r * .38 - b * .3, .5, .46], [c * r * .72, y * .82, s * r * .72 + b, .34, .32], [c * r, y, s * r, .2, .2]]), i % 2 ? bark : 0xa96a44, BARK]); tips.push([c * r, y, s * r]); }
  parts.push([twist([[0, 2.8, 0, .8, .75], [.4, 5.6, .1, .5, .5], [.2, 9.6, 0, .25, .25]]), bark, BARK]); tips.push([.2, 10.2, 0], [.8, 9.4, 1.2]);
  const green = [0x6d8a3a, 0x7c9a44, 0x8aa84c, 0x5d7a33]; for (const [x, y, z] of tips) for (let i = 0; i < 9; i++) { const a = R() * 6.28, q = 2.3 * Math.sqrt(R()); parts.push([clump(1.05 + R() * .75), green[(R() * 4) | 0], LEAF, at(x + Math.cos(a) * q, y + .5 + R() * 2.3, z + Math.sin(a) * q, 0, R() * 6, 0, 1, .84, 1)]); }
  for (let i = 0; i < 9; i++) { const a = i * 1.3 + .6, r = 2.4 + R() * 2.6; parts.push([new THREE.DodecahedronGeometry(.45 + R() * .6, 1), 0x8a7c70, BARK, at(Math.cos(a) * r, .1, Math.sin(a) * r, R() * 3, R() * 3, 0, 1, .7, 1)]); }
  return build(parts);
}

// A chair for close up: bent hanger, padded seat, safety bar with foot rest
export function chairParts(seats) {
  const w = seats * .56, h = w / 2, steel = 0x7a838e, dark = 0x23272e, pad = 0x2c3442, p = [[tube([[0, .05, 0], [0, -.9, 0], [0, -1.5, -.16], [0, -2, -.32]], .045, 10, 20), steel, HARD], [rbox(.16, .16, .5, .04), dark, HARD, at(0, .02, 0)], [tube([[-h, -2.02, -.3], [h, -2.02, -.3]], .035, 8, 4), steel, HARD]];
  for (let i = 0; i < seats; i++) { const x = (i + .5) * .56 - h; p.push([rbox(.52, .1, .5, .045), pad, CLOTH, at(x, -2.75, .12, -.06)], [rbox(.52, .55, .09, .04), pad, CLOTH, at(x, -2.38, -.2, -.14)], [rbox(.36, .05, .012, .005), 0xe8a13a, PLAIN, at(x, -2.2, -.268, -.14)]); }
  for (const s of [-1, 1]) p.push([tube([[s * h, -2.02, -.3], [s * h, -2.5, -.26], [s * h, -2.78, -.1], [s * h, -2.8, .34]], .03, 8, 16), steel, HARD], [tube([[s * h, -2.42, -.24], [s * h, -2.4, .1], [s * h, -2.42, .42]], .022, 8, 8), dark, HARD], [tube([[s * h * .5, -2.42, .42], [s * h * .5, -2.9, .5], [s * h * .5, -3.2, .45]], .018, 6, 10), steel, HARD]);
  p.push([tube([[-h, -2.42, .42], [h, -2.42, .42]], .026, 8, 4), dark, HARD], [tube([[-h * .8, -3.2, .45], [h * .8, -3.2, .45]], .022, 8, 4), steel, HARD]); return build(p);
}
// A gondola cabin: wide at the waist, narrower at the roof and floor, with rounded corners. bulge 0 is straight sided
const waist = (y, bulge) => { const t = y > -2.75 ? (y + 2.75) / 1.5 : (-2.75 - y) / 1.08; return [1 - bulge * (y > -2.75 ? .30 : .20) * t ** 1.25, 1.14 - bulge * (y > -2.75 ? .22 : .10) * t ** 1.25]; };
function podShell(y0, y1, rows, { bulge = 1, k = 4, inset = 0, r = .2, caps = false }) {
  const pos = [], ix = [], M = 4 * (k + 1), ring = (y, f) => { const [w, d] = waist(y, bulge).map(v => (v - inset) * f), q = Math.min(r, w, d); for (let c = 0; c < 4; c++) for (let i = 0; i <= k; i++) { const a = (c + i / k) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1; pos.push(sx * (w - q) + Math.cos(a) * q, y, sz * (d - q) + Math.sin(a) * q); } };
  const R = []; if (caps) R.push([y0, .02], [y0, .9]); for (let i = 0; i <= rows; i++) R.push([y0 + (y1 - y0) * i / rows, 1]); if (caps) R[2] = [y0 - .05, 1], R.push([y1, .02]);
  R.forEach(([y, f], j) => { ring(y, f); if (j) for (let i = 0; i < M; i++) { const a = (j - 1) * M + i, b = (j - 1) * M + (i + 1) % M; ix.push(a, b, a + M, b, b + M, a + M); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export function cabinShapes({ paint = 0xb32a2a, shut = false, mark = false, bulge = 1, k = 4, fine = true } = {}) {   // [shape, color, matrix]
  const glass = 0x232b38, trim = 0x8b949e, dark = 0x1b1f26, o = { bulge, k }, [tw, td] = waist(-1.3, bulge), [bw, bd] = waist(-3.45, bulge), [mw, md] = waist(-2.75, bulge);
  const p = [[podShell(-1.22, -1.46, 2, { ...o, caps: true }), paint], [podShell(-2.88, -3.8, 4, { ...o, caps: false }), paint], [podShell(-3.74, -3.86, 1, { ...o, caps: true }), dark]];
  if (shut) p.push([podShell(-1.44, -2.92, 4, { ...o, inset: .03 }), glass]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const P = [-1.4, -1.9, -2.4, -2.92].map(y => { const [w, d] = waist(y, bulge); return [a * (w - .075), y, b * (d - .075)]; }); p.push([tube(P, .075, fine ? 8 : 4, fine ? 8 : 3), paint]); }   // corner posts
  for (const a of [-1, 1]) { const [w1] = waist(-1.45, bulge); p.push([tube([[a * w1, -1.42, 0], [a * waist(-2.1, bulge)[0], -2.1, 0], [a * mw, -2.9, 0]], .03, fine ? 6 : 4, fine ? 8 : 3), dark]);   // the door gap
    if (!fine) continue;
    for (const y of [-3.08, -3.26, -3.44]) { const [w, d] = waist(y, bulge); p.push([rbox(w * 1.6, .025, .03, .008), trim, at(0, y, a * d)]); }   // slats
    p.push([rbox(.14, .5, .5, .04), 0x59626c, at(a * (bw + .1), -3.3, .42)], [rbox(.14, .5, .5, .04), 0x59626c, at(a * (bw + .1), -3.3, -.42)], [rbox(.06, .12, 1.7, .03), dark, at(a * (mw + .02), -2.86, 0)]);   // ski racks and bumpers
    for (const b of [-1, 1]) p.push([ball(.12, 10, 8), dark, at(b * (mw - .1), -2.72, a * (md - .08))]); }
  if (mark && shut) for (const a of [-1, 1]) { const turn = a < 0 ? Math.PI : 0, put = (g, c, x, y) => { const z = waist(y, bulge)[1], lean = -Math.atan2(waist(y + .1, bulge)[1] - waist(y - .1, bulge)[1], .2); p.push([g, c, new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(x, y, z + .005)).multiply(new THREE.Matrix4().makeRotationX(-lean))]); };
    put(new THREE.CylinderGeometry(.19, .19, .02, fine ? 20 : 8).rotateX(Math.PI / 2), 0xd8432a, -.42, -2.55); if (fine) put(new THREE.BoxGeometry(.66, .1, .02), 0xf1f3f5, .18, -2.48), put(new THREE.BoxGeometry(.4, .1, .02), 0xf1f3f5, .05, -2.63); }   // a round red mark and two white bars on the glass
  const hang = fine ? [[0, .05, 0], [0, -.3, 0], [-.2, -.62, 0], [-.2, -.92, 0], [0, -1.24, 0]] : [[0, .05, 0], [-.2, -.7, 0], [0, -1.24, 0]];
  p.push([tube(hang, .055, fine ? 10 : 5, fine ? 14 : 4), trim], [rbox(tw * 1.1, .07, .12, .02), trim, at(0, -1.16, td * .5)], [rbox(tw * 1.1, .07, .12, .02), trim, at(0, -1.16, -td * .5)], [rbox(.12, .1, td * 1.3, .02), trim, at(0, -1.14, 0)], [rbox(.2, .2, .62, .05), dark, at(0, .02, 0)]);
  return p;
}
export const cabinParts = o => build(cabinShapes(o).map(([g, c, m]) => [g, c, HARD, m]));
