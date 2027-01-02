// Three judges score every real jump. Each cares about one thing, and they react to what you did, to your best so far and to seeing the same jump twice.
import { makeBag } from './lines.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), half = v => Math.round(clamp(v, 0, 10) * 2) / 2, FULL = Math.PI * 2;
const WHO = [['Yeti', '👣'], ['Patrol', '⛑️'], ['Grandma', '👵']];
const SAID = {
  Yeti0: ['Yeti jump higher in sleep', 'That was a step, not a jump', 'Yeti blinked. Was that it?', 'More sky, please'], Yeti1: ['Yeti nods slowly', 'Good. Now off something bigger', 'Yeti felt a small breeze', 'Yeti almost stood up'], Yeti2: ['YETI LOVE BIG AIR', 'You landed in a new zip code', 'Yeti is writing home about this', 'Birds moved over for you'],
  Patrol0: ['I heard that landing from the base', 'Please do not do that near me', 'My knees hurt just watching', 'I already started the paperwork'], Patrol1: ['Knees bent, eyes up. Fine', 'A bit loud, but legal', 'I put the sled away', 'Safe enough. Barely'], Patrol2: ['Like landing on a pillow', 'Smooth! I can go back to lunch', 'Textbook. I will laminate this', 'The snow did not even notice'],
  Grandma0: ['Very nice, dear. Do something next time', 'You just sort of went up', 'I knit with more flair', 'Was that the whole trick?'], Grandma1: ['Ooh, a little wiggle!', 'Lovely shape, dear', 'I am putting that on the fridge', 'Fancy! Have a cookie'], Grandma2: ['SPIN AGAIN, SWEETHEART!', 'I dropped my knitting!', 'That is MY grandkid!', 'I did those in 1962. Backwards'],
  fell: ['Points for noise', 'The flying part was good', 'Next time, use the skis', 'Can we see it without the end?', 'Bold. Wrong, but bold', 'I give the snow a 10'], again: ['Seen it. Same jump, new hat?', 'This one again?', 'We have this on tape already', 'Now do it with a spin'], best: ['Your best one yet!', 'New personal best!', 'We needed bigger numbers', 'Somebody has been practicing'],
};

// What to call it, and what it is worth on top of the score: flips, then spins, then a grab. Mixing them is worth more
const TIMES = ['', '', 'Double ', 'Triple ', 'Quad '], SPIN = [0, 15, 50, 90, 140, 200, 270, 350];
export function trickOf(j) {
  const flips = Math.abs(j.flip || 0), back = j.flip > 0, t = Math.abs(j.spin) / FULL, half = t >= .4 ? Math.round(t * 2) : 0, grab = j.grab > .3; if (!flips && !half && !grab) return null;
  let name = flips ? `${TIMES[Math.min(4, flips)]}${back ? 'back' : 'front'} flip` : ''; if (half) name += (name ? ' ' : '') + half * 180 + (flips ? '' : grab ? '' : ' spin'); if (grab) name += name ? ' with a grab' : 'grab'; name = name.replace(/^./, c => c.toUpperCase());
  const worth = ((back ? 60 : 75) * flips ** 1.5 + (SPIN[half] || 350)* +(half > 0)) * (flips && half ? 1.4 : 1) + (grab ? 20 : 0); return { name, flips, back, half, grab, worth: Math.round(worth) };
}
export function scoreJump(j, past = []) {   // j: air s, dist m, high m, drop m, spin rad, tuck 0-1, hit m/s, mis rad, fell
  const turns = Math.abs(j.spin) / FULL, size = 2 + 4 * clamp((j.air - .8) / 1.6, 0, 1) + 4 * clamp((j.dist - 6) / 28, 0, 1), soft = 10 - clamp((j.hit - 6) * .9, 0, 7) - clamp((j.mis - .35) * 3, 0, 4), style = 3 + clamp(turns * 6, 0, 6) + 1.5 * j.tuck + Math.abs(j.flip || 0) * 3.5 + (j.grab > .3 ? 1.5 : 0) + (Math.abs(j.spin) > .5 && turns < .3 ? 1 : 0) + clamp(j.high - 2, 0, 3) * .5;
  let raw = [size, soft, style]; if (j.fell) raw = [size * .6, 0, Math.min(3, style * .4)];
  const again = !j.fell && past.some(p => Math.hypot(p.x - j.x, p.z - j.z) < 35 && Math.abs(p.turns - turns) < .3 && (p.flip || 0) === (j.flip || 0) && j.dist < p.dist * 1.15), sum = raw.reduce((a, b) => a + b), best = !j.fell && !again && past.length > 1 && sum > Math.max(...past.map(p => p.sum)) + .5;
  return { scores: raw.map(v => half(v - (again ? 1.5 : 0) + (best ? .5 : 0))), again, best, sum, turns };
}

