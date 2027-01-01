// Lifts with moving chairs, buildings, run lines.
import * as THREE from 'three';
import { litMaterial, U, GLSL } from './common.js';
import { detailMaterial, chairParts, cabinParts, rough } from './models.js';
import { stationSet, realLift, towerHead } from './stations.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function merge(parts) {
  const p = [], n = [], c = [];
  for (const [g0, col, m] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; if (m) g.applyMatrix4(m); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); const k = new THREE.Color(col); for (let i = 0; i < g.attributes.position.count; i++) c.push(k.r, k.g, k.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
export const T = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function buildLifts(map, terrain) {
  const group = new THREE.Group(), lifts = [], mat = litMaterial(.9), fine = detailMaterial(), kinds = new Map(), wire = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: GLSL + 'varying vec3 w; void main(){ float d=distance(w,cameraPosition); gl_FragColor=vec4(haze(vec3(.03,.034,.042),w),clamp(130./d,.10,1.)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), statics = [], stations = stationSet(terrain), heads = new Map();
  for (const L of map.lifts) {
    const P = L.pts.map(([x, z]) => V(x, terrain.height(x, z), z));
    if (L.kind === 'magic_carpet') { const a = P[0], b = P[P.length - 1], N = Math.max(1, Math.ceil(a.distanceTo(b) / 4)), pt = k => { const q = a.clone().lerp(b, k / N); q.y = terrain.height(q.x, q.z) + .12; return q; };   // a belt lying on the snow
      for (let k = 0; k < N; k++) { const u = pt(k), v = pt(k + 1), m = new THREE.Matrix4().lookAt(u, v, V(0, 1, 0)).setPosition(u.clone().lerp(v, .5)), l = u.distanceTo(v) + .1; statics.push([box(.9, .12, l), 0x2a2d33, m], ...[1, -1].map(s => [box(.22, .26, l), 0x8d959c, m.clone().multiply(T(s * .56, 0, 0))])); }
      for (const [e, o] of [[a, b], [b, a]]) statics.push([box(1.7, .7, 1.1), 0x4b5563, T(e.x, e.y + .2, e.z, Math.atan2(o.x - e.x, o.z - e.z))]); lifts.push({ ...L, base: a, top: b }); continue; }
    const cabin = L.kind === 'gondola', fast = L.fast || cabin || /Express/.test(L.name), station = i => i === 0 || i === P.length - 1 || i === L.mid, real = realLift(L, fast), n = P.length, flat = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
    // stations: the cable runs level through them (or just clears rising snow), then climbs to full height
    const ends = [[0, 1, 'b'], [n - 1, -1, 't'], ...(L.mid ? [[L.mid, 1, 'm'], [L.mid, -1, 'm']] : [])].map(([i, s, k]) => { const p = P[i], q = P[i + s], far = flat(p, q), len = real.level(k) * (k === 'm' ? .75 : 1), d = V((q.x - p.x) / far, 0, (q.z - p.z) / far); let tilt = 0; for (const u of [.5, 1]) { const x = p.x + d.x * len * u, z = p.z + d.z * len * u; tilt = Math.max(tilt, (terrain.height(x, z) - p.y - .5) / (len * u)); } return { i, s, p, len, tilt: Math.min(tilt, .45), d }; });
    const by = P.map((p, i) => { let b = null; for (const e of ends) { const d = flat(p, e.p); if ((i - e.i) * e.s >= 0 && (!b || d - e.len < b.d - b.e.len)) b = { e, d }; } return b; }), inside = i => by[i].d < by[i].e.len + 1.5, level = (e, d) => e.p.y + 5.2 + e.tilt * d;
    const tops = P.map((p, i) => V(p.x, station(i) ? p.y + 5.2 : inside(i) ? level(by[i].e, by[i].d) : Math.max(p.y + 5.4, Math.min(p.y + 11, level(by[i].e, by[i].e.len) + (by[i].d - by[i].e.len) * .62)), p.z));
    const path = [], left = (i, s) => { let m = 0; for (const e of ends) if (e.s === s && (i - e.i) * s >= 0) m = Math.max(m, e.len - flat(P[i], e.p)); return m; };
    for (let i = 0; i < n - 1; i++) { const a = tops[i], b = tops[i + 1], len = flat(a, b); let u0 = Math.max(0, left(i, 1)) / len, u1 = Math.max(0, left(i + 1, -1)) / len; if (u0 + u1 > .9) { const k = .9 / (u0 + u1); u0 *= k; u1 *= k; }   // cable sags between towers but never into the snow
      const at = u => { const q = a.clone().lerp(b, u); for (const e of ends) { const d = flat(q, e.p); if (d < e.len + .1 && (i + .5 - e.i) * e.s > 0) { q.y = level(e, d); break; } } return q; }, A = at(u0), B = at(1 - u1), sag = A.distanceTo(B) ** 2 / 7200;
      for (let k = 0; k < 10; k++) { const lo = u0 ? 1 : 0, hi = u1 ? 9 : 10; if (k < lo) { path.push(a.clone()); continue; } const t = Math.min(1, (k - lo) / (hi - lo)), q = A.clone().lerp(B, t); q.y = Math.max(q.y - 4 * sag * t * (1 - t), t > 0 && t < 1 ? terrain.height(q.x, q.z) + 4.7 : -1e9); path.push(q); } }
    path.push(tops[tops.length - 1]);
    // a line that bends at its mid station: each leg has its own direction, blended over the station
    const leg = (a, b) => b.clone().sub(a).setY(0).normalize(), legs = L.mid ? [leg(tops[0], tops[L.mid]), leg(tops[L.mid], tops.at(-1))] : null;
    const dist = [0]; for (let i = 1; i < path.length; i++) dist.push(dist[i - 1] + path[i].distanceTo(path[i - 1]));
    const total = dist[dist.length - 1], dir = legs ? legs[1] : leg(tops[0], tops.at(-1)), gauge = 2.7, midS = L.mid ? dist[L.mid * 10] : 0;
    const dirAt = legs ? s => legs[0].clone().lerp(legs[1], Math.min(1, Math.max(0, (s - midS) / 24 + .5))).normalize() : () => dir, sideAt = legs ? s => { const d = dirAt(s); return V(-d.z, 0, d.x); } : (() => { const v = V(-dir.z, 0, dir.x); return () => v; })();
    for (const s of [1, -1]) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.map((p, i) => p.clone().addScaledVector(sideAt(dist[i]), s * gauge))), wire); group.add(l); }
    const col = real.pole, spots = [];
    tops.forEach((t, i) => { if (station(i) || inside(i)) return; const side = sideAt(dist[i * 10]), d = dirAt(dist[i * 10]), ry = Math.atan2(d.x, d.z), h = t.y - P[i].y; spots.push(T(t.x, t.y, t.z, ry));
      statics.push([new THREE.CylinderGeometry(.3, .44, h + 1.4, 12), col, T(t.x, t.y - h / 2 - .1, t.z)], [box(1.3, 1.5, 1.3), 0xa9a69e, T(t.x, P[i].y - .6, t.z, ry)], [box(gauge * 2 + .9, .34, .42), col, T(t.x, t.y + .5, t.z, ry)], ...[1, -1].map(s => [box(.3, .4, 3.7), col, T(t.x + side.x * gauge * s, t.y - .32, t.z + side.z * gauge * s, ry)])); if (real.frame) statics.push([box(gauge * 2 + 1.6, .16, .18), col, T(t.x, t.y + 2.2, t.z, ry)]); });
    const key = [col, real.frame].join(); if (!heads.has(key)) heads.set(key, { geo: towerHead(col, real.frame, gauge), at: [] }); heads.get(key).at.push(...spots);
    const spun = () => it.phase / gauge, tiltOf = (i, s) => ends.find(e => e.i === i && e.s === s).tilt, dirB = legs ? legs[0] : dir;
    stations.add(L.name, real.b, P[0], dirB.clone().negate(), tiltOf(0, 1), real.level('b'), 1, spun); stations.add(L.name, real.t, P[n - 1], dir, tiltOf(n - 1, -1), real.level('t'), -1, spun);
    if (L.mid) for (const [s, d, e] of [[1, dir.clone().negate(), 1], [-1, dirB, -1]]) stations.add(L.name, ['barrel', { ...real.m[1], mid: true, hut: s < 0 ? 'booth' : 'none' }], P[L.mid], d, tiltOf(L.mid, s), real.level('m') * .75, e, null);
    const w = L.seats * .56, chair = cabin ? merge([[box(.1, 1.2, .1), 0x3a3f46, T(0, -.6, 0)], [box(2, .14, 2.3), 0xb32a2a, T(0, -1.25, 0)], [box(2, .14, 2.3), 0x3a3f46, T(0, -3.75, 0)], ...[1, -1].flatMap(i => [[box(.06, 1, 2.3), 0xb32a2a, T(i * .97, -3.25, 0)], [box(2, 1, .06), 0xb32a2a, T(0, -3.25, i * 1.12)], [box(.08, 2.45, .08), 0x1d2a36, T(i * .95, -2.5, 1.1)], [box(.08, 2.45, .08), 0x1d2a36, T(i * .95, -2.5, -1.1)]])]) : merge([[box(.07, 2.3, .07), 0x3a3f46, T(0, -1.2, 0)], [box(w, .1, .55), 0x23262b, T(0, -2.75, .1)], [box(w, .6, .08), 0x23262b, T(0, -2.4, -.2)], [box(w, .06, .06), 0x3a3f46, T(0, -2.05, -.2)], [box(.06, .75, .06), 0x3a3f46, T(-w / 2, -2.4, -.2)], [box(.06, .75, .06), 0x3a3f46, T(w / 2, -2.4, -.2)]]);
    const gap = fast ? 32 : 19, turn = Math.PI * gauge, loop = 2 * (total + turn), count = Math.floor(loop / gap), inst = new THREE.InstancedMesh(chair, mat, count); inst.frustumCulled = false; group.add(inst); const kind = cabin ? 'cabin' : L.seats, CLOSE = 12; if (!kinds.has(kind)) kinds.set(kind, rough(.7, () => cabin ? cabinParts() : chairParts(L.seats))); const near = new THREE.InstancedMesh(kinds.get(kind), fine, CLOSE), none = new THREE.Matrix4().makeScale(0, 0, 0); near.frustumCulled = false; near.count = 0; group.add(near);
    const pos = (s, out) => { let a = 0, b = dist.length - 1; while (b - a > 1) { const m = (a + b) >> 1; dist[m] <= s ? a = m : b = m; } return out.copy(path[a]).lerp(path[b], (s - dist[a]) / (dist[b] - dist[a])); };
    const q = V(), m4 = new THREE.Matrix4(), rot = (d, back) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(d.x, d.z) + back), turned = legs ? (s, dn) => rot(dirAt(s), dn ? Math.PI : 0) : (u => (s, dn) => u[+dn])([rot(dir, 0), rot(dir, Math.PI)]), one = V(1, 1, 1), speed = fast ? 5 : 2.4;
    const round = u => { const up = u < total + turn, a = (up ? u - total : u - loop + turn) / gauge, e = up ? path.at(-1) : path[0], d = up ? dir : legs ? legs[0] : dir, k = up ? 1 : -1; q.copy(e); q.x += k * gauge * (Math.cos(a) * -d.z + Math.sin(a) * d.x); q.z += k * gauge * (Math.cos(a) * d.x + Math.sin(a) * d.z); m4.compose(q, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(d.x, d.z) + a + (up ? 0 : Math.PI)), one); };   // chairs swing round the big wheel
    const it = { ...L, base: P[0], top: P[P.length - 1], total, speed, dir, dir0: legs ? legs[0] : dir, dirAt, fast,
      [cabin && !L.ride ? 'cabin' : 'seat'](s, out) { pos(Math.min(Math.max(s, 0), total), out); out.addScaledVector(sideAt(s), gauge); out.y -= cabin ? 2.6 : 1.75; return out; },
      phase: 0, boost: 1, spacing: loop / count, clearances: tops.filter((_, i) => !station(i) && !inside(i)),
      tick(dt, eye) { let c = 0; this.phase = (this.phase + dt * speed * this.boost) % loop; for (let i = 0; i < count; i++) { const u = (i * loop / count + this.phase) % loop; if (u > total && u < total + turn || u > loop - turn) round(u); else { const dn = u > total, s = dn ? 2 * total + turn - u : u; pos(s, q); q.addScaledVector(sideAt(s), dn ? -gauge : gauge); m4.compose(q, turned(s, dn), one); } if (eye && c < CLOSE && q.distanceToSquared(eye) < 3600) { near.setMatrixAt(c++, m4); inst.setMatrixAt(i, none); } else inst.setMatrixAt(i, m4); } inst.instanceMatrix.needsUpdate = true; near.count = c; near.visible = c > 0; near.instanceMatrix.needsUpdate = true; } };
    if (L.mid) it.stop = { name: L.name + ' mid station', at: midS, base: it.base, top: P[L.mid], dir: legs[0], fast, stop: true };   // where you can get off partway up
    lifts.push(it);
  }
  group.add(new THREE.Mesh(merge(statics), mat), stations.group); stations.finish();
  for (const h of heads.values()) { h.mesh = new THREE.InstancedMesh(h.geo, fine, 14); h.mesh.frustumCulled = false; h.mesh.count = 0; group.add(h.mesh); }   // detailed tower tops, only on the towers nearby
  let beat = 0; const crowns = eye => { if (beat++ % 12) return; for (const h of heads.values()) { let c = 0; for (const m of h.at) { const x = m.elements[12] - eye.x, z = m.elements[14] - eye.z; if (c < 14 && x * x + z * z < 32000) h.mesh.setMatrixAt(c++, m); } h.mesh.count = c; h.mesh.visible = c > 0; h.mesh.instanceMatrix.needsUpdate = true; } };
  return { group, lifts, stations, tick: (dt, eye) => { lifts.forEach(l => l.tick?.(dt, eye)); if (eye) { stations.tick(eye); crowns(eye); } } };
}

