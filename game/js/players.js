// Who is playing: name, skis or snowboard, colours, and a jar of skittles each. Saved only on this device.
import * as THREE from 'three';
import { U, setSun } from './common.js';
import { makeFigure } from './rider.js';

export const COLORS = [['Orange', '#e8763c'], ['Red', '#c93a3e'], ['Pink', '#e273a0'], ['Purple', '#7460b8'], ['Blue', '#3468b4'], ['Sky', '#62b1d8'], ['Teal', '#24908c'], ['Green', '#4e9c62'], ['Lime', '#b2c84c'], ['Yellow', '#f0ba3e'], ['White', '#f0f2f4'], ['Black', '#2a303c']];
const ONCE = {'#e4572e': '#e8763c', '#c4161c': '#c93a3e', '#e83f8e': '#e273a0', '#7a3fc4': '#7460b8', '#1a56c4': '#3468b4', '#1fa3dc': '#62b1d8', '#0f8f83': '#24908c', '#2fa84f': '#4e9c62', '#a5d32a': '#b2c84c', '#f2b705': '#f0ba3e', '#eef1f4': '#f0f2f4', '#1d2229': '#2a303c'};   // colours saved by earlier versions
const NEW = { name: '', kid: 'boy', ride: 'ski', coat: '#e8763c', pants: '#2a303c', helmet: '#f0f2f4', tutu: false, horn: false, skittles: 0, missions: 0, wear: 0 }, HEX = /^#[0-9a-f]{6}$/i, $ = id => document.getElementById(id);
const clean = p => ({ ...NEW, ...p, name: String(p.name || 'Skier').slice(0, 14), kid: p.kid === 'girl' ? 'girl' : 'boy', ride: p.ride === 'board' ? 'board' : 'ski', tutu: p.tutu === true, horn: p.horn === true, skittles: Math.max(0, +p.skittles || 0), missions: Math.max(0, +p.missions || 0), tricks: Array.isArray(p.tricks) ? p.tricks.filter(t => typeof t === 'string').slice(0, 99) : [], wear: Math.min(1, Math.max(0, +p.wear || 0)), done: Array.isArray(p.done) ? p.done.filter(d => typeof d === 'string') : [], races: Object.fromEntries(Object.entries(p.races || {}).filter(([, b]) => b?.t > 0 && Array.isArray(b.s) && Array.isArray(b.path) && b.path.length)), ...Object.fromEntries(['coat', 'pants', 'helmet'].map(k => [k, HEX.test(p[k]) ? ONCE[p[k]] || p[k] : NEW[k]])) });

