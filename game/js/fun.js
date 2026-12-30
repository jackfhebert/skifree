// The silly side: yetis that live across the boundary rope, and landmark trees to ski to.
import * as THREE from 'three';
import { litMaterial, rng } from './common.js';
import { merge, T } from './built.js';

const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const put = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));

// About 3 m tall, facing -z like the skier
export function buildYetis(map, terrain, trees, inside) {
  const group = new THREE.Group(), mat = litMaterial(0), R = rng(5), all = [], fur = 0x9cc9ea, pale = 0xd4ecfa, skin = 0x3f6f9e;
  const body = merge([[ball(.72), fur, put(0, 1.35, 0, 1, 1.25, .85)], [ball(.5), pale, put(0, 1.3, -.3, .9, 1.2, .72)], [ball(.52), fur, put(0, 2.4, -.05)],
    [ball(.38), skin, put(0, 2.36, -.3, 1, .82, .75)], [ball(.13), 0xffffff, put(-.15, 2.5, -.55)], [ball(.13), 0xffffff, put(.17, 2.5, -.55, 1.25, 1.25, 1.25)], [ball(.06), 0x10151c, put(-.13, 2.5, -.67)], [ball(.06), 0x10151c, put(.16, 2.47, -.71)],
    [box(.36, .12, .06), 0x5a1624, put(0, 2.17, -.57)], [box(.07, .13, .05), 0xffffff, put(-.11, 2.2, -.61)], [box(.07, .13, .05), 0xffffff, put(.12, 2.2, -.61)],
    ...[-1, 1].flatMap(s => [[cap(.23, .35), fur, put(s * .33, .42, 0)], [ball(.3), skin, put(s * .34, .12, -.16, 1, .45, 1.45)], [new THREE.ConeGeometry(.09, .3, 7), 0xf3ead2, put(s * .3, 2.88, 0, 1, 1, 1, 0, -s * .35)]]),
    ...[-.2, 0, .2].map(x => [new THREE.ConeGeometry(.12, .35, 6), pale, put(x, 2.92, .02, 1, 1, 1, 0, -x)])]);
  const arm = merge([[cap(.2, .75), fur, put(0, -.5, 0)], [ball(.24), skin, put(0, -1.08, 0)]]);
  const P = map.boundary, near = (x, z) => map.buildings.some(b => b.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)); let due = 60;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], dx = P[i][0] - ax, dz = P[i][1] - az, l = Math.hypot(dx, dz) || 1; let nx = dz / l, nz = -dx / l; if (inside(ax + dx / 2 + nx * 2, az + dz / 2 + nz * 2)) { nx = -nx; nz = -nz; }
    for (; due < l; due += 80 + R() * 90) { let spot = null;
      for (let k = 0; k < 8 && !spot; k++) { const off = 7 + R() * 8, t = Math.min(l, due + (R() - .5) * 30), x = ax + dx / l * t + nx * off, z = az + dz / l * t + nz * off; if (!inside(x, z) && !trees.hit(x, z, 2.2) && !near(x, z)) spot = [x, z]; }
      if (!spot) continue; const g = new THREE.Group(), arms = [-1, 1].map(s => { const a = new THREE.Mesh(arm, mat); a.position.set(s * .7, 1.95, 0); g.add(a); return a; }), big = .85 + R() * .4; g.add(new THREE.Mesh(body, mat)); g.scale.setScalar(big); g.visible = false; group.add(g); all.push({ g, arms, big, home: spot, x: spot[0], z: spot[1], at: null, t: R() * 9, busy: 0, up: 0 }); }
    due -= l; }
  // called when someone crosses the rope: the nearest yeti runs over and throws them back
  function toss(x, z, nx, nz) { let b = null, d = 1e9; for (const y of all) { const q = Math.hypot(y.x - x, y.z - z); if (q < d) { d = q; b = y; } } if (!b) return; b.at = [x - nx * 1.6, z - nz * 1.6]; b.busy = 2.6; b.x = b.at[0]; b.z = b.at[1]; }
  function update(dt, cam, s) {
    for (const y of all) { const far = Math.hypot(y.x - cam.x, y.z - cam.z); y.g.visible = far < 650; if (!y.g.visible && !y.busy) continue;
      y.t += dt; y.busy = Math.max(0, y.busy - dt); const goal = y.busy && y.at || y.home, dx = goal[0] - y.x, dz = goal[1] - y.z, l = Math.hypot(dx, dz), step = Math.min(l, 5 * dt), walk = l > .3; if (l > 0) { y.x += dx / l * step; y.z += dz / l * step; }
      const sx = s.x - y.x, sz = s.z - y.z, d = Math.hypot(sx, sz), seen = d < 70, excited = y.busy > 1.4 || d < 28; y.up += ((excited ? 2.7 : seen ? 2.2 : 0) - y.up) * Math.min(1, dt * 6);
      const want = walk ? Math.atan2(-dx, -dz) : seen ? Math.atan2(-sx, -sz) : Math.sin(y.t * .3) * 1.5 + y.big * 20, turn = Math.atan2(Math.sin(want - y.g.rotation.y), Math.cos(want - y.g.rotation.y)); y.g.rotation.y += turn * Math.min(1, dt * 5);
      const hop = excited ? Math.abs(Math.sin(y.t * 6)) * .7 : walk ? Math.abs(Math.sin(y.t * 9)) * .25 : 0; y.g.position.set(y.x, terrain.height(y.x, y.z) - .05 + hop, y.z); y.g.rotation.z = Math.sin(y.t * (seen ? 5 : 1.6)) * (seen ? .13 : .05);
      y.arms.forEach((a, i) => { const k = i ? 1 : -1; a.rotation.z = k * (.18 + y.up + (seen ? Math.sin(y.t * 9 + i * 1.6) * .32 : 0)); a.rotation.x = walk ? Math.sin(y.t * 9 + i * 3.1) * .7 : 0; }); } }
  return { group, toss, update, all };
}

