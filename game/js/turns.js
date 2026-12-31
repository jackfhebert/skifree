// Skittles for turns. A turn counts when you swing from one side of the fall line to the other.
// Worth 1 on easy ground, up to 100 on truly steep ground when it is round, controlled and linked.
const D = 180 / Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function scoreTurn({ slope, swing, vIn, vOut, brake, linked, trees, bumps }) {
  const steep = clamp((slope - 13) / 25, 0, 1) ** 2;                 // 13 degrees or less: 0. 38 degrees or more: 1
  const round = clamp(.35 + (swing - 45) / 70, .35, 1);              // 45 degree wiggle: a third. 90 or more: full
  const control = clamp(1 - Math.max(0, vOut - vIn * 1.12 - 1) / 7, .25, 1);   // running away costs points
  const clean = 1 - .6 * brake, rhythm = .76 + .08 * Math.min(linked, 3);      // edges, not brakes. Full value from the 4th linked turn
  return clamp(Math.round(100 * steep * round * control * clean * rhythm * (trees ? 1.25 : 1) * (1 + .25 * bumps)), 1, 100);
}

export function makeTurns(s, slopeAt, nearTree, bumpsAt) {
  let cur = null, linked = 0, straight = 0, hinted = 0, flow = null, sinceTurn = 0;
  const reset = () => { cur = flow = null; linked = 0; straight = 0; };
  const open = (phi, head, v) => ({ a: phi, e: phi, ha: head, he: head, dir: 0, still: 0, done: false, vIn: v, x: s.x, z: s.z, y: s.y, t: 0, slope: 0, brake: 0, bumps: 0, trees: false });
  function finish(c, v) {
    c.done = true; const swing = Math.min(Math.abs(c.e - c.a), Math.abs(c.he - c.ha)) * D, crossed = c.a * c.e < 0 && Math.min(Math.abs(c.a), Math.abs(c.e)) * D > 12;
    if (!crossed || swing < 45 || c.t < .35 || Math.hypot(s.x - c.x, s.z - c.z) < 6 || c.y - s.y < .4) return;
    if (sinceTurn > 5) linked = 0; const n = scoreTurn({ slope: c.slope / c.t, swing, vIn: c.vIn, vOut: v, brake: c.brake / c.t, linked, trees: c.trees, bumps: c.bumps / c.t });
    linked++; sinceTurn = straight = 0; s.sprinkles += n; s.bestTurn = Math.max(s.bestTurn, n); s.award = { n, slope: Math.round(c.slope / c.t), swing: Math.round(swing), linked, id: (s.award?.id || 0) + 1 };
  }
  function update(dt) {
    const v = Math.hypot(s.vx, s.vz); if (s.mode !== 'ski') return reset(); if (!s.grounded) return; if (v < 2) { cur = null; return; }
    sinceTurn += dt; const [gx, gz] = slopeAt(s.x, s.z, 5), st = Math.hypot(gx, gz), deg = Math.atan(st) * D; if (deg < 4) { cur = null; return; }
    flow = flow ? [flow[0] + (gx / st - flow[0]) * Math.min(1, dt * 3), flow[1] + (gz / st - flow[1]) * Math.min(1, dt * 3)] : [gx / st, gz / st];
    const head = Math.atan2(-s.vx, -s.vz), phi = wrap(head - Math.atan2(flow[0], flow[1])); if (Math.abs(phi) > 2.6) { cur = null; return; }
    if (!cur) cur = open(phi, head, v); const c = cur, h = c.he + wrap(head - c.he);
    c.t += dt; c.slope += deg * dt; c.brake += s.brake * dt; c.bumps += bumpsAt(s.x, s.z) * dt; if (!c.trees && nearTree(s.x, s.z)) c.trees = true;
    if (!c.dir) { if (Math.abs(phi - c.a) > .07) c.dir = Math.sign(phi - c.a); c.e = phi; c.he = h; }
    else if ((phi - c.e) * c.dir > 0) { if ((phi - c.e) * c.dir > .002) c.still = 0; c.e = phi; c.he = h; }
    else { c.still += dt; const back = Math.abs(phi - c.e) > .16; if (!c.done && (back || c.still > .4)) finish(c, v); if (back) { const n = open(c.e, c.he, v); n.dir = -c.dir; n.e = phi; n.he = h; cur = n; } }
    // nudge the straight-liners
    straight = Math.abs(phi) < .3 && v > 9 && deg > 12 ? straight + dt : Math.max(0, straight - dt * 2); hinted -= dt;
    if (s.racing) straight = 0; if (straight > 3.5 && hinted <= 0) { hinted = 14; straight = 0; s.msg = { text: 'No turns, no skittles!', kind: 'note', id: (s.msg?.id || 0) + 1 }; }
  }
  return { update, reset };
}
