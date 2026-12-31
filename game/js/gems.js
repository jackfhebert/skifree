// Snow gems: sparkling crystals in S-shaped lines down the runs, so chasing them means making turns.
import * as THREE from 'three';
import { U, rng } from './common.js';

const COUNT = 12, GAP = 6, WAVE = 54, WIDE = 5.2, REST = 85, VALUE = 2, BIG = 10, BONUS = 25;
const HUES = ['#ff2f92', '#ff7a00', '#e8b400', '#12b76a', '#0a9bff', '#8b3dff'].map(c => new THREE.Color(c)), V = () => new THREE.Vector3();

// a small chime that climbs as you string gems together
export function makeChime() {
  let ac = null, on = true; try { on = localStorage.sound !== 'off'; } catch {}
  const wake = () => { if (!on) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} }; for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 28];
  function note(k, at = 0, loud = .07) { if (!on || ac?.state !== 'running') return; const t = ac.currentTime + at, f = 880 * 2 ** (NOTES[Math.min(k, NOTES.length - 1)] / 12); for (const [m, v, d] of [[1, loud, .35], [2.76, loud * .35, .18]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); } }
  // a gritty scrape for rock, louder and lower for a big break
  let hiss = null; function scrape(loud = .05, low = false) { if (!on || ac?.state !== 'running') return; if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ac.currentTime, o = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), long = low ? .45 : .11; o.buffer = hiss; f.type = 'bandpass'; f.frequency.value = low ? 420 : 2300 + Math.random() * 1600; f.Q.value = low ? .7 : 1.6; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(f).connect(g).connect(ac.destination); o.start(t, low ? 0 : Math.random() * .35, long); }
  return { note, scrape, tada() { [4, 5, 7, 9, 10].forEach((k, i) => note(k, i * .07)); }, get on() { return on; }, toggle() { on = !on; try { localStorage.sound = on ? 'on' : 'off'; } catch {} if (on) { wake(); setTimeout(() => note(5), 60); } return on; } };
}

