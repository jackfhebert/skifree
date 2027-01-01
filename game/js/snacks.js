// Lodges sell what the real places are known for (see docs/PLAN.md), paid for in skittles. Each one does something fun for a minute.
const DOES = { push: ['Push faster', 'Fast push'], hop: ['Hop way higher', 'Big hops'], double: ['Turns earn double skittles', 'Double skittles'], star: ['Star power: no crashes', 'Star power'], home: ['Rides you back to the base'] };
const item = (icon, name, cost, id) => ({ icon, name, cost, id, does: DOES[id][0], on: DOES[id][1] });
export const MENUS = {
  'Alpental Lodge': ['Tiroler Stube', item('🥣', 'Hot soup', 0, 'push'), item('🍕', 'Pizza slice', 10, 'hop'), item('🍔', 'Grilled burger', 20, 'double')],
  'West Lodge': ["Stan's Café", item('☕', 'Hot cocoa', 0, 'push'), item('🍗', 'Chicken strips', 10, 'hop'), item('🍔', 'Burger', 20, 'double')],
  'Central Lodge': ["Timberhouse Café and Coyote's", item('🥣', 'Chili', 0, 'push'), item('🌮', 'Street tacos', 10, 'hop'), item('🍕', 'Pizza', 20, 'double')],
  'Alpine Lodge': ['Alpine Café and Treats', item('🥣', 'Hot soup', 0, 'push'), item('🥗', 'Salad bar', 10, 'hop'), item('🥐', 'Bakery treat', 20, 'double')],
  'The Chalet': ['Bavarian beer garden', item('☕', 'Hot cocoa', 0, 'push'), item('☕', 'Coffee', 5, 'push'), item('🌀', 'Cinnamon roll', 20, 'double'), item('🍬', 'Skittles', 5, 'hop'), item('🥨', 'Fresh pretzel', 0, 'push'), item('🌭', 'Bratwurst', 10, 'hop'), item('🧀', 'Cheesy spätzle', 10, 'push')],
  'Hébert des montagnes': ['Come on in', item('☕', 'Hot cocoa', 0, 'push'), item('🍪', 'Cookies', 5, 'hop'), { ...item('🛁', 'Hot tub', 10, 'double'), task: 'Soak in the hot tub' }, { ...item('🎮', 'Nintendo', 10, 'star'), task: 'Play Nintendo' }, { ...item('🚐', 'Shuttle to the lifts', 0, 'home'), skip: true }],
  'Olympic House': ['Wildflour Baking Company', item('☕', 'Hot cocoa', 0, 'push'), item('🥯', 'Bagel', 10, 'hop'), item('🍪', 'Famous chocolate chip cookie', 20, 'double')],
  'Gold Coast Lodge': ['The Arc', item('🥣', 'Hot soup', 0, 'push'), item('🍕', 'Pizza', 10, 'hop'), item('🍔', 'Gourmet burger', 20, 'double')],
  'High Camp': ['Granite Pizza Co.', item('☕', 'Hot cocoa', 0, 'push'), item('🍕', 'Pizza slice', 10, 'hop'), item('🧁', 'Cupcake', 20, 'double')],
  'Granite Peaks Lodge': ["Cascadian Kitchen and Bull's Tooth", item('🥣', 'Chili', 0, 'push'), item('🍚', 'Korean BBQ bowl', 10, 'hop'), item('🍔', 'Cheeseburger', 20, 'double')],
  'Pacific Crest Lodge': ['Pacific Cantina', item('☕', 'Hot cocoa', 0, 'push'), item('🧀', 'Nachos', 10, 'hop'), item('🌮', 'Tacos', 20, 'double')],
  'Tye Creek Lodge': ['Iron Goat', item('☕', 'Hot cocoa', 0, 'push'), item('🍪', 'Cookie', 10, 'hop'), item('🍕', 'Pizza', 20, 'double')],
  'Mountain Commons': ['Brew 62 Café', item('☕', 'Hot cocoa', 0, 'push'), item('🥪', 'Quick sandwich', 10, 'hop'), item('🍪', 'Cookie', 20, 'double')],
  'Campbell Basin Lodge': ['Grab and go', item('🥗', 'Poke bowl', 0, 'push'), item('🍣', 'Sushi', 10, 'hop'), item('🍕', 'Pizza', 20, 'double')],
  'Summit House': ['Highest restaurant at Crystal', item('🥣', 'Elk and bison chili', 0, 'push'), item('🐟', 'Fish and chips', 10, 'hop'), item('🍨', 'Huckleberry ice cream', 20, 'double')],
};
const LAST = 60;

