// Base lodges and cabins, drawn from their real footprints. LOOKS holds what photos show for each one: roof, walls, windows, trim.
import * as THREE from 'three';

const SNOW = 0xeaf0f7, GLASS = 0x263442, CEDAR = 0x5e3e2d, DARK = 0x3b3f42, CONCRETE = 0x8b8e8c, GREEN = 0x1f5a49, MUSTARD = 0xa3813c, WHITE = 0xe9e7e0, BRICK = 0x633a30, TAN = 0x84704f, STONE = 0x77746d, CREAM = 0xb5a86f, UMBER = 0x4a352a;
// roof: gable, twin (gables side by side facing out), shed (one slope), wave, hip, rim (flat with sloped edges), flat. h: wall height, rise: roof height above it, face: compass direction of the front
export const LOOKS = {
  'Tye Creek Lodge': { h: 14, roof: 'flat', wall: CONCRETE, trim: DARK, win: 'ribbon', eave: 1, face: 200, balcony: 1, upper: 3 },
  'Granite Peaks Lodge': { h: 8, roof: 'hip', rise: 4, wall: 0x6a5138, trim: UMBER, base: STONE, win: 'ribbon', eave: 2.2, face: 200, balcony: 1 },
  'Pacific Crest Lodge': { h: 8.5, roof: 'gable', rise: 4.5, wall: 0x75604a, trim: 0x2f4038, base: STONE, eave: 1.8, face: 200, glass: true },
  'Snowcat Garage': { h: 6, roof: 'wave', rise: 2.5, wall: 0x6f7a72, trim: DARK, win: 'none', eave: .6 },
  'Stevens Pass Ski & Snowboard School': { h: 5.5, roof: 'gable', rise: 3, wall: 0x6a5138, trim: UMBER, eave: 1.4 },
  'Alpine Lodge': { h: 6, roof: 'twin', rise: 4.2, wall: CEDAR, trim: GREEN, glassWall: GREEN, eave: 1.8, face: 190, glass: true, ledge: 3.2 },
  'The Chalet': { h: 4.5, roof: 'gable', rise: 4, wall: 0x60452f, trim: 0x3c2717, base: STONE, eave: 1.8, face: 180, glass: true },
  'Olympic House': { h: 8, roof: 'twin', rise: 4, wall: MUSTARD, trim: WHITE, frame: WHITE, base: STONE, eave: 1.2, win: 'tall', face: 160, balcony: 1 },
  'Members Locker Room': { h: 3.5, roof: 'gable', rise: 10, across: true, wall: 0x6a4a35, trim: UMBER, eave: 1.6, face: 170, glass: true },
  'Ski school': { h: 10, roof: 'flat', wall: BRICK, trim: 0x2c2422, frame: WHITE, eave: .5, face: 170 },
  'Plumpjack': { h: 9, roof: 'rim', rise: 2.6, wall: 0x6d6a60, trim: DARK, eave: 1 },
  'Mountain Commons Lodge': { h: 7, roof: 'wave', rise: 4, wall: 0x7c5d41, trim: 0x2e3133, frame: 0x2e3133, eave: 2.4, face: 200, glass: 'all' },
  'Cascade Lodge': { h: 8.5, roof: 'gable', rise: 5, wall: 0x8f6c42, trim: 0x59402a, base: 0x6a5f54, frame: 0x59402a, eave: 1.8, face: 200, balcony: 1, tower: { at: [989, -290], size: 5, h: 17, wall: 0x6a4432 } },
  'Alpine Inn': { h: 9, roof: 'gable', rise: 5.5, wall: WHITE, trim: 0x3a2a20, frame: 0x3a2a20, eave: 1.8, balcony: 1, face: 90 },
  'Silver Fir Lodge': { h: 5, roof: 'shed', rise: 7, across: true, wall: 0x7a5238, trim: 0x5f3a22, base: 0x4b4a48, eave: 2.6, face: 200, glass: 'all' },
};
const VILLAGE = { h: 15, roof: 'rim', rise: 4, wall: TAN, trim: 0x46362c, frame: 0xe0d6bc, base: 0x6f6355, eave: 1.3, balcony: 1, face: 180, towers: 2 };
// unnamed buildings the photos show, by where they stand: [x, z, reach, look]
const PLACES = {
  olympic: [[1445, -940, 15, { h: 6, roof: 'hip', rise: 4, wall: STONE, trim: CEDAR, roofing: 0x3f8f80, eave: 2.4, face: 180, glass: true }], [1724, -822, 15, { h: 10, roof: 'flat', wall: CREAM, trim: 0x6d3a2c, frame: WHITE, balcony: 1, eave: .6, face: 180 }], [1565, -975, 125, VILLAGE]],
};
const WOODS = [0x5b4636, 0x6e5a48, 0x4d5358, 0x7a5a3c, 0x574a40, 0x5d6b62], TRIMS = [0x33261d, 0x2f4038, 0xd8d2c4, 0x2b2e31];