export function makeGems({ map, terrain, trees, ski, onGem, onLine }) {
  const R = rng(17), H = terrain.height, S = ski.s, lines = [], towers = ski.chairs.flatMap(c => [...c.clearances, c.base, c.top]), group = new THREE.Group();
  const clear = (x, z) => ski.inside(x, z) && !trees.hit(x, z, 1.3) && !towers.some(p => Math.hypot(p.x - x, p.z - z) < 4) && !map.buildings.some(b => Math.hypot(b.pts[0][0] - x, b.pts[0][1] - z) < 90 && b.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 9));
  for (const r of map.runs) { if (r.area || !r.diff || r.pts.length < 2) continue; const pts = r.pts, len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const all = len.at(-1);
    const spot = s => { let i = 1; while (i < pts.length - 1 && len[i] < s) i++; const l = len[i] - len[i - 1] || 1, t = (s - len[i - 1]) / l, dx = (pts[i][0] - pts[i - 1][0]) / l, dz = (pts[i][1] - pts[i - 1][1]) / l; return [pts[i - 1][0] + dx * l * t, pts[i - 1][1] + dz * l * t, dx, dz]; };
    for (let s0 = 35 + R() * 25; s0 + COUNT * GAP < all; s0 += COUNT * GAP + REST) { const side = R() < .5 ? 1 : -1, gems = []; for (let k = 0; k < COUNT; k++) { const [x, z, dx, dz] = spot(s0 + k * GAP), o = Math.sin(k * GAP / WAVE * Math.PI * 2) * WIDE * side, gx = x - dz * o, gz = z + dx * o; if (clear(gx, gz)) gems.push({ x: gx, z: gz, y: null, got: 0, pull: 0, hue: k % HUES.length, big: 0 }); }
      const m = gems[gems.length >> 1]; if (gems.length < 8 || lines.some(l => Math.hypot(l.x - m.x, l.z - m.z) < 60)) continue; gems.at(-1).big = 1; lines.push({ x: m.x, z: m.z, gems, n: 0 }); } }

  // a cut crystal, and behind it a colored glow with a twinkling star
  const cut = (() => { const g = new THREE.CylinderGeometry(.3, .46, .2, 6, 1, true).translate(0, .22, 0), low = new THREE.ConeGeometry(.46, .72, 6, 1, true).rotateX(Math.PI).translate(0, -.24, 0), cap = new THREE.CircleGeometry(.3, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6).translate(0, .32, 0), P = [g, low, cap].flatMap(q => [...q.toNonIndexed().attributes.position.array]), o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.computeVertexNormals(); return o; })();
  const MAX = 260, stone = new THREE.InstancedMesh(cut, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'varying vec3 n,w,c; varying float k; void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 p=m*vec4(position,1.); w=p.xyz; n=normalize(mat3(m)*normal); c=instanceColor; k=m[3].x+m[3].z; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 n,w,c; varying float k; uniform vec3 sunDir; uniform float time; void main(){ vec3 v=normalize(cameraPosition-w), q=normalize(n); if(dot(q,v)<0.) q=-q; float f=1.-max(dot(q,v),0.), l=dot(q,sunDir)*.5+.5, s=pow(max(dot(reflect(-v,q),sunDir),0.),18.), t=pow(.5+.5*sin(dot(q,vec3(17.,23.,31.))+time*3.+k),14.);
      vec3 rain=.5+.5*cos(6.283*(f*1.4+vec3(0.,.33,.67)+k*.1); vec3 a=c*(.35+.95*l)+rain*f*.35; a=mix(a,vec3(1.),clamp(s*1.2+t*.75,0.,1.)); gl_FragColor=vec4(a,1.); }`.replace('+k*.1);', '+k*.1));') }), MAX);
  const GLOW = 420, gp = new Float32Array(GLOW * 3), gc = new Float32Array(GLOW * 3), gs = new Float32Array(GLOW * 2), gg = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', gp, 3], ['color', gc, 3], ['look', gs, 2]]) { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); gg.setAttribute(n, b); }
  const glow = new THREE.Points(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, tall: { value: 800 } }, vertexShader: 'attribute vec3 color; attribute vec2 look; varying vec3 c; varying vec2 l; uniform float tall; void main(){ c=color; l=look; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(tall*.5,look.x*tall*projectionMatrix[1][1]/-p.z); }',
    fragmentShader: 'varying vec3 c; varying vec2 l; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); if(d>1.) discard; vec2 q=abs(p); float star=clamp(max(0.,1.-q.x*14.-q.y*1.1)+max(0.,1.-q.y*14.-q.x*1.1),0.,1.)*l.y, halo=pow(1.-d,2.)*.6; gl_FragColor=vec4(mix(c,vec3(1.),star),max(halo*min(1.,l.y+.55),star)); }' }));
  for (const m of [stone, glow]) { m.frustumCulled = false; group.add(m); } stone.setColorAt(0, HUES[0]); stone.count = 0; gg.setDrawRange(0, 0);

  const bits = [], o = new THREE.Object3D(), front = V(), white = new THREE.Color(1, 1, 1); let combo = 0, idle = 9, px = S.x, pz = S.z, arrivals = 0, T = 0;
  function burst(g, y, n) { const c = HUES[g.hue]; for (let i = 0; i < n; i++) { const a = R() * 6.28, f = 1 + R() * 3.4; bits.push({ x: g.x, y, z: g.z, vx: S.vx * .8 + Math.cos(a) * f, vy: 1 + R() * 3.6, vz: S.vz * .8 + Math.sin(a) * f, t: .5 + R() * .4, c: R() < .4 ? white : c, r: .25 + R() * .3 }); } if (bits.length > 150) bits.splice(0, bits.length - 150); }
  function take(l, g, y) { g.got = 1; l.n++; combo = idle < 2.2 ? combo + 1 : 1; idle = 0; burst(g, y, g.big ? 34 : 9); const whole = l.n === l.gems.length; onGem(g.big ? BIG : VALUE, combo, g.big); if (whole) onLine(BONUS, l.gems.length); }
  const reset = () => { for (const l of lines) { l.n = 0; for (const g of l.gems) { g.got = g.pull = 0; } } };
  function update(dt, cam, skiing, tall) {
    T += dt; idle += dt; if (S.arrivals !== arrivals) { arrivals = S.arrivals; reset(); }   // fresh lines after every lift ride
    glow.material.uniforms.tall.value = tall; let n = 0, m = 0; const c = cam.position, up = S.y - H(S.x, S.z) < 3.4; cam.getWorldDirection(front); let ax = px, az = pz, dx = S.x - px, dz = S.z - pz; if (Math.hypot(dx, dz) > 12) { ax = S.x; az = S.z; dx = dz = 0; } px = S.x; pz = S.z; const dd = dx * dx + dz * dz || 1;
    const shine = (x, y, z, col, size, star) => { if (m >= GLOW) return; gp.set([x, y, z], m * 3); gc.set([col.r, col.g, col.b], m * 3); gs.set([size, star], m * 2); m++; };
    for (const l of lines) { const far = Math.hypot(l.x - c.x, l.z - c.z); if (far > 330) continue;
      for (const g of l.gems) { if (g.got) continue; g.y ??= H(g.x, g.z) + 1; let x = g.x, y = g.y + Math.sin(T * 2.4 + g.x) * .12, z = g.z;
        if (skiing && S.mode === 'ski' && up) { const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / dd)), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < 1.5 || g.pull > .9) { take(l, g, y); continue; } if (d < 3.4 || g.pull) g.pull = Math.min(1, g.pull + dt * 5); }
        if (g.pull) { const k = g.pull ** 2; x += (S.x - x) * k; z += (S.z - z) * k; y += (S.y + 1 - y) * k; }   // close ones fly to you
        const ex = x - c.x, ez = z - c.z, e = Math.hypot(ex, ez); if (e > 300 || e > 6 && ex * front.x + ez * front.z < 0) continue; const size = (g.big ? 1.75 : 1) * Math.min(1, (300 - e) / 60);
        if (n < MAX) { o.position.set(x, y + (g.big ? .3 : 0), z); o.rotation.set(.12, T * 1.8 + g.x, 0); o.scale.setScalar(size); o.updateMatrix(); stone.setMatrixAt(n, o.matrix); stone.setColorAt(n, HUES[g.big ? (T * 5 | 0) % HUES.length : g.hue]); n++; }
        shine(x, y + (g.big ? .3 : 0), z, HUES[g.hue], size * 1.5, Math.max(0, Math.sin(T * 3.1 + g.x * 2.3 + g.z)) ** 6); } }
    for (let i = bits.length; i--;) { const b = bits[i]; if ((b.t -= dt) <= 0) { bits.splice(i, 1); continue; } b.vy -= 6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; shine(b.x, b.y, b.z, b.c, b.r * Math.min(1, b.t * 3) * 1.6, 1); }
    stone.count = n; stone.visible = n > 0; stone.instanceMatrix.needsUpdate = true; if (stone.instanceColor) stone.instanceColor.needsUpdate = true; gg.setDrawRange(0, m); for (const k of ['position', 'color', 'look']) gg.attributes[k].needsUpdate = true;
  }
  // the first gem of the nearest fresh line you can ski down to
  function next() { let b = null; for (const l of lines) { const g = l.gems.find(q => !q.got); if (!g || H(g.x, g.z) > S.y + 3) continue; const far = Math.hypot(g.x - S.x, g.z - S.z); if (far < 900 && (!b || far < b.far)) b = { x: g.x, z: g.z, far }; } return b; }
  return { group, update, lines, next, reset };
}