export function buildBuildings(map, terrain) {
  const parts = [], wall = [0x5b4636, 0x6e5a48, 0x4d5358, 0x7a6a58, 0x574a40];
  map.buildings.forEach((b, k) => {
    if (map.houses?.some(h => h.name === b.name)) return;   // drawn as a landmark, in fun.js
    const P = b.pts, hs = P.map(([x, z]) => terrain.height(x, z)), lo = Math.min(...hs) - 1, top = Math.max(lo + 1 + b.h * .8, hs.reduce((a, c) => a + c) / hs.length + b.h), pos = [];
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length, big = b.h > 8, col = wall[k % wall.length];
    const tri = (...v) => { for (const a of v) pos.push(...a); }, geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.splice(0), 3)); g.computeVertexNormals(); return g; };
    for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; tri([a[0], lo, a[1]], [a[0], top, a[1]], [c[0], lo, c[1]], [c[0], lo, c[1]], [a[0], top, a[1]], [c[0], top, c[1]]); }
    parts.push([geo(), col]);
    if (b.h >= 6) { const floors = Math.max(1, Math.floor(b.h / 3.6)); for (let i = 0; i < P.length; i++) {   // window bands, just proud of the wall
      const a = P[i], c = P[(i + 1) % P.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 5) continue; const ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, n = Math.floor(l / 3.2);
      for (const s of [.08, -.08]) for (let f = 0; f < floors; f++) for (let w = 0; w < n; w++) { const m = (w + .5) * l / n, y = top - 2.4 - f * 3.4, q = k => [a[0] + ux * (m + k) - uz * s, a[1] + uz * (m + k) + ux * s], [x0, z0] = q(-.9), [x1, z1] = q(.9); tri([x0, y, z0], [x0, y + 1.5, z0], [x1, y, z1], [x1, y, z1], [x0, y + 1.5, z0], [x1, y + 1.5, z1]); }
    } if (pos.length) parts.push([geo(), 0x18222d]); }
    if (big || P.length > 6) { const f = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), []); for (const [i, j, l] of f) tri([P[i][0], top + .6, P[i][1]], [P[l][0], top + .6, P[l][1]], [P[j][0], top + .6, P[j][1]]);
      for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; tri([a[0], top, a[1]], [a[0], top + .6, a[1]], [c[0], top, c[1]], [c[0], top, c[1]], [a[0], top + .6, a[1]], [c[0], top + .6, c[1]]); } parts.push([geo(), 0xe8edf4]); }
    else { const apex = top + Math.min(5, b.h * .6); for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], e = p => [cx + (p[0] - cx) * 1.12, top - .3, cz + (p[1] - cz) * 1.12]; tri(e(a), [cx, apex, cz], e(c)); } parts.push([geo(), 0xe8edf4]); }
  });
  return new THREE.Mesh(merge(parts), litMaterial(1));
}