// The lodges on this mountain, each with a clear spot outside to ski up to
export function findLodges({ map, ski, trees, names, guide }) {
  const B = map.buildings, near = (x, z, P) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], dx = P[i][0] - ax, dz = P[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
  return names.flatMap(([find, name]) => { const b = B.find(b => b.name === find); if (!b) return []; let best = null; const xs = b.pts.map(p => p[0]), zs = b.pts.map(p => p[1]);
    for (let x = Math.min(...xs) - 12; x <= Math.max(...xs) + 12; x += 2) for (let z = Math.min(...zs) - 12; z <= Math.max(...zs) + 12; z += 2) { const d = near(x, z, b.pts); if (d < 4 || d > 11 || ski.inside(x, z, b.pts) || !ski.inside(x, z) || trees.hit(x, z, 2) || B.some(o => o !== b && (ski.inside(x, z, o.pts) || near(x, z, o.pts) < 3)) || ski.chairs.some(l => Math.hypot(l.base.x - x, l.base.z - z) < 30)) continue; const q = guide.closest(x, z); if (!best || q < best[0]) best = [q, x, z]; }
    return best ? [{ name, base: { x: best[1], z: best[2] }, here: (x, z) => near(x, z, b.pts) < 14 }] : []; });
}

export function makeSnacks({ ski, lodges, jar, spend, flash, onClose, home = () => {}, board = () => false, free = () => false, onEat = () => {} }) {
  const $ = id => document.getElementById(id), S = ski.s, box = $('snacks'); let left = 0, now = null, menu = [], at = null; const price = s => free(at, s) ? 0 : s.cost;
  const eat = s => { if (jar() < price(s)) return; if (s.id === 'home') { close(); return home(); } spend(price(s)); if (s.id === 'fix') { S.wear = 0; close(); return flash(`🔧 ${s.name}: good as new!`); } now = s; left = LAST; S.snack = s.id; close(); flash(`${s.icon} ${s.name}! ${s.does}`); onEat(at, s); };
  // worn or broken skis: costs what you have if you are short, so nobody is stuck on loaners
  const repair = () => { const new_ = S.wear >= 1, what = board() ? 'board' : 'skis'; return { id: 'fix', icon: '🔧', name: new_ ? `New ${what}` : `Fix your ${what}`, cost: Math.min(new_ ? 50 : 10, jar()), does: new_ ? 'Give back the slow loaners' : `${Math.round(S.wear * 100)}% damaged. Makes ${board() ? 'it' : 'them'} fast again` }; };
  const row = s => { const e = document.createElement('button'); e.innerHTML = '<span></span><b></b><i></i><u></u>'; e.children[0].textContent = s.icon; e.children[1].textContent = s.name; e.children[2].textContent = s.does; e.children[3].textContent = free(at, s) ? 'Mission' : s.cost ? `${s.cost} skittles` : 'Free'; e.classList.toggle('want', free(at, s)); e.disabled = jar() < price(s); e.onclick = () => eat(s); return e; };
  $('snackclose').onclick = () => close();
  function open(l) { let where; at = l; [where, ...menu] = MENUS[l.name]; if (S.wear > .01) menu.push(repair()); box.querySelector('h2').textContent = l.name; box.querySelector('p').textContent = `${where}. You have ${jar().toLocaleString('en-US')} skittles`; $('counter').replaceChildren(...menu.map(row)); box.hidden = false; $('counter').firstChild.focus({ focusVisible: false }); }
  function close() { box.hidden = true; onClose(); }
  const nearby = () => S.mode === 'ski' && Math.hypot(S.vx, S.vz) < 4 ? lodges.find(l => l.here(S.x, S.z)) || null : null;
  function tick(dt) { if (now && (left -= dt) <= 0) { now = null; S.snack = null; } $('treat').hidden = !now; if (now) $('treat').textContent = `${now.icon} ${now.on} ${Math.ceil(left)}s`; }
  return { open, close, nearby, tick, eat: i => eat(menu[i]), get shown() { return !box.hidden; }, get left() { return left; } };
}