const area = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; };
const middle = P => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
// corners only, wound so that (dz, -dx) points out of the building
function tidy(P) {
  let Q = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .3; });
  Q = Q.filter((p, i) => { const a = Q[(i + Q.length - 1) % Q.length], b = Q[(i + 1) % Q.length], ux = p[0] - a[0], uz = p[1] - a[1], vx = b[0] - p[0], vz = b[1] - p[1]; return Math.abs(ux * vz - uz * vx) > .03 * Math.hypot(ux, uz) * Math.hypot(vx, vz); });
  if (Q.length < 3) Q = P; return area(Q) > 0 ? Q : [...Q].reverse();
}
// every wall moved out by d (in, if negative); null when the shape folds over itself
function offset(P, d) {
  const n = P.length, out = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(p[0] - a[0], p[1] - a[1]), m = Math.hypot(b[0] - p[0], b[1] - p[1]), ax = (p[1] - a[1]) / l, az = -(p[0] - a[0]) / l, bx = (b[1] - p[1]) / m, bz = -(b[0] - p[0]) / m, k = d / Math.max(.45, 1 + ax * bx + az * bz); return [p[0] + (ax + bx) * k, p[1] + (az + bz) * k]; });
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = out[i], e = out[(i + 1) % n]; if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) <= 0) return null; }
  return out;
}
const cut = (P, f) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) out.push(a); if (u * v < 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
// the tightest box around the footprint: middle, long direction, half length, half width
function box(P) {
  let best = null; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]), ux = (q[0] - P[i][0]) / l, uz = (q[1] - P[i][1]) / l, U = P.map(p => p[0] * ux + p[1] * uz), V = P.map(p => -p[0] * uz + p[1] * ux), a = Math.min(...U), b = Math.max(...U), c = Math.min(...V), d = Math.max(...V); if (!best || (b - a) * (d - c) < best.s) best = { s: (b - a) * (d - c), ux, uz, a, b, c, d }; }
  const { ux, uz, a, b, c, d } = best, m = (a + b) / 2, n = (c + d) / 2, o = { x: m * ux - n * uz, z: m * uz + n * ux, ux, uz, U: (b - a) / 2, V: (d - c) / 2 }; return o.U >= o.V ? o : { ...o, ux: -uz, uz: ux, U: o.V, V: o.U };
}
// a roof is a set of flat pieces: where each one applies, and its height above the walls
function roofOf(kind, rise, B, facing) {
  const u = p => (p[0] - B.x) * B.ux + (p[1] - B.z) * B.uz, v = p => -(p[0] - B.x) * B.uz + (p[1] - B.z) * B.ux;
  const along = (t, K) => K.slice(1).map(([b, y1], i) => { const [a, y0] = K[i], first = !i, last = i === K.length - 2; return { in: [p => first ? 1 : t(p) - a, p => last ? 1 : b - t(p)], y: p => y0 + (y1 - y0) * (t(p) - a) / (b - a) }; });
  if (kind === 'gable') return along(v, [[-B.V, 0], [0, rise], [B.V, 0]]);
  if (kind === 'twin') return along(u, [[-B.U, 0], [-B.U * .52, rise * .8], [-B.U * .02, .3], [B.U * .5, rise], [B.U, 0]]);
  if (kind === 'wave') return along(v, [-1, -.7, -.35, 0, .35, .7, 1].map(k => [k * B.V, rise * Math.cos(k * 1.35)]));
  if (kind === 'shed') { const s = facing[0] * -B.uz + facing[1] * B.ux < 0 ? -1 : 1; return [{ in: [], y: p => rise * (1 + s * v(p) / B.V) / 2 }]; }
  if (kind === 'hip') { const k = rise / B.V, F = [p => (B.V - v(p)) * k, p => (B.V + v(p)) * k, p => (B.U - u(p)) * k, p => (B.U + u(p)) * k]; return F.map((f, i) => ({ in: F.filter((_, j) => j !== i).map(g => p => g(p) - f(p)), y: f })); }
  return [{ in: [], y: () => 0 }];
}

