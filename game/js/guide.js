// Finds the way: joins the real runs into a network, so any spot knows how to ski to each lift.
const HARD = { novice: 1, easy: 1, intermediate: 1.1, advanced: 2.2, expert: 6, extreme: 8 };   // take the easier way home when there is one

export const liftName = l => l.landmark ? l.name : l.kind === 'gondola' || l.kind === 'tram' ? l.name.replace('Mt. Rainier ', '') : `${l.name.replace(' Express', '')} lift`;   // what a sign calls it

export function makeGuide({ map, terrain, chairs, inside, bases, landmarks = [] }) {
  const H = terrain.base, N = [], grid = new Map(), CELL = 30, key = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
  for (const r of [...map.runs, ...(map.links || []).map(l => ({ name: '', ...l }))]) { if (r.area || r.pts.filter(p => inside(...p)).length < r.pts.length * .8) continue; let prev = null;
    for (let i = 0; i < r.pts.length; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1] || r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 10));
      for (let k = 0; k < (i === r.pts.length - 1 ? 1 : n); k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, a = { id: N.length, x, z, y: H(x, z), r, first: !prev, into: [] }; N.push(a); (grid.get(key(x, z)) || grid.set(key(x, z), []).get(key(x, z))).push(a); if (prev) prev.after = a; prev = a; } } }
  const near = (x, z, d, f) => { const c = Math.ceil(d / CELL), gx = Math.floor(x / CELL), gz = Math.floor(z / CELL); for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const n of grid.get((gx + i) + ',' + (gz + j)) || []) { const q = Math.hypot(n.x - x, n.z - z); if (q <= d) f(n, q); } };
  const link = (a, b, d, w) => { const up = Math.max(0, b.y - a.y); if (up > 2 + d * .25) return; b.into.push([a, d * w + up * 12, Math.max(0, up - d * .08)]); };   // a to b, climbing is slow
  const cross = (a, b, c, d) => { const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return s(a, b, c) !== s(a, b, d) && s(c, d, a) !== s(c, d, b); };
  const blocked = (a, b) => map.buildings.some(w => { const cx = w.pts[0][0], cz = w.pts[0][1]; if (Math.hypot(cx - (a.x + b.x) / 2, cz - (a.z + b.z) / 2) > 400) return false; return w.pts.some((p, i) => [0, 3, -3].some(o => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ox = -(b.z - a.z) / l * o, oz = (b.x - a.x) / l * o; return cross([a.x + ox, a.z + oz], [b.x + ox, b.z + oz], p, w.pts[(i + 1) % w.pts.length]); })); });   // room for a skier either side
  const roped = (a, b) => { if (!inside(a.x, a.z) || !inside(b.x, b.z)) return false; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5); for (let i = 1; i < n; i++) if (!inside(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return true; return false; };   // the boundary cuts between them
  const barred = (a, b) => blocked(a, b) || roped(a, b);
  const by = new Set(); for (const w of map.buildings) for (const [x, z] of w.pts) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) by.add(key(x + i * CELL, z + j * CELL));   // cells with a building nearby
  const edge = new Set(), B = map.boundary; B.forEach(([x, z], i) => { const [a, b] = B[(i + 1) % B.length], n = Math.ceil(Math.hypot(a - x, b - z) / 15) || 1; for (let k = 0; k < n; k++) for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) edge.add(key(x + (a - x) * k / n + u * CELL, z + (b - z) * k / n + v * CELL)); });   // cells near the rope
  for (const a of N) { const w = HARD[a.r.diff] || 1.3; if (a.after) { const d = Math.hypot(a.after.x - a.x, a.after.z - a.z); link(a, a.after, d, w); if (!a.r.oneway) link(a.after, a, d, w * 1.2); } near(a.x, a.z, a.after ? 24 : 72, (b, d) => { if (b.r !== a.r && !(d > 4 && by.has(key(a.x, a.z)) && blocked(a, b)) && !(d > 12 && roped(a, b))) link(a, b, d + 2, 1.6); }); }
  // neighbouring lifts on the flat: you can skate from one to the next
  const flat = { name: '', diff: 'easy' }, stops = chairs.map(l => { const a = { id: N.length, x: l.base.x, z: l.base.z, y: H(l.base.x, l.base.z), r: flat, into: [] }; N.push(a); near(a.x, a.z, 60, (b, d) => { if (barred(a, b)) return; link(a, b, d + 2, 1.6); link(b, a, d + 2, 1.6); }); (grid.get(key(a.x, a.z)) || grid.set(key(a.x, a.z), []).get(key(a.x, a.z))).push(a); return a; });
  const add = (x, z) => { const n = { id: N.length, x, z, y: H(x, z), r: flat, into: [] }; N.push(n); (grid.get(key(x, z)) || grid.set(key(x, z), []).get(key(x, z))).push(n); return n; };
  const walk = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 12)); let p = a; for (let i = 1; i <= n; i++) { const q = i === n ? b : add(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); link(p, q, Math.hypot(q.x - p.x, q.z - p.z), 1.6); p = q; } };   // a step every 12 m
  for (const a of stops) for (const b of stops) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (a === b || d > 260 || b.y - a.y > 9) continue; if (!barred(a, b)) { walk(a, b); continue; }
    let via = null; for (const t of [.25, .5, .75]) for (const o of [-75, -60, -45, -30, -18, 18, 30, 45, 60, 75]) { const x = a.x + (b.x - a.x) * t - (b.z - a.z) / d * o, z = a.z + (b.z - a.z) * t + (b.x - a.x) / d * o, m = { x, z, y: H(x, z) }, len = Math.hypot(x - a.x, z - a.z) + Math.hypot(b.x - x, b.z - z) + Math.max(0, m.y - a.y) * 12; if ((!via || len < via.len) && inside(x, z) && !barred(a, m) && !barred(m, b)) via = Object.assign(m, { len }); }
    if (via) { const m = add(via.x, via.z); walk(a, m); walk(m, b); } }
  // cost and next step from every point to each lift base
  const solve = l => { const cost = new Float64Array(N.length).fill(Infinity), next = new Array(N.length).fill(null), climb = new Float64Array(N.length), heap = [], top = H(l.base.x, l.base.z);
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    near(l.base.x, l.base.z, l.reach || 110, (n, d) => { const up = Math.max(0, top - n.y); if (up < 2 + d * (l.loose || .12) && (d < 24 || !barred(n, l.base))) { climb[n.id] = up; cost[n.id] = d * 1.6 + up * 12; push([cost[n.id], n]); } });
    while (heap.length) { const [c, n] = pop(); if (c > cost[n.id]) continue; for (const [a, w, up] of n.into) if (c + w < cost[a.id] && climb[n.id] + up < 25) { climb[a.id] = climb[n.id] + up; cost[a.id] = c + w; next[a.id] = n; push([c + w, a]); } }
    return { cost, next }; }, ways = new Map([...chairs, ...landmarks].map(l => [l, solve(l)]));   // runs are worked out when asked for

  // the best way to a lift from here: the point to aim for, how far it is, and the named run it uses
  function route(l, x, z, y, reach = 110, look = 40, pts = null) {
    if (!ways.has(l)) ways.set(l, solve(l));
    const { cost, next } = ways.get(l), straight = Math.hypot(l.base.x - x, l.base.z - z); let best = null, bc = Infinity; const walls = by.has(key(x, z)) || edge.has(key(x, z)), opts = [];
    const scan = (n, d) => { const up = n.y - y; if (up > 2 + d * .2) return; const c = cost[n.id] + d * 1.6 + Math.max(0, up) * 12; if (walls) { if (c < Infinity) opts.push([c, n]); } else if (c < bc) { bc = c; best = n; } }; near(x, z, reach, scan); if (!best && !opts.length) near(x, z, reach + 90, scan);   // nothing close: look a little further
    if (walls && opts.length) { opts.sort((a, b) => a[0] - b[0]); [bc, best] = opts.find(o => !barred({ x, z }, o[1])) || opts[0]; }   // by a building: head for somewhere you can get to
    if (straight < 60 && (straight < 24 || !blocked({ x, z }, l.base))) { pts?.push([x, z], [l.base.x, l.base.z]); return { cost: straight, far: straight, x: l.base.x, z: l.base.z, run: null }; } if (!best) return null;
    let far = Math.hypot(best.x - x, best.z - z), n = best, aim = far >= look ? best : null, seen = best; const runs = new Map(), at = [x, z]; pts?.push(at, [best.x, best.z]);
    for (let q = next[n.id]; q; q = next[q.id]) { const d = Math.hypot(q.x - n.x, q.z - n.z); far += d; pts?.push([q.x, q.z]); if (q.r.name) runs.set(q.r, (runs.get(q.r) || 0) + d); if (!aim) { if (walls && barred({ x, z }, q)) aim = Math.hypot(seen.x - x, seen.z - z) > 4 ? seen : q; else if (Math.hypot(q.x - at[0], q.z - at[1]) >= look) aim = q; seen = q; } n = q; }
    far += Math.hypot(l.base.x - n.x, l.base.z - n.z); aim ||= walls && Math.hypot(seen.x - x, seen.z - z) > 4 && barred({ x, z }, l.base) ? seen : l.base; const run = [...runs].find(([, d]) => d > 60)?.[0] || null;
    return { cost: bc, far, x: aim.x, z: aim.z, run };
  }
  // signs at the top of a lift: the base, a lift that goes higher, and runs that start here
  function signs(l, x, z) {
    const y = H(x, z), out = [], used = new Set(), homes = chairs.filter(c => bases[c.name]); let higher = [];
    for (const c of chairs) { const label = bases[c.name], up = c !== l && H(c.top.x, c.top.z) > H(l.top.x, l.top.z) + 40; if (!label && !up && c !== l) continue; if (!label && homes.some(h => Math.hypot(c.base.x - h.base.x, c.base.z - h.base.z) < 150)) continue;
      const r = route(c, x, z, y); if (r) (label || c === l ? out : higher).push({ lift: c, title: label || (c === l ? `${liftName(c)} again` : liftName(c)), run: r.run, x: r.x, z: r.z, far: r.far, rank: label || c !== l ? 0 : 2 }); }
    for (const c of landmarks) { const r = route(c, x, z, y); if (r && r.far < 1000) out.push({ lift: c, title: c.name, run: r.run, x: r.x, z: r.z, far: r.far, rank: .5 }); }
    out.push(...higher.sort((a, b) => a.far - b.far).slice(0, 2)); for (const o of out) if (o.run) used.add(o.run.name);
    const starts = []; near(x, z, 100, (n, d) => { if (n.first && n.r.name && n.r.diff && n.y < y + 4) starts.push([d, n]); });
    for (const [, n] of starts.sort((a, b) => a[0] - b[0])) { if (used.has(n.r.name)) continue; used.add(n.r.name); let e = n; while (e.after && Math.hypot(e.x - x, e.z - z) < 40) e = e.after; out.push({ lift: null, title: n.r.name, run: n.r, x: e.x, z: e.z, rank: 1 }); }
    return out.sort((a, b) => a.rank - b.rank).slice(0, 4);
  }
  // the whole trip to anywhere: ski, ride and ski again. A chair ride counts like a few hundred metres of skiing.
  const hops = new Map(), hop = (c, t) => { const m = hops.get(c) || hops.set(c, new Map()).get(c); if (!m.has(t)) m.set(t, route(t, c.top.x + c.dir.x * 9, c.top.z + c.dir.z * 9, H(c.top.x, c.top.z))?.cost ?? Infinity); return m.get(t); };
  // off the trails (bowls, chutes, hikes): look further out for a trail that gets you close
  function connect(d) { d.linked = true; const wide = [[d.reach, 0], [130, .15], [260, .25], [420, .35]]; for (const [reach, loose] of wide) { d.reach = reach; d.loose = loose; d.off = loose > 0; ways.set(d, solve(d)); if (chairs.some(c => hop(c, d) < Infinity)) return; for (const m of hops.values()) m.delete(d); } d.lost = true; }
  function plan(dest, x, z, y, full = false) {
    if (dest.reach && !dest.linked) connect(dest);
    const ride = c => (c.both ? 900 : 250) + Math.hypot(c.top.x - c.base.x, c.top.z - c.base.z) * .5, val = new Map(), then = new Map(); for (const c of chairs) { val.set(c, ride(c) + hop(c, dest)); then.set(c, null); }
    for (let i = 0; i < chairs.length; i++) { let done = true; for (const c of chairs) for (const d of chairs) { if (c === d) continue; const v = ride(c) + hop(c, d) + val.get(d); if (v < val.get(c) - 1) { val.set(c, v); then.set(c, d); done = false; } } if (done) break; }
    let way = route(dest, x, z, y), to = dest, best = way ? way.cost : Infinity; for (const c of chairs) { if (c === dest || val.get(c) === Infinity) continue; const w = route(c, x, z, y); if (w && w.cost + val.get(c) < best) { best = w.cost + val.get(c); way = w; to = c; } }
    if (!way) return null; const out = { to, way, cost: best }; if (!full) return out; const steps = out.steps = []; let [px, pz, py] = [x, z, y];
    for (let c = to; ; c = then.get(c) || dest) { const pts = [], w = route(c, px, pz, py, 110, 40, pts); if (w) steps.push({ pts: [...pts, [c.base.x, c.base.z]], run: w.run?.name || '' }); if (c === dest) break; steps.push({ lift: c }); px = c.top.x + c.dir.x * 9; pz = c.top.z + c.dir.z * 9; py = H(c.top.x, c.top.z); }
    return out;
  }
  // Lead someone along a trip: pick a path and stick to it, so the arrow never dithers. Plan again only when they leave the path.
  function follow(memo, dest, x, z, y, direct = false) {   // direct: ski the whole way if there is one, no shortcuts by lift
    let m = memo.dest === dest ? memo : null; const gap = i => Math.hypot(m.pts[i][0] - x, m.pts[i][1] - z);
    if (m) { let b = m.i, bd = gap(b); for (let i = b + 1, l = 0; i < m.pts.length && l < 90; i++) { l += m.len[i - 1] - m.len[i]; const d = gap(i); if (d <= bd) { bd = d; b = i; } } if (b > m.i) { m.i = b; m.idle = 0; } else m.idle++; if (bd > 55 || m.idle > 100) m = null; }
    if (!m) { const ski = direct && route(dest, x, z, y), p = ski ? { to: dest, way: ski } : plan(dest, x, z, y); memo.dest = null; if (!p) return null; const raw = []; route(p.to, x, z, y, 110, 40, raw); raw.push([p.to.base.x, p.to.base.z]); const pts = raw.flatMap((q, i) => { const o = raw[i - 1]; if (!o) return [q]; const n = Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 12); return Array.from({ length: n }, (_, k) => [o[0] + (q[0] - o[0]) * (k + 1) / n, o[1] + (q[1] - o[1]) * (k + 1) / n]); }); const len = pts.map(() => 0); for (let i = pts.length - 2; i >= 0; i--) len[i] = len[i + 1] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); m = Object.assign(memo, { dest, to: p.to, run: p.way.run, pts, len, i: 0, idle: 0 }); }
    let a = m.i; while (a < m.pts.length - 1 && m.len[m.i] - m.len[a] < 28) a++; const near = by.has(key(x, z)) || edge.has(key(x, z)), it = i => ({ x: m.pts[i][0], z: m.pts[i][1] }); if (near) while (a > m.i + 1 && barred({ x, z }, it(a))) a--;
    return { to: m.to, way: { ...it(a), run: m.run, far: m.len[a] + Math.hypot(m.pts[a][0] - x, m.pts[a][1] - z), cost: 0 } };
  }
  const closest = (x, z) => { let b = 1e9; near(x, z, 90, (n, d) => { if (d < b && !(d > 4 && blocked({ x, z }, n))) b = d; }); return b; };
  const nearest = (x, z, y) => { let b = null; for (const l of chairs) { const r = route(l, x, z, y); if (r && (!b || r.cost < b[1].cost)) b = [l, r]; } return b?.[0] || null; };
  return { route, signs, nearest, plan, follow, closest };
}
