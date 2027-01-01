// The silly side: yetis teeming across the boundary rope, a few wandering the runs, and landmark trees to ski to.
import * as THREE from 'three';
import { rng, U, GLSL, litMaterial } from './common.js';
import { merge, T } from './built.js';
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

// Rock towers standing out of the snow: [x, z, height, half width], placed where the real ones stand
function buildTowers(list, terrain) {
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: GLSL + `varying vec3 w; void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); float d=distance(w,cameraPosition), al=w.x*.7+w.z*.7, a1=fbm(vec2(al*.9,w.y*.35)), g1=fbm(vec2(w.x*2.3-w.z*1.9,w.y*2.1)); n=normalize(n+.5*(vec3(a1,g1,noise(w.zy*1.3))-.47));
      vec3 a=mix(vec3(.05,.045,.045),vec3(.27,.215,.185),a1*.9+.05)*mix(1.,.55+.95*g1,1.-smoothstep(40.,260.,d)); a=mix(a,vec3(.9,.925,.96),smoothstep(.66,.86,n.y+(g1-.45)*.3)); vec3 c=light(a,n,1.); gl_FragColor=vec4(haze(c,w),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), group = new THREE.Group();
  list.forEach(([x, z, h, w], i) => { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, R = rng(40 + i), y0 = Math.min(...[[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]].map(([a, b]) => terrain.base(x + a, z + b))), turn = R() * 3, c = Math.cos(turn), s = Math.sin(turn), lean = (R() - .5) * .3;
    const cuts = Array.from({ length: 16 }, () => { const a = R() * 6.283, up = R() * 1.5 - .45, v = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize(); return [v, .58 + R() * .3]; }), v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); let m = 1; for (const [q, o] of cuts) { const d = v.dot(q); if (d > o) m = Math.min(m, o / d); } v.multiplyScalar(m); const t = (v.y + 1) / 2, wide = 1.15 - .5 * t, a = v.x * w * 1.25 * wide + lean * t * h, b = v.z * w * .8 * wide; p.setXYZ(k, x + a * c - b * s, y0 - 2.5 + t * (h + 4), z + a * s + b * c); }   // a boulder with flat faces cut off it, set deep in the snow
    const m = new THREE.Mesh(g, mat); g.computeBoundingSphere(); m.matrixAutoUpdate = false; group.add(m); });
  return group;
}

// A giant old juniper that looks just like a piece of broccoli
export function buildLandmarks(map, terrain) {
  const group = new THREE.Group(); if (map.landmarks) { const g = broccoli(), mat = detailMaterial({ snow: .35 });
    for (const m of map.landmarks) if (!m.house) { const mesh = new THREE.Mesh(g, mat); mesh.position.set(m.p[0], terrain.height(...m.p), m.p[1]); mesh.scale.setScalar(m.h / 15); group.add(mesh); } }
  if (map.towers) group.add(buildTowers(map.towers, terrain));
  for (const q of map.houses || []) group.add(cabin(terrain, map.buildings.find(b => b.name === q.name)));
  for (const q of map.houses || []) if (q.tub) group.add(hotTub(terrain, ...q.tub));
  const mat = map.tents && detailMaterial();
  for (const [x, z, col, a] of map.tents || []) {   // somebody's favorite camp: dome tents and a little fire
    const y = terrain.height(x, z), put = (g, c, m) => { const k = new THREE.Mesh(merge([[g, c, m]]), mat); k.position.set(x, y, z); k.rotation.y = a; group.add(k); };
    if (!col) { for (let i = 0; i < 3; i++) put(new THREE.CylinderGeometry(.09, .09, 1.1, 7), 0x5a3a22, new THREE.Matrix4().makeRotationZ(1.25).premultiply(new THREE.Matrix4().makeRotationY(i * 2.1)).setPosition(0, .25, 0)); put(new THREE.ConeGeometry(.34, 1, 8), 0xff8a1e, T(0, .75, 0)); put(new THREE.ConeGeometry(.18, .7, 8), 0xffe27a, T(.03, .7, .12)); continue; }
    put(new THREE.SphereGeometry(1.7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .82, 1.25), col, T(0, -.05, 0)); put(new THREE.SphereGeometry(.72, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, .5), 0x2a2f38, T(0, 0, 1.85)); for (const s of [-1, 1]) put(new THREE.TorusGeometry(1.72, .035, 5, 18, Math.PI).scale(1, .82, 1), 0xf3f4f6, new THREE.Matrix4().makeRotationY(s * .62));
  }
  return { group, list: (map.landmarks || []).map(m => ({ name: m.name, landmark: true, house: !!m.house, h: m.h, base: new THREE.Vector3(m.p[0], terrain.height(...m.p), m.p[1]) })) };
}

// A steaming cedar hot tub on a little deck
function hotTub(terrain, x, z) {
  const g = new THREE.Group(), y = Math.max(...[[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([a, b]) => terrain.height(x + a, z + b))) + .12, C = (...a) => new THREE.CylinderGeometry(...a), cedar = 0x9a5f38, at = (a, b, c) => new THREE.Matrix4().makeTranslation(a, b, c), parts = [[new THREE.BoxGeometry(4.6, 1.6, 4.6), 0x6e4a30, at(0, -.8, 0)], [C(1.25, 1.2, .95, 20, 1, true), cedar, at(0, .47, 0)], [new THREE.TorusGeometry(1.25, .1, 6, 24).rotateX(Math.PI / 2), 0x7a4a2c, at(0, .95, 0)], [new THREE.BoxGeometry(1.1, .28, .5), cedar, at(0, .14, 1.55)], [C(1.262, 1.232, .07, 20, 1, true), 0x2b2f36, at(0, .7, 0)], [C(1.25, 1.22, .07, 20, 1, true), 0x2b2f36, at(0, .25, 0)]];
  g.add(new THREE.Mesh(merge(parts), litMaterial(0))); const water = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5fd0dc })); water.position.y = .84; g.add(water);
  const n = 26, s = new THREE.BufferGeometry(), p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n); p.set([Math.cos(a) * r, .9, Math.sin(a) * r], i * 3); k[i] = i / n; } s.setAttribute('position', new THREE.BufferAttribute(p, 3)); s.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const steam = new THREE.Points(s, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time }, vertexShader: 'attribute float k; uniform float time; varying float a; void main(){ float t=fract(time*.16+k*7.3); vec3 q=position+vec3(sin(time*.7+k*40.)*.25*t+t*.7,t*2.6,cos(time*.6+k*30.)*.25*t); a=smoothstep(0.,.15,t)*(1.-t); vec4 v=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(160.,(.5+t*1.1)*700./-v.z); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(1.,1.,1.,a*.4*smoothstep(1.,0.,length(gl_PointCoord-.5)*2.)); }' })); steam.frustumCulled = false; g.add(steam);
  g.position.set(x, y, z); return g;
}

// A house worth stopping at: timber walls, a steep snowy roof, lit windows and a deck, on the real footprint. The door faces the slope you ski in from (+z).
function cabin(terrain, b) {
  const xs = b.pts.map(p => p[0]), zs = b.pts.map(p => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, w = Math.max(...xs) - Math.min(...xs) - .8, d = Math.max(...zs) - Math.min(...zs) - 1.6, hs = b.pts.map(p => terrain.height(...p)), y = Math.max(...hs), low = Math.min(...hs) - y - 1, g = new THREE.Group(), parts = [], glow = [];
  const at = (a, b, c) => new THREE.Matrix4().makeTranslation(a, b, c), B = (w, h, d, c, X, Y, Z) => parts.push([new THREE.BoxGeometry(w, h, d), c, at(X, Y, Z)]), wall = 0x8a5a36, dark = 0x5a3a26, trim = 0x2f4a3a, tall = 5.4, rise = 4.2, over = .9;
  B(w, .9 - low, d, 0x7d7f84, 0, (.9 + low) / 2, 0); B(w - .1, tall - .9, d - .1, wall, 0, (tall + .9) / 2, 0); for (let i = 0; i < 9; i++) B(w, .07, d, dark, 0, 1.3 + i * .5, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) B(.35, tall, .35, dark, s * w / 2, tall / 2, e * d / 2);
  const tri = (...v) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); q.computeVertexNormals(); return q; }, a = w / 2, k = d / 2;
  parts.push([tri([-a, tall, k], [a, tall, k], [0, tall + rise, k], [a, tall, -k], [-a, tall, -k], [0, tall + rise, -k]), 0x9c6a42]);   // gables
  const len = Math.hypot(a + over, rise * (a + over) / a), tilt = Math.atan2(rise, a), slab = (t, c, up, more) => { for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(len, t, d + 2.2 + more), c, new THREE.Matrix4().makeRotationZ(-s * tilt).setPosition(s * (a + over) / 2 + s * Math.sin(tilt) * up, tall + rise - rise * (a + over) / a / 2 + Math.cos(tilt) * up, 0)]); }; slab(.2, trim, .1, 0); slab(.45, 0xeef3f9, .42, -.15);
  B(1.1, 3.4, 1.1, 0x77726c, w * .27, tall + rise - .4, -d * .2); B(1.3, .3, 1.3, 0xeef3f9, w * .27, tall + rise + 1.4, -d * .2);
  B(w + 1, .25, 2.4, dark, 0, .55, k + 1.2); B(w + 1, 1.6 - low, .2, dark, 0, (low - 1.6) / 2 + .45, k + 2.3); for (const X of [-a - .4, -a * .45, a * .45, a + .4]) B(.12, 1, .12, dark, X, 1.15, k + 2.3); for (const s of [-1, 1]) B(a * .55 + .4, .1, .12, dark, s * (a * .725 + .2), 1.62, k + 2.3);
  B(1.15, 2.2, .12, trim, 0, 1.8, k + .03);
  const pane = (W, H, X, Y, Z, ry = 0) => { B(ry ? .1 : W + .3, H + .3, ry ? W + .3 : .1, 0xf1ede2, X, Y, Z); glow.push([new THREE.PlaneGeometry(W, H), 0xffffff, new THREE.Matrix4().makeRotationY(ry).setPosition(X + Math.sin(ry) * .07, Y, Z + Math.cos(ry) * .07)]); };
  for (const s of [-1, 1]) { pane(1.7, 1.4, s * a * .56, 2.2, k + .02); pane(1.5, 1.2, s * a * .5, 4.4, k + .02); for (const Z of [-k * .5, k * .45]) { pane(1.4, 1.3, s * a, 2.3, Z, s * Math.PI / 2); pane(1.3, 1.1, s * a, 4.4, Z, s * Math.PI / 2); } pane(1.7, 1.4, s * a * .5, 2.2, -k - .02, Math.PI); } pane(1.7, 1.5, 0, tall + 1.3, k + .02);
  g.add(new THREE.Mesh(merge(parts), litMaterial(0)), new THREE.Mesh(merge(glow), new THREE.MeshBasicMaterial({ color: 0xffd98a }))); g.position.set(x, y, z); return g;
}
