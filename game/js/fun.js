// The silly side: yetis teeming across the boundary rope, a few wandering the runs, and landmark trees to ski to.
import * as THREE from 'three';
import { rng } from './common.js';
import { detailMaterial, yetiParts, broccoli, rough } from './models.js';

// About 3 m tall, facing -z like the skier. `all` live across the rope, `strays` wander about on the runs.
export function buildYetis(map, terrain, trees, inside, chairs = []) {
  const group = new THREE.Group(), mat = detailMaterial(), R = rng(5), all = [], strays = [], H = terrain.height, P = map.boundary, half = map.coreSize / 2 - 20;
  const built = (x, z, r) => map.buildings.some(b => b.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < r)), add = (list, x, z, big) => list.push({ big, home: [x, z], x, z, y: H(x, z), at: null, t: R() * 9, busy: 0, up: 0, face: R() * 6.28, goal: null, wait: R() * 6, down: 0, shy: 0, stray: list === strays });
  let due = 4;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], dx = P[i][0] - ax, dz = P[i][1] - az, l = Math.hypot(dx, dz) || 1; let nx = dz / l, nz = -dx / l; if (inside(ax + dx / 2 + nx * 2, az + dz / 2 + nz * 2)) { nx = -nx; nz = -nz; }
    for (; due < l; due += 2.8 + R() * 3.4) for (let k = 0; k < 6; k++) { const off = 6 + R() ** 1.7 * 85, t = due + (R() - .5) * 14, x = ax + dx / l * t + nx * off, z = az + dz / l * t + nz * off; if (Math.abs(x) < half && Math.abs(z) < half && !inside(x, z) && !trees.hit(x, z, 1.9) && !built(x, z, 14)) { add(all, x, z, .7 + R() ** 2 * .75); break; } }
    due -= l; }
  // strays: spread along the runs, clear of lifts and lodges
  for (const r of map.runs) { let far = 60 + R() * 120; for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az, l = Math.hypot(dx, dz); for (; far < l; far += 170 + R() * 120) { const x = ax + dx * far / l + (R() - .5) * 16, z = az + dz * far / l + (R() - .5) * 16; if (inside(x, z) && !trees.hit(x, z, 2.5) && !built(x, z, 30) && !chairs.some(c => [c.base, c.top].some(p => Math.hypot(p.x - x, p.z - z) < 45)) && !strays.some(y => Math.hypot(y.x - x, y.z - z) < 90)) add(strays, x, z, .75 + R() * .3); } far -= l; } }
  // three levels of detail, each drawn in one go
  const tiers = [[() => yetiParts(), 6, 40], [() => rough(.45, () => yetiParts(false)), 26, 110], [() => rough(.16, () => yetiParts(false, true)), 460, 480]].map(([make, cap, far]) => { const p = make(), body = new THREE.InstancedMesh(p.body, mat, cap), arm = new THREE.InstancedMesh(p.arm, mat, cap * 2); for (const m of [body, arm]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); } return { body, arm, cap, far, n: 0 }; });
  const o = new THREE.Object3D(), a = [-1, 1].map(s => { const q = new THREE.Object3D(); q.position.set(s * .7, 1.95, 0); o.add(q); return q; }), front = new THREE.Vector3(), near = [], order = (p, q) => p.d - q.d; o.rotation.order = 'YXZ';
  // called when someone crosses the rope: the nearest yeti runs over and throws them back
  function toss(x, z, nx, nz) { let b = null, d = 1e9; for (const y of all) { const q = Math.hypot(y.x - x, y.z - z); if (q < d) { d = q; b = y; } } if (!b) return; b.at = [x - nx * 1.6, z - nz * 1.6]; b.busy = 2.6; b.x = b.at[0]; b.z = b.at[1]; }
  const free = (y, x, z) => inside(x, z) === y.stray && !trees.hit(x, z, 1.7);
  function meet(y, s, d, on) {   // a stray and a skier: bump into it and it flops over, pass close by for a high five
    if (s.mode !== 'ski' || y.shy > 0 || y.down > 0 || s.y - y.y > 2.6) return;
    if (d < 1.15 * y.big) { y.down = 2.6; y.shy = 12; s.vx *= .5; s.vz *= .5; on?.('bump'); } else if (d < 3.4 && s.speed > 2.5 && y.was < d) { y.shy = 25; on?.('five'); } y.was = d; }
  function update(dt, cam, s, on) {
    cam.getWorldDirection(front); const c = cam.position; near.length = 0; for (const t of tiers) t.n = 0;
    for (const list of [all, strays]) for (const y of list) { const x = y.x - c.x, z = y.z - c.z; y.d = Math.hypot(x, z); y.shy = Math.max(0, y.shy - dt); if (y.d < 480 || y.busy) near.push(y); } near.sort(order);
    for (const y of near) {
      const sx = s.x - y.x, sz = s.z - y.z, d = Math.hypot(sx, sz), seen = d < (y.stray ? 26 : 70), excited = y.down <= 0 && (y.busy > 1.4 || d < (y.stray ? 12 : 28)); y.t += dt; y.busy = Math.max(0, y.busy - dt); y.down = Math.max(0, y.down - dt); let walk = false;
      if (y.d < 240 || y.busy) {
        if (y.stray) meet(y, s, d, on);
        if (!y.goal && !y.busy && !(seen && (y.stray || d < 28)) && (y.wait -= dt) < 0) { const q = R() * 6.28, r = 3 + R() * 11, gx = y.home[0] + Math.cos(q) * r, gz = y.home[1] + Math.sin(q) * r; y.wait = 1 + R() * 5; if (free(y, gx, gz) && free(y, (gx + y.x) / 2, (gz + y.z) / 2)) y.goal = [gx, gz]; }
        const goal = y.busy ? y.at : y.stray && (seen || y.down) ? null : y.goal; if (goal) { const dx = goal[0] - y.x, dz = goal[1] - y.z, l = Math.hypot(dx, dz), step = Math.min(l, 1.5 * dt); if (l > .3) { y.x += dx / l * step; y.z += dz / l * step; walk = true; y.want = Math.atan2(-dx, -dz); } else if (!y.busy) y.goal = null; }
        const want = walk ? y.want : seen ? Math.atan2(-sx, -sz) : y.face + Math.sin(y.t * .3) * .02, turn = Math.atan2(Math.sin(want - y.face), Math.cos(want - y.face)); y.face += turn * Math.min(1, dt * 5); y.up += ((excited ? 2.7 : seen ? 2.2 : 0) - y.up) * Math.min(1, dt * 6); y.y = H(y.x, y.z);
      }
      const x = y.x - c.x, z = y.z - c.z; if (y.d > 12 && x * front.x + z * front.z < y.d * .25 * Math.hypot(front.x, front.z)) continue;   // behind the camera
      const t = tiers.find(q => y.d < q.far && q.n < q.cap); if (!t) continue;
      const hop = excited ? Math.abs(Math.sin(y.t * 6)) * .7 : walk ? Math.abs(Math.sin(y.t * 5)) * .12 : 0, flop = y.down > 0 ? Math.min(1, (2.6 - y.down) * 4, y.down * 2) : 0; o.position.set(y.x, y.y - .05 + hop + flop * .35, y.z); o.rotation.set(flop * 1.45, y.face, walk ? Math.sin(y.t * 5) * .1 : Math.sin(y.t * (seen ? 5 : 1.6)) * (seen ? .13 : .05)); o.scale.setScalar(y.big);
      a.forEach((q, i) => { const k = i ? 1 : -1; q.rotation.z = k * (.18 + y.up + (seen ? Math.sin(y.t * 9 + i * 1.6) * .32 : 0)); q.rotation.x = walk ? Math.sin(y.t * 5 + i * 3.1) * .6 : 0; }); o.updateMatrixWorld(true); t.body.setMatrixAt(t.n, o.matrixWorld); a.forEach((q, i) => t.arm.setMatrixAt(t.n * 2 + i, q.matrixWorld)); t.n++;
    }
    for (const t of tiers) { t.body.count = t.n; t.arm.count = t.n * 2; t.body.visible = t.arm.visible = t.n > 0; t.body.instanceMatrix.needsUpdate = t.arm.instanceMatrix.needsUpdate = true; }
  }
  return { group, toss, update, all, strays, tiers };
}

// A giant old juniper that looks just like a piece of broccoli
export function buildLandmarks(map, terrain) {
  const group = new THREE.Group(); if (map.landmarks) { const g = broccoli(), mat = detailMaterial({ snow: .35 });
    for (const m of map.landmarks) { const mesh = new THREE.Mesh(g, mat); mesh.position.set(m.p[0], terrain.height(...m.p), m.p[1]); mesh.scale.setScalar(m.h / 15); group.add(mesh); } }
  return { group, list: (map.landmarks || []).map(m => ({ name: m.name, landmark: true, h: m.h, base: new THREE.Vector3(m.p[0], terrain.height(...m.p), m.p[1]) })) };
}
