import * as THREE from 'three';
import { U, LOD, GLSL, setSun, loadPixels } from './common.js';
import { buildTerrain } from './terrain.js';
import { buildTrees } from './trees.js';
import { buildLifts, buildBuildings, buildRuns, DIFF } from './built.js';
import { makeSkier } from './ski.js';
import { MOUNTAINS, choose, change } from './mountains.js';
import { makeTouch } from './touch.js';
import { makeGuide } from './guide.js';
import { makeSigns } from './signs.js';
import { buildYetis, buildLandmarks } from './fun.js';
import { makePlaces, makeTrailMap } from './trailmap.js';
import { findLodges, makeSnacks } from './snacks.js';
import { makeBag } from './lines.js';
import { makeJudges } from './judges.js';
import { makeRider, buildRope } from './rider.js';
import { makePlayers } from './players.js';
import { makeMissions } from './missions.js';
import { makeGems, makeChime } from './gems.js';
import { makeRace } from './race.js';

const $ = id => document.getElementById(id), EDGE = 3900, V = (x, y, z) => new THREE.Vector3(x, y, z);
const FILES = { core: 'core_h.png', mid: 'mid_h.png', far: 'far_h.png', shade: 'core_shade.webp', mask: 'core_mask.webp', bump: 'core_bump.webp', midTex: 'mid_tex.webp', trees: 'trees.png' };
const pause = () => new Promise(r => setTimeout(r));

