// The trail map: the real mountain from above, turned so the lodge is at the bottom, with a guide to any run.
import { DIFF } from './built.js';
import { liftName } from './guide.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// Everywhere you can ask to be taken to. A run is found at its top.
export function makePlaces({ map, ski, terrain, landmarks, lodges }) {
  const out = [], runs = new Map(), H = terrain.base;
  for (const r of map.runs) { if (!r.name || !r.diff || !r.pts.some(p => ski.inside(...p))) continue; const start = r.area ? r.pts.filter(p => ski.inside(...p)).reduce((a, b) => H(...b) > H(...a) ? b : a) : r.pts.find(p => ski.inside(...p)), y = H(...start), o = runs.get(r.name); if (o) { o.parts.push(r); if (y > o.y) Object.assign(o, { y, start, run: r }); } else runs.set(r.name, { y, start, run: r, parts: [r] }); }
  for (const [name, o] of runs) { const pts = o.run.pts, top = o.run.area ? [o.start] : pts.slice(0, Math.max(1, Math.ceil(pts.length * .3))); out.push({ kind: 'run', name, diff: o.run.diff, parts: o.parts, landmark: true, base: { x: o.start[0], z: o.start[1] }, reach: 45,
    here: (x, z) => top.some(p => Math.hypot(p[0] - x, p[1] - z) < 26) || o.run.area && ski.inside(x, z, o.run.pts) }); }
  for (const s of map.spots || []) if (!runs.has(s.name) && ski.inside(...s.p)) out.push({ kind: 'run', name: s.name, diff: s.diff, parts: [], landmark: true, base: { x: s.p[0], z: s.p[1] }, reach: 80, here: (x, z) => Math.hypot(s.p[0] - x, s.p[1] - z) < 60 });
  for (const l of ski.chairs) out.push({ kind: 'lift', name: liftName(l), lift: l, base: l.base, here: (x, z) => Math.hypot(l.base.x - x, l.base.z - z) < 26 });
  for (const l of lodges) out.push({ kind: 'snack', name: l.name, landmark: true, base: l.base, here: l.here });
  for (const l of landmarks) out.push({ kind: 'mark', name: l.name, lift: l, base: l.base, here: (x, z) => Math.hypot(l.base.x - x, l.base.z - z) < 20 });
  return out;
}