export const FIRST = 100;   // for landing a trick you never landed before
export function makeJudges({ ski, who = () => ({ tricks: [] }), save, onTrick, touch, pay, note, tada }) {
  const S = ski.s, box = document.getElementById('judges'), [head, row, said, total] = box.children, line = makeBag(SAID), past = []; let id = 0, t = -1, now = null, shown = 0;
  const cards = WHO.map(([who, face]) => { const e = document.createElement('div'); e.innerHTML = '<i></i><b></b><span></span>'; e.children[0].textContent = face; e.children[2].textContent = who; row.append(e); return e; });
  function judge(j) {
    const r = scoreJump(j, past), sum = r.scores.reduce((a, b) => a + b), perfect = sum >= 28.5; const trick = trickOf(j), same = trick ? past.slice(-4).filter(p => p.trick === trick.name).length : 0, got = who().tricks ||= [], first = !!trick && !j.fell && !got.includes(trick.name); past.push({ x: j.x, z: j.z, turns: r.turns, flip: j.flip || 0, trick: j.fell ? '' : trick?.name, dist: j.dist, sum: r.sum }); if (past.length > 40) past.shift();
    const lines = WHO.map(([who], i) => line(who + (r.scores[i] < 4.5 ? 0 : r.scores[i] < 7.5 ? 1 : 2))), odd = Math.floor(Math.random() * 3); if (j.fell) lines[odd] = line('fell'); else if (r.again) lines[odd] = line('again'); else if (r.best) lines[2] = line('best');
    now = { ...r, sum, perfect, lines, trick, first, n: j.fell ? 0 : Math.max(1, Math.round(sum * (perfect ? 3 : 1) + (trick ? trick.worth * sum / 30 * .5 ** same : 0) + (first ? FIRST : 0))) }; if (first) { got.push(trick.name); save?.(); } if (trick && !j.fell) onTrick?.(trick);
    t = 0; shown = 0; head.textContent = `${j.air.toFixed(1)} seconds, ${Math.round(j.dist * 3.28)} ft`; if (trick) { const b = document.createElement('b'); b.textContent = trick.name + (j.fell ? ', almost' : '!'); head.prepend(b); }
    cards.forEach(c => { c.className = ''; c.children[1].textContent = '?'; }); said.textContent = ''; total.textContent = ''; box.hidden = false;
  }
  function update(dt) {
    if (S.landed && S.landed.id !== id) { id = S.landed.id; judge(S.landed); } if (!now) return; if (S.mode === 'lift') { if (shown < 4 && now.n) pay(now.n); now = null; box.hidden = true; return; } t += dt;
    while (shown < 3 && t > .35 + shown * .65) { const v = now.scores[shown], c = cards[shown]; c.className = v >= 9 ? 'up top' : v < 4.5 ? 'up low' : 'up'; c.children[1].textContent = v; said.textContent = `${WHO[shown][0]}: ${now.lines[shown]}`; note?.(Math.round(v)); shown++; }
    if (shown === 3 && t > 2.4) { shown = 4; total.textContent = now.first ? `New trick! +${now.n} skittles` : now.perfect ? `Perfect jump! +${now.n} skittles` : now.n && now.trick ? `+${now.n} skittles` : !who().tricks.some(t => /flip/.test(t)) ? `${now.sum} of 30. ${touch?.() ? 'Tap Back flip' : 'Press ↓'} in the air to flip` : `${now.sum} of 30`; if (now.n) pay(now.n); if (now.perfect) tada?.(); }
    if (t > 4.6) { now = null; box.hidden = true; }
  }
  return { update, judge, get now() { return now; }, past };
}
