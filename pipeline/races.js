// Makes game/data/races/AREA.json: a careful robot skis every possible course and its clean runs become the yeti's times.
// Run it again whenever a mountain's map, trees or the skiing itself changes:
//   (cd game && python3 -m http.server 8123) &   then   node pipeline/races.js game/data/races/alpine.json alpine
const { chromium } = require('playwright'), fs = require('fs'), [, , out, area] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } });
  await p.addInitScript(() => { localStorage.players ||= JSON.stringify([{ name: 'Max' }]); }); await p.goto('http://localhost:8123/#' + area); await p.waitForFunction('window.lookTest?.ready', null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const { layCourse, crossed } = await import('./js/race.js'), { ski, terrain, trees_: trees, missions } = lookTest, s = ski.s, res = [], H = terrain.height, left = [];
    function drive(c, lim) {
      ski.place(c.start.x, c.start.z, c.yaw, 3.5); s.snack = null; s.wear = 0; const c0 = s.crashes, path = [], S = []; let t = 0, i = 0, px = s.x, pz = s.z, miss = 0;
      while (t < 200) {
        while (path.length * .25 <= t) path.push([Math.round(s.x * 10), Math.round(s.z * 10)]);
        const g = c.gates[i], n = c.gates[i + 1], d = Math.hypot(g.x - s.x, g.z - s.z), k = n ? Math.max(0, 1 - d / 13) * .5 : 0, tx = g.x + (n ? (n.x - g.x) * k : g.tx * 9), tz = g.z + (n ? (n.z - g.z) * k : g.tz * 9); let a = Math.atan2(-(tx - s.x), -(tz - s.z)) - s.h; a = Math.atan2(Math.sin(a), Math.cos(a));
        ski.step(1 / 60, { steer: Math.max(-1, Math.min(1, a * 3)), go: s.speed < 5 || s.speed < lim * .8 && Math.abs(a) < .3 ? 1 : 0, brake: s.speed > lim || Math.abs(a) > .9 && s.speed > 7 ? 1 : 0, hop: false }); t += 1 / 60;
        if (s.crashes > c0) return null; const h = crossed(c.gates[i], px, pz, s.x, s.z); if (h) { if (h.off > c.gates[i].w / 2) return null; i++; S.push(+t.toFixed(2)); if (i === c.gates.length) { path.push([Math.round(s.x * 10), Math.round(s.z * 10)]); return { t: +t.toFixed(2), s: S, path }; } } px = s.x; pz = s.z; if (d > 90) return null;
      } return null; }
    for (const q of missions.runs) { const c = layCourse(q.pts, { H, trees, inside: ski.inside }); if (!c) { left.push(q.p.name + ' no course'); continue; } let best = null, L = 0, ok = 0; for (const lim of [9, 10.5, 12, 13.5, 15, 17, 19]) { const d = drive(c, lim); if (d) { ok++; if (!best || d.t < best.t) { best = d; L = lim; } } } if (ok < 2) { left.push(q.p.name + ' too hard'); continue; } res.push({ name: q.p.name, diff: q.p.diff, lim: L, ok, ...best, drop: Math.round(H(c.start.x, c.start.z) - H(c.gates.at(-1).x, c.gates.at(-1).z)) }); }
    return { res, left }; });
  for (const q of r.res) console.log(area, q.name, q.diff, q.t + 's', q.s.length + ' gates', 'top ' + q.lim, 'clean ' + q.ok, q.drop + ' m'); console.log(area, 'left out:', r.left.join(', '));
  // the yeti is kind: 12% slower than the robot
  const slow = 1.12; fs.writeFileSync(out, JSON.stringify(r.res.filter(q => q.s.length >= 11).map(q => { const T = +(q.t * slow).toFixed(2), path = []; for (let t = 0; t < T; t += .25) { const k = Math.min(q.path.length - 1, t / slow / .25), a = Math.floor(k), b = Math.min(q.path.length - 1, a + 1), u = k - a; path.push([0, 1].map(j => Math.round(q.path[a][j] + (q.path[b][j] - q.path[a][j]) * u))); } path.push(q.path.at(-1)); return { name: q.name, t: T, s: q.s.map(v => +(v * slow).toFixed(2)), path }; }))); await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