export function makeTrailMap({ map, img, ski, places, plan, trip, home, names, onGo, onClose }) {
  const $ = id => document.getElementById(id), box = $('map'), cv = $('chart'), g = cv.getContext('2d'), S = ski.s, C = map.coreSize;
  const up = Math.abs(home.dir0.x) > Math.abs(home.dir0.z) ? [Math.sign(home.dir0.x), 0] : [0, Math.sign(home.dir0.z)], right = [-up[1], up[0]];
  const turn = (x, z) => [x * right[0] + z * right[1], -(x * up[0] + z * up[1])], B = map.boundary.map(p => turn(...p)), xs = B.map(p => p[0]), ys = B.map(p => p[1]), lim = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let W = 0, H = 0, D = 1, k = .1, fit = .1, cx = 0, cy = 0, picked = null, way = null, land = null, raf = 0; const at = (x, z) => { const [a, b] = turn(x, z); return [(a - cx) * k + W / 2, (b - cy) * k + H / 2]; };
  function paint() {   // the snow, the woods and the shadows
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'), im = q.createImageData(N, N), look = (t, i, j, ch) => { const n = t.width; return t.data[(((j + .5) * n / N | 0) * n + ((i + .5) * n / N | 0)) * 4 + ch] / 255; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const sun = look(img.shade, i, j, 0), wood = Math.min(1, look(img.mask, i, j, 2) * 1.5), l = .76 + .24 * sun, o = (j * N + i) * 4; [[250, 92], [252, 128], [255, 104]].forEach(([a, b], n) => { im.data[o + n] = (a * (1 - wood) + b * wood) * (l + (n === 2 ? (1 - l) * .35 : 0)); }); im.data[o + 3] = 255 * clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 60, 0, 1); }
    q.putImageData(im, 0, 0); return c;
  }
  const size = () => { D = Math.min(devicePixelRatio, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * D; cv.height = H * D; fit = Math.min((W - 24) / (lim[1] - lim[0]), (H - 40) / (lim[3] - lim[2])); };
  const keep = () => { k = clamp(k, fit * .9, 1.2); const hold = (c, a, b, w) => { const p = w / 2 / k - 50 / k; return b - a < p * 2 ? (a + b) / 2 : clamp(c, a + p, b - p); }; cx = hold(cx, lim[0], lim[1], W); cy = hold(cy, lim[2], lim[3], H); };
  const line = (pts, c, w, dash = []) => { g.beginPath(); pts.forEach((p, i) => { const q = at(...p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.stroke(); g.setLineDash([]); };
  function draw() {
    raf = 0; if (box.hidden) return; land ||= paint(); g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#c3d4e4'; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; const wide = clamp(k / .25, .7, 1.8);
    { const [ox, oy] = at(-C / 2, -C / 2), s = C / land.width * k; g.save(); g.transform(right[0] * s, -up[0] * s, right[1] * s, -up[1] * s, ox, oy); g.imageSmoothingQuality = 'high'; g.drawImage(land, 0, 0); g.restore(); }
    const lit = r => picked?.parts?.includes(r);
    for (const r of map.runs) if (r.area && r.diff) { g.beginPath(); r.pts.forEach((p, i) => { const q = at(...p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.globalAlpha = lit(r) ? .5 : .1; g.fillStyle = lit(r) ? '#ffc72c' : DIFF[r.diff]; g.fill(); g.globalAlpha = 1; }
    for (const r of map.runs) if (!r.area && lit(r)) line(r.pts, '#ffc72c', 11 * wide);
    for (const r of map.runs) if (!r.area && r.diff) line(r.pts, DIFF[r.diff], (r.name ? 2.4 : 1.4) * wide);
    line([...map.boundary, map.boundary[0]], '#ff6a1f', 2.5);
    if (way) for (const s of way.steps) { if (s.lift) line([[s.lift.base.x, s.lift.base.z], [s.lift.top.x, s.lift.top.z]], '#d6246e', 7 * wide); else { line(s.pts, '#fff', 7); line(s.pts, '#d6246e', 4, [2, 7]); } }
    for (const l of ski.chairs) { const a = at(l.base.x, l.base.z), b = at(l.top.x, l.top.z); line([[l.base.x, l.base.z], [l.top.x, l.top.z]], '#b3141b', 2.2 * wide); g.fillStyle = '#b3141b'; for (const [q, r] of [[a, 5], [b, 3]]) { g.beginPath(); g.arc(...q, r * wide, 0, 7); g.fill(); } }
    // names, the important ones first, only where they fit
    const used = [], put = (t, x, y, o = {}) => { const s = o.size || 12; g.font = `${o.weight || 700} ${s}px Overpass, Arial, sans-serif`; const w = g.measureText(t).width + (o.icon ? s + 5 : 0), b = [x - w / 2 - 3, y - s / 2 - 3, x + w / 2 + 3, y + s / 2 + 3]; if (!o.force && (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2 || used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]))) return; used.push(b); g.textAlign = 'left'; g.textBaseline = 'middle';
      if (o.box) { g.fillStyle = o.box; g.beginPath(); g.roundRect(b[0] - 2, b[1] - 1, b[2] - b[0] + 4, b[3] - b[1] + 2, 4); g.fill(); } else { g.strokeStyle = '#ffffffe6'; g.lineWidth = 4; g.strokeText(t, x - w / 2, y + 1); } g.fillStyle = o.color || '#14181d'; g.fillText((o.icon ? o.icon + ' ' : '') + t, x - w / 2, y + 1); };
    const me = at(S.x, S.z); used.push([me[0] - 14, me[1] - 14, me[0] + 14, me[1] + 14]);
    if (picked) { const q = at(picked.base.x, picked.base.z); put(picked.name, clamp(q[0], 70, W - 70), clamp(q[1] - 18, 14, H - 14), { size: 15, weight: 900, box: '#ffc72c', color: '#10243b', force: true }); g.beginPath(); g.arc(...q, 6, 0, 7); g.fillStyle = '#ffc72c'; g.fill(); g.strokeStyle = '#10243b'; g.lineWidth = 2.5; g.stroke(); }
    for (const p of places) if (p !== picked) { const q = at(p.base.x, p.base.z); if (p.kind === 'snack') put(p.name, q[0], q[1] - 2, { box: '#12365c', color: '#fff', icon: '☕' }); if (p.kind === 'mark') put(p.name, q[0], q[1] - 2, { box: '#2e7d32', color: '#fff', icon: '🥦' }); }
    for (const p of places) if (p !== picked && p.kind === 'lift') { const l = p.lift; for (const t of [.5, .35, .65]) { const n = used.length, q = at(l.base.x + (l.top.x - l.base.x) * t, l.base.z + (l.top.z - l.base.z) * t); put(p.name.replace(' lift', ''), ...q, { box: '#fffffff0', color: '#b3141b' }); if (used.length > n) break; } }
    for (const p of [...places].filter(p => p.kind === 'run' && p !== picked).sort((a, b) => span(b) - span(a))) { const r = p.parts[0], q = !r ? [p.base.x, p.base.z] : r.area ? r.pts.reduce((a, b) => [a[0] + b[0] / r.pts.length, a[1] + b[1] / r.pts.length], [0, 0]) : r.pts[r.pts.length >> 1]; if (span(p) * k > 22 || k > .5) put(p.name, ...at(...q), { size: 11.5, color: DIFF[p.diff] }); }
    // you, pointing the way you face
    const a = Math.atan2(...((d => [d[0], -d[1]])(turn(-Math.sin(S.h), -Math.cos(S.h))))); g.save(); g.translate(...me); g.rotate(a); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = getComputedStyle($('hud')).getPropertyValue('--jacket') || '#e8442e'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#10243b'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore();
    put('You', me[0], me[1] + 24, { size: 13, weight: 900, force: true });
    { const n = turn(0, -1); g.save(); g.translate(W - 26, 28); g.fillStyle = '#12365c'; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.rotate(Math.atan2(n[0], -n[1])); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -14); g.lineTo(5, -3); g.lineTo(-5, -3); g.fill(); g.font = '900 12px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 6); g.restore(); }
  }
  const span = p => p.span ??= Math.max(60, ...p.parts.map(r => { const a = r.pts.map(q => q[0]), b = r.pts.map(q => q[1]); return Math.hypot(Math.max(...a) - Math.min(...a), Math.max(...b) - Math.min(...b)); }));
  const redraw = () => { raf ||= requestAnimationFrame(draw); };
  function pick(p, move) {
    picked = p; way = p && plan(p); $('find').value = p ? places.indexOf(p) : ''; $('card').hidden = !p; if (!p) return redraw();
    $('card').querySelector('i').className = p.kind === 'run' ? names[p.diff] || 'orange' : ''; $('card').querySelector('b').textContent = p.name; const here = p.here(S.x, S.z);
    const steps = way ? way.steps.filter(s => s.lift || s.run).map(s => s.lift ? `ride ${s.lift.name.replace(' Express', '')}` : `ski ${s.run}`) : []; if (way && p.off) steps.push('then leave the trail and look for it'); let t = here ? 'You are here!' : !way ? p.lost ? 'No trail goes there, so the guide cannot take you. Use the map to find it yourself.' : 'There is no easy way there from here. Go back to the base, then try again.' : steps.length ? steps.join(', ') : 'Straight there from here'; $('how').textContent = t[0].toUpperCase() + t.slice(1); $('guide').hidden = here || !way; $('guide').textContent = trip()?.name === p.name ? 'Stop guiding' : 'Guide me';
    if (move) { const pts = [[p.base.x, p.base.z], [S.x, S.z], ...p.parts?.flatMap(r => r.pts) || []].map(q => turn(...q)), a = pts.map(q => q[0]), b = pts.map(q => q[1]), l = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)]; size(); k = Math.min((W - 110) / (l[1] - l[0] + 1), (H - 110) / (l[3] - l[2] + 1), .6); [cx, cy] = mid([l[0], l[2]], [l[1], l[3]]); keep(); }
    redraw();
  }
  function tap(x, y) {
    let best = null, bd = 22; const hit = (p, d) => { if (d < bd) { bd = d; best = p; } }, seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
    for (const p of places) { if (p.kind === 'snack' || p.kind === 'mark') hit(p, Math.hypot(...((q => [(q[0] - x) / 2, q[1] - y])(at(p.base.x, p.base.z)))) - 6); else if (p.kind === 'lift') hit(p, seg([x, y], at(p.lift.base.x, p.lift.base.z), at(p.lift.top.x, p.lift.top.z)) + 2); else for (const r of p.parts) if (!r.area) for (let i = 1; i < r.pts.length; i++) hit(p, seg([x, y], at(...r.pts[i - 1]), at(...r.pts[i]))); }
    if (!best) { const X = (x - W / 2) / k + cx, Y = (y - H / 2) / k + cy, wx = X * right[0] - Y * up[0], wz = X * right[1] - Y * up[1]; best = places.find(p => p.parts?.some(r => r.area && ski.inside(wx, wz, r.pts))) || null; }
    pick(best);
  }
  const zoom = (f, x = W / 2, y = H / 2) => { const a = (x - W / 2) / k + cx, b = (y - H / 2) / k + cy; k = clamp(k * f, fit * .9, 1.2); cx = a - (x - W / 2) / k; cy = b - (y - H / 2) / k; keep(); redraw(); };
  const on = new Map(); let moved = 0; const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { if (!on.size) moved = 0; on.set(e.pointerId, spot(e)); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { const a = on.get(e.pointerId); if (!a) return; const b = spot(e), o = [...on].find(q => q[0] !== e.pointerId)?.[1]; moved += Math.hypot(b[0] - a[0], b[1] - a[1]); if (o) { const m = mid(b, o), n = mid(a, o); cx -= (m[0] - n[0]) / k; cy -= (m[1] - n[1]) / k; zoom(Math.hypot(b[0] - o[0], b[1] - o[1]) / (Math.hypot(a[0] - o[0], a[1] - o[1]) || 1), ...m); moved += 9; } else { cx -= (b[0] - a[0]) / k; cy -= (b[1] - a[1]) / k; keep(); redraw(); } on.set(e.pointerId, b); };
  cv.onpointerup = e => { const was = on.delete(e.pointerId); if (was && !on.size && moved < 8) tap(...spot(e)); }; cv.onpointercancel = e => on.delete(e.pointerId);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...spot(e)); }, { passive: false });
  const list = $('find'); for (const [kind, title] of [['run', 'Runs'], ['lift', 'Lifts'], ['snack', 'Snacks'], ['mark', 'Landmarks']]) { const o = document.createElement('optgroup'); o.label = title; for (const p of places.filter(p => p.kind === kind).sort((a, b) => a.name.localeCompare(b.name))) { const e = document.createElement('option'); e.value = places.indexOf(p); e.textContent = p.name; o.append(e); } if (o.children.length) list.append(o); }
  list.onchange = () => pick(places[list.value] || null, true); $('zin').onclick = () => zoom(1.6); $('zout').onclick = () => zoom(1 / 1.6); $('mapclose').onclick = () => close(); $('guide').onclick = () => { const p = trip()?.name === picked.name ? null : picked; close(); onGo(p); };
  addEventListener('resize', () => { if (!box.hidden) { size(); keep(); redraw(); } });
  function open() { box.hidden = false; on.clear(); size(); pick(trip() || null); size(); k = Math.min(fit * 1.7, Math.max((W - 24) / (lim[1] - lim[0]), (H - 40) / (lim[3] - lim[2]))); [cx, cy] = turn(S.x, S.z); keep(); $('mapclose').focus({ focusVisible: false }); document.fonts?.ready.then(redraw); }
  function close() { box.hidden = true; onClose(); }
  return { open, close, pick, tap, at, get shown() { return !box.hidden; }, get picked() { return picked; }, get way() { return way; } };
}