// A giant old juniper that looks just like a piece of broccoli
export function buildLandmarks(map, terrain) {
  const group = new THREE.Group(), mat = litMaterial(0);
  for (const m of map.landmarks || []) { const R = rng(3), parts = [], bark = 0x7a4426, bark2 = 0x935a36, [x, z] = m.p, k = m.h / 15, y = terrain.height(x, z);
    const limb = (a, b, r0, r1, c) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 9); parts.push([g, c, new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))]); }, V = (a, b, c) => new THREE.Vector3(a, b, c);
    limb(V(0, -1.5, 0), V(.1, 3.2, 0), 1.5, 1.05, bark); const tips = [];
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, r = 3 + R() * 1.4, p = V(Math.cos(a) * r, 7 + R() * 1.8, Math.sin(a) * r); limb(V(Math.cos(a) * .4, 2.6, Math.sin(a) * .4), p, .62, .3, i % 2 ? bark : bark2); tips.push(p); } limb(V(0, 3, 0), V(.3, 9.5, 0), .7, .35, bark2); tips.push(V(.3, 10.4, 0));
    const green = [0x47592a, 0x54682f, 0x5f7336, 0x3b4c24]; for (const p of tips) for (let i = 0; i < 9; i++) { const a = R() * 6.28, e = R(), s = 1.15 + R() * .85, q = 2.3 * Math.sqrt(R()); parts.push([new THREE.IcosahedronGeometry(s, 1), green[(R() * 4) | 0], put(p.x + Math.cos(a) * q, p.y + .5 + e * 2.3, p.z + Math.sin(a) * q, 1, .82, 1, R() * 3, R() * 3)]); }
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * 4.6; parts.push([new THREE.IcosahedronGeometry(.8 + R() * .6, 1), 0xe6edf6, put(Math.cos(a) * q, 12.3 - q * .33 + R() * .4, Math.sin(a) * q, 1, .4, 1)]); }   // a dusting of snow on top
    const rock = i => { const a = i * 1.3 + .6, r = 2.2 + R() * 2.4; return [new THREE.DodecahedronGeometry(.5 + R() * .5), 0x6d6158, put(Math.cos(a) * r, .1, Math.sin(a) * r, 1, .7, 1, R() * 3, R() * 3)]; }; for (let i = 0; i < 5; i++) parts.push(rock(i));
    const mesh = new THREE.Mesh(merge(parts), mat); mesh.position.set(x, y, z); mesh.scale.setScalar(k); group.add(mesh); }
  return { group, list: (map.landmarks || []).map(m => ({ name: m.name, landmark: true, h: m.h, base: new THREE.Vector3(m.p[0], terrain.height(...m.p), m.p[1]) })) };
}
