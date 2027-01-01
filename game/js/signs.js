// What the skier sees of the guide: signs at the top of a lift, a lift finder, and markers over lift bases.
import * as THREE from 'three';
import { liftName } from './guide.js';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 12h-6v10H9V12H3z"/></svg>';
const feet = m => m < 480 ? `${Math.max(10, Math.round(m * 3.28084 / 10) * 10).toLocaleString('en-US')} ft` : `${(m / 1609.34).toFixed(1)} mi`;
const words = a => { const d = Math.abs(a) * 57.3; return d < 25 ? 'Straight' : d > 165 ? 'Behind you' : (d > 115 ? 'Turn around ' : '') + (a > 0 ? 'right' : 'left'); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), short = l => l.name.replace(' Express', '');

export function makeSigns({ guide, ski, terrain, cam, shape, visible, landmarks = [], gates = [], onFound }) {
  const $ = id => document.getElementById(id), S = ski.s, box = $('signs'), row = box.lastElementChild, chip = $('finder'); let top = null, list = [], goal = null, picked = false, t = 0, way = null, trip = null, memo = {};
  const turn = (x, z, yaw) => wrap(yaw - Math.atan2(-(x - S.x), -(z - S.z)));   // to the right is positive
  const pick = (l, by) => { trip = null; goal = l; picked = by; t = 0; };
  const guideTo = p => { trip = p; memo = {}; goal = p?.lift || p; picked = !!p; way = null; t = 0; clear(); };   // all the way there, by lift if need be
  function arrive(l) {   // just off the lift
    top = { x: S.x, z: S.z }; memo = {}; const p = trip && !trip.aim && guide.follow(memo, trip.lift || trip, S.x, S.z, S.y, trip.direct); if (!p && !trip) pick(null, false); t = 0; const from = Math.atan2(-l.dir.x, -l.dir.z);
    box.firstElementChild.textContent = l.stop === true ? short(l) : `Top of ${short(l)}`;
    let all = guide.signs(l, S.x, S.z); if (p) { const o = { lift: p.to, trip: true, title: p.to.landmark ? trip.name : liftName(p.to), run: p.way.run, x: p.way.x, z: p.way.z, far: p.way.far }; all = [o, ...all.filter(q => q.title !== o.title && q.lift !== o.lift)].slice(0, 4); }
    list = all.map(o => ({ ...o, a: turn(o.x, o.z, from) })).sort((a, b) => a.a - b.a);
    row.replaceChildren(...list.map(o => { const e = o.e = document.createElement(o.lift ? 'button' : 'div'); e.className = 'sign' + (o.lift ? ' to' : '') + (o.trip ? ' trip' : ''); e.innerHTML = ARROW + '<b></b><i></i><u></u>'; e.querySelector('b').textContent = o.title.replace(' Express', '');
      const how = o.lift ? o.run?.name || feet(o.far) : ''; e.querySelector('u').textContent = how; e.querySelector('i').className = shape[o.run?.diff] || ''; if (!o.run?.diff) e.querySelector('i').hidden = true; if (o.lift) e.onclick = () => { if (!o.trip) pick(o.lift, true); clear(); $('view').focus(); }; return e; }));
  }
  const clear = () => { top = null; };
  const choices = () => [...ski.chairs, ...landmarks].map(l => [l, guide.route(l, S.x, S.z, S.y)]).filter(q => q[1]).sort((a, b) => a[1].far - b[1].far).map(q => q[0]);
  function next() { const c = choices(); if (c.length) pick(c[(c.indexOf(goal) + 1) % c.length], true); }
  chip.onclick = () => { next(); $('view').focus(); };

  const marks = [...ski.chairs, ...landmarks, ...gates].map(l => { const e = document.createElement('span'); e.className = 'base'; e.innerHTML = '<b></b> <i></i>'; e.firstChild.textContent = l.sign || liftName(l); e.style.display = 'none'; $('labels').append(e); return { l, e, p: new THREE.Vector3(l.base.x, terrain.height(l.base.x, l.base.z) + (l.h || 8) + 1, l.base.z), w: 0 }; }), q = new THREE.Vector3();
  function update(dt, on) {
    const skiing = on && S.mode !== 'lift', yaw = cam.rotation.y;
    if (skiing && (t -= dt) < 0) { t = .25; if (trip?.aim) { goal = trip; way = trip.aim(); if (!way) { goal = guide.nearest(S.x, S.z, S.y); way = goal && guide.route(goal, S.x, S.z, S.y); } } else if (trip) { const p = guide.follow(memo, trip.lift || trip, S.x, S.z, S.y, trip.direct); if (p) { goal = p.to; way = p.way; } if (trip.here(S.x, S.z)) { const f = trip; pick(null, false); onFound?.(f); } } way = trip ? way : goal && guide.route(goal, S.x, S.z, S.y);
      if (!trip && goal && way && way.far < 26) { picked = false; }                       // arrived: go back to suggesting
      if (!trip && (!picked || !way)) { picked = false; const n = guide.nearest(S.x, S.z, S.y); if (n && n !== goal) { const r = guide.route(n, S.x, S.z, S.y); if (!way || r.cost < way.cost - 40) { goal = n; way = r; } } if (!n && !way) goal = null; } }
    if (top && Math.hypot(S.x - top.x, S.z - top.z) > 16) clear();   // clear the view once you set off
    box.hidden = !(skiing && top && list.length); $('hud').classList.toggle('choosing', !box.hidden); chip.hidden = !(skiing && box.hidden && goal && way && (trip ? ski.nearLift() !== goal : !ski.nearLift()));
    if (!box.hidden) for (const o of list) { const a = turn(o.x, o.z, yaw); o.e.firstChild.style.transform = `rotate(${a}rad)`; const w = words(a); if (o.w !== w) { o.w = w; o.e.setAttribute('aria-label', `${w}: ${o.title}`); o.e.title = w; } }
    if (!chip.hidden) { chip.querySelector('svg').style.transform = `rotate(${turn(way.x, way.z, yaw)}rad)`; chip.querySelector('b').textContent = liftName(goal); chip.querySelector('i').textContent = feet(way.far); const then = trip && goal !== (trip.lift || trip) ? `to ${trip.name}` : ''; if (chip.lastElementChild.textContent !== then) chip.lastElementChild.textContent = then; }
    // markers stand over the lift bases; the one you are heading for shows even behind trees
    const used = []; for (const m of marks) m.d = Math.hypot(m.p.x - S.x, m.p.z - S.z);
    for (const m of [...marks].sort((a, b) => (b.l === goal) - (a.l === goal) || a.d - b.d)) { q.copy(m.p).project(cam); const w = innerWidth, h = innerHeight, x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h, main = m.l === goal; let ok = skiing && box.hidden && q.z < 1 && x > 0 && x < w && y > 0 && y < h && m.d > 12 && m.d < (main ? 1500 : 700) && !used.some(u => Math.abs(u[0] - x) < 190 && Math.abs(u[1] - y) < 34) && (main || visible(m.p));
      m.e.style.display = ok ? '' : 'none'; if (ok) { used.push([x, y]); m.e.classList.toggle('goal', main); m.e.lastChild.textContent = feet(m.d); m.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; } }
  }
  return { arrive, clear, next, update, pick, guideTo, get trip() { return trip; }, get goal() { return goal; }, get way() { return way; }, get list() { return list; } };
}
