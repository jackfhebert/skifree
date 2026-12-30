// Repeating snow shapes: moguls and wind drifts. The same arrays drive the picture and the skiing.
import * as THREE from 'three';
import { rng } from './common.js';
export const MOGUL = { size: 72, n: 512, height: 1.05, mid: .42 }, WIND = { size: 40, n: 512, height: .16, mid: .5 };

function finish(h, { n, size }) {            // height, x slope, z slope
  const d = new Uint16Array(n * n * 4), F = THREE.DataUtils.toHalfFloat, s = n / size / 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4; d[k] = F(h[j * n + i]); d[k + 1] = F((h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n]) * s); d[k + 2] = F((h[(j + 1) % n * n + i] - h[(j + n - 1) % n * n + i]) * s); d[k + 3] = F(1); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  const at = (x, z) => { const u = x / size * n - .5, v = z / size * n - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, w = q => ((q % n) + n) % n, i0 = w(i), i1 = w(i + 1), j0 = w(j) * n, j1 = w(j + 1) * n; return (h[j0 + i0] * (1 - a) + h[j0 + i1] * a) * (1 - b) + (h[j1 + i0] * (1 - a) + h[j1 + i1] * a) * b; };
  return { tex: t, at };
}
export function makeMoguls() {               // staggered rows of rounded bumps with troughs between
  const { n, size } = MOGUL, R = rng(5), C = 16, W = 18, cw = size / C, rh = size / W, b = [], h = new Float32Array(n * n);
  for (let r = 0; r < W; r++) for (let c = 0; c < C; c++) b.push([(c + (r % 2) / 2 + .5 + (R() - .5) * .34) * cw, (r + .5 + (R() - .5) * .34) * rh, .72 + R() * .28, 1.25 + R() * .3]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * size / n, z = (j + .5) * size / n, r0 = Math.floor(z / rh), c0 = Math.floor(x / cw); let m = 0;
    for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) { const q = b[((r % W + W) % W) * C + (c % C + C) % C]; let dx = x - q[0], dz = z - q[1]; dx -= Math.round(dx / size) * size; dz -= Math.round(dz / size) * size; m = Math.max(m, q[2] * Math.exp(-(dx * dx + dz * dz) / (2 * q[3] * q[3]))); } h[j * n + i] = m; }
  return finish(h, MOGUL);
}
export function makeWind() {                 // long low drifts with finer ripples across them
  const { n, size } = WIND, h = new Float32Array(n * n), R = rng(9);
  for (const [cx, cz, amp] of [[5, 13, .5], [11, 26, .28], [24, 60, .15], [70, 110, .07]]) { const g = Float32Array.from({ length: cx * cz }, R), s = t => t * t * (3 - 2 * t);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + .5) / n * cx, v = ((j + .5) / n + .05 * Math.sin((i + .5) / n * 6.2832)) * cz + cz, a = Math.floor(u), c = Math.floor(v), p = s(u - a), q = s(v - c), G = (x, y) => g[(y % cz) * cx + x % cx]; h[j * n + i] += amp * ((G(a, c) * (1 - p) + G(a + 1, c) * p) * (1 - q) + (G(a, c + 1) * (1 - p) + G(a + 1, c + 1) * p) * q); } }
  return finish(h, WIND);
}
// Distance across the nearest groomed run, so corduroy follows the trail like a real groomer pass.
export function makePasses(map) {
  const n = 1800, s = map.coreSize / n, H = map.coreSize / 2, best = new Float32Array(n * n).fill(99), out = new Uint16Array(n * n), F = THREE.DataUtils.toHalfFloat, R = 17;
  for (const r of map.runs) if (!r.back && !r.area && ['easy', 'novice', 'intermediate'].includes(r.diff)) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < .1) continue; const c = v => Math.min(n - 1, Math.max(0, Math.floor((v + H) / s)));
    for (let z = c(Math.min(az, bz) - R); z <= c(Math.max(az, bz) + R); z++) for (let x = c(Math.min(ax, bx) - R); x <= c(Math.max(ax, bx) + R); x++) { const px = (x + .5) * s - H - ax, pz = (z + .5) * s - H - az, t = Math.min(1, Math.max(0, (px * dx + pz * dz) / (l * l))), d = Math.hypot(px - dx * t, pz - dz * t), k = z * n + x; if (d < best[k]) { best[k] = d; out[k] = F(20 + (px * dz - pz * dx) / l); } } }
  const t = new THREE.DataTexture(out, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function makeTracks() {               // old ski tracks, crossing every which way
  const n = 1024, size = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), R = rng(3), k = n / size; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x0 = R() * size, z0 = R() * size, a = R() * 6.28, amp = 1 + R() * 2.5, f = 6.2832 * (1 + Math.floor(R() * 3)) / size * 2, l = 25 + R() * 40; g.strokeStyle = `rgba(255,255,255,${.25 + R() * .55})`; g.lineWidth = .09 * k + R() * 3;
    for (const o of [-.17, .17]) for (const tx of [-1, 0, 1]) for (const tz of [-1, 0, 1]) { g.beginPath(); for (let t = 0; t < l; t += .5) { const s = Math.sin(t * f) * amp + o, x = x0 + Math.cos(a) * t - Math.sin(a) * s + tx * size, z = z0 + Math.sin(a) * t + Math.cos(a) * s + tz * size; t ? g.lineTo(x * k, z * k) : g.moveTo(x * k, z * k); } g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
