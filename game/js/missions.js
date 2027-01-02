// Missions: ski a run, link two lifts, fetch a snack, find something. Each one sends you to a real place for a big payout.
import { liftName } from './guide.js';
import { MENUS } from './snacks.js';
import { layCourse, clock, MEDALS } from './race.js';
import { RACERS } from './animals.js';

const PAY = { novice: 300, easy: 300, intermediate: 500, advanced: 800, expert: 1000, extreme: 1000 }, FIVES = 3, GEMS = 30;
const short = l => l.name.replace(' Express', ''), dist = (p, x, z) => Math.hypot(p[0] - x, p[1] - z), any = a => a[Math.random() * a.length | 0];

export function makeMissions({ race, yetiTimes = [], all, trees, area, ski, terrain, guide, places, lodges, signs, chart, strays, gemAhead, who, save, pay, flash, onOpen, onClose, shape }) {
  const $ = id => document.getElementById(id), S = ski.s, H = terrain.base, box = $('board'), chairs = ski.chairs, placeOf = l => places.find(p => p.lift === l);
  let now = null, offers = [], bold = false, t = 0, shown = 0; const key = m => `${area}:${m.key}`, done = m => who().done.includes(key(m));

  // the skiable line of each run, top to bottom, with a point every 15 m
  const runs = places.filter(p => p.kind === 'run' && p.run && !p.run.area).map(p => {
    const all = p.run.pts, a = all.findIndex(q => ski.inside(...q)); let b = a; while (b + 1 < all.length && ski.inside(...all[b + 1])) b++;
    const pts = [all[a]]; for (let i = a + 1; i <= b; i++) { const [x, z] = all[i - 1], dx = all[i][0] - x, dz = all[i][1] - z, n = Math.ceil(Math.hypot(dx, dz) / 15); for (let k = 1; k <= n; k++) pts.push([x + dx * k / n, z + dz * k / n]); }
    return { p, pts }; }).filter(({ pts }) => pts.length > 12 && H(...pts[0]) - H(...pts.at(-1)) > 25);
  // races: only on runs where the test yeti got down clean, so every course can be skied
  let laid = null; const courses = () => laid ||= yetiTimes.flatMap(y => { const r = runs.find(q => q.p.name === y.name), course = r && layCourse(r.pts, { H: terrain.height, trees, inside: ski.inside }); return course && y.s.length === course.gates.length ? [{ ...r, course, yeti: { name: 'Yeti', t: y.t, s: y.s, path: y.path } }] : []; });
  const recKey = m => `${area}:${m.to.name}`, times = m => all().flatMap(p => { const b = p.races?.[recKey(m)]; return b && b.s.length === m.course.gates.length ? [{ name: p.name, look: p, me: p === who(), ...b }] : []; }).sort((a, b) => a.t - b.t);
  // who you can race here: every animal at its own pace along the yeti's line, and the family record once there is one
  const foes = m => { const b = times(m)[0], v = m.yeti; return [...(b ? [{ ...b, id: 'record', icon: '👑', pay: 1000, k: 1, name: b.me ? 'Your best' : b.name, the: b.me ? 'your best' : b.name, title: b.me ? 'Your best time' : `${b.name}'s record`, says: 'The family record' }] : []), ...RACERS.map(a => ({ ...a, title: a.name, the: `the ${a.name.toLowerCase()}`, t: +(v.t * a.k).toFixed(2), s: v.s.map(q => q * a.k), path: v.path }))]; };
  const MAKE = {
    race: ({ p, pts, course, yeti }) => ({ kind: 'race', key: 'race:' + p.name, icon: '🏁', title: `Race down ${p.name}`, pay: Math.max(...RACERS.map(a => a.pay)), to: p, pts, course, yeti, stage: 0 }),
    run: ({ p, pts }) => ({ kind: 'run', key: 'run:' + p.name, icon: p.diff, title: `Ski ${p.name}`, pay: PAY[p.diff] || 500, to: p, pts, stage: 0, i: 0 }),
    link: ([a, b, far]) => ({ kind: 'link', key: `link:${a.name}>${b.name}`, icon: '🚡', title: `Ride ${short(a)}, then ski to the ${liftName(b)}`, pay: Math.min(900, 300 + Math.round(far / 300) * 50), a, b, to: placeOf(a), stage: 0 }),
    snack: ([l, s]) => ({ kind: 'snack', key: `snack:${l.name}:${s.name}`, icon: s.icon, title: s.task ? `${s.task} at ${l.name}` : `Get ${/s$|soup|pizza|chili|sushi|cocoa|cream|chips/i.test(s.name) && !/slice/.test(s.name) ? 'the' : 'a'} ${s.name.replace(/^./, c => c.toLowerCase())} at ${l.name}`, pay: 400, lodge: l, snack: s, to: places.find(p => p.kind === 'snack' && p.name === l.name), stage: 0 }),
    mark: p => ({ kind: 'mark', key: 'mark:' + p.name, icon: '🥦', title: `Find the ${p.name}`, pay: 500, to: p, stage: 0 }),
    five: () => ({ kind: 'five', key: 'five', icon: '🖐️', title: `High five ${FIVES} yetis`, pay: 400, n: 0, stage: 0 }),
    trick: ([name, pay, ok, icon, tap, keys]) => ({ tap, keys, kind: 'trick', key: 'trick:' + name, icon, title: `Land a ${name}`, pay, ok, stage: 0 }),
    gem: () => ({ kind: 'gem', key: 'gem', icon: '💎', title: `Grab ${GEMS} snow gems`, pay: 300, n: 0, stage: 0 }),
  };
  const links = () => { const out = []; for (const a of chairs) for (const b of chairs) { if (a === b || a.both || b.both || Math.hypot(a.base.x - b.base.x, a.base.z - b.base.z) < 200) continue; const x = a.top.x + a.dir.x * 9, z = a.top.z + a.dir.z * 9, pts = [], r = guide.route(b, x, z, H(a.top.x, a.top.z), 110, 40, pts); if (!r || r.far < 250 || r.far > 3500) continue; let low = 1e9, climb = 0; for (const q of [...pts, [b.base.x, b.base.z]]) { const y = H(...q); low = Math.min(low, y); climb = Math.max(climb, y - low); } if (climb < 15) out.push([a, b, r.far]); } return out; };   // no long pushes uphill
  const here = () => { const l = S.mode === 'lift' && S.ride.l; return l ? [l.top.x + l.dir.x * 9, l.top.z + l.dir.z * 9, H(l.top.x, l.top.z)] : [S.x, S.z, S.y]; };
  let linked = null;
  const TRICKS = [['180 spin', 300, t => t.half > 0, '🌀', 'steer left or right', '← or →'], ['360 spin', 500, t => t.half > 1, '🌀', 'keep steering one way', 'hold ← or →'], ['back flip', 400, t => t.flips && t.back, '🤸', 'tap Back flip', '↓'], ['front flip', 400, t => t.flips && !t.back, '🤸', 'tap Front flip', '↑'], ['grab', 300, t => t.grab, '✊', 'hold Grab', 'hold Space again'], ['flip and a spin in one jump', 800, t => t.flips && t.half, '🤸', 'flip and steer', '↓ and ←'], ['double flip', 1000, t => t.flips > 1, '🤸', 'tap Back flip twice off something big', '↓ twice off something big']];
  // pick one the guide can lead to, new ones first, near ones first
  function find(list, make, not = []) { const pool = [...list].sort(() => Math.random() - .5).map(make).filter(m => !not.includes(m.key)); pool.sort((a, b) => done(a) - done(b)); let near = 2500; for (const m of pool.slice(0, 12)) { near += 500; if (!m.to) return m; const p = guide.plan(m.to.lift || m.to, ...here()); if (p && !m.to.lost && !m.to.off && p.cost < near) return m; } return null; }
  function deal() {
    const old = offers.map(m => m.key), easy = r => /novice|easy|intermediate/.test(r.p.diff), marks = places.filter(p => p.kind === 'mark'), treats = lodges.flatMap(l => (MENUS[l.name] || []).slice(1).filter(s => !s.skip).map(s => [l, s])); linked ||= links();
    const a = find(runs.filter(easy), MAKE.run, old), b = find(runs.filter(r => !easy(r)), MAKE.run, old), last = Math.random() < .35 ? find(TRICKS, MAKE.trick, old) : Math.random() < .4 ? any([MAKE.five, MAKE.gem])() : marks.length && Math.random() < .35 ? find(marks, MAKE.mark) : find(treats, MAKE.snack, old);
    offers = [find(courses(), MAKE.race, old) || courses().length && MAKE.race(any(courses())), a, find(linked, MAKE.link, old), last || MAKE.five(), b].filter(Boolean);
  }

  const worth = m => m.pay * (m.bold ? 2 : 1);
  function step(m) {   // what to do next, in a few words
    if (m.kind === 'race') return m.stage ? `Racing ${m.foe.the}` : `Get to the race start at the top of ${m.to.name}`;
    if (m.kind === 'run') return m.stage ? `Ski ${m.to.name} to the bottom` : `Get to the top of ${m.to.name}`;
    if (m.kind === 'link') return m.stage === 2 ? `Now ski to the ${liftName(m.b)}` : m.stage ? `Ride ${short(m.a)} to the top` : `Ride the ${liftName(m.a)}`;
    if (m.kind === 'trick') return document.body.classList.contains('touch') ? `${m.title}: hop, then ${m.tap}` : `${m.title}: Space, then ${m.keys}`;
    if (m.kind === 'five') return `High five ${FIVES} yetis: ${m.n} of ${FIVES}`; if (m.kind === 'gem') return `Grab snow gems: ${m.n} of ${GEMS}`; return m.title;
  }
  // a mission keeps pointing at its goal until the job is done, not just until you get there
  const kept = new Map(), stay = p => kept.get(p) || kept.set(p, { ...p, place: p, here: () => false }).get(p);
  // the finder arrow leads the way: down the run itself, to the nearest yeti, or along the trail map's plan
  function lead() {
    const m = now; if (!m || m.bold) return; if (m.kind === 'trick') return signs.guideTo(null); const base = { x: 0, z: 0 };
    if (m.kind === 'run' && m.stage) return signs.guideTo({ name: m.to.name, landmark: true, base, place: m.to, here: () => false, aim() { const P = m.pts, j = Math.min(P.length - 1, m.i + 3); return { x: P[j][0], z: P[j][1], far: (P.length - 1 - m.i) * 15 }; } });
    if (m.kind === 'five') return signs.guideTo({ name: 'A yeti', landmark: true, base, place: null, here: () => false, aim() { let b = null; for (const y of strays) { if (y.shy > 0 || y.y > S.y + 4) continue; const d = Math.hypot(y.x - S.x, y.z - S.z); if (d < 700 && (!b || d < b.far)) b = { x: y.x, z: y.z, far: d }; } return b; } });
    if (m.kind === 'gem') return signs.guideTo({ name: 'Snow gems', landmark: true, base, place: null, here: () => false, aim: gemAhead });
    signs.guideTo(m.kind === 'link' && m.stage === 2 ? { ...stay(placeOf(m.b)), direct: true } : stay(m.to));
  }
  function chip() { $('missiontext').textContent = now ? step(now) : 'Missions'; $('mission').classList.toggle('on', !!now); }
  const banner = (a, b, c, win) => { const e = $('banner'), id = ++shown; e.className = win ? 'win' : ''; e.children[0].textContent = a; e.children[1].textContent = b; e.children[2].textContent = c; e.hidden = true; void e.offsetWidth; e.hidden = false; setTimeout(() => { if (id === shown) e.hidden = true; }, win ? 4200 : 2600); };
  function go(stage) { now.stage = stage; chip(); if (now.kind === 'race' && stage) { signs.guideTo(null); race.begin(now.course, now.foe); } else lead(); }
  function start(m) { now = { ...m, bold }; offers = []; close(); if (m.kind === 'link' && S.mode === 'lift' && S.ride.l === m.a) now.stage = 1; go(now.stage); banner('Mission', m.title, `${m.kind === 'race' ? 'Up to ' : ''}${worth(now).toLocaleString('en-US')} skittles`); }
  function pass() { const m = now, n = worth(m), w = who(); if (!done(m)) w.done.push(key(m)); w.missions++; end(); pay(n); banner('Mission passed!', `+${n.toLocaleString('en-US')} skittles`, m.title, true); save(); }
  function end() { if (now?.kind === 'race') race.clear(); if (now && !now.bold) signs.guideTo(null); now = null; offers = []; chip(); }

  function update(dt) {
    if (!now || (t -= dt) > 0) return; t = .15; const m = now, lift = S.mode === 'lift' ? S.ride.l : null; if (m.kind === 'race' && m.stage) return; if (!m.bold && !lift && !signs.trip) lead();   // done looking at something else: lead on
    if (m.kind === 'race') { if (!lift && S.mode === 'ski' && m.pts.slice(0, Math.max(3, Math.ceil(m.pts.length * .35))).some(q => dist(q, S.x, S.z) < (m.to.here(S.x, S.z) ? 40 : 20))) go(1); return; }
    if (m.kind === 'run') {
      if (!m.stage) { if (!lift) { const there = m.to.here(S.x, S.z); const top = Math.max(2, Math.ceil(m.pts.length * .35)); let b = -1, bd = there ? 45 : 14; for (let i = 0; i < top; i++) { const d = dist(m.pts[i], S.x, S.z); if (d < bd) { bd = d; b = i; } } if (b >= 0) { m.i = b; go(1); flash('Now ski to the bottom!'); } } return; }
      let bd = 45, b = -1; for (let j = m.i; j < Math.min(m.pts.length, m.i + 9); j++) { const d = dist(m.pts[j], S.x, S.z); if (d <= bd) { bd = d; b = j; } } if (b >= 0) m.i = b;
      if (m.i >= m.pts.length - 3) return pass();
      const next = m.pts[Math.min(m.pts.length - 1, m.i + 2)]; if (lift || b < 0 && dist(m.pts[m.i], S.x, S.z) > 90 && H(...next) > S.y + 8 || dist(m.pts[m.i], S.x, S.z) > 350) { go(0); if (!lift) flash(`You left ${m.to.name}. Try it again from the top`); }
    } else if (m.kind === 'link') {
      if (m.stage < 2) { if (m.stage && !lift) go(S.home === m.a ? 2 : 0); else if (!m.stage && lift === m.a) go(1); else if (m.stage && lift !== m.a) go(0); return; }
      if (!lift && S.mode === 'ski' && Math.hypot(m.b.base.x - S.x, m.b.base.z - S.z) < 26 || lift === m.b) return pass();
      if (lift || S.home !== m.a) { const again = lift === m.a; go(again ? 1 : 0); if (!again) flash(`No other lifts on the way! Ride ${short(m.a)} again`); }
    } else if (m.kind === 'mark') { if (!lift && m.to.here(S.x, S.z)) pass(); }
  }
  // the finish: a medal for how close you came to the yeti, then the family's times
  let last = null, picking = null;
  function finished(run) {
    const m = now, w = who(), before = times(m), mine = before.find(b => b.me), medal = MEDALS.find(q => run.t <= m.foe.t * q[2]), n = Math.round(m.foe.pay * medal[3] * (m.bold ? 2 : 1)), best = !mine || run.t < mine.t, record = before.length > 0 && run.t < before[0].t;
    if (best) (w.races ||= {})[recKey(m)] = run; if (!done(m)) w.done.push(key(m)); w.missions++; last = { m, run, medal, n, best: best && !!mine, record }; now = null; offers = []; chip(); pay(n); save();
  }
  function podium() {
    const { m, run, medal, n, best, record } = last, box = $('podium'), list = [...times(m), ...(m.foe.look ? [] : [m.foe])].sort((a, b) => a.t - b.t); if (!m) return;
    $('medal').textContent = medal[0]; box.querySelector('h2').textContent = medal[1]; $('racename').textContent = m.to.name; $('mytime').textContent = clock(run.t);
    $('racenote').textContent = [record ? 'New course record!' : best ? 'Your best time yet!' : '', run.missed ? `${run.missed} missed ${run.missed > 1 ? 'gates' : 'gate'}, ${run.missed * 2} seconds added` : 'Every gate clean', `+${n.toLocaleString('en-US')} skittles`].filter(Boolean).join('. ');
    $('times').replaceChildren(...list.slice(0, 6).map(b => { const e = document.createElement('li'), a = document.createElement('b'), c = document.createElement('span'); a.textContent = b.name; c.textContent = clock(b.t); e.append(a, c); if (b.me) e.className = 'me'; return e; }));
    box.hidden = false; $('rerace').focus({ preventScroll: true });
  }
  const shut = () => { $('podium').hidden = true; race.clear(); onClose(); };
  $('rerace').onclick = () => { $('podium').hidden = true; onClose(); now = { ...last.m, foe: last.m.foe.look ? foes(last.m)[0] : last.m.foe, bold: false }; go(1); }; $('newrival').onclick = () => { $('podium').hidden = true; race.clear(); picking = { ...last.m, bold: false, stage: 1 }; box.hidden = false; draw(); $('jobs').firstChild.focus({ preventScroll: true }); }; $('racedone').onclick = shut;
  const lostRace = () => { if (now?.kind === 'race') { go(0); flash(`You left the race. Head back to the top of ${now.to.name}`); } };
  const free = (l, s) => now?.kind === 'snack' && now.lodge.name === l.name && now.snack === s;
  function ate(l, s) { if (free(l, s)) pass(); }
  function five() { if (now?.kind !== 'five') return; now.n++; if (now.n >= FIVES) pass(); else chip(); }

  function trick(t) { if (now?.kind === 'trick' && now.ok(t)) pass(); }
  function gem() { if (now?.kind !== 'gem') return; now.n++; if (now.n >= GEMS) pass(); else chip(); }

  // step two of picking a race: who to race against
  function pickRival() {
    const m = picking; box.querySelector('h2').textContent = `Race down ${m.to.name}`; box.querySelector('p').textContent = 'Who do you want to race?'; $('nowbox').hidden = $('boldbox').hidden = true; $('jobs').hidden = false; $('deal').hidden = !!m.stage; $('deal').textContent = 'A different run';
    $('jobs').replaceChildren(...foes(m).map(f => { const e = document.createElement('button'); e.innerHTML = '<span></span><b></b><u></u>'; e.children[0].textContent = f.icon; e.children[1].textContent = f.title; const i = document.createElement('i'); i.textContent = `${f.says}. ${clock(f.t)}`; e.children[1].append(i); e.children[2].textContent = (f.pay * (bold && !m.stage ? 2 : 1)).toLocaleString('en-US'); e.onclick = () => { picking = null; if (m.stage) { close(); now = { ...m, foe: f }; go(1); } else start({ ...m, foe: f, pay: f.pay, title: `Race ${f.the} down ${m.to.name}` }); }; return e; }));
  }
  function draw() {
    if (picking) return pickRival(); $('deal').textContent = 'Different missions';
    const skied = runs.filter(r => done({ key: 'run:' + r.p.name })).length; box.querySelector('h2').textContent = now ? 'Your mission' : 'Pick a mission'; box.querySelector('p').textContent = now ? '' : skied ? `Runs you have finished here: ${skied}` : 'Finish one for a big skittle payout'; $('nowbox').hidden = !now; $('jobs').hidden = $('boldbox').hidden = $('deal').hidden = !!now;
    if (now) { $('nowtitle').textContent = now.title; $('nowstep').textContent = step(now) === now.title ? '' : `Next: ${step(now)}`; $('nowpay').textContent = `${now.kind === 'race' ? 'Gold pays' : 'Pays'} ${worth(now).toLocaleString('en-US')} skittles${now.bold ? ', no arrows' : ''}`; $('showme').hidden = now.kind === 'trick' || now.kind === 'race' && !!now.stage; $('showme').textContent = now.bold ? 'Show me the way (normal pay)' : 'Show me the way'; return; }
    $('bold').checked = bold; $('jobs').replaceChildren(...offers.map(m => { const e = document.createElement('button'); e.innerHTML = '<span></span><b></b><u></u>'; if (m.kind === 'run') e.children[0].className = shape[m.icon] || 'orange'; else e.children[0].textContent = m.icon; e.children[1].textContent = m.title + (done(m) ? ' again' : ''); e.children[2].textContent = (m.kind === 'race' ? 'up to ' : '') + (m.pay * (bold ? 2 : 1)).toLocaleString('en-US'); e.onclick = () => { if (m.kind !== 'race') return start(m); picking = m; draw(); box.firstElementChild.scrollTop = 0; $('jobs').firstChild.focus({ preventScroll: true }); }; return e; }));
  }
  function open() { onOpen(); if (!now && !offers.length) deal(); box.hidden = false; draw(); ($('jobs').firstChild && !now ? $('jobs').firstChild : $('boardclose')).focus({ preventScroll: true }); }
  function close() { if (!$('podium').hidden) return shut(); picking = null; box.hidden = true; onClose(); }
  $('mission').onclick = open; $('boardclose').onclick = close; $('deal').onclick = () => { if (picking) { const k = picking.key; picking = find(courses(), MAKE.race, [k]) || MAKE.race(any(courses())); } else deal(); draw(); }; $('bold').onchange = () => { bold = $('bold').checked; draw(); };
  $('showme').onclick = () => { now.bold = false; close(); lead(); }; $('giveup').onclick = () => { end(); deal(); draw(); };
  chip();
  return { finished, podium, lostRace, courses, times, foes, restart() { if (now?.kind !== 'race' || !now.stage) return false; go(1); return true; }, open, close, update, free, ate, five, gem, trick, TRICKS, cancel: () => { end(); $('banner').hidden = true; }, helped() { if (now) now.bold = false; }, get now() { return now; }, get shown() { return !box.hidden || !$('podium').hidden; }, get offers() { return offers; }, start, deal, runs, MAKE, links: () => linked ||= links(), placeOf };
}
