// Detailed models: sculpted shapes, and a material that knows cloth from plastic, fur, bark and leaves.
import * as THREE from 'three';
import { U, GLSL, rng } from './common.js';

export const CLOTH = 0, HARD = 1, LENS = 2, FUR = 3, PLAIN = 4, BARK = 5, LEAF = 6;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

export const detailMaterial = (o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, sunK: o.sunK || { value: 1 }, snowAmt: { value: o.snow || 0 } }, vertexColors: true, side: THREE.DoubleSide,
  vertexShader: `attribute float kind; varying vec3 vN,vW,vC,vL; varying float vK; void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vC=color; vK=kind; vL=position; vN=mat3(m)*normal; vec4 w=m*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + `varying vec3 vN,vW,vC,vL; varying float vK; uniform float sunK,snowAmt;
  float n3(vec3 p){ float i=floor(p.z), f=fract(p.z); f=f*f*(3.-2.*f); return mix(noise(p.xy+i*17.3),noise(p.xy+(i+1.)*17.3),f); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float d=distance(vW,cameraPosition), near=1.-smoothstep(6.,26.,d); int k=int(vK+.5); vec3 a=vC, v=normalize(cameraPosition-vW);
    float h=0., amp=0., spec=0., pw=20., rim=.10;
    if(k==0){ h=n3(vL*vec3(9.,15.,9.))*.7+n3(vL*vec3(24.,30.,24.))*.22; amp=.022; a*=.93+.14*n3(vL*60.)*near; spec=.05; pw=12.; }
    else if(k==1){ spec=.55; pw=70.; rim=.18; }
    else if(k==3){ vec3 q=vec3(vL.x*26.,vL.y*6.,vL.z*26.); h=n3(q)+.5*n3(q*2.1); amp=.05; a*=.72+.42*n3(q*1.3); rim=.38; }
    else if(k==4){ spec=.08; }
    else if(k==5){ float t=atan(vL.x,vL.z); vec3 q=vec3(vL.x*4.2+vL.y*.5,vL.y*.55,vL.z*4.2); h=n3(q)+.4*n3(q*2.7); amp=.13; a*=.5+.8*n3(q*1.6); }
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
    [ski(), p => p.y < .012 ? 0x15181d : p.z < -.62 ? 0xe8442e : p.z < -.56 ? 0xffffff : p.z > .52 ? 0xe8442e : Math.abs(p.x) < .012 ? 0xe8442e : 0xf3f3ef, HARD, at(0, .008, 0)],
    [rbox(.075, .03, .16, .01), 0x23262c, HARD, at(0, .05, -.17)], [rbox(.08, .05, .13, .015), 0x23262c, HARD, at(0, .06, .2)], [rbox(.03, .02, .1, .008), 0xe8442e, HARD, at(0, .09, .24, -.4)]])),   // with bindings
    plank = build([[board(), p => p.y < .012 ? 0x15181d : Math.abs(p.z) > .6 ? COAT : Math.abs(p.z) > .56 ? 0xf3f3ef : Math.abs(p.x + p.z * .35) < .03 ? COAT : 0x20252e, HARD, at(0, .008, 0)], ...[-.27, .27].flatMap(z => [[rbox(.27, .035, .13, .012), 0x23262c, HARD, at(0, .045, z)], [limb([[-.1, .06, z, .06, .02], [-.125, .2, z, .06, .016], [-.155, .33, z, .045, .012]], 10, 10), 0x2c323c, HARD], ...[[.1, .125, .075], [.045, .2, .085]].map(([x, y, w]) => [tube([[x, .06, z - w * .8], [x + .03, y, z - w * .55], [x + .035, y + .02, z], [x + .03, y, z + w * .55], [x, .06, z + w * .8]], .011, 6, 14), 0x3a424e, HARD])])]),
    legs = [-1, 1].map(s => build([
    [limb([[0, .085, -.19, .035, .02], [0, .11, -.14, .055, .04], [0, .13, -.04, .06, .062], [0, .13, .07, .056, .062], [0, .12, .12, .04, .045]], 18, 16), boot, HARD], [limb([[0, .13, .035, .064, .075], [0, .24, .015, .066, .078], [0, .33, -.018, .068, .078], [0, .355, -.025, .064, .072]], 16, 18), boot, HARD],
    ...[[.13, -.1], [.21, -.062], [.29, -.078], [.35, -.098]].map(([y, z]) => [rbox(.07, .018, .022, .006), grey, HARD, at(s * .012, y + .005, z, -.25)]), [limb([[0, .32, -.015, .076, .086], [0, .345, -.022, .077, .087]], 4, 18), 0xe8442e, HARD],
    [limb([[0, .335, -.022, .086, .094], [0, .39, -.04, .081, .089], [0, .5, -.088, .072, .08], [0, .6, -.108, .073, .079], [-s * .004, .74, -.056, .08, .09], [-s * .014, .84, -.006, .086, .1], [-s * .03, .92, .004, .078, .092], [-s * .045, .98, .004, .055, .07]], 34, 20), p => p.x * s > .061 ? SEAM : PANTS, CLOTH]]));
  const hips = [false, true].map(w => build([[limb([[0, .8, .002, .05, .05], [0, .825, .004, .13, .088], [0, .87, .01, w ? .204 : .19, w ? .124 : .114], [0, .925, .01, w ? .202 : .188, w ? .128 : .12], [0, .985, .003, w ? .17 : .167, .112], [0, 1.05, -.015, .13, .08]], 24, 26), PANTS, CLOTH]]));
  // hair under the helmet: short, or two braids
  const HAIR = 0x5a3820, nape = low => limb([[0, low, -.03, .07, .05], [0, low + .03, -.035, .092, .075], [0, .72, -.045, .108, .1], [0, .78, -.05, .1, .1]], 14, 20);
  const hair = [build([[nape(.665), HAIR, CLOTH]]), build([[nape(.64), HAIR, CLOTH], ...[-1, 1].flatMap(s => { const P = []; for (let i = 0; i <= 42; i++) { const u = i / 42, r = .03 * (1 - u * .35) * (.8 + .3 * Math.abs(Math.sin(u * 22))); P.push([s * (.095 + .055 * Math.sin(u * 1.7)), .7 - u * .37, -.02 + .125 * Math.min(1, u * 2.2) - u * .012, r, r]); } return [[limb(P, 84, 12), HAIR, CLOTH], [new THREE.TorusGeometry(.02, .009, 8, 14), COAT, CLOTH, at(s * .15, .335, .094, Math.PI / 2)], [limb([[s * .15, .335, .094, .017, .017], [s * .152, .305, .096, .024, .024], [s * .152, .265, .098, .006, .006]], 10, 10), HAIR, CLOTH]]; })])];
  const lens = (r, a, b, t0, t1) => new THREE.SphereGeometry(r, 28, 12, Math.PI * 1.5 - a, a + b, t0, t1 - t0);
  const head = build([[limb([[0, .5, -.07, .075, .075], [0, .6, -.08, .085, .085], [0, .66, -.095, .094, .1], [0, .7, -.1, .08, .09]], 14, 18), 0x2f3a52, CLOTH], [ball(.098), 0xe9b893, PLAIN, at(0, .7, -.1, 0, 0, 0, .95, 1, 1)], [ball(.021, 10, 8), 0xe3a985, PLAIN, at(0, .672, -.2)],
    [new THREE.SphereGeometry(.152, 32, 18, 0, Math.PI * 2, 0, 1.75), SHELL, HARD, at(0, .745, -.055, .12, 0, 0, .96, 1.03, 1.08)], ...[-1, 1].flatMap(s => [[ball(.06, 14, 10), 0x15181d, CLOTH, at(s * .118, .68, -.045, 0, 0, 0, .5, 1.15, .95)], [rbox(.02, .012, .07, .005), 0x07090c, PLAIN, at(s * .062, .884, -.06, .04, 0, -s * .42)], [rbox(.02, .012, .06, .005), 0x07090c, PLAIN, at(s * .058, .869, .03, .5, 0, -s * .42)]]),
    [new THREE.TorusGeometry(.1, .012, 8, 24, Math.PI), 0x15181d, HARD, at(0, .775, -.15, -1.35, 0, 0, 1.15, .75, 1)],
    [lens(.162, 1.02, 1.02, 1.28, 1.92), 0x0d0f13, HARD, at(0, .74, -.055, 0, 0, 0, .96, 1, 1.05)], [lens(.169, .9, .9, 1.35, 1.84), 0xff9d2e, LENS, at(0, .74, -.057, 0, 0, 0, .96, 1, 1.06)], [new THREE.SphereGeometry(.1585, 36, 6, 0, Math.PI * 2, 1.44, .22), p => Math.abs(p.y) < .004 ? 0xffb52e : 0x2a2f39, CLOTH, at(0, .745, -.055, .06, 0, 0, .97, 1.03, 1.08)], [rbox(.05, .032, .014, .006), 0x0d0f13, HARD, at(0, .738, .118)]]);
  const coat = [false, true].map(w => build([[limb([...(w ? [[0, .03, .01, .176, .122], [0, .065, .008, .178, .125], [0, .1, .006, .168, .119], [0, .18, -.002, .146, .106], [0, .28, -.032, .16, .119], [0, .355, -.052, .172, .133], [0, .42, -.056, .178, .124]] : [[0, .03, .01, .168, .118], [0, .065, .008, .172, .122], [0, .1, .006, .168, .119], [0, .17, .0, .157, .11], [0, .28, -.026, .167, .116], [0, .41, -.052, .186, .12]]), [0, .49, -.068, .15, .102], [0, .55, -.08, .088, .08], [0, .61, -.085, .082, .082]], 54, 30), p => p.y < .072 || p.y > .43 ? TRIM : COAT, CLOTH],
    [tube([[0, .035, -.11], [0, .09, -.115], [0, .17, -.112], ...(w ? [[0, .28, -.158], [0, .355, -.19]] : [[0, .3, -.149]]), [0, .47, -.171], [0, .57, -.166]], .006, 6, 24), 0x11151b, PLAIN], ...[-1, 1].flatMap(s => [[tube([[s * .122, .1, -.079], [s * .08, .2, -.103]], .006, 6, 4), 0x11151b, PLAIN], [limb([[s * .095, .46, .04, .02, .008], [s * .105, .522, -.06, .021, .009], [s * .1, .41, w ? -.166 : -.155, .02, .008], ...(w ? [[s * .1, .34, -.164, .02, .008]] : []), [s * .102, .22, -.103, .018, .007], [s * .135, .09, -.05, .015, .007], [s * .11, .07, .07, .014, .007]], 30, 8), 0x1c212b, CLOTH]]), [rbox(.2, .016, .01, .004), 0x1c212b, CLOTH, at(0, .3, w ? -.17 : -.146, -.2)],
    ...[[rbox(.265, .37, .125, .045), p => p.y > .1 ? 0x353d4d : 0x282f3c, CLOTH, at(0, .33, .165, -.18)], [rbox(.2, .19, .06, .026), 0x353d4d, CLOTH, at(0, .26, .238, -.18)], [rbox(.27, .06, .135, .028), 0x1f2530, CLOTH, at(0, .505, .125, -.18)], [rbox(.15, .008, .008, .003), 0xe9edf2, PLAIN, at(0, .325, .256, -.18)], [rbox(.05, .03, .008, .004), 0xffb52e, PLAIN, at(.0, .27, .272, -.18)], ...[-1, 1].map(s => [rbox(.018, .36, .012, .004), 0x11151b, CLOTH, at(s * .075, .335, .232, -.18)]), [new THREE.TorusGeometry(.03, .007, 8, 16), 0x11151b, CLOTH, at(0, .55, .13)]].map(q => { q[3].premultiply(new THREE.Matrix4().makeScale(.82, .92, .8)); return q; }),   // a small pack
    [rbox(.055, .085, .004, .002), 0xffffff - 0x101010, PLAIN, at(-.132, .055, -.079, 0, .75, .05)], [rbox(.04, .02, .006, .002), 0x1769d2, PLAIN, at(-.134, .075, -.081, 0, .75, .05)]]));   // lift ticket
  const arms = [-1, 1].map(s => { const hx = s * .088, hy = -.352, hz = -.335; return build([[limb([[-s * .075, .012, .0, .035, .045], [-s * .035, .0, .0, .055, .06], [0, -.035, .0, .06, .064], [s * .024, -.13, .0, .056, .06], [s * .05, -.25, -.035, .051, .055], [s * .068, -.31, -.12, .05, .052], [s * .082, -.34, -.225, .045, .047], [s * .085, -.348, -.275, .042, .044]], 40, 20), p => p.y > -.055 ? TRIM : COAT, CLOTH],
    [limb([[s * .085, -.345, -.24, .045, .047], [s * .087, -.35, -.29, .049, .05]], 6, 18), 0x12151b, CLOTH], [limb([[s * .087, -.35, -.28, .038, .042], [hx, hy, hz, .037, .049], [hx, hy - .008, hz - .045, .031, .044]], 14, 16), 0x1c2027, CLOTH], ...[-.03, -.01, .01, .03].map(o => [limb([[hx + s * .02, hy + o, hz - .05, .013, .013], [hx - s * .012, hy + o - .004, hz - .076, .013, .013], [hx - s * .038, hy + o - .004, hz - .05, .012, .012]], 8, 8), 0x1c2027, CLOTH]), [limb([[hx - s * .03, hy + .035, hz, .016, .016], [hx - s * .035, hy + .05, hz - .045, .014, .014]], 6, 8), 0x1c2027, CLOTH]]); }), poles = [-1, 1].map(s => { const hx = s * .088, hy = -.352, hz = -.335; return build([
    [tube([[hx - s * .012, hy + .085, hz - .065], [hx - s * .008, hy - .05, hz - .03]], .017, 10, 6), 0x0f1216, HARD], [ball(.021, 12, 8), 0xe8442e, HARD, at(hx - s * .012, hy + .09, hz - .067)], [tube([[hx - s * .008, hy - .04, hz - .03], [s * .12, -1.0, .39]], .0085, 8, 4), p => p.y < -.86 ? 0xe8442e : 0xc3cad2, HARD], [new THREE.CylinderGeometry(.045, .038, .008, 16), 0x15181d, HARD, at(s * .118, -.955, .358, -.62)], [new THREE.TorusGeometry(.028, .004, 6, 14), 0x15181d, PLAIN, at(hx + s * .012, hy + .035, hz - .03, .4, .5)]]); });
  const frill = (y, r, drop, waves, off) => { const N = Math.round(waves * 10), pos = [], ix = [], M = 5; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, w = Math.sin(a * waves + off); for (let k = 0; k <= M; k++) { const u = k / M, q = .13 + (r - .13) * u; pos.push(Math.sin(a) * q * 1.08, y - drop * u * u + w * .034 * u, Math.cos(a) * q * .94 + .004); } if (i) for (let k = 0; k < M; k++) { const p = (i - 1) * (M + 1) + k, n = p + M + 1; ix.push(p, p + 1, n, n, p + 1, n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const tutu = build([[frill(1.03, .41, .05, 17, 0), 0xffb3dc, CLOTH], [frill(1.01, .39, .1, 15, 1), 0xff86c6, CLOTH], [frill(.99, .36, .15, 13, 2), 0xf75fb0, CLOTH], [limb([[0, .995, .002, .172, .122], [0, 1.035, .002, .176, .126]], 4, 30), 0xd63f93, CLOTH]]);
  const horn = build([[(() => { const P = []; for (let i = 0; i <= 60; i++) { const u = i / 60, r = .034 * (1 - u) + .002, a = u * 26; P.push([Math.cos(a) * r * .45, u * .27, Math.sin(a) * r * .45, r * .8, r * .8]); } return limb(P, 90, 14); })(), p => p.y > .2 ? 0xffe9a8 : 0xffc93c, HARD, at(0, .872, -.13, -.5)], [new THREE.TorusGeometry(.036, .011, 8, 18), 0xf75fb0, HARD, at(0, .878, -.132, Math.PI / 2 - .5)]]);
  for (const g of [head, horn, ...hair]) g.translate(0, -.6, .085).scale(.87, .9, .87).translate(0, .59, -.085);   // about seven heads tall
  return { skis, plank, legs, hips, head, hair, coat, arms, poles, tutu, horn };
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
export function cabinParts() {
  const red = 0xb32a2a, frame = 0x1d2430, p = [[tube([[0, .05, 0], [0, -.7, 0], [0, -1.2, 0]], .06, 10, 8), 0x7a838e, HARD], [rbox(.2, .2, .6, .05), 0x23272e, HARD, at(0, .02, 0)], [rbox(2.04, .22, 2.34, .1), red, HARD, at(0, -1.26, 0)], [rbox(2.04, .16, 2.34, .06), 0x2d343f, HARD, at(0, -3.76, 0)]];
  for (const s of [-1, 1]) p.push([rbox(.08, 1, 2.3, .035), red, HARD, at(s * .97, -3.23, 0)], [rbox(1.98, 1, .08, .035), red, HARD, at(0, -3.23, s * 1.11)], [rbox(.1, 2.4, .1, .035), frame, HARD, at(s * .95, -2.5, 1.09)], [rbox(.1, 2.4, .1, .035), frame, HARD, at(s * .95, -2.5, -1.09)], [rbox(.05, 1.4, .06, .02), frame, HARD, at(s * .97, -2.05, 0)], [rbox(.1, .06, 2.2, .025), 0xe9edf2, HARD, at(s * .98, -2.75, 0)], [rbox(1.9, .06, .1, .025), 0xe9edf2, HARD, at(0, -2.75, s * 1.12)], [rbox(.03, .75, .3, .012), 0x3a4350, HARD, at(s * 1.03, -3.2, .5)]);
  return build(p);
}
