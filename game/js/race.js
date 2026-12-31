// Ski races: gates down a real run, a clock, medals, and someone to chase. First that is a yeti, then whoever in the family holds the record.
import * as THREE from 'three';
import { litMaterial } from './common.js';
import { merge, T } from './built.js';
import { detailMaterial, yetiParts } from './models.js';
import { makeFigure } from './rider.js';

const GAP = 30, SIDE = 4.5, WIDE = 7.5, LONG = 900, MISS = 2, TICK = .25;
export const MEDALS = [['🥇', 'Gold medal!', 1, 1000], ['🥈', 'Silver medal!', 1.15, 600], ['🥉', 'Bronze medal!', 1.35, 400], ['🏁', 'You made it down!', Infinity, 200]];
export const clock = t => `${Math.floor(t / 60)}:${(t % 60 < 10 ? '0' : '') + (Math.floor(t * 10) % 600 / 10).toFixed(1)}`;

// Gates swing left and right of the run's own line, stay clear of trees, and stop where the run goes flat.
export function layCourse(line, { H, trees, inside }) {
  const pts = line.map((p, i) => i && i < line.length - 1 ? [0, 1].map(k => (line[i - 1][k] + p[k] * 2 + line[i + 1][k]) / 4) : p), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const spot = s => { let i = 1; while (i < pts.length - 1 && len[i] < s) i++; const l = len[i] - len[i - 1] || 1, t = (s - len[i - 1]) / l, dx = (pts[i][0] - pts[i - 1][0]) / l, dz = (pts[i][1] - pts[i - 1][1]) / l; return [pts[i - 1][0] + dx * l * t, pts[i - 1][1] + dz * l * t]; };
  const at = s => { const [x, z] = spot(s), a = spot(Math.max(0, s - 9)), b = spot(Math.min(len.at(-1), s + 9)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x, z, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; };
  const clear = (q, o, r) => { const x = q.x - q.tz * o, z = q.z + q.tx * o; return inside(x, z) && !trees.hit(x, z, r) ? { ...q, x, z } : null; };
  const start = at(8), gates = [], end = Math.min(len.at(-1) - 6, LONG); let side = 1, last = 8;
  for (let s = 8 + GAP; s <= end; s += GAP) {
    const q = at(s), drop = H(...spot(s - GAP)) - H(q.x, q.z), far = s + 40 < len.at(-1) ? q : at(len.at(-1)); if (drop < GAP * .06 && far === q) break;
    const g = clear(q, SIDE * side, 4.6) || clear(q, SIDE * side * .5, 4.6) || clear(q, -SIDE * side * .6, 4.6) || clear(q, 0, 4); if (!g) { if (s - last > GAP * 2.5) break; continue; } gates.push({ ...g, w: WIDE, red: gates.length % 2 === 0 }); side = -side; last = s;
  }
  while (gates.length && !clear(gates.at(-1), 0, 6.2)) gates.pop(); if (gates.length < 9) return null; Object.assign(gates.at(-1), { w: 12, end: true });
  return { start, gates, yaw: Math.atan2(-(gates[0].x - start.x), -(gates[0].z - start.z)) };
}
// Did going from (ax,az) to (bx,bz) cross this gate's line? How far from its middle?
export function crossed(g, ax, az, bx, bz) { const a = (ax - g.x) * g.tx + (az - g.z) * g.tz, b = (bx - g.x) * g.tx + (bz - g.z) * g.tz; if (b < 0 || Math.hypot(bx - g.x, bz - g.z) > 60) return null; const u = a < 0 ? a / (a - b) : 1, x = ax + (bx - ax) * u - g.x, z = az + (bz - az) * u - g.z; return { off: Math.abs(-x * g.tz + z * g.tx), u }; }

function sign(text, check) { const c = document.createElement('canvas'); c.width = 1024; c.height = 144; const d = c.getContext('2d'); d.fillStyle = check ? '#fff' : '#d6246e'; d.fillRect(0, 0, 1024, 144); if (check) { d.fillStyle = '#14181d'; for (let i = 0; i < 28; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 && (i < 7 || i > 20)) d.fillRect(i * 36.6, j * 36, 36.6, 36); } d.fillStyle = check ? '#14181d' : '#fff'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.font = '900 118px Overpass, sans-serif'; d.fillText(text, 512, 80); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function makeRace({ scene, cam, ski, terrain, trees, strays, rider, chime, onStart, onDone, onLost, flash }) {
  const $ = id => document.getElementById(id), S = ski.s, H = terrain.height, hud = $('race'), big = $('count'), group = new THREE.Group(), mat = litMaterial(0); scene.add(group); group.visible = false;
  let c = null, on = false, t = 0, wait = 0, i = 0, missed = 0, px = 0, pz = 0, path = [], splits = [], gapT = 0, rival = null, beat = 0, coast = 0;
  const flag = red => { const parts = [], col = red ? 0xd81e33 : 0x1c55c8; for (const s of [-1, 1]) for (const x of [WIDE / 2, WIDE / 2 + .95]) parts.push([new THREE.CylinderGeometry(.045, .045, 2.7, 6), col, T(s * x, .85, 0)]); for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(.95, .95, .05), col, T(s * (WIDE / 2 + .475), 1.6, 0)], [new THREE.BoxGeometry(.95, .16, .06), 0xffffff, T(s * (WIDE / 2 + .475), 1.6, 0)]); return merge(parts); }, RED = flag(true), BLUE = flag(false);
  const arch = (g, w, text, check) => { const a = new THREE.Group(), yaw = Math.atan2(-g.tx, -g.tz), y = H(g.x, g.z), parts = []; for (const s of [-1, 1]) { const x = s * w / 2, low = H(g.x + Math.cos(yaw) * x, g.z - Math.sin(yaw) * x) - y - .6; parts.push([new THREE.CylinderGeometry(.13, .16, 5.7 - low, 10), 0xd6246e, T(x, (5.7 + low) / 2, 0)]); } a.add(new THREE.Mesh(merge(parts), mat)); const m = new THREE.MeshBasicMaterial({ map: sign(text, check) }), f = new THREE.PlaneGeometry(w, w * .14); for (const r of [0, Math.PI]) { const q = new THREE.Mesh(f, m); q.position.set(0, 5, r ? -.03 : .03); q.rotation.y = r; a.add(q); } a.position.set(g.x, y, g.z); a.rotation.y = yaw; return a; };
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.5, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffc72c })); scene.add(arrow); arrow.visible = false;
  // the one to chase
  const yeti = new THREE.Group(); { const p = yetiParts(false), m = detailMaterial(); yeti.add(new THREE.Mesh(p.body, m)); yeti.arms = [-1, 1].map(s => { const a = new THREE.Mesh(p.arm, m); a.position.set(s * .7, 1.95, 0); yeti.add(a); return a; }); for (const s of [-1, 1]) yeti.add(new THREE.Mesh(new THREE.BoxGeometry(.24, .07, 3.6).translate(s * .38, .05, -.2), new THREE.MeshBasicMaterial({ color: 0xd6246e }))); }
  let fig = null; const ghost = new THREE.Group(), tag = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true })); ghost.visible = false; ghost.rotation.order = 'YXZ'; ghost.add(yeti, tag); scene.add(ghost);
  function dress() {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const d = cv.getContext('2d'); d.font = '900 44px Overpass, sans-serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.lineWidth = 9; d.strokeStyle = '#12365c'; d.fillStyle = '#fff'; d.strokeText(rival.name, 128, 35, 244); d.fillText(rival.name, 128, 35, 244); tag.material.map?.dispose(); tag.material.map = new THREE.CanvasTexture(cv); tag.material.map.colorSpace = THREE.SRGBColorSpace; tag.material.needsUpdate = true; tag.scale.set(3, .75, 1); tag.position.y = rival.look ? 2.6 : 3;
    yeti.visible = !rival.look; yeti.scale.setScalar(.72); if (rival.look) { if (!fig) { fig = makeFigure(); ghost.add(fig.body); } fig.dress(rival.look); fig.rest(); fig.upper.rotation.x = -.45; fig.solve(); } if (fig) fig.body.visible = !!rival.look;
  }
  function chase(dt) {
    const P = rival.path, k = t / TICK, a = Math.min(P.length - 1, Math.floor(k)), b = Math.min(P.length - 1, a + 1), u = Math.min(1, k - a); let x = (P[a][0] + (P[b][0] - P[a][0]) * u) / 10, z = (P[a][1] + (P[b][1] - P[a][1]) * u) / 10; const dx = P[b][0] - P[a][0], dz = P[b][1] - P[a][1];
    { const o = 1.4 + 1.4 * Math.max(0, 1 - t / 4); x += Math.cos(ghost.rotation.y) * o; z -= Math.sin(ghost.rotation.y) * o; }   // beside your line, not on it
    const far = Math.hypot(x - S.x, z - S.z), near = Math.hypot(x - cam.position.x, z - cam.position.z); ghost.visible = far < 260 && far > .9 && near > (rival.look ? 2.5 : 4.5); if (a === b) return void yeti.arms.forEach((m, j) => m.rotation.set(0, 0, (j ? 1 : -1) * (2.4 + Math.sin(performance.now() / 120) * .3)));
    const y = H(x, z), side = !t || Math.hypot(dx, dz) < 1; if (!side) { let turn = Math.atan2(-dx, -dz) - ghost.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); ghost.rotation.y += turn * Math.min(1, dt * 6); ghost.rotation.z = Math.max(-.35, Math.min(.35, turn * 1.2)); const l = Math.hypot(dx, dz); ghost.rotation.x = Math.atan((H(x + dx / l, z + dz / l) - H(x - dx / l, z - dz / l)) / 2); }
    ghost.position.set(x, y, z); const w = performance.now() / 260; yeti.arms.forEach((m, j) => m.rotation.set(.3 + Math.sin(w + j * 2) * .3, 0, (j ? 1 : -1) * (.9 + Math.sin(w * 1.3 + j) * .25)));
  }
  function build(course) {
    c = course; for (const m of [...group.children]) { group.remove(m); m.traverse(q => { if (q.geometry && q.geometry !== RED && q.geometry !== BLUE) q.geometry.dispose(); if (q.material?.map) { q.material.map.dispose(); q.material.dispose(); } }); }
    group.add(arch(c.start, 8, 'START')); for (const g of c.gates) { if (g.end) { group.add(arch(g, g.w, 'FINISH', true)); continue; } const m = new THREE.Mesh(g.red ? RED : BLUE, mat), yaw = Math.atan2(-g.tx, -g.tz), sx = Math.cos(yaw), sz = -Math.sin(yaw), r = WIDE / 2 + .5; m.position.set(g.x, H(g.x, g.z), g.z); m.rotation.order = 'YXZ'; m.rotation.set(0, yaw, Math.atan((H(g.x + sx * r, g.z + sz * r) - H(g.x - sx * r, g.z - sz * r)) / (2 * r))); group.add(m); }
    group.visible = true;
    // yetis on the course step back behind the gates to watch
    const L = [c.start, ...c.gates]; for (const y of strays) for (const g of L) { const dx = y.home[0] - g.x, dz = y.home[1] - g.z, al = dx * g.tx + dz * g.tz, of = -dx * g.tz + dz * g.tx; if (Math.abs(al) > 17 || Math.abs(of) > 22) continue; const s = Math.sign(of) || 1; for (const k of [s, -s]) { const x = g.x + g.tx * al - g.tz * k * 23, z = g.z + g.tz * al + g.tx * k * 23; if (ski.inside(x, z) && !trees.hit(x, z, 2)) { y.home = [x, z]; y.x = x; y.z = z; y.y = terrain.height(x, z); y.goal = null; break; } } break; }
  }
  function begin(course, who) {
    if (course !== c) build(course); rival = who; if (rival) dress(); on = S.racing = true; t = 0; wait = 3.9; beat = 4; i = 0; missed = 0; path = []; splits = []; gapT = 0; coast = 0; big.hidden = true; $('racegap').textContent = ''; document.body.classList.add('racing'); hud.hidden = false; arrow.visible = true;
    ski.leaveLift(); ski.place(c.start.x, c.start.z, c.yaw); S.hold = true; px = S.x; pz = S.z; ghost.rotation.set(0, c.yaw, 0); if (rival) chase(0); show(); onStart();
  }
  function stop() { on = S.racing = false; coast = 0; hud.hidden = big.hidden = true; ghost.visible = arrow.visible = false; document.body.classList.remove('racing'); }
  const clear = () => { stop(); group.visible = false; };
  const show = () => { $('racetime').textContent = clock(t + missed * MISS); $('racegates').textContent = `Gate ${Math.min(i + 1, c.gates.length)} of ${c.gates.length}`; };
  function mark() { const now = t + missed * MISS; splits.push(+now.toFixed(2)); if (!rival) return; const d = now - rival.s[splits.length - 1], e = $('racegap'); e.textContent = `${Math.abs(d).toFixed(1)} ${d <= 0 ? 'ahead of' : 'behind'} ${rival.name.replace('Your best', 'your best')}`; e.className = d <= 0 ? 'good' : 'bad'; gapT = 2.4; }
  function update(dt) {
    if (!on) { if (coast > 0) { t += dt; if (rival) chase(dt); if ((coast -= dt) <= 0) { ghost.visible = false; hud.hidden = true; document.body.classList.remove('racing'); onDone.show(); } } return; }
    if (wait > 0) { wait -= dt; const n = Math.ceil(wait); if (n < beat && n <= 3) { beat = n; big.hidden = false; big.textContent = n > 0 ? n : 'Go!'; big.style.animation = 'none'; void big.offsetWidth; big.style.animation = ''; chime.note(n > 0 ? 2 : 9, 0, .12); } if (wait <= 0) { S.hold = false; S.vx = -Math.sin(S.h) * 3.5; S.vz = -Math.cos(S.h) * 3.5; setTimeout(() => { if (beat === 0) big.hidden = true; }, 800); path.push([Math.round(S.x * 10), Math.round(S.z * 10)]); } aim(); return; }
    const g = c.gates[i]; if (S.mode === 'lift' || Math.hypot(S.x - g.x, S.z - g.z) > 130) { clear(); return onLost(); }
    for (let n = 0; n < 3 && i < c.gates.length; n++) { const q = c.gates[i], hit = crossed(q, px, pz, S.x, S.z); if (!hit) break; const good = hit.off < q.w / 2 + .4; if (!good) { missed++; flash(q.end ? `Outside the finish! ${MISS} seconds added` : `Missed a gate! ${MISS} seconds added`); } else chime.note(3 + i % 6); if (q.end) { t += dt * hit.u; i++; mark(); return finish(); } i++; mark(); }
    t += dt; px = S.x; pz = S.z; while (path.length * TICK <= t) path.push([Math.round(S.x * 10), Math.round(S.z * 10)]);
    if (rival) chase(dt); if (gapT > 0 && (gapT -= dt) <= 0) $('racegap').textContent = ''; show(); aim();
  }
  function aim() { if (rival && wait > 0) chase(0); const g = c.gates[Math.min(i, c.gates.length - 1)]; arrow.position.set(g.x, H(g.x, g.z) + (g.end ? 7.4 : 3.4) + Math.sin(performance.now() / 180) * .25, g.z); arrow.rotation.y = performance.now() / 500; }
  function finish() { on = S.racing = false; show(); $('racegates').textContent = 'Finished'; arrow.visible = false; coast = 2.2; path.push([Math.round(S.x * 10), Math.round(S.z * 10)]); onDone({ t: +(t + missed * MISS).toFixed(2), missed, s: splits, path }); }
  return { begin, stop, clear, update, build, get on() { return on; }, get locked() { return on && wait > 0; }, get busy() { return on || coast > 0; }, get course() { return c; }, get i() { return i; }, get t() { return t; }, ghost };
}