export function makePlayers() {
  let list = [], now = 0, onClose = null, onChange = () => {}, editing = null, draft = null, sure = false; const box = $('player');
  try { list = JSON.parse(localStorage.players || '[]').map(clean); now = Math.min(Math.max(0, list.length - 1), +localStorage.player || 0);
    if (!list.length) { const old = Object.entries(JSON.parse(localStorage.sprinkles || '{}')).filter(e => e[1] > 0 && HEX.test(e[0])); list = old.map(([coat, skittles], i) => clean({ name: `Player ${i + 1}`, coat, skittles })); }   // jars from before players had names
  } catch { list = []; }
  const save = () => { try { localStorage.players = JSON.stringify(list); localStorage.player = now; } catch {} };
  // a turning model of the player you are making
  let view = null, raf = 0, t = 0, last = 0;
  function preview() {
    if (!view) { const cv = $('model'), r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .62; if (U.sunDir.value.y === 1) setSun({ azimuth: 150, altitude: 38 }); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 50), fig = makeFigure(); scene.add(fig.body); view = { r, scene, cam, fig, cv }; }
    const { r, scene, cam, fig, cv } = view, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false); cam.aspect = w / h; const d = Math.max(3.5, 3 / Math.min(1, w / h)); cam.position.set(0, 1.2, d); cam.lookAt(0, .78, 0); cam.updateProjectionMatrix(); fig.dress(draft); fig.rest();
    const sun = U.sunDir.value; fig.body.rotation.set(0, (fig.board ? -1.15 : 2.7) + Math.sin(t * .7) * .75, 0); const keep = sun.clone(); sun.set(.45, .55, .7).normalize(); r.render(scene, cam); sun.copy(keep);
  }
  const spin = n => { raf = 0; if (box.hidden || $('editor').hidden) return; t += Math.min(.05, (n - last) / 1000 || 0); last = n; preview(); raf = requestAnimationFrame(spin); };

  const rows = {}; for (const [k, title] of [['coat', 'Coat'], ['pants', 'Pants'], ['helmet', 'Helmet']]) { const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'); l.textContent = title; f.append(l, d); rows[k] = COLORS.map(([n, hex]) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = hex; b.title = n; b.setAttribute('aria-label', `${title}: ${n}`); b.onclick = () => { draft[k] = hex; show(); }; d.append(b); return b; }); $('colors').append(f); }
  const show = () => { for (const k in rows) rows[k].forEach((b, i) => b.setAttribute('aria-pressed', draft[k] === COLORS[i][1])); for (const b of document.querySelectorAll('#rides2 button')) b.setAttribute('aria-pressed', draft.ride === b.dataset.ride); for (const b of document.querySelectorAll('#kids button')) b.setAttribute('aria-pressed', draft.kid === b.dataset.kid); for (const k of ['tutu', 'horn']) $(k).checked = draft[k]; };
  for (const b of document.querySelectorAll('#kids button')) b.onclick = () => { draft.kid = b.dataset.kid; show(); };
  for (const k of ['tutu', 'horn']) $(k).onchange = () => { draft[k] = $(k).checked; };
  for (const b of document.querySelectorAll('#rides2 button')) b.onclick = () => { draft.ride = b.dataset.ride; show(); };
  function edit(i) { editing = i; draft = i === null ? { ...NEW, coat: COLORS[(list.length * 5) % 10][1] } : { ...list[i] }; sure = false; $('roster').hidden = true; $('editor').hidden = false; $('who').textContent = i === null ? (list.length ? 'New player' : 'Who is playing?') : 'Change player'; $('pname').value = i === null ? '' : draft.name; $('premove').hidden = i === null || list.length < 2; $('premove').textContent = 'Remove'; $('pback').hidden = !list.length; show(); raf ||= requestAnimationFrame(spin); }
  function roster() {
    if (!list.length) return edit(null); $('editor').hidden = true; $('roster').hidden = false; $('who').textContent = 'Who is playing?';
    $('people').replaceChildren(...list.map((p, i) => { const d = document.createElement('div'), b = document.createElement('button'), e = document.createElement('button'); b.innerHTML = '<i></i><b></b><span></span>'; b.children[0].style.background = `linear-gradient(${p.helmet} 0 30%,${p.coat} 30% 68%,${p.pants} 68%)`; b.children[1].textContent = p.name; b.children[2].textContent = `${p.ride === 'board' ? 'Snowboard' : 'Skis'}, ${p.skittles.toLocaleString('en-US')} skittles`; b.setAttribute('aria-pressed', i === now); b.onclick = () => { now = i; done(); }; e.textContent = 'Edit'; e.setAttribute('aria-label', `Edit ${p.name}`); e.onclick = () => edit(i); d.append(b, e); return d; }));
  }
  function done() { save(); onChange(); close(); }
  $('pform').onsubmit = e => { e.preventDefault(); const p = clean({ ...draft, skittles: editing === null ? 0 : list[editing].skittles, name: $('pname').value.trim() || (editing === null ? `Player ${list.length + 1}` : list[editing].name) }); if (editing === null) list.push(p); else list[editing] = p; now = editing ?? list.length - 1; done(); };
  $('pback').onclick = roster; $('padd').onclick = () => edit(null);
  $('premove').onclick = () => { if (!sure) { sure = true; $('premove').textContent = `Really remove ${list[editing].name}?`; return; } list.splice(editing, 1); if (now >= editing) now = Math.max(0, now - 1); save(); onChange(); roster(); };
  $('pclose').onclick = () => close();
  function open(cb) { onClose = cb || null; $('pclose').hidden = !list.length; box.hidden = false; roster(); }
  function close() { if (!list.length) return; box.hidden = true; const f = onClose; onClose = null; f?.(); }
  return { open, close, save, ready: () => new Promise(r => list.length ? r() : open(r)), get now() { return list[now] || NEW; }, get index() { return now; }, get list() { return list; }, get shown() { return !box.hidden; }, set onChange(f) { onChange = f; } };
}
