// Skiing: physics, crashes, lifts and the boundary. No drawing here, so it can be tested on its own.
// Heading 0 faces north (-z) and grows to the left, the same as the camera.
import { makeTurns } from './turns.js';
import { makeBag } from './lines.js';
const G = 9.81, STEP = 1 / 120;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const FULL = Math.PI * 2, FLIP = 9.5;   // the fastest flip, radians a second
export function makeSkier({ map, terrain, trees, lifts, home }) {
  const H = terrain.height, M = terrain.base, B = map.boundary, chairs = lifts.filter(l => l.seat), towers = chairs.flatMap(l => l.clearances);
  const inside = (x, z, P = B) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const edgePoint = (x, z, B = map.boundary) => { let best = [1e9]; for (let i = 0, j = B.length - 1; i < B.length; j = i++) { const [ax, az] = B[j], dx = B[i][0] - ax, dz = B[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d < best[0]) best = [d, px, pz, dx, dz]; } return best; };
  const walls = map.buildings.map(b => { const xs = b.pts.map(p => p[0]), zs = b.pts.map(p => p[1]); return { p: b.pts, a: Math.min(...xs) - .6, b: Math.max(...xs) + .6, c: Math.min(...zs) - .6, d: Math.max(...zs) + .6 }; });
  const slope = (x, z, r = 2.2) => [(M(x + r, z) - M(x - r, z)) / (2 * r), (M(x, z + r) - M(x, z - r)) / (2 * r)];
  const steep = (x, z) => Math.hypot(...slope(x, z, 3));

  const s = { mode: 'ski', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, h: 0, turn: 0, brake: 0, tuck: 0, air: 0, slip: 0, crashT: 0, spin: 0, safe: 0, ride: null, msg: null, speed: 0, drop: 0, top: 0, crashes: 0, home: null, arrivals: 0, g: [0, 0], sprinkles: 0, bestTurn: 0, award: null, tosses: 0, toss: null, snack: null, jump: null, landed: null, square: 0, rock: 0, wear: 0, broke: 0, shattered: false, flip: 0, grab: 0, sky: 0 };
  const turns = makeTurns(s, slope, (x, z) => trees.hit(x, z, 3.5), terrain.bumps);
  const line = makeBag(), say = (text, kind = 'note') => s.msg = { text, kind, id: (s.msg?.id || 0) + 1 };

  function place(x, z, h, v = 0) { turns.reset(); Object.assign(s, { mode: 'ski', x, z, y: H(x, z), h, vx: -Math.sin(h) * v, vz: -Math.cos(h) * v, vy: 0, turn: 0, air: 0, slip: 0, crashT: 0, spin: 0, flip: 0, grab: 0, jump: null, safe: 1.5, ride: null, grounded: true, bumps: 0, hold: false, glide: 0 }); s.g = slope(x, z); }
  // From a lift top, face whichever way drops most without a cliff, a rope or a tree in the way.
  function bestWay(x, z) {
    let best = [-1e9, 0]; for (let i = 0; i < 24; i++) { const h = i * Math.PI / 12, dx = -Math.sin(h), dz = -Math.cos(h); let sc = 0, y = H(x, z);
      for (let d = 6; d <= 90; d += 6) { const px = x + dx * d, pz = z + dz * d, n = H(px, pz), a = (y - n) / 6; if (!inside(px, pz)) { sc -= 60; break; } sc += (y - n) - (a > .85 ? (a - .85) * 60 : 0) - (trees.hit(px, pz, d < 40 ? 2.5 : 1.5) ? 14 : 0) * (1 - d / 120); y = n; } if (sc > best[0]) best = [sc, h]; } return best[1]; }
  function clearSpot(x, z, bx = 0, bz = 0) {   // bx, bz: where the camera will be from there, which needs to be clear of walls too
    const wall = (px, pz) => walls.some(w => px > w.a && px < w.b && pz > w.c && pz < w.d);
    for (let r = 0; r < 60; r += 3) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (inside(px, pz) && steep(px, pz) < .75 && !trees.hit(px, pz, 1.5) && !wall(px, pz) && !wall(px + bx, pz + bz) && !wall(px + bx / 2, pz + bz / 2)) return [px, pz]; } return [x, z]; }
  function startAt(l) { const out = l.fast ? 9.5 : 5.5, [x, z] = clearSpot(l.top.x + l.dir.x * out, l.top.z + l.dir.z * out, -l.dir.x * 7, -l.dir.z * 7); s.home = l; place(x, z, Math.atan2(-l.dir.x, -l.dir.z), 2.4); s.glide = 2.4; }   // off the chair on the far side, gliding down the ramp the way it was going
  function startBase() { const l = chairs.find(c => c.name === home) || chairs[0], [x, z] = clearSpot(l.base.x - l.dir0.x * 14, l.base.z - l.dir0.z * 14); s.home = null; place(x, z, Math.atan2(-l.dir0.x, -l.dir0.z)); }
  const nearLift = () => { let b = null, d = 26; for (const l of chairs) for (const [p, from] of l.both ? [[l.base, 'base'], [l.stop.top, 'mid'], [l.end.top, 'end']] : [[l.base, 'base']]) { const q = Math.hypot(p.x - s.x, p.z - s.z); if (q < d) { d = q; b = l; l.from = from; } } return b; };
  const mod = (a, b) => (a % b + b) % b;
  function board(l, from = l.both ? l.from || 'base' : 'base') {   // the chair just leaving the station
    if (l.kind === 'tram') l.phase = 0; const back = from === 'end', at = back ? l.total - mod(l.phase - l.total - l.turn, l.spacing) : from === 'mid' ? l.stop.at + mod(l.phase - l.stop.at, l.spacing) : l.phase % l.spacing, d = l.dirAt(at), k = back ? -1 : 1;
    l.boost = Math.max(1, l.total / (l.both ? 34 : 24) / l.speed); s.mode = 'lift'; s.ride = { l, s: at, back, fast: l.boost }; s.vx = s.vy = s.vz = 0; s.h = Math.atan2(-d.x * k, -d.z * k); s.crashT = 0; }
  const midStop = () => { const r = s.ride, m = r?.l.stop; return m && (r.back ? r.s < m.at + (r.l.total - m.at) * .55 && r.s > m.at + 2 : r.s > m.at * .45 && r.s < m.at - 2) ? m : null; };   // close enough to choose the mid station
  function unload() { const { l, back } = s.ride, m = midStop(); l.boost = 1; if (!m && !back && l.to) { s.ride = null; s.mode = 'ski'; s.gone = l; return; } startAt(m || (back ? l.foot : l)); s.arrivals++; }   // gone: this lift ends on another mountain
  function leaveLift() { if (s.ride) s.ride.l.boost = 1; s.ride = null; if (s.mode === 'lift') s.mode = 'ski'; }
  function crash(kind) { if (s.mode === 'crash') return; if (s.snack === 'star') { s.safe = Math.max(s.safe, .8); return say(line('star')); } s.mode = 'crash'; s.crashT = 0; s.crashes++; say(line(kind), 'crash'); }

  // how long until the snow comes up to meet you
  function airtime() { for (let t = .05; t < 6; t += .05) if (s.y + s.vy * t - G * t * t / 2 <= H(s.x + s.vx * t, s.z + s.vz * t)) return t; return 6; }
  // tricks: a fresh press in the air. One flip always has time to come round, or it does not start. A second one is up to you
  function trick(J, dt, i) {
    s.sky -= dt; if (J.toss) return; const way = i.back ? 1 : i.front ? -1 : 0, left = J.goal * FULL - Math.abs(J.flip);
    if (way && (J.goal ? way === J.way && (left + FULL - 1) / FLIP < s.sky + .04 : s.sky > .58)) { J.way = way; J.goal++; J.rate = clamp((left + FULL) / (s.sky * .88), 6, FLIP); }
    if (J.goal) J.flip += J.way * Math.min(J.goal * FULL - Math.abs(J.flip), J.rate * dt); s.flip = J.flip;
    if (i.reach) J.hand = true; if (!i.grab) J.hand = false; if (J.hand) J.grab += dt;
  }
  function sub(dt, i) {
    const [gx, gz] = s.g = slope(s.x, s.z); const k = 1 + gx * gx + gz * gz; s.safe = Math.max(0, s.safe - dt);
    if (s.mode === 'crash') {
      s.crashT += dt; const v = Math.hypot(s.vx, s.vz), st = Math.hypot(gx, gz);
      if (s.grounded) { s.vx -= G * gx / k * dt * (st > 1 ? 1 : .35); s.vz -= G * gz / k * dt * (st > 1 ? 1 : .35); const f = Math.max(0, 1 - dt * (st > 1 ? .5 : 1.5) - (st > 1 ? 0 : 1.5 * dt / Math.max(v, .1))); s.vx *= f; s.vz *= f; }
      s.spin += dt * Math.min(9, 1.5 + v * .8) * (v > .6 ? 1 : 0);
      if (s.crashT > 1.5 && (v < 2.5 && st < 1 || s.crashT > 7)) { const [x, z] = clearSpot(s.x, s.z), d = s.drop; place(x, z, bestWay(x, z)); s.drop = d; s.safe = 2; return; }
    } else {
      // turning: quick at low speed, calmer when fast
      const v = Math.hypot(s.vx, s.vz), rate = (s.grounded ? 2.5 - .9 * clamp(v / 22, 0, 1) : s.air > .3 && s.jump && !s.jump.toss ? 4.6 : 1.3); s.turn += (i.steer - s.turn) * Math.min(1, dt * 9); s.h += s.turn * rate * dt;
      // in the air: steer to spin, let go and the skis swing back to where you are flying. A crooked landing after a spin is straightened out for you
      const off = v > 3 ? wrap(Math.atan2(-s.vx, -s.vz) - s.h) : 0, J = s.jump; if (!s.grounded && J) { J.spin += s.turn * rate * dt; J.tuck += (i.go ? 1 : 0) * dt; J.high = Math.max(J.high || 0, s.y - H(s.x, s.z)); if (!i.steer && Math.abs(J.spin) > .6) { const q = (off - Math.PI * Math.round(off / Math.PI)) * Math.min(1, dt * 5); s.h += q; J.spin += q; } trick(J, dt, i); } else s.flip *= Math.exp(-dt * 12);   // let go and you line up with the nearest half turn
      s.grab += ((J?.hand ? 1 : 0) - s.grab) * Math.min(1, dt * 12);
      if (s.square > 0) { s.square -= dt; if (s.grounded) s.h += off * Math.min(1, dt * 12); }
      s.brake += ((i.brake ? 1 : 0) - s.brake) * Math.min(1, dt * 8); s.tuck += ((i.go && v > 6 ? 1 : 0) - s.tuck) * Math.min(1, dt * 6);
      // rolling off the ramp: coast to a stop unless you push or brake
      if (s.glide) { if (i.go || i.hop || i.brake) s.glide = 0; else { s.glide -= (s.vx * -Math.sin(s.h) + s.vz * -Math.cos(s.h) < s.glide * .7 ? 7 : .55) * dt;   // turning across the ramp scrubs to a stop
        if (s.glide < .15) { s.glide = 0; s.hold = true; } } const q = s.glide / (Math.hypot(s.vx, s.vz) || 1); s.vx *= q; s.vz *= q; if (i.go || i.hop) { s.vx = -Math.sin(s.h) * 2.4; s.vz = -Math.cos(s.h) * 2.4; } }
      // standing at the top: turn on the spot until you push off or point downhill
      if (s.hold) { if (i.go || i.hop || gx * -Math.sin(s.h) + gz * -Math.cos(s.h) < -.04 && Math.abs(s.turn) > .05) s.hold = false; else { s.vx = s.vz = s.vy = 0; s.y = H(s.x, s.z); return; } }
      if (s.grounded && !s.glide) {
        const fx = -Math.sin(s.h), fz = -Math.cos(s.h);
        s.vx -= G * gx / k * dt; s.vz -= G * gz / k * dt;
        let f = s.vx * fx + s.vz * fz, lx = s.vx - f * fx, lz = s.vz - f * fz; const l = Math.hypot(lx, lz), keep = s.square > 0 ? 1 : Math.exp(-dt * 4.2), lost = l * (1 - keep);
        s.slip = l; lx *= keep; lz *= keep; f += Math.sign(f || 1) * lost * .45;              // a carved turn keeps some of its speed
        if (i.go) { const up = Math.max(0, G * (gx * fx + gz * fz) / k); const warm = s.snack === 'push'; if (f < (warm ? 9 : 5)) f += ((warm ? 5.5 : 3.2) + Math.min(up, 3.4)) * dt; }   // skate on flats and up small rises
        if (f < 0 && !(s.square > 0) && gx * fx + gz * fz > 0) f = f > -1.2 ? 0 : f * Math.exp(-dt * 6);   // pointing uphill, the edges hold: no rolling backwards
        s.vx = f * fx + lx; s.vz = f * fz + lz; const n = Math.hypot(s.vx, s.vz), drag = .3 + n * n * (.0185 - .0115 * s.tuck) * (1 + .4 * s.wear + (s.wear >= 1 ? .3 : 0)) + s.brake * (8.5 + n * .1) + s.bumps * n * .07; const q = Math.max(0, 1 - drag * dt / Math.max(n, .001)); s.vx *= q; s.vz *= q;
        if (i.hop) { s.vy = Math.max(s.vy, 0) + (s.snack === 'hop' ? 7.6 : 4.6); s.grounded = false; s.y += .06; s.air = .06; }
      }
    }
    if (!s.grounded && !s.jump && s.mode === 'ski') { s.jump = { x: s.x, z: s.z, y: s.y, spin: 0, tuck: 0, high: 0, flip: 0, goal: 0, way: 0, grab: 0 }; s.sky = airtime(); }
    s.x += s.vx * dt; s.z += s.vz * dt; s.vy -= G * dt; s.y += s.vy * dt;
    const g = H(s.x, s.z), [ax, az] = slope(s.x, s.z, 1.6), flat = ax * s.vx + az * s.vz, along = (H(s.x + s.vx * .03, s.z + s.vz * .03) - H(s.x - s.vx * .03, s.z - s.vz * .03)) / .06, sv = flat + (along - flat) * .3;   // legs soak up most of each bump
    s.bumps = terrain.bumps(s.x, s.z);
    if (s.y <= g) {
      const hitV = (sv - s.vy) / Math.sqrt(1 + ax * ax + az * az);
      const j = s.jump, air = s.air, on = s.mode === 'ski'; if (on && air > .35 && hitV > 11.5 && !s.safe) crash('fall');
      if (j?.goal) { const left = j.goal * FULL - Math.abs(j.flip); if (on && s.mode === 'ski' && left > 1) crash('flip'); s.flip = -j.way * left; }
      if (on && j && !j.toss) { const m = Math.abs(wrap(Math.atan2(-s.vx, -s.vz) - s.h)), mis = Math.abs(j.spin) > 2.2 ? Math.min(m, Math.PI - m) : m;   // landing backwards is a clean 180
        if (air > 1.1 || air > .6 && (Math.abs(j.spin) > 2.5 || j.goal || j.grab > .3)) s.landed = { x: j.x, z: j.z, air, dist: Math.hypot(s.x - j.x, s.z - j.z), high: j.high, drop: j.y - g, spin: j.spin, tuck: Math.min(1, j.tuck / air), flip: j.way * j.goal, grab: j.grab, hit: Math.max(0, hitV), mis, fell: s.mode === 'crash', id: (s.landed?.id || 0) + 1 }; if (Math.abs(j.spin) > .6 && m > .3) s.square = .4; } s.jump = null;
      s.y = g; s.vy = sv; s.air = 0; s.grounded = true;
    } else if (s.grounded && s.y - g < .35 + s.bumps * .3) { s.y += (g - s.y) * Math.min(1, dt * 14); s.air = 0; s.jump = null; }   // legs absorb small bumps
    else { s.grounded = false; s.air += dt; }

    if (!inside(s.x, s.z)) {
      const [, ex, ez, dx, dz] = edgePoint(s.x, s.z), l = Math.hypot(dx, dz) || 1; let nx = -dz / l, nz = dx / l; if (!inside(ex + nx * 2, ez + nz * 2)) { nx = -nx; nz = -nz; }
      s.x = ex + nx * 1.5; s.z = ez + nz * 1.5; s.y = Math.max(s.y, H(s.x, s.z)); s.vx = nx * 3; s.vz = nz * 3; if (s.mode === 'ski') { s.h = Math.atan2(-nx, -nz); if (s.safe) s.safe = Math.max(s.safe, 1); else {   // over the rope: a yeti throws you back in
        s.vx = nx * 5.5; s.vz = nz * 5.5; s.vy = 5; s.y += .4; s.grounded = false; s.safe = 3; s.tosses++; s.toss = [ex, ez, nx, nz]; s.jump = { toss: true }; s.flip = 0; say(line('toss')); } }
    }
    if (s.y - H(s.x, s.z) < 9) {
      let t = trees.hit(s.x, s.z, .28); for (const p of towers) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < .95) t = { x: p.x, z: p.z, d, R: .95 }; }
      if (t) { const d = t.d || .01, nx = (s.x - t.x) / d, nz = (s.z - t.z) / d, into = -(s.vx * nx + s.vz * nz); s.x = t.x + nx * t.R; s.z = t.z + nz * t.R; if (into > 0) { const e = into > 5 ? 1.35 : 1; s.vx += nx * into * e; s.vz += nz * into * e; if (into > 5 && !s.safe) { s.vx *= .35; s.vz *= .35; crash(t.rock ? 'tower' : 'tree'); } } }
      for (const w of walls) if (s.x > w.a && s.x < w.b && s.z > w.c && s.z < w.d && inside(s.x, s.z, w.p)) {   // step back out through the nearest wall
        const [, ex, ez, dx, dz] = edgePoint(s.x, s.z, w.p), l = Math.hypot(dx, dz) || 1; let nx = -dz / l, nz = dx / l; if (inside(ex + nx * .3, ez + nz * .3, w.p)) { nx = -nx; nz = -nz; }
        s.x = ex + nx * .35; s.z = ez + nz * .35; const into = -(s.vx * nx + s.vz * nz); if (into > 0) { s.vx += nx * into * 1.2; s.vz += nz * into * 1.2; if (into > 5 && !s.safe) crash('wall'); } break; }
    }
  }
  // Bare rock: sparks, scratches, and after about 150 m of it the skis fall apart. wear 1 means broken: you ski on slow loaners until a lodge fixes that.
  let scolded = 0;
  function scrape(dt) {
    scolded -= dt; if (s.mode !== 'crash') s.shattered = false; const v = Math.hypot(s.vx, s.vz), k = s.mode === 'ski' && s.grounded && v > 1.5 ? terrain.rock(s.x, s.z) : 0; s.rock = k > .45 ? k : 0; if (!s.rock || s.wear >= 1) return;
    if (scolded <= 0) say(line('rock')); scolded = 6; if (s.snack === 'star') return; s.wear = Math.min(1, s.wear + v * dt * s.rock / 150); if (s.wear < 1) return; s.broke++; s.shattered = true; s.mode = 'crash'; s.crashT = 0; s.crashes++; say(line('broke'), 'crash');
  }
  let acc = 0; const held = { go: 0, brake: 0, grab: 0 }, tap = { hop: false, back: false, front: false, reach: false }, NONE = { hop: false, back: false, front: false, reach: false };
  function step(dt, input) {
    if (input.hop) tap.hop = true; if (input.brake && !held.brake) tap.back = true; if (input.go && !held.go) tap.front = true; if (input.grab && !held.grab) tap.reach = true; held.go = input.go; held.brake = input.brake; held.grab = input.grab;   // a press counts even when it lands between two steps
    if (s.mode === 'lift') { const r = s.ride, k = r.back ? -1 : 1; s.sight = null; if (r.l.sights) { let slow = 1; for (const q of r.l.sights) { const a = Math.abs(r.s - q.s); if (a < q.near) s.sight = q; slow = Math.min(slow, Math.max(q.slow || .35, (a - q.near) / 120)); } r.l.boost = r.fast * Math.min(1, slow); }   // no hurry past the best views
      r.s += k * dt * r.l.speed * r.l.boost; const d = r.l.dirAt(r.s); s.h = Math.atan2(-d.x * k, -d.z * k); if (r.back ? r.s <= 3 : r.s >= r.l.total - 3) unload(); return; }
    s.pushing = input.go; acc += dt; const y0 = s.y; let i = { ...input, ...tap }; while (acc >= STEP) { sub(STEP, i); acc -= STEP; if (i.hop || i.back || i.front || i.reach) i = { ...i, ...NONE }; Object.assign(tap, NONE); if (s.mode === 'lift') return; }
    turns.update(dt); scrape(dt); s.speed = Math.hypot(s.vx, s.vz, s.grounded ? s.g[0] * s.vx + s.g[1] * s.vz : s.vy); if (s.mode === 'ski') { s.top = Math.max(s.top, s.speed); s.drop += Math.max(0, y0 - s.y); }
  }
  const segs = map.runs.filter(r => r.name && r.diff);
  function runAt(prev) {   // the run line you are closest to, with a little stickiness so names do not flicker
    let best = null, bd = 32; for (const r of segs) { let d = 1e9; if (r.area) { if (inside(s.x, s.z, r.pts)) d = 18; } else for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az, t = clamp(((s.x - ax) * dx + (s.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(s.x - ax - dx * t, s.z - az - dz * t)); } if (prev && r.name === prev.name) d -= 7; if (d < bd) { bd = d; best = r; } }
    if (!best) for (const p of map.spots || []) { const d = Math.hypot(s.x - p.p[0], s.z - p.p[1]) - (prev?.name === p.name ? 10 : 0); if (d < 85 && (!best || d < bd)) { bd = d; best = p; } } return best; }
  startBase();
  return { s, step, place, startAt, startBase, nearLift, midStop, board, unload, leaveLift, runAt, chairs, inside, crash, bestWay };
}
