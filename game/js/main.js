import * as THREE from 'three';
import { U, GLSL, setSun, loadPixels } from './common.js';
import { buildTerrain } from './terrain.js';
import { buildTrees } from './trees.js';
import { buildLifts, buildBuildings, buildRuns, DIFF } from './built.js';

const $ = id => document.getElementById(id), DATA = 'data/alpental/', EDGE = 3900, V = (x, y, z) => new THREE.Vector3(x, y, z);
const FILES = { core: 'core_h.png', mid: 'mid_h.png', far: 'far_h.png', shade: 'core_shade.webp', mask: 'core_mask.webp', bump: 'core_bump.webp', midTex: 'mid_tex.webp', trees: 'trees.png' };
const pause = () => new Promise(r => setTimeout(r));

async function start() {
  const say = (t, f) => { $('status').textContent = t; $('bar').firstChild.style.width = f * 100 + '%'; };
  const map = await (await fetch(DATA + 'map.json')).json(), img = {}; let done = 0; const names = Object.keys(FILES);
  await Promise.all(names.map(async k => { img[k] = await loadPixels(DATA + FILES[k]); say('Loading the mountain', ++done / names.length * .6); }));
  setSun(map.sun);
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .60;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 2, 140000); cam.rotation.order = 'YXZ';
  say('Shaping the snow', .65); await pause();
  const terrain = buildTerrain(map, img, EDGE); scene.add(terrain.group);
  say('Planting trees', .8); await pause();
  const trees = buildTrees(map, img, terrain, EDGE); scene.add(trees.group);
  say('Starting the lifts', .92); await pause();
  const lifts = buildLifts(map, terrain), runs = buildRuns(map, terrain); scene.add(lifts.group, buildBuildings(map, terrain), runs);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*1000.,1.); gl_Position=p; }',
    fragmentShader: GLSL + `varying vec3 d; void main(){ vec3 v=normalize(d), c=skyColor(v); vec2 p=v.xz/(v.y+.12);
      float w=smoothstep(.42,.85,fbm(p*vec2(1.1,2.6)+time*.002)+.12*noise(p*9.))*smoothstep(.02,.3,v.y); c=mix(c,vec3(1.3,1.32,1.36),w*.42);
      c+=vec3(9.,8.,6.5)*smoothstep(.99985,.99995,dot(v,sunDir)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  // ---- viewpoints: eye and target, each (x, z, metres above snow)
  const L = Object.fromEntries(lifts.lifts.map(l => [l.name, l])), on = (x, z, up) => V(x, terrain.height(x, z) + up, z);
  const [lx, lz] = map.places.lodge, [rx, rz] = map.places.rainier, E = L['Edelweiss'], A = L['Armstrong Express'], I = L['Internationale'];
  const by = (l, dx, dz, up) => on(l.top.x + dx, l.top.z + dz, up);
  const down = (l, d, side, up) => on(l.top.x - l.dir.x * d + l.dir.z * side, l.top.z - l.dir.z * d - l.dir.x * side, up);
  const VIEWS = [
    ['Parking lot', on(...map.places.lot, 8), on(I.top.x + 500, I.top.z + 150, 40)],
    ['Trail map view', V(1750, 2050, -1500), on(-350, 150, -120)],
    ['Top of Armstrong', down(A, 70, 9, 17), on(lx, lz, 60)],
    ['Top of Edelweiss', by(E, 70, -40, 22), on(lx + 100, lz + 60, -150)],
    ['Top of Internationale', by(I, 30, 15, 8), on(lx, lz + 40, 40)],
    ['Mt. Rainier', by(E, 60, -160, 260), V(rx, 3000, rz)],
  ];
  const yaw = { y: 0, p: 0 }, vel = V(0, 0, 0), keys = new Set(); let speed = 60, tween = null, ride = null, drag = null, names_ = false;
  const aim = (from, to) => { const d = to.clone().sub(from); return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; };
  const mark = b => document.querySelectorAll('nav .on').forEach(x => x.classList.remove('on')) || b?.classList.add('on');
  function go(i, now) {
    const [, eye, to] = VIEWS[i], [y, p] = aim(eye, to); ride = null; vel.set(0, 0, 0); mark($('places').children[i]);
    if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.copy(eye); yaw.y = y; yaw.p = p; tween = null; return; }
    let dy = (y - yaw.y) % (2 * Math.PI); if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI;
    tween = { t: 0, a: cam.position.clone(), b: eye, y0: yaw.y, dy, p0: yaw.p, dp: p - yaw.p, lift: Math.min(500, cam.position.distanceTo(eye) * .18) };
  }
  VIEWS.forEach(([n], i) => { const b = document.createElement('button'), k = document.createElement('kbd'); k.textContent = i + 1; b.append(k, n); b.onclick = () => { go(i); $('view').focus(); }; $('places').append(b); });
  for (const l of lifts.lifts) if (l.seat) { const b = document.createElement('button'); b.textContent = 'Ride ' + l.name; b.onclick = () => { tween = null; ride = { l, s: 0 }; mark(b); yaw.y = Math.atan2(-l.dir.x, -l.dir.z); yaw.p = .12; $('view').focus(); }; $('rides').append(b); }

  // ---- names
  const tags = [], box = $('labels'), tag = (text, p, cls, c) => { const e = document.createElement('span'); e.textContent = text; if (cls) e.className = cls; if (c) e.style.setProperty('--c', c); box.append(e); tags.push({ e, p, cls, w: text.length * 8 + 22 }); };
  for (const p of map.peaks) tag(p.ele ? `${p.name} ${Math.round(p.ele * 3.28084).toLocaleString('en-US')} ft` : p.name, on(...p.p, 30), 'peak');
  tag('Mt. Rainier', V(rx, 4500, rz), 'peak'); tag('Lodge', on(lx, lz, 22), 'lift');
  for (const l of lifts.lifts) tag(l.name, l.base.clone().lerp(l.top, .5).setY(terrain.height((l.base.x + l.top.x) / 2, (l.base.z + l.top.z) / 2) + 24), 'lift');
  const seen = new Set(); for (const r of map.runs) if (r.name && !seen.has(r.name)) { seen.add(r.name); const q = r.area ? r.pts.reduce((a, p) => [a[0] + p[0] / r.pts.length, a[1] + p[1] / r.pts.length], [0, 0]) : r.pts[r.pts.length >> 1]; tag(r.name, on(...q, 10), '', DIFF[r.diff] || '#c65a11'); }
  const q = V(0, 0, 0), order = { peak: 0, lift: 1, '': 2 };
  const visible = p => { for (let i = 1; i < 24; i++) { const t = i / 24; q.copy(cam.position).lerp(p, t); if (q.y < terrain.height(q.x, q.z) - 2) return false; } return true; };
  function drawTags() {
    const w = innerWidth, h = innerHeight, used = [];
    for (const t of tags) { t.d = t.p.distanceTo(cam.position); q.copy(t.p).project(cam); t.x = (q.x + 1) / 2 * w; t.y = (1 - q.y) / 2 * h; t.ok = names_ && q.z < 1 && t.x > 0 && t.x < w && t.y > 0 && t.y < h && (t.cls === 'peak' || t.d < 3600); }
    for (const t of [...tags].sort((a, b) => order[a.cls] - order[b.cls] || a.d - b.d)) {
      let s = t.ok && !used.some(u => Math.abs(u.x - t.x) < (u.w + t.w) / 2 && Math.abs(u.y - t.y) < 26) && visible(t.p);
      if (s) used.push(t); t.e.style.display = s ? '' : 'none'; if (s) t.e.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
  const setNames = v => { names_ = runs.visible = v; $('names').setAttribute('aria-pressed', v); };
  const setHide = v => document.querySelectorAll('header,nav,footer').forEach(e => e.hidden = v);
  $('names').onclick = () => setNames(!names_); $('hide').onclick = () => setHide(true);

  // ---- input
  const cv = $('view');
  cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.focus(); };
  cv.onpointermove = e => { if (!drag) return; const k = .0032; yaw.y += (e.clientX - drag[0]) * k; yaw.p = Math.max(-1.5, Math.min(1.5, yaw.p + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY]; tween = null; };
  cv.onpointerup = cv.onpointercancel = () => drag = null;
  cv.addEventListener('wheel', e => { e.preventDefault(); speed = Math.max(8, Math.min(500, speed * Math.exp(-e.deltaY * .0012))); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; 
    if (/^Digit[1-9]$/.test(k) && VIEWS[+k[5] - 1]) return go(+k[5] - 1);
    if (e.repeat && /Key[NH]/.test(k)) return;
    if (k === 'KeyN') setNames(!names_); else if (k === 'KeyH') setHide(!document.querySelector('nav').hidden);
    if (/^(Key[WASDQE]|Arrow|Shift)/.test(k)) { keys.add(k); if (!/^Shift/.test(k)) { tween = ride = null; mark(); } if (/^Arrow/.test(k)) e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

  let ratio = Math.min(devicePixelRatio, 2);
  const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', size); size(); go(0, true);

  const has = (...k) => k.some(x => keys.has(x)) ? 1 : 0, COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], want = V(0, 0, 0), up = V(0, 1, 0);
  let last = performance.now(), clock = 0, slow = 0, frames = 0;
  function frame(now) {
    const raw = (now - last) / 1000, dt = Math.min(raw, .1); last = now; clock += dt; U.time.value = clock;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 2.6); const k = tween.t ** 2 * (3 - 2 * tween.t); cam.position.lerpVectors(tween.a, tween.b, k); cam.position.y += Math.sin(Math.PI * k) * tween.lift;
      yaw.y = tween.y0 + tween.dy * k; yaw.p = tween.p0 + tween.dp * k; if (tween.t === 1) tween = null;
    } else if (ride) {
      ride.s += ride.l.speed * 2 * dt; ride.l.seat(ride.s, cam.position); if (ride.s >= ride.l.total) { ride = null; mark(); }
    } else {
      cam.rotation.set(yaw.p, yaw.y, 0); const v = speed * (has('ShiftLeft', 'ShiftRight') ? 4 : 1);
      want.set(has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), 0, has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp')).applyQuaternion(cam.quaternion).addScaledVector(up, has('KeyE') - has('KeyQ')); if (want.lengthSq() > 0) want.normalize().multiplyScalar(v);
      vel.lerp(want, 1 - Math.exp(-dt * 6)); cam.position.addScaledVector(vel, dt);
      cam.position.x = Math.max(-7000, Math.min(7000, cam.position.x)); cam.position.z = Math.max(-7000, Math.min(7000, cam.position.z)); cam.position.y = Math.min(cam.position.y, 5000);
    }
    cam.position.y = Math.max(cam.position.y, terrain.height(cam.position.x, cam.position.z) + 2.6);
    cam.rotation.set(yaw.p, yaw.y, 0); cam.updateMatrixWorld();
    terrain.update(cam.position); trees.update(cam.position); lifts.tick(clock); renderer.render(scene, cam); drawTags();
    // drop resolution, not trees, if the computer struggles
    if (document.visibilityState === 'visible' && raw < 1) { frames++; if (raw > .03) slow++; if (frames === 90) { if (slow > 60 && ratio > .75) { ratio = Math.max(.75, ratio * .8); size(); } frames = slow = 0; } }
    if ((now / 250 | 0) !== ((now - raw * 1000) / 250 | 0)) $('where').textContent = `${Math.round(cam.position.y * 3.28084).toLocaleString('en-US')} ft, facing ${COMPASS[Math.round(((-yaw.y * 180 / Math.PI) % 360 + 360) / 45) % 8]}`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame); say('Ready', 1); $('loading').classList.add('done'); setHide(false);
  window.lookTest = { go, setNames, setHide, cam, yaw, renderer, trees: trees.count, ready: true };
}
start().catch(e => { console.error(e); $('status').textContent = 'The mountain could not load: ' + e.message; });