function house(parts, P0, look, ground) {
  const by = new Map(), put = (c, ...v) => { let a = by.get(c); if (!a) by.set(c, a = []); for (const p of v) a.push(p[0], p[1], p[2]); }, quad = (c, a, b, d, e) => put(c, a, b, d, d, b, e);   // a, b: bottom and top at one end; d, e: at the other
  const P = tidy(P0), B0 = box(P), B = look.across ? { ...B0, ux: -B0.uz, uz: B0.ux, U: B0.V, V: B0.U } : B0, hs = P.map(p => ground(...p)), lo = Math.min(...hs) - 1, floor = hs.reduce((a, b) => a + b) / hs.length, top = Math.max(Math.min(...hs) + look.h * .8, floor + look.h), rise = look.rise || 0, trim = look.trim;
  const turn = (look.face ?? 180) * Math.PI / 180, facing = [Math.sin(turn), -Math.cos(turn)], R = roofOf(look.roof, rise, B, facing);
  const up = p => { let y = null; for (const r of R) if (r.in.every(f => f(p) >= -1e-6)) { y = r.y(p); break; } return top + (y ?? 0); };
  const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // where a straight wall passes from one roof piece to the next
  const breaks = (a, b) => { const T = [0, 1]; for (const r of R) for (const f of r.in) { const u = f(a), v = f(b); if (u * v < 0) T.push(u / (u - v)); } return [...new Set(T.map(t => Math.round(t * 1e5) / 1e5))].sort((x, y) => x - y); };
  const edges = Q => Q.map((a, i) => { const b = Q[(i + 1) % Q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return { a, b, l, n, front: n[0] * facing[0] + n[1] * facing[1] > .6, out: (t, d, y) => [a[0] + (b[0] - a[0]) * t + n[0] * d, y, a[1] + (b[1] - a[1]) * t + n[1] * d] }; });
  const stone = look.base ? floor + Math.min(3, look.h * .4) : lo;
  for (const e of edges(P)) {
    const T = breaks(e.a, e.b), tall = look.glass === 'all' ? e.l > 4 : look.glass && e.front && e.l > 5, H = T.map(t => up(mid(e.a, e.b, t)));
    for (let i = 0; i < T.length - 1; i++) { const s = T[i], t = T[i + 1]; const g = tall && look.glassWall ? floor + look.ledge : stone; quad(g > stone ? look.glassWall : look.wall, e.out(s, 0, g), e.out(s, 0, H[i]), e.out(t, 0, g), e.out(t, 0, H[i + 1])); if (g > stone) quad(look.wall, e.out(s, 0, stone), e.out(s, 0, g), e.out(t, 0, stone), e.out(t, 0, g)); if (look.base) quad(look.base, e.out(s, .12, lo), e.out(s, .12, stone), e.out(t, .12, lo), e.out(t, .12, stone)); }
    const pane = (t0, t1, y0, y1, y2 = y1) => { if (look.frame) { const g = .22 / e.l; quad(look.frame, e.out(t0 - g, .07, y0 - .22), e.out(t0 - g, .07, y1 + .22), e.out(t1 + g, .07, y0 - .22), e.out(t1 + g, .07, y2 + .22)); } quad(GLASS, e.out(t0, .14, y0), e.out(t0, .14, y1), e.out(t1, .14, y0), e.out(t1, .14, y2)); };
    if (tall) {   // a glass front that follows the roof line, with posts
      const y0 = look.ledge ? floor + look.ledge : Math.max(floor + 1, stone + .3), n = Math.max(2, Math.round(e.l / 2.6)), K = [...new Set([...Array(n + 1)].map((_, i) => .6 / e.l + i / n * (1 - 1.2 / e.l)).concat(T.slice(1, -1)))].sort((a, b) => a - b);
      for (let i = 0; i < K.length - 1; i++) { const w = .13 / e.l, s = K[i] + w, t = K[i + 1] - w, a = up(mid(e.a, e.b, s)) - .7, b = up(mid(e.a, e.b, t)) - .7; if (t > s && Math.min(a, b) > y0 + .5) { quad(GLASS, e.out(s, .1, y0), e.out(s, .1, a), e.out(t, .1, y0), e.out(t, .1, b)); if (Math.min(a, b) > y0 + 4) quad(trim, e.out(s, .16, y0 + 2.6), e.out(s, .16, y0 + 2.85), e.out(t, .16, y0 + 2.6), e.out(t, .16, y0 + 2.85)); } }
      if (look.ledge) { const y = floor + look.ledge - .5; quad(trim, e.out(0, 1.2, y), e.out(0, 1.2, y + .35), e.out(1, 1.2, y), e.out(1, 1.2, y + .35)); quad(SNOW, e.out(0, 1.2, y + .35), e.out(0, 0, y + .7), e.out(1, 1.2, y + .35), e.out(1, 0, y + .7)); quad(trim, e.out(0, 0, y), e.out(0, 1.2, y), e.out(1, 0, y), e.out(1, 1.2, y)); for (let i = 0, k = Math.floor(e.l / 4); i < k; i++) pane((i + .3) / k, (i + .7) / k, floor + .6, floor + 2.3); }
    } else if (look.win !== 'none' && e.l > 3) for (let f = 0, k = Math.max(1, Math.floor((top - floor) / 3.1)); f < k; f++) {
      const y = floor + .9 + f * (top - floor - .3) / k; if (look.win === 'ribbon') { const m = 1 / e.l; if (e.l > 5) pane(m, 1 - m, y, y + 1.5); continue; }
      const wide = look.win === 'tall' ? 4 : 1.5, high = look.win === 'tall' ? 2.1 : 1.5, n = Math.floor((e.l - .6) / (wide + 1.5)); for (let i = 0; i < n; i++) { const c = (i + .5) / n, w = wide / 2 / e.l; pane(c - w, c + w, y, y + high); if (look.win === 'tall' && look.frame) for (const k of [-.34, .34]) quad(look.frame, e.out(c + w * k - .05 / e.l, .18, y), e.out(c + w * k - .05 / e.l, .18, y + high), e.out(c + w * k + .05 / e.l, .18, y), e.out(c + w * k + .05 / e.l, .18, y + high)); }
    }
    if (look.balcony && e.front && e.l > 6) for (let f = 1, k = Math.floor((top - floor) / 3.1); f < k; f += 1) {
      const y = floor + .5 + f * (top - floor - .3) / k, d = 1.7; quad(trim, e.out(.02, d, y - .3), e.out(.02, d, y), e.out(.98, d, y - .3), e.out(.98, d, y)); quad(SNOW, e.out(.02, d, y), e.out(.02, 0, y), e.out(.98, d, y), e.out(.98, 0, y)); quad(trim, e.out(.02, 0, y - .3), e.out(.02, d, y - .3), e.out(.98, 0, y - .3), e.out(.98, d, y - .3));
      const rail = look.frame || trim; quad(rail, e.out(.02, d, y + .95), e.out(.02, d, y + 1.07), e.out(.98, d, y + .95), e.out(.98, d, y + 1.07)); for (let i = 0, n = Math.round(e.l / 1.1); i <= n; i++) { const t = .02 + .96 * i / n, w = .04 / e.l; quad(rail, e.out(t - w, d, y), e.out(t - w, d, y + 1), e.out(t + w, d, y), e.out(t + w, d, y + 1)); }
    }
  }
  // roof: soffit, trim board, then the snow lying on it
  const flat = (Q, c, y) => { if (Q.length < 3) return; for (const t of THREE.ShapeUtils.triangulateShape(Q.map(p => new THREE.Vector2(...p)), [])) put(c, ...t.map(i => [Q[i][0], y(Q[i]), Q[i][1]])); };
  const eave = offset(P, look.eave || .8) || P, deep = .4, snow = .45;
  const sheet = (c, k) => { for (const r of R) { let Q = eave; for (const f of r.in) Q = cut(Q, f); flat(Q, c, p => top + r.y(p) + k); } };
  const height = p => { let y = 0; for (const r of R) if (r.in.every(f => f(p) >= -1e-4)) { y = r.y(p); break; } return top + y; };
  const inner = look.roof === 'rim' && offset(eave, -(look.eave || .8) - 2.6);
  sheet(trim, 0);
  for (const e of edges(eave)) { const T = breaks(e.a, e.b), H = T.map(t => height(mid(e.a, e.b, t))); for (let i = 0; i < T.length - 1; i++) { const s = T[i], t = T[i + 1]; quad(trim, e.out(s, 0, H[i]), e.out(s, 0, H[i] + deep), e.out(t, 0, H[i + 1]), e.out(t, 0, H[i + 1] + deep)); if (!inner) quad(SNOW, e.out(s, 0, H[i] + deep), e.out(s, 0, H[i] + deep + snow), e.out(t, 0, H[i + 1] + deep), e.out(t, 0, H[i + 1] + deep + snow)); } }
  if (inner) { const n = eave.length, y = top + deep, z = y + rise; for (let i = 0; i < n; i++) { const a = eave[i], b = eave[(i + 1) % n], c = inner[i], d = inner[(i + 1) % n]; quad(look.roofing || 0x54443a, [a[0], y, a[1]], [c[0], z, c[1]], [b[0], y, b[1]], [d[0], z, d[1]]); } flat(inner, SNOW, () => z + .05); }
  else sheet(SNOW, deep + snow);
  for (const [c, pos] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); parts.push([g, c]); }
  const tower = (x, z, s, h, wall) => house(parts, [[x - s / 2, z - s / 2], [x + s / 2, z - s / 2], [x + s / 2, z + s / 2], [x - s / 2, z + s / 2]].map(([a, b]) => [x + (a - x) * B.ux - (b - z) * B.uz, z + (a - x) * B.uz + (b - z) * B.ux]), { h, roof: 'hip', rise: s * .4, wall, trim, frame: look.frame, eave: 1 }, () => floor);
  if (look.tower) tower(...look.tower.at, look.tower.size, look.tower.h, look.tower.wall);
  if (look.towers) { const c = middle(P); let D = P.map(p => [p[0] + (c[0] - p[0]) * .12, p[1] + (c[1] - p[1]) * .12]).sort((a, b) => (b[0] * facing[0] + b[1] * facing[1]) - (a[0] * facing[0] + a[1] * facing[1])); D = [D[0], D.find(p => Math.hypot(p[0] - D[0][0], p[1] - D[0][1]) > 25)].filter(Boolean).slice(0, look.towers); for (const p of D) tower(p[0], p[1], 6.5, look.h + 6.5, look.wall); }
  return top - floor + rise;
}

export function buildHouses(map, terrain, id) {
  const parts = [];
  map.buildings.forEach((b, k) => {
    if (map.houses?.some(h => h.name === b.name)) return;   // drawn as a landmark, in fun.js
    const c = middle(b.pts), A = Math.abs(area(b.pts)), spot = !LOOKS[b.name] && A > 250 && (PLACES[id] || []).find(([x, z, r]) => Math.hypot(c[0] - x, c[1] - z) < r), V = box(tidy(b.pts)).V, n = b.pts.length;
    const plain = { h: Math.max(2.4, b.h * .8), roof: A > 900 || n > 14 ? 'rim' : 'gable', rise: A > 900 || n > 14 ? 1.6 : Math.min(5.5, V * [.55, .75, .95][k % 3]), wall: WOODS[k % WOODS.length], trim: TRIMS[k % TRIMS.length], eave: Math.min(1.2, V * .25), win: b.h < 6 ? 'none' : undefined };
    b.h = Math.max(b.h, house(parts, b.pts, LOOKS[b.name] || spot?.[3] || plain, terrain.height));
  });
  return parts;
}
