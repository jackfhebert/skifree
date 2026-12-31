// The silly side: yetis that live across the boundary rope, and landmark trees to ski to.
import * as THREE from 'three';
import { rng } from './common.js';
import { detailMaterial, yetiParts, broccoli, rough } from './models.js';

// About 3 m tall, facing -z like the skier
export function buildYetis(map, terrain, trees, inside) {
  const group = new THREE.Group(), mat = detailMaterial(), R = rng(5), all = [], { body, arm } = yetiParts(), plain = rough(.45, () => yetiParts(false));
  const P = map.boundary, near = (x, z) => map.buildings.some(b => b.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)); let due = 60;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], dx = P[i][0] - ax, dz = P[i][1] - az, l = Math.hypot(dx, dz) || 1; let nx = dz / l, nz = -dx / l; if (inside(ax + dx / 2 + nx * 2, az + dz / 2 + nz * 2)) { nx = -nx; nz = -nz; }
    for (; due < l; due += 80 + R() * 90) { let spot = null;
      for (let k = 0; k < 8 && !spot; k++) { const off = 7 + R() * 8, t = Math.min(l, due + (R() - .5) * 30), x = ax + dx / l * t + nx * off, z = az + dz / l * t + nz * off; if (!inside(x, z) && !trees.hit(x, z, 2.2) && !near(x, z)) spot = [x, z]; }
      if (!spot) continue; const g = new THREE.Group(), arms = [-1, 1].map(s => { const a = new THREE.Mesh(arm, mat); a.position.set(s * .7, 1.95, 0); g.add(a); return a; }), big = .85 + R() * .4; const trunk = new THREE.Mesh(body, mat); g.add(trunk); g.scale.setScalar(big); g.visible = false; group.add(g); all.push({ trunk, g, arms, big, home: spot, x: spot[0], z: spot[1], at: null, t: R() * 9, busy: 0, up: 0 }); }
    due -= l; }
  // called when someone crosses the rope: the nearest yeti runs over and throws them back
  function toss(x, z, nx, nz) { let b = null, d = 1e9; for (const y of all) { const q = Math.hypot(y.x - x, y.z - z); if (q < d) { d = q; b = y; } } if (!b) return; b.at = [x - nx * 1.6, z - nz * 1.6]; b.busy = 2.6; b.x = b.at[0]; b.z = b.at[1]; }
  function update(dt, cam, s) {
    for (const y of all) { const far = Math.hypot(y.x - cam.x, y.z - cam.z); y.g.visible = far < 650; const fine = far < 90; if (fine !== y.fine) { y.fine = fine; y.trunk.geometry = fine ? body : plain.body; y.arms.forEach(a => a.geometry = fine ? arm : plain.arm); } if (!y.g.visible && !y.busy) continue;
      y.t += dt; y.busy = Math.max(0, y.busy - dt); const goal = y.busy && y.at || y.home, dx = goal[0] - y.x, dz = goal[1] - y.z, l = Math.hypot(dx, dz), step = Math.min(l, 5 * dt), walk = l > .3; if (l > 0) { y.x += dx / l * step; y.z += dz / l * step; }
      const sx = s.x - y.x, sz = s.z - y.z, d = Math.hypot(sx, sz), seen = d < 70, excited = y.busy > 1.4 || d < 28; y.up += ((excited ? 2.7 : seen ? 2.2 : 0) - y.up) * Math.min(1, dt * 6);
      const want = walk ? Math.atan2(-dx, -dz) : seen ? Math.atan2(-sx, -sz) : Math.sin(y.t * .3) * 1.5 + y.big * 20, turn = Math.atan2(Math.sin(want - y.g.rotation.y), Math.cos(want - y.g.rotation.y)); y.g.rotation.y += turn * Math.min(1, dt * 5);
      const hop = excited ? Math.abs(Math.sin(y.t * 6)) * .7 : walk ? Math.abs(Math.sin(y.t * 9)) * .25 : 0; y.g.position.set(y.x, terrain.height(y.x, y.z) - .05 + hop, y.z); y.g.rotation.z = Math.sin(y.t * (seen ? 5 : 1.6)) * (seen ? .13 : .05);
      y.arms.forEach((a, i) => { const k = i ? 1 : -1; a.rotation.z = k * (.18 + y.up + (seen ? Math.sin(y.t * 9 + i * 1.6) * .32 : 0)); a.rotation.x = walk ? Math.sin(y.t * 9 + i * 3.1) * .7 : 0; }); } }
  return { group, toss, update, all };
}

// A giant old juniper that looks just like a piece of broccoli
export function buildLandmarks(map, terrain) {
  const group = new THREE.Group(); if (map.landmarks) { const g = broccoli(), mat = detailMaterial({ snow: .35 });
    for (const m of map.landmarks) { const mesh = new THREE.Mesh(g, mat); mesh.position.set(m.p[0], terrain.height(...m.p), m.p[1]); mesh.scale.setScalar(m.h / 15); group.add(mesh); } }
  return { group, list: (map.landmarks || []).map(m => ({ name: m.name, landmark: true, h: m.h, base: new THREE.Vector3(m.p[0], terrain.height(...m.p), m.p[1]) })) };
}