async function start() {
  const players = makePlayers(); await players.ready(); const id = await choose(players), mountain = MOUNTAINS[id], DATA = `data/${mountain.data}/`; document.title = `${mountain.name} | Skittle Summit`; document.querySelectorAll('#loading h1, header h1').forEach(e => e.textContent = mountain.name);
  const say = (t, f) => { $('status').textContent = t; $('bar').firstChild.style.width = f * 100 + '%'; };
  const map = await (await fetch(DATA + 'map.json')).json(), races = await fetch(`data/races/${id}.json`).then(r => r.json()).catch(() => []), img = {}; let done = 0; if (map.peak) FILES.peak = 'peak_h.png'; const names = Object.keys(FILES);
  await Promise.all(names.map(async k => { img[k] = await loadPixels(DATA + FILES[k]); say('Loading the mountain', ++done / names.length * .6); }));
  setSun(map.sun); U.sierra.value = mountain.sierra ? 1 : 0; if (mountain.sierra) { U.sunCol.value.setRGB(2.62, 2.34, 1.96); U.skyCol.value.setRGB(.36, .55, .98); }
  // a small copy of the sun map, so the skier darkens in the shade
  const SN = 1024, sunMap = new Uint8Array(SN * SN), sw = img.shade.width; for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) sunMap[j * SN + i] = img.shade.data[(Math.floor((j + .5) * sw / SN) * sw + Math.floor((i + .5) * sw / SN)) * 4];
  const sunAt = (x, z) => { const c = map.coreSize, i = Math.floor((x / c + .5) * SN), j = Math.floor((z / c + .5) * SN); return i < 0 || j < 0 || i >= SN || j >= SN ? 1 : sunMap[j * SN + i] / 255; };
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true, powerPreference: 'high-performance' });
  { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), chip = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; $('nochip').hidden = !/swiftshader|llvmpipe|software|basic render/i.test(chip); }   // drawing without the graphics chip is painfully slow
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .60;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .6, 140000); cam.rotation.order = 'YXZ';
  say('Shaping the snow', .65); await pause();
  const terrain = buildTerrain(map, img, EDGE); scene.add(terrain.group);
  say('Planting trees', .8); await pause();
  const trees = buildTrees(map, img, terrain, EDGE); scene.add(trees.group);
  say('Starting the lifts', .92); await pause();
  const lifts = buildLifts(map, terrain), runs = buildRuns(map, terrain); scene.add(lifts.group, buildBuildings(map, terrain, mountain.data), runs, buildRope(map, terrain));
  const ski = makeSkier({ map, terrain, trees, lifts: lifts.lifts, home: mountain.home }), S = ski.s, rider = makeRider(terrain, sunAt); scene.add(...rider.objects);
  const yetis = buildYetis(map, terrain, trees, ski.inside, ski.chairs), marks = buildLandmarks(map, terrain), found = new Set(); let tossed = 0; scene.add(yetis.group, marks.group);
  let mode = 'ski';
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*1000.,1.); gl_Position=p; }',
    fragmentShader: GLSL + `varying vec3 d; void main(){ vec3 v=normalize(d), c=skyColor(v); vec2 p=v.xz/(v.y+.12);
      float w=smoothstep(.42,.85,fbm(p*vec2(1.1,2.6)+time*.002)+.12*noise(p*9.))*smoothstep(.02,.3,v.y); c=mix(c,vec3(1.3,1.32,1.36),w*mix(.42,.018,sierra));
      c+=vec3(9.,8.,6.5)*smoothstep(.99985,.99995,dot(v,sunDir)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  // ---- viewpoints: eye and target, each (x, z, metres above snow)
  const L = Object.fromEntries(lifts.lifts.map(l => [l.name, l])), on = (x, z, up) => V(x, terrain.height(x, z) + up, z);
  const [lx, lz] = map.places.lodge;
  const by = (l, dx, dz, up) => on(l.top.x + dx, l.top.z + dz, up);
  const down = (l, d, side, up) => on(l.top.x - l.dir.x * d + l.dir.z * side, l.top.z - l.dir.z * d - l.dir.x * side, up);
  const VIEWS = mountain.views({ map, V, on, by, down, L });
  const touch = makeTouch({ onHop: () => { hop = true; }, onShow: () => menu(false) }), menu = v => { document.querySelector('nav').hidden = !v; $('menu').setAttribute('aria-expanded', v); };
  const yaw = { y: 0, p: 0 }, vel = V(0, 0, 0), keys = new Set(); let speed = 60, tween = null, ride = null, drag = null, dragId = null, names_ = false;
  const aim = (from, to) => { const d = to.clone().sub(from); return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; };
  const mark = b => document.querySelectorAll('nav .on').forEach(x => x.classList.remove('on')) || b?.classList.add('on');
  function go(i, now) {
    setMode('fly');
    const [, eye, to] = VIEWS[i], [y, p] = aim(eye, to); ride = null; vel.set(0, 0, 0); mark($('places').children[i]);
    if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.copy(eye); yaw.y = y; yaw.p = p; tween = null; return; }
    let dy = (y - yaw.y) % (2 * Math.PI); if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI;
    tween = { t: 0, a: cam.position.clone(), b: eye, y0: yaw.y, dy, p0: yaw.p, dp: p - yaw.p, lift: Math.min(500, cam.position.distanceTo(eye) * .18) };
  }
  VIEWS.forEach(([n], i) => { const b = document.createElement('button'), k = document.createElement('kbd'); k.textContent = i + 1; b.append(k, n); b.onclick = () => { go(i); $('view').focus(); }; $('places').append(b); });
  for (const l of lifts.lifts) if (l.seat) { const b = document.createElement('button'); b.textContent = 'Ride ' + l.name; b.onclick = () => { setMode('fly'); tween = null; ride = { l, s: 0 }; mark(b); yaw.y = Math.atan2(-l.dir0.x, -l.dir0.z); yaw.p = .12; $('view').focus(); }; $('rides').append(b); }

  // ---- names
  const tags = [], box = $('labels'), tag = (text, p, cls, c) => { const e = document.createElement('span'); e.textContent = text; if (cls) e.className = cls; if (c) e.style.setProperty('--c', c); box.append(e); tags.push({ e, p, cls, w: text.length * 8 + 22 }); };
  for (const p of map.peaks) tag(p.ele ? `${p.name} ${Math.round(p.ele * 3.28084).toLocaleString('en-US')} ft` : p.name, on(...p.p, 30), 'peak');
  if (map.places.rainier) tag('Mt. Rainier', V(map.places.rainier[0], 4500, map.places.rainier[1]), 'peak'); tag(map.places.lodge2 ? 'West lodge' : 'Lodge', on(lx, lz, 22), 'lift'); if (map.places.lodge2) tag('Central lodge', on(...map.places.lodge2, 22), 'lift');
  for (const l of lifts.lifts) tag(l.name || 'Carpet', l.base.clone().lerp(l.top, .5).setY(terrain.height((l.base.x + l.top.x) / 2, (l.base.z + l.top.z) / 2) + 24), 'lift');
  const seen = new Set(); for (const r of map.runs) if (r.name && !seen.has(r.name)) { seen.add(r.name); const q = r.area ? r.pts.reduce((a, p) => [a[0] + p[0] / r.pts.length, a[1] + p[1] / r.pts.length], [0, 0]) : r.pts[r.pts.length >> 1]; tag(r.name, on(...q, 10), '', DIFF[r.diff] || '#c65a11'); }
  for (const m of marks.list) tag(m.name, m.base.clone().setY(m.base.y + m.h + 3), 'lift');
  for (const s of map.sights || []) tag(s.name, on(...s.at, 14), 'sight');
  for (const s of map.spots || []) tag(s.name, on(...s.p, 10), '', DIFF[s.diff]);
  const q = V(0, 0, 0), order = { sight: -1, peak: 0, lift: 1, '': 2 };
  const visible = p => { for (let i = 1; i < 24; i++) { const t = i / 24; q.copy(cam.position).lerp(p, t); if (q.y < terrain.height(q.x, q.z) - 2) return false; } return true; };
  function drawTags() {
    const w = innerWidth, h = innerHeight, used = [];
    for (const t of tags) { t.d = t.p.distanceTo(cam.position); q.copy(t.p).project(cam); t.x = (q.x + 1) / 2 * w; t.y = (1 - q.y) / 2 * h; t.ok = (names_ || t.cls === 'sight' && S.mode === 'lift' && mode === 'ski' && t.d < 1400) && q.z < 1 && t.x > 0 && t.x < w && t.y > 0 && t.y < h && (t.cls === 'peak' || t.d < 3600); }
    for (const t of [...tags].sort((a, b) => order[a.cls] - order[b.cls] || a.d - b.d)) {
      let s = t.ok && !used.some(u => Math.abs(u.x - t.x) < (u.w + t.w) / 2 && Math.abs(u.y - t.y) < 26) && visible(t.p);
      if (s) used.push(t); t.e.style.display = s ? '' : 'none'; if (s) t.e.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
  const setNames = v => { names_ = runs.visible = v; $('names').setAttribute('aria-pressed', v); };
  const setHide = v => document.querySelectorAll('header,nav,footer').forEach(e => e.hidden = v);
  // the button at the bottom and the list on the left make room for the help box, however tall it is
  const foot = document.querySelector('footer'); new ResizeObserver(() => document.documentElement.style.setProperty('--foot', `${foot.offsetHeight}px`)).observe(foot); foot.querySelector('summary').addEventListener('click', () => setTimeout(() => cv.focus()));
  $('names').onclick = () => setNames(!names_); $('hide').onclick = () => setHide(true);

  // ---- a lift that ends on another mountain: cross over, and arrive there
  // Remembered until you get there: a phone short of memory can load the page a second time on the way. Then you arrive without the ride
  let came = null; const there = () => { try { sessionStorage.removeItem('cross'); } catch {} };
  try { came = JSON.parse(sessionStorage.cross || 'null'); if (came && (came.to !== id || Date.now() - came.at > 6e5)) came = null; if (came) { came.ride &&= !came.tries; sessionStorage.cross = JSON.stringify({ ...came, tries: (came.tries || 0) + 1 }); } else there(); } catch {}
  const over = (l, ride) => { bank(); players.save(); $('status').textContent = `Crossing to ${MOUNTAINS[l.to].name}`; $('loading').classList.remove('done'); try { sessionStorage.cross = JSON.stringify({ lift: l.name, ride, to: l.to, at: Date.now() }); history.replaceState(null, '', '#' + l.to); } catch {} setTimeout(() => { renderer.dispose(); renderer.forceContextLoss(); location.reload(); }, 60); };
  const gates = lifts.lifts.filter(l => l.to && !l.seat), nearGate = () => gates.find(l => Math.hypot(l.base.x - S.x, l.base.z - S.z) < 26);
  function arrive() { const l = came && L[came.lift]; if (!l) return begin(0); setMode('ski'); if (came.ride && l.both) ski.board(l, 'end'); else { ski.startAt({ top: l.base, dir: l.dir0.clone().negate(), base: l.base, name: l.name, fast: true, stop: true }); atTop(); flash(`Welcome to ${mountain.name}!`); setTimeout(there, 15000); } rider.clearTracks(); snap = true; flyIn(); came = null; }

  // ---- skiing or flying
  const STARTS = [['Base area', () => ski.startBase()], ...mountain.starts.filter(n => L[n]).map(n => ['Top of ' + n.replace(' Express', ''), () => ski.startAt(L[n])])];
  const camp = V(0, 0, 0), look = V(0, 0, 0), aimAt = V(0, 0, 0); let camH = 0, gazed = null, peek = 0, sightAt = new THREE.Vector3(), snap = true, orbit = 0, orbitP = 0, run = null, runT = 0, hop = false, msgId = 0, msgT = 0;
  // jumping to the top of a lift: sweep up the last stretch of the line, round the side of the station and in behind the skier, so you see where you are
  let swoop = null; const SWOOP = 1.6, calm = matchMedia('(prefers-reduced-motion:reduce)'), landed = () => { swoop = null; document.body.classList.remove('landing'); };
  const arc = ({ a, b, c }, e, to) => { const f = 1 - e; return a.clone().multiplyScalar(f ** 3).addScaledVector(b, 3 * f * f * e).addScaledVector(c, 3 * f * e * e).addScaledVector(to, e ** 3); };
  // the metre cubes around a lift top that have some of the station or its hut in them
  const cube = (x, y, z) => (Math.floor(x) + 4096) * 67108864 + (Math.floor(y) + 512) * 8192 + Math.floor(z) + 4096;
  function bulk(l) {
    if (l.bulk) return l.bulk; const full = l.bulk = new Set(), P = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], c = l.top, R = 26; lifts.group.updateMatrixWorld();
    lifts.group.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh) return; const g = o.geometry, at = g.attributes.position, ix = g.index, n = ix ? ix.count : at.count; if (!g.boundingSphere) g.computeBoundingSphere(); const q = g.boundingSphere; if (o.localToWorld(q.center.clone()).distanceTo(c) > q.radius + R) return;
      for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); const [p, u, v] = P; if (Math.min(...P.map(w => Math.hypot(w.x - c.x, w.z - c.z))) > R) continue;
        const m = Math.min(40, Math.ceil(Math.max(p.distanceTo(u), p.distanceTo(v), u.distanceTo(v)) / .7)); for (let a = 0; a <= m; a++) for (let b = 0; a + b <= m; b++) { const e = a / (m || 1), f = b / (m || 1), h = 1 - e - f; full.add(cube(p.x * h + u.x * e + v.x * f, p.y * h + u.y * e + v.y * f, p.z * h + u.z * e + v.z * f)); } }
    }); return full;
  }
  function flyIn() {
    const l = S.home; landed(); if (!l || S.mode !== 'ski' || S.gone || calm.matches) return; const d = Math.hypot(l.top.x - l.base.x, l.top.z - l.base.z), D = d < 5 ? 200 : Math.min(220, d * .9), end = V(S.x - l.dir.x * 6, S.y + 2.7, S.z - l.dir.z * 6), full = bulk(l);
    const way = (side, wide, high, past) => {   // side: which way round the station
      const at = (b, o, up, low) => { const x = l.top.x - l.dir.x * b - l.dir.z * o * side, z = l.top.z - l.dir.z * b + l.dir.x * o * side; return V(x, Math.max(terrain.height(x, z) + up, low), z); }, w = { t: 0, a: at(D, 16, 34, l.top.y - D * .3), b: at(45, 24 * wide, 12 + high, l.top.y + 4 + high), c: at(-past, 22 * wide, 6 + high, l.top.y + 2 + high), bad: 0 };
      for (let e = .25; e < .99; e += e > .6 ? .015 : .05) { const p = arc(w, e, end), g = terrain.height(p.x, p.z); w.bad += (trees.hit(p.x, p.z, 1) && p.y < g + 16 ? .3 : 0) + Math.max(0, g + 1.5 - p.y) * .3 + (map.buildings.some(k => p.y < g + (k.h || 4) + 3 && ski.inside(p.x, p.z, k.pts)) ? 1 : 0);
        if (e > .5) { let n = 0; for (const [x, y, z] of NEAR) if (full.has(cube(p.x + x, p.y + y, p.z + z))) n++; w.bad += n * .2 + (full.has(cube(p.x, p.y, p.z)) ? 2 : 0); } } return w; };
    let best = null; for (const [wide, high, past] of WAYS) for (const side of [1, -1]) { if (best && best.bad < .1) break; const w = way(side, wide, high, past); if (!best || w.bad < best.bad) best = w; } swoop = best; document.body.classList.add('landing');
  }
  const NEAR = [[1.1, 0, 0], [-1.1, 0, 0], [0, 0, 1.1], [0, 0, -1.1], [0, -1, 0], [0, 1, 0]], WAYS = [[1, 0, 4], [1, 2, 12], [1.5, 0, 4], [1.3, 3, 20], [.7, 2, 24], [1, 2, 30], [.5, 3, 30], [1.6, 4, 40], [1, 12, 4], [.7, 16, 12], [.3, 20, 16], [2, 6, 12]];
  function sweep(dt) {
    if (S.mode !== 'ski' || snap && swoop.t) return void landed(); swoop.t += dt; const u = swoop.t / SWOOP; if (u >= 1) return void landed();
    const e = 1 - (1 - u) ** 2.4, p = arc(swoop, e, camp); p.y = Math.max(p.y, terrain.height(p.x, p.z) + 1.5); return [p, V(S.x, S.y + 1, S.z).lerp(look, e ** 4)];
  }
  function begin(i) { there(); setMode('ski'); ski.leaveLift(); STARTS[i][1](); atTop(); rider.clearTracks(); snap = true; flyIn(); mark($('starts').children[i]); cv.focus(); }
  STARTS.forEach(([n], i) => { const b = document.createElement('button'), k = document.createElement('kbd'); k.textContent = i + 1; b.append(k, n); b.onclick = () => begin(i); $('starts').append(b); });
  function setMode(m) { if (m === mode) return; mode = m; landed(); tween = ride = null; vel.set(0, 0, 0); keys.clear(); touch.clear(); if (m === 'ski') snap = true; else { U.focus.value.w = 0; terrain.focus(0, 0, false); ski.leaveLift(); yaw.p = Math.max(-.6, cam.rotation.x); yaw.y = cam.rotation.y; } mark(); document.body.dataset.mode = m; rider.objects.forEach(o => o.visible = m === 'ski'); $('mode').lastChild.textContent = m === 'ski' ? 'Fly around' : 'Back to skiing'; }
  // each player has their own jar of skittles
  let shown = 0, awardId = 0, counted = 0;
  const jar = () => players.now.skittles, showJar = () => { $('jar').textContent = jar().toLocaleString('en-US'); $('whose').textContent = players.now.name; $('hud').style.setProperty('--jacket', players.now.coat); };
  const bank = () => { players.now.skittles += S.sprinkles - counted; counted = S.sprinkles; players.save(); showJar(); };
  // hitting things spills skittles: 10 for a crash, a bonked yeti or a yeti toss, but the jar never goes below empty
  let spilled = S.crashes + S.tosses;
  function spill() {
    bank(); const n = Math.min(10, jar()); if (n <= 0) return; players.now.skittles -= n; players.save(); showJar(); rider.sprinkle(S, n);
    const e = document.createElement('div'); e.className = 'pop lost'; e.textContent = '-' + n; e.style.fontSize = '44px'; e.style.left = '50%'; $('hud').append(e); setTimeout(() => e.remove(), 1300);
  }
  function award(a) {
    bank(); rider.sprinkle(S, Math.min(190, a.n));
    const e = document.createElement('div'); e.className = 'pop'; e.textContent = '+' + a.n; e.style.fontSize = Math.min(88, 26 + Math.sqrt(a.n) * 5.5) + 'px'; e.style.left = 50 + (shown++ % 2 ? 9 : -9) + '%'; $('hud').append(e); setTimeout(() => e.remove(), 1300);
    const good = a.turn || 0; if (good) $('last').textContent = a.n; if (good >= 100) flash('Perfect turn!'); else if (good >= 70) flash('Steep and smooth!');
  }
  const flash = t => { msgT = 1.8; $('msg').textContent = t; $('msg').className = 'note'; };
  S.wear = players.now.wear; let owner = players.index; players.onChange = () => { if (owner !== players.index) { owner = players.index; missions.cancel(); } counted = S.sprinkles; S.wear = players.now.wear || 0; rider.dress(players.now); showJar(); }; rider.dress(players.now); showJar();
  $('mode').onclick = () => { setMode(mode === 'ski' ? 'fly' : 'ski'); cv.focus(); }; const who = () => { if (isTouch()) menu(false); players.open(() => { keys.clear(); touch.clear(); hop = false; cv.focus(); }); }; $('jacket').onclick = who;
  const hungry = () => { const m = missions.now; return m?.kind === 'snack' && snacks.nearby()?.name === m.lodge.name; };   // on a snack mission the counter comes before the lift
  const useLift = () => { if (S.mode === 'lift') return ski.unload(), snap = true, flyIn(); const gate = S.mode === 'ski' && nearGate(); if (gate) return over(gate, true); const l = S.mode === 'ski' && !hungry() && ski.nearLift(); if (l) { ski.board(l); mark(); } else if (S.mode === 'ski') { const d = snacks.nearby(); if (d) snacks.open(d); } };
  const again = () => { if (missions.restart()) return; ski.leaveLift(); S.home ? ski.startAt(S.home) : ski.startBase(); atTop(); rider.clearTracks(); snap = true; flyIn(); };
  const SHAPE = { novice: 'green', easy: 'green', intermediate: 'blue', advanced: 'black', expert: 'black two', extreme: 'black two' };
  const guide = makeGuide({ map, terrain, chairs: ski.chairs, inside: ski.inside, bases: mountain.bases, landmarks: marks.list }), visited = new Set();
  const quip = makeBag(), met = how => { if (how === 'five') { S.sprinkles += 10; award({ n: 10 }); flash(quip('five')); missions.five(); } else { flash(quip('bonk')); if (S.snack !== 'star') spill(); } };
  const signs = makeSigns({ guide, gates: lifts.lifts.filter(l => l.to && !l.seat).map(l => ({ sign: `Gondola to ${MOUNTAINS[l.to].name}`, name: l.name, base: l.base, h: 9 })), landmarks: marks.list, ski, terrain, cam, shape: SHAPE, visible, onFound(p) { const first = p.kind === 'run' && !visited.has(p.name); visited.add(p.name); if (first) { S.sprinkles += 25; award({ n: 25 }); } if (p.kind !== 'mark') flash(p.kind === 'run' ? `You found ${p.name}!` : p.kind === 'snack' ? `${p.name}: time for a snack` : `Here is the ${p.name}`); } });
  // the trail map and the snack counter: the mountain waits while they are open
  const lodges = findLodges({ map, ski, trees, names: mountain.snacks || [], guide }), places = makePlaces({ map, ski, terrain, landmarks: marks.list.filter(m => !m.house), lodges });
  const back = () => { keys.clear(); touch.clear(); hop = false; cv.focus(); };
  const chart = makeTrailMap({ map, img, ski, places, names: SHAPE, facing: () => S.mode === 'lift' || flown ? S.h : cam.rotation.y, trip: () => signs.trip && 'place' in signs.trip ? signs.trip.place : signs.trip, onClose: back, onGo: p => { missions.helped(); signs.guideTo(p); },
    plan: p => { const r = S.mode === 'lift' ? S.ride.l : null; return guide.plan(p.lift || p, r ? r.top.x + r.dir.x * 9 : S.x, r ? r.top.z + r.dir.z * 9 : S.z, r ? r.top.y : S.y, true); } });
  const snacks = makeSnacks({ ski, lodges, jar: () => jar(), flash: t => flash(t), onClose: back, spend: n => { players.now.skittles -= n; players.save(); showJar(); }, board: () => players.now.ride === 'board', free: (l, s) => missions.free(l, s), onEat: (l, s) => missions.ate(l, s), home() { begin(0); flash('The shuttle dropped you at the base'); } });
  // in the air the phone buttons do tricks, so they say so
  let airy = false; const flipKeys = () => { const a = S.mode === 'ski' && !!S.jump && !S.jump.toss && S.air > .05 && (S.sky > .58 || S.jump.goal > 0); if (a === airy) return; airy = a; document.body.classList.toggle('air', a); for (const [k, t, f] of [['hop', 'Hop', 'Grab'], ['brake', 'Brake', 'Back flip'], ['go', 'Go', 'Front flip']]) document.querySelector(`#touch [data-hold=${k}]`).textContent = a ? f : t; };
  const judges = makeJudges({ ski, who: () => players.now, save: () => players.save(), onTrick: t => missions.trick(t), touch: () => isTouch(), pay: n => { S.sprinkles += n; award({ n }); }, note: k => chime.note(k), tada: () => chime.tada() });
  const chime = makeChime(), race = makeRace({ scene, cam, ski, terrain, trees, strays: yetis.strays, rider, chime, flash: t => flash(t), onLost: () => missions.lostRace(), onStart() { landed(); snap = true; rider.clearTracks(); keys.clear(); touch.clear(); hop = false; },
    onDone: Object.assign(run => { chime.tada(); missions.finished(run); }, { show: () => missions.podium() }) });
  const missions = makeMissions({ race, yetiTimes: races, all: () => players.list, trees, area: id, ski, terrain, guide, places, lodges, signs, strays: yetis.strays, gemAhead: () => gems.next(), who: () => players.now, save: players.save, flash: t => flash(t), shape: SHAPE, onClose: back, onOpen() { if (isTouch()) menu(false); if (mode !== 'ski') setMode('ski'); }, pay: n => { S.sprinkles += n; award({ n }); } });
  // snow gems: a chime each, climbing as you string them together
  const tick = document.createElement('div'); tick.className = 'gem'; tick.hidden = true; $('hud').append(tick); let tickT = 0;
  const gems = makeGems({ map, terrain, trees, ski, onGem(n, combo, big) { S.sprinkles += n; bank(); chime.note(combo - 1); tick.textContent = `+${n}` + (combo > 2 ? `  ${combo} in a row` : ''); tick.classList.toggle('big', !!big); tick.hidden = false; tick.style.animation = 'none'; void tick.offsetWidth; tick.style.animation = ''; tickT = 1.1; missions.gem(); },
    onLine(n, all) { S.sprinkles += n; award({ n }); chime.tada(); flash(`All ${all} gems!`); } }); scene.add(gems.group);
  const heard = () => { $('sound').lastChild.textContent = chime.on ? 'Sound is on' : 'Sound is off'; }; heard(); $('sound').onclick = () => { chime.toggle(); heard(); cv.focus(); };
  let flown = false; const showMap = () => { menu(isTouch() ? false : !document.querySelector('nav').hidden); flown = mode !== 'ski'; if (flown) setMode('ski'); chart.open(); }; $('mapbtn').onclick = showMap;
  const atTop = () => S.home ? signs.arrive(S.home) : signs.clear(); let arrivals = 0;
  // a lift station between the camera and the skier: come in closer, so you never look at the inside of a wall
  const sight = new THREE.Raycaster(), eye0 = V(0, 0, 0), toCam = V(0, 0, 0), side = V(0, 0, 0);
  function clearView() {
    eye0.set(S.x, S.y + 1.3, S.z); toCam.copy(aimAt).sub(eye0); const len = toCam.length(); toCam.divideScalar(len); side.set(toCam.z, 0, -toCam.x).normalize(); let free = len;
    for (const it of lifts.stations.list) { if (Math.hypot(it.p.x - S.x, it.p.z - S.z) > 32) continue; for (const k of [0, -.7, .7]) { sight.set(k ? eye0.clone().addScaledVector(side, k) : eye0, toCam); sight.near = 0; sight.far = len + .6; const h = sight.intersectObject(it.main, false)[0]; if (h) free = Math.min(free, h.distance - .6); } }
    if (free < len) { free = Math.max(1.9, free); aimAt.copy(eye0).addScaledVector(toCam, free); }
  }
  function skiCamera(dt) {
    if (S.arrivals !== arrivals) { arrivals = S.arrivals; snap = true; atTop(); there(); }
    const onLift = S.mode === 'lift', v = Math.hypot(S.vx, S.vz);
    if (S.gone) { const l = S.gone; S.gone = null; S.hold = true; over(l, false); }
    if (onLift) { S.ride.l.seat(S.ride.s, q, S.ride.back); S.x = q.x; S.y = q.y - .45; S.z = q.z; S.vx = S.vz = 0; }
    rider.update(S, dt); U.focus.value.set(S.x, S.y + 1, S.z, 1);
    // follow where you are going, not every twitch of the skis
    let want = S.h; if (!onLift && v > 3 && S.jump && Math.abs(S.jump.spin) > .5) want = Math.atan2(-S.vx, -S.vz); else if (!onLift && v > 3) { let d = Math.atan2(-S.vx, -S.vz) - S.h; d = Math.atan2(Math.sin(d), Math.cos(d)); want = S.h + (Math.abs(d) < 1.6 ? d * .5 : 0); }
    if (snap || onLift) camH = want; let d = want - camH; d = Math.atan2(Math.sin(d), Math.cos(d)); camH += d * Math.min(1, dt * (S.mode === 'crash' ? .6 : 3.2));
    const view = onLift && S.sight; if (view !== gazed) { gazed = view; if (view) flash(view.say); }
    if (!drag && view) { let d = Math.atan2(-(view.at[0] - S.x), -(view.at[1] - S.z)) - camH - orbit; d = Math.atan2(Math.sin(d), Math.cos(d)); orbit += d * (1 - Math.exp(-dt * 1.1)); orbitP += ((view.up || 0) - orbitP) * (1 - Math.exp(-dt)); }   // turn to the view
    else if (!drag) { orbit *= Math.exp(-dt * 1.4); orbitP *= Math.exp(-dt * 1.4); }
    const a = camH + orbit, back = onLift ? 6.5 : 6.2 + v * .11, high = (onLift ? 1.6 : 2.7 + v * .035) + orbitP * 7;
    aimAt.set(S.x + Math.sin(a) * back, S.y + high - (S.mode === 'ski' ? terrain.height(S.x, S.z) - terrain.base(S.x, S.z) : 0) * .8, S.z + Math.cos(a) * back); const floor = terrain.height(aimAt.x, aimAt.z) + 1.3; aimAt.y = Math.max(aimAt.y, floor);
    if (!onLift) clearView();
    if (snap) camp.copy(aimAt); else { const k = 1 - Math.exp(-dt * 9); camp.x += (aimAt.x - camp.x) * k; camp.z += (aimAt.z - camp.z) * k; camp.y += (aimAt.y - camp.y) * (1 - Math.exp(-dt * 7)); }
    // on a lift: ride outside the chair and below the tower arms, locked to the cable so it never drifts into them
    if (onLift) { const rd = S.ride.l.dirAt(S.ride.s), rk = S.ride.back ? -1 : 1, sx = -rd.z * rk, sz = rd.x * rk, w = 2.25 * Math.cos(orbit); camp.set(aimAt.x + sx * w, Math.min(aimAt.y, S.y + .35), aimAt.z + sz * w);
      peek += ((view ? 1 : 0) - peek) * (1 - Math.exp(-dt * 1.6)); if (peek > .01) { const k = peek * peek * (3 - 2 * peek), vx = -Math.sin(a), vz = -Math.cos(a), out = S.ride.back ? 9 : 2.6; camp.x += (S.x + vx * out - camp.x) * k; camp.z += (S.z + vz * out - camp.z) * k; camp.y += (S.y + 1.2 - camp.y) * k; } } else peek = 0;   // out of the window at a view
    camp.y = Math.max(camp.y, terrain.height(camp.x, camp.z) + .9);
    const ahead = 5 + v * .3, gy = terrain.height(S.x - Math.sin(a) * ahead, S.z - Math.cos(a) * ahead); aimAt.set(S.x - Math.sin(a) * ahead, onLift ? S.y + .6 : Math.max(S.y - ahead * .75, Math.min(S.y + 2, gy + 1)), S.z - Math.cos(a) * ahead);
    if (peek > .01 && view) { const k = peek * peek * (3 - 2 * peek), q = view.at; aimAt.lerp(sightAt.set(q[0], terrain.base(...q), q[1]), k); }
    if (snap || onLift) look.copy(aimAt); else look.lerp(aimAt, 1 - Math.exp(-dt * 8)); const s = swoop && sweep(dt); snap = false;
    if (s) { cam.position.copy(s[0]); cam.lookAt(s[1]); } else { cam.position.copy(camp); cam.lookAt(look); } const fl = Math.hypot(look.x - camp.x, look.z - camp.z) || 1; terrain.focus(camp.x + (look.x - camp.x) / fl * 45, camp.z + (look.z - camp.z) / fl * 45, true); const fov = 60 - 24 * peek + Math.min(14, Math.max(0, v - 8) * .8); if (Math.abs(fov - cam.fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  }
  let gritT = 0, snapped = 0;
  function gear(dt) {   // how the skis are holding up, saved with the player
    if (S.rock && (gritT -= dt) <= 0) { gritT = .07; chime.scrape(.05 + Math.min(.08, S.speed * .005)); } if (S.broke !== snapped) { snapped = S.broke; chime.scrape(.5, true); }
    if (Math.abs(S.wear - players.now.wear) > .01 || S.wear !== players.now.wear && !S.rock) { players.now.wear = S.wear; players.save(); }
    const what = players.now.ride === 'board' ? 'Board' : 'Skis', n = Math.round(S.wear * 100), e = $('gear'); e.hidden = n < 1; if (n) { e.firstElementChild.textContent = S.wear >= 1 ? 'Slow loaners: get new ones at a lodge' : `${what} ${n}% damaged`; e.style.setProperty('--w', n + '%'); e.className = n > 66 ? 'bad' : ''; }
  }
  function hud(dt) {
    $('speed').textContent = Math.round(S.speed * 2.23694); $('drop').textContent = Math.round(S.drop * 3.28084).toLocaleString('en-US'); $('best').textContent = Math.round(S.top * 2.23694); $('crashes').textContent = S.crashes; $('crashword').textContent = S.crashes === 1 ? 'crash' : 'crashes';
    if ((runT -= dt) < 0) { runT = .2; const r = S.mode === 'ski' ? ski.runAt(run) : null; if (r !== run) { run = r; $('run').hidden = !r; if (r) { $('run').lastElementChild.textContent = r.name; $('run').firstElementChild.className = SHAPE[r.diff] || 'orange'; } }
      const l = S.mode === 'ski' && !hungry() && ski.nearLift(); const food = !l && snacks.nearby(); const gate = S.mode === 'ski' && nearGate(); $('prompt').hidden = !(gate || l || food || S.mode === 'lift'); $('prompt').lastElementChild.textContent = S.mode === 'lift' ? ski.midStop() ? S.ride.l.both ? `Get off at ${ski.midStop().name}` : 'Get off at the mid station' : S.ride.l.both ? `Riding to ${S.ride.back ? S.ride.l.both : MOUNTAINS[S.ride.l.to].name}. Skip ahead` : `Riding ${S.ride.l.name}. Skip to the top` : gate ? `Ride the gondola to ${MOUNTAINS[gate.to].name}` : l ? l.both ? `Ride the gondola to ${MOUNTAINS[l.to].name}` : `Ride ${l.name}` : food ? marks.list.some(m => m.house && m.name === food.name) ? `Stop in at ${food.name}` : `Get a snack at ${food.name}` : ''; }
    gear(dt); if (S.crashes + S.tosses !== spilled) { if (S.crashes + S.tosses > spilled) spill(); spilled = S.crashes + S.tosses; }
    snacks.tick(dt); race.update(dt); missions.update(dt); judges.update(dt); flipKeys(); if ((tickT -= dt) < 0) tick.hidden = true;
    for (const m of marks.list) if (!found.has(m) && S.mode === 'ski' && Math.hypot(m.base.x - S.x, m.base.z - S.z) < 16) { found.add(m); S.sprinkles += 100; award({ n: 100 }); flash(`You found ${m.house ? '' : 'the '}${m.name}!`); }
    if (S.award && S.award.id !== awardId) { awardId = S.award.id; const twice = S.snack === 'double'; if (twice) S.sprinkles += S.award.n; award({ n: S.award.n * (twice ? 2 : 1), turn: S.award.n }); }
    if (S.msg && S.msg.id !== msgId) { msgId = S.msg.id; msgT = S.msg.kind === 'crash' ? 2.6 : 2; $('msg').textContent = S.msg.text; $('msg').className = S.msg.kind; } msgT -= dt; $('msg').hidden = msgT <= 0;
  }

  // ---- input
  const cv = $('view'), isTouch = () => document.body.classList.contains('touch');
  $('menu').onclick = () => menu(document.querySelector('nav').hidden); $('change').onclick = change; $('again').onclick = () => { again(); cv.focus(); };
  document.querySelector('nav').addEventListener('click', e => { if (isTouch() && e.target.closest('button') ) menu(false); });
  cv.onpointerdown = e => { if (drag) return; if (isTouch()) menu(false); drag = [e.clientX, e.clientY]; dragId = e.pointerId; cv.setPointerCapture(e.pointerId); cv.focus(); };
  cv.onpointermove = e => { if (!drag || e.pointerId !== dragId) return; const k = .0032; if (mode === 'ski') { orbit += (e.clientX - drag[0]) * k * 1.6; orbitP = Math.max(-.3, Math.min(1.6, orbitP + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY]; return; } yaw.y += (e.clientX - drag[0]) * k; yaw.p = Math.max(-1.5, Math.min(1.5, yaw.p + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY]; tween = null; };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId === dragId) drag = null; };
  cv.addEventListener('wheel', e => { e.preventDefault(); speed = Math.max(8, Math.min(500, speed * Math.exp(-e.deltaY * .0012))); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; const open = players.shown ? players : chart.shown ? chart : snacks.shown ? snacks : missions.shown ? missions : null;
    if (open) { if (!e.repeat && (k === 'Escape' || k === 'KeyM' && open === chart && e.target !== $('find') || k === 'KeyF' && open === snacks || k === 'KeyG' && open === missions)) open.close(); return; }
    if (mode === 'ski') { if (/^Digit[1-9]$/.test(k)) return STARTS[+k[5] - 1] && begin(+k[5] - 1);
      if (k === 'Space') { e.preventDefault(); keys.add(k); if (!e.repeat) hop = true; return; } if (k === 'KeyF') return e.repeat || useLift(); if (k === 'KeyR') return again(); if (k === 'KeyL') return e.repeat || signs.next(); }
    if (k === 'KeyG') return e.repeat || missions.open();
    if (e.repeat && /Key[VC]/.test(k)) return; if (k === 'KeyV') return setMode(mode === 'ski' ? 'fly' : 'ski'); if (k === 'KeyC' && mode === 'ski') { e.preventDefault(); return who(); }
    if (/^Digit[1-9]$/.test(k) && VIEWS[+k[5] - 1]) return go(+k[5] - 1);
    if (e.repeat && /Key[NH]/.test(k)) return;
    if (k === 'KeyM') return e.repeat || showMap(); if (k === 'KeyN') setNames(!names_); else if (k === 'KeyH') setHide(!document.querySelector('nav').hidden);
    if (/^(Key[WASDQE]|Arrow|Shift)/.test(k)) { keys.add(k); if (!/^Shift/.test(k)) { tween = ride = null; if (mode === 'fly') mark(); } if (/^Arrow/.test(k)) e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

  // sharpness: start with a sensible number of pixels, then ease off until it runs smoothly
  const best = Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(2.6e6 / (innerWidth * innerHeight)))); let ratio = best, tries = 0, was = 0, spent = 0, times = [], settled = false;
  try { ratio = Math.min(best, +sessionStorage.sharp || best); LOD.k = +sessionStorage.far || 1; } catch {}
  function pace(raw) {
    if (document.visibilityState !== 'visible' || raw > 1.5) { times = []; spent = 0; return; } if (settled) return; times.push(raw); spent += raw; if (times.length < 50 && (spent < 2.5 || times.length < 6)) return;
    const mid = times.sort((a, b) => a - b)[times.length >> 1]; times = []; spent = 0; if (mid < .02) { was = 0; return; }   // 50 frames a second is smooth
    if (was && mid > was * .93 && ++tries > 1) { settled = true; ratio = best; if (Math.abs(mid - 1 / 30) < .001) LOD.k = 1; }   // fewer pixels do not help, as when a phone saves power: stop, and stay sharp
    else if (ratio > .6) { was = mid; ratio = Math.max(.6, ratio * .8); LOD.k = Math.max(.5, LOD.k * .8); } else settled = true;
    size(); try { sessionStorage.sharp = ratio; sessionStorage.far = LOD.k; } catch {} }
  const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  let redo = false; addEventListener('resize', () => { size(); redo = true; }); size(); document.body.dataset.mode = 'ski'; arrive();
  $('prompt').onclick = () => { useLift(); cv.focus(); };

  const has = (...k) => k.some(x => keys.has(x)) ? 1 : 0, COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], want = V(0, 0, 0), up = V(0, 1, 0);
  let last = performance.now(), clock = 0;
  function frame(now) {
    const raw = (now - last) / 1000, dt = Math.max(0, Math.min(raw, .1)); last = now; if ((chart.shown || snacks.shown || players.shown || missions.shown) && !redo) { requestAnimationFrame(frame); return; } redo = false; clock += dt; U.time.value = clock;
    if (S.tosses !== tossed) { tossed = S.tosses; yetis.toss(...S.toss); } yetis.update(dt, cam, S, met); gems.group.visible = !race.busy; if (!race.busy) gems.update(dt, cam, mode === 'ski', renderer.domElement.height);
    const T = touch.held; if (mode === 'fly' && (touch.pad.x || touch.pad.y || T.has('up') || T.has('down')) && (tween || ride)) { tween = ride = null; mark(); }
    if (mode === 'ski') {
      if (!swoop || swoop.t > SWOOP * .7) { ski.step(dt, race.locked ? { steer: 0, go: 0, brake: 0, hop: false } : { steer: Math.max(-1, Math.min(1, has('KeyA', 'ArrowLeft') - has('KeyD', 'ArrowRight') - touch.pad.x)), go: has('KeyW', 'ArrowUp') || +touch.held.has('go'), brake: has('KeyS', 'ArrowDown') || +touch.held.has('brake'), hop, grab: has('Space') || +touch.held.has('hop') }); hop = false; } skiCamera(dt); hud(dt); yaw.y = cam.rotation.y; yaw.p = cam.rotation.x;
    } else if (tween) {
      tween.t = Math.min(1, tween.t + dt / 2.6); const k = tween.t ** 2 * (3 - 2 * tween.t); cam.position.lerpVectors(tween.a, tween.b, k); cam.position.y += Math.sin(Math.PI * k) * tween.lift;
      yaw.y = tween.y0 + tween.dy * k; yaw.p = tween.p0 + tween.dp * k; if (tween.t === 1) tween = null;
    } else if (ride) {
      ride.s += ride.l.speed * 2 * dt; ride.l.seat(ride.s, cam.position); if (ride.s >= ride.l.total) { ride = null; mark(); }
    } else {
      cam.rotation.set(yaw.p, yaw.y, 0); const v = speed * (has('ShiftLeft', 'ShiftRight') || T.has('fast') ? 4 : 1);
      want.set(has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + touch.pad.x, 0, has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') - touch.pad.y).applyQuaternion(cam.quaternion).addScaledVector(up, has('KeyE') - has('KeyQ') + T.has('up') - T.has('down')); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(v);
      vel.lerp(want, 1 - Math.exp(-dt * 6)); cam.position.addScaledVector(vel, dt);
      cam.position.x = Math.max(-7000, Math.min(7000, cam.position.x)); cam.position.z = Math.max(-7000, Math.min(7000, cam.position.z)); cam.position.y = Math.min(cam.position.y, 5000);
    }
    lifts.tick(dt, cam.position, S.mode === 'lift' && S.ride);   // after the rider has moved, so the two never part
    if (mode === 'fly') { cam.position.y = Math.max(cam.position.y, terrain.height(cam.position.x, cam.position.z) + 2.6); cam.rotation.set(yaw.p, yaw.y, 0); if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); } }
    cam.updateMatrixWorld();
    pace(raw);   // before drawing: a new size wipes the picture
    terrain.update(cam.position); trees.update(cam.position); renderer.render(scene, cam); drawTags(); signs.update(dt, mode === 'ski');
    if ((now / 250 | 0) !== ((now - raw * 1000) / 250 | 0)) $('where').textContent = `${Math.round((mode === 'ski' ? S.y : cam.position.y) * 3.28084).toLocaleString('en-US')} ft, facing ${COMPASS[Math.round(((-yaw.y * 180 / Math.PI) % 360 + 360) / 45) % 8]}`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame); say('Ready', 1); $('loading').classList.add('done'); setHide(false); touch.start();
  window.lookTest = { treeHit: trees.hit, flyIn, race, judges, pace, sharp: () => [ratio, LOD.k], gems, chime, missions, players, rider, guide, chart, snacks, lodges, places, yetis, marks, signs, touch, skiCamera, ski, map, lifts, begin, setMode, terrain, trees_: trees, go, setNames, setHide, cam, yaw, renderer, trees: trees.count, ready: true };
}
start().catch(e => { console.error(e); $('status').textContent = 'The mountain could not load: ' + e.message; });
