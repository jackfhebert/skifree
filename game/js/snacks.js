// Lodges sell snacks for skittles. Each one does something fun for a minute.
export const SNACKS = [
  { id: 'cocoa', icon: '☕', name: 'Hot cocoa', cost: 0, does: 'Warm hands: push faster', on: 'Fast push' },
  { id: 'fries', icon: '🍟', name: 'French fries', cost: 10, does: 'Springy legs: hop way higher', on: 'Big hops' },
  { id: 'cookie', icon: '🍪', name: 'Giant cookie', cost: 20, does: 'Turns earn double skittles', on: 'Double skittles' },
];
const LAST = 60;

// The lodges on this mountain, each with a clear spot outside to ski up to
export function findLodges({ map, ski, trees, names, guide }) {
  const B = map.buildings, near = (x, z, P) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], dx = P[i][0] - ax, dz = P[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
  return names.flatMap(([find, name]) => { const b = B.find(b => b.name === find); if (!b) return []; let best = null; const xs = b.pts.map(p => p[0]), zs = b.pts.map(p => p[1]);
    for (let x = Math.min(...xs) - 12; x <= Math.max(...xs) + 12; x += 2) for (let z = Math.min(...zs) - 12; z <= Math.max(...zs) + 12; z += 2) { const d = near(x, z, b.pts); if (d < 4 || d > 11 || ski.inside(x, z, b.pts) || !ski.inside(x, z) || trees.hit(x, z, 2) || B.some(o => o !== b && (ski.inside(x, z, o.pts) || near(x, z, o.pts) < 3)) || ski.chairs.some(l => Math.hypot(l.base.x - x, l.base.z - z) < 30)) continue; const q = guide.closest(x, z); if (!best || q < best[0]) best = [q, x, z]; }
    return best ? [{ name, base: { x: best[1], z: best[2] }, here: (x, z) => near(x, z, b.pts) < 14 }] : []; });
}

export function makeSnacks({ ski, lodges, jar, spend, flash, onClose }) {
  const $ = id => document.getElementById(id), S = ski.s, box = $('snacks'); let left = 0, now = null;
  const eat = s => { if (jar() < s.cost) return; spend(s.cost); now = s; left = LAST; S.snack = s.id; close(); flash(`${s.icon} ${s.name}! ${s.does.split(': ').pop().replace(/^./, c => c.toUpperCase())}`); };
  const rows = SNACKS.map(s => { const e = document.createElement('button'); e.innerHTML = '<span></span><b></b><i></i><u></u>'; e.children[0].textContent = s.icon; e.children[1].textContent = s.name; e.children[2].textContent = s.does; e.children[3].textContent = s.cost ? `${s.cost} skittles` : 'Free'; e.onclick = () => eat(s); $('counter').append(e); return e; });
  $('snackclose').onclick = () => close();
  function open(l) { box.querySelector('h2').textContent = l.name; box.querySelector('p').textContent = `You have ${jar().toLocaleString('en-US')} skittles`; rows.forEach((e, i) => { e.disabled = jar() < SNACKS[i].cost; }); box.hidden = false; rows[0].focus({ focusVisible: false }); }
  function close() { box.hidden = true; onClose(); }
  const nearby = () => S.mode === 'ski' && Math.hypot(S.vx, S.vz) < 4 ? lodges.find(l => l.here(S.x, S.z)) || null : null;
  function tick(dt) { if (now && (left -= dt) <= 0) { now = null; S.snack = null; } $('treat').hidden = !now; if (now) $('treat').textContent = `${now.icon} ${now.on} ${Math.ceil(left)}s`; }
  return { open, close, nearby, tick, eat: id => eat(SNACKS.find(s => s.id === id)), get shown() { return !box.hidden; }, get left() { return left; } };
}