export const DIFF = { novice: '#1f9d4d', easy: '#1f9d4d', intermediate: '#1769d2', advanced: '#111418', expert: '#111418', extreme: '#111418', freeride: '#c65a11' };
export function buildRuns(map, terrain) {
  const group = new THREE.Group(), by = {};
  for (const r of map.runs) {
    const c = DIFF[r.diff] || '#c65a11', p = by[c] ??= []; const pts = [];
    const src = r.area ? [...r.pts, r.pts[0]] : r.pts;
    for (let i = 0; i < src.length - 1; i++) { const [a, b] = src[i], [x, z] = src[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / 6)); for (let k = 0; k < n; k++) pts.push([a + (x - a) * k / n, b + (z - b) * k / n]); } pts.push(src[src.length - 1]);
    const w = r.area ? 1.6 : 3.2, e = pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, nz = (b[0] - a[0]) / l * w; return [1, -1].map(s => { const x = q[0] + s * nx, z = q[1] + s * nz; return [x, terrain.height(x, z) + 1.6, z]; }); });
    for (let i = 0; i < e.length - 1; i++) for (const v of [e[i][0], e[i][1], e[i + 1][0], e[i + 1][0], e[i][1], e[i + 1][1]]) p.push(...v);
  }
  // lines are for reading the mountain from afar: they fade away before you get close enough to ski over one
  const fade = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vFar;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvFar = length(mvPosition.xyz);'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vFar;\nvoid main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(110., 260., vFar); if (gl_FragColor.a < .01) discard;'); }; return m; };
  for (const c in by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(by[c], 3)); group.add(new THREE.Mesh(g, fade(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, depthWrite: false, opacity: .85, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })))); }
  group.visible = false; return group;
}
