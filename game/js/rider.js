// The skier you see: body, poses, tumbling, tracks and flying snow.
import * as THREE from 'three';
import { litMaterial, U, GLSL } from './common.js';
import { detailMaterial, skierParts, rough, PAINT } from './models.js';
import { merge, T } from './built.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// The person: on skis, or sideways on a snowboard. dress() sets which, and the colours.
export function makeFigure(mat = detailMaterial()) {
  const G = () => new THREE.Group(), body = G(), stance = G(), upper = G(), head = G(), legs = [], arms = [], hi = skierParts(), low = rough(.45, skierParts), solid = [], f = { body, stance, upper, head, legs, arms, solid, board: false };
  const mesh = (k, i, to) => { const g = i === undefined ? hi[k] : hi[k][i], m = new THREE.Mesh(g, mat); m.userData = { low: i === undefined ? low[k] : low[k][i], was: g.attributes.color.array.slice() }; to.add(m); solid.push(m); return m; };
  body.add(stance); const skis = [], poles = []; for (const k of [0, 1]) { const l = G(); skis.push(mesh('skis', k, l)); mesh('legs', k, l); stance.add(l); legs.push(l); } const plank = f.plank = mesh('plank', undefined, stance); const shapes = [0, 1].map(k => [mesh('hips', k, stance), mesh('coat', k, upper)]);
  upper.position.y = .955; mesh('head', undefined, head); const hair = [0, 1].map(k => mesh('hair', k, head)), horn = mesh('horn', undefined, head), tutu = mesh('tutu', undefined, stance); upper.add(head); stance.add(upper); for (const k of [0, 1]) { const a = G(); a.position.set(k ? .19 : -.19, .468, -.058); mesh('arms', k, a); poles.push(mesh('poles', k, a)); upper.add(a); arms.push(a); }
  // sitting on a chairlift: the same legs bent at the hip and the knee
  const HIP = [.92, .01], KNEE = [.55, -.1], BEND = 1.35, ss = THREE.MathUtils.smoothstep, turn = (y, z, c, a) => { const v = y - c[0], w = z - c[1], C = Math.cos(a), S = Math.sin(a); return [c[0] + v * C - w * S, c[1] + v * S + w * C]; }, [kneeY, kneeZ] = turn(...KNEE, HIP, BEND), DROP = [kneeY - KNEE[0], kneeZ - KNEE[1]];
  const legMesh = legs.map(l => l.children[1]), straight = legMesh.map(m => m.geometry), bent = straight.map(g => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); const P = g.attributes.position.clone(), N = g.attributes.normal.clone(); for (let i = 0; i < P.count; i++) { const y0 = P.getY(i), a = BEND * (1 - ss(y0, .84, .98)), b = -a * (1 - ss(y0, .44, .66)), p = turn(...turn(y0, P.getZ(i), KNEE, b), HIP, a), n = turn(N.getY(i), N.getZ(i), [0, 0], a + b); P.setY(i, p[0]); P.setZ(i, p[1]); N.setY(i, n[0]); N.setZ(i, n[1]); } q.setAttribute('position', P); q.setAttribute('normal', N); return q; });
  let worn = '';
  f.dress = o => { const { ride, coat, pants, helmet } = o, key = [ride, coat, pants, helmet, o.tutu, o.horn, o.kid].join(); if (key === worn) return; worn = key; f.board = ride === 'board'; skis.concat(poles).forEach(m => { m.visible = !f.board; }); plank.visible = f.board; tutu.visible = !!o.tutu; horn.visible = !!o.horn; hair[0].visible = o.kid !== 'girl'; hair[1].visible = o.kid === 'girl'; shapes.forEach((q, i) => q.forEach(m => { m.visible = hair[i].visible; }));
    const c = new THREE.Color(coat), p = new THREE.Color(pants), h = new THREE.Color(helmet), seam = p.clone().lerp(new THREE.Color(p.r + p.g + p.b > 1 ? 0x000000 : 0xffffff), .12), to = { coat: c, trim: c.clone().multiplyScalar(.42), pants: p, seam, helmet: h };
    for (const m of solid) { const at = m.geometry.attributes.color, o = m.userData.was; for (let i = 0; i < at.count; i++) for (const k in PAINT) { const q = PAINT[k][1]; if (Math.abs(o[i * 3] - q[0]) + Math.abs(o[i * 3 + 1] - q[1]) + Math.abs(o[i * 3 + 2] - q[2]) < .01) at.setXYZ(i, to[k].r, to[k].g, to[k].b); } at.needsUpdate = true; } };
  const HEAD = -.08; f.look = a => { head.rotation.y = a; head.position.set(-Math.sin(a) * HEAD, 0, HEAD - Math.cos(a) * HEAD); };   // turns about the neck
  f.rest = (seated = false) => { const b = f.board; legMesh.forEach((m, i) => { m.geometry = (seated ? bent : straight)[i]; skis[i].position.set(0, seated ? DROP[0] : 0, seated ? DROP[1] : 0); }); body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); stance.rotation.y = b ? seated ? -.2 : -1.42 : 0; plank.rotation.y = b ? seated ? 1.5 : 1.42 : 0; plank.position.set(0, seated ? DROP[0] : 0, seated ? DROP[1] : 0); upper.rotation.set(b ? -.1 : 0, b && !seated ? .4 : 0, 0); f.look(b && !seated ? .85 : 0);
    arms.forEach((a, i) => a.rotation.set(b ? .35 : 0, 0, b ? (i ? 1 : -1) * .42 : 0)); legs.forEach((l, i) => { const k = i ? 1 : -1; l.rotation.set(0, 0, b ? k * .13 : 0); l.position.set(k * (b ? .27 : .125), 0, 0); }); };
  f.rest(); return f;
}
export function makeRider(terrain, sunAt = () => 1) {
  const sunK = { value: 1 }, fig = makeFigure(detailMaterial({ sunK })), group = new THREE.Group(), { body, upper, legs, arms, solid } = fig; group.add(body);
  // the skier's own shadow: the same shape laid along the sun onto the snow
  const lay = { p: { value: new THREE.Vector3() }, n: { value: new THREE.Vector3(0, 1, 0) }, a: { value: .5 } }, shade = new THREE.ShaderMaterial({ uniforms: { sunDir: U.sunDir, ...lay }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: 'uniform vec3 sunDir,p,n; void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; w-=sunDir*max(0.,dot(w-p,n))/max(.2,dot(sunDir,n)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor=vec4(.17,.27,.45,a); }' });
  const casts = solid.map(m => { const s = new THREE.Mesh(m.userData.low, shade); s.frustumCulled = false; m.add(s); return s; });

  const blob = new THREE.Mesh(new THREE.CircleGeometry(.75, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { a: { value: .5 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; void main(){gl_FragColor=vec4(.12,.2,.36,a*smoothstep(1.,.1,length(u)));}' }));

  // two ribbons of track behind the skis
  const N = 700, tp = new Float32Array(N * 12 * 3), tg = new THREE.BufferGeometry(), ta = new THREE.BufferAttribute(tp, 3); ta.setUsage(THREE.DynamicDrawUsage); tg.setAttribute('position', ta);
  const tracks = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x7f9cc4, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); tracks.frustumCulled = false;
  let ti = 0, prev = null;
  function track(s) {
    if (s.mode !== 'ski' || !s.grounded) { prev = null; return; }
    const rx = Math.cos(s.h), rz = -Math.sin(s.h), w = .05 + Math.min(.16, s.slip * .03), e = []; for (const k of fig.board ? [-.07, .07] : [-.125, .125]) for (const q of fig.board ? [-.07 - w * .3, .07 + w * .3] : [-w, w]) { const x = s.x + rx * (k + q), z = s.z + rz * (k + q); e.push([x, terrain.height(x, z) + .035, z]); }
    if (!prev) { prev = { x: s.x, z: s.z, e }; return; } if (Math.hypot(s.x - prev.x, s.z - prev.z) < .5) return;
    let o = ti * 36; for (const k of [0, 2]) for (const v of [prev.e[k], prev.e[k + 1], e[k], e[k], prev.e[k + 1], e[k + 1]]) { tp[o++] = v[0]; tp[o++] = v[1]; tp[o++] = v[2]; } ti = (ti + 1) % N; ta.needsUpdate = true; prev = { x: s.x, z: s.z, e };
  }
  // snow spray
  const P = 500, pp = new Float32Array(P * 3), pl = new Float32Array(P), pv = new Float32Array(P * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('life', new THREE.BufferAttribute(pl, 1)); let pi = 0, owe = 0;
  const spray = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'attribute float life; varying float l; void main(){ l=life; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=life<=0.?0.:min(90.,(1.35-life)*420./-p.z); }', fragmentShader: GLSL + 'varying float l; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.93,.96,1.,.5*l*smoothstep(1.,.1,d)); }' })); spray.frustumCulled = false;
  const puff = (x, y, z, vx, vy, vz, j) => { const i = pi++ % P, r = () => (Math.random() - .5) * j; pp.set([x + r() * .3, y + .1, z + r() * .3], i * 3); pv.set([vx + r(), vy + Math.random() * j * .6, vz + r()], i * 3); pl[i] = 1; };

  // skittles, thrown up by a good turn
  const M = 260, CANDY = ['#e0162b', '#ff7a1a', '#ffd21f', '#2fb344', '#7b2cbf'].map(c => new THREE.Color(c)), candy = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 7).scale(1, .6, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), M), cs = Array.from({ length: M }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler() })), cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), c1 = new THREE.Vector3(); candy.frustumCulled = false; let ci = 0;
  for (let i = 0; i < M; i++) { candy.setColorAt(i, CANDY[i % CANDY.length]); candy.setMatrixAt(i, cm.makeScale(0, 0, 0)); }
  function sprinkle(s, k) { for (let j = 0; j < 3 + k * 1.3; j++) { const c = cs[ci++ % M], a = Math.random() * 6.28, f = 1 + Math.random() * 2; c.t = 1.5; c.p.set(s.x, s.y + 1.1, s.z); c.v.set(s.vx * .85 + Math.cos(a) * f, 3 + Math.random() * 3.2, s.vz * .85 + Math.sin(a) * f); c.r.set(a, a * 3, a * 7); } }
  function moveCandy(dt) { cs.forEach((c, i) => { if (c.t <= 0) return; c.t -= dt; c.v.y -= 8 * dt; c.p.addScaledVector(c.v, dt); c.r.x += dt * 7; c.r.z += dt * 5; c.p.y = Math.max(c.p.y, terrain.height(c.p.x, c.p.z) + .05); candy.setMatrixAt(i, cm.compose(c.p, cq.setFromEuler(c.r), c1.setScalar(c.t > 0 ? Math.min(1, c.t * 3) : 0))); }); candy.instanceMatrix.needsUpdate = true; }

  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(0, 1, 0), nq = new THREE.Quaternion(), yq = new THREE.Quaternion(), e = new THREE.Euler(); let squash = 0, crouch = 0, last = 'ski', wob = 0;
  function update(s, dt) {
    moveCandy(dt); wob += dt; const v = Math.hypot(s.vx, s.vz), gnd = terrain.height(s.x, s.z);
    n.lerp(e.isEuler && s.grounded && s.mode !== 'lift' ? new THREE.Vector3(-s.g[0], 1, -s.g[1]).normalize() : up, Math.min(1, dt * (s.grounded ? 14 : 2.5))).normalize(); nq.setFromUnitVectors(up, n); yq.setFromAxisAngle(up, s.h); group.quaternion.copy(nq).multiply(yq); group.position.set(s.x, s.y + .03, s.z);
    const B = fig.board; fig.rest(s.mode === 'lift');
    if (s.mode === 'lift') { group.quaternion.copy(yq); body.position.set(0, -1.35, -.16); upper.rotation.x = .1; legs.forEach((l, i) => { l.rotation.x = B ? 0 : Math.sin(wob * 1.6 + i * 2.2) * .03; }); fig.plank.rotation.x = 0; arms.forEach(a => a.rotation.x = -.25); }
    else if (s.mode === 'crash') { body.position.y = .45; body.rotation.set(-s.spin * .9, s.spin * .35, s.spin * .5); arms.forEach((a, i) => a.rotation.set(-1.4, 0, (i ? 1 : -1) * (1.5 + Math.sin(s.spin * 2)))); if (!B) legs.forEach((l, i) => l.rotation.set(Math.sin(s.spin + i * 2) * .7, 0, (i ? 1 : -1) * .55)); }
    else {
      const air = s.air > .15; crouch += ((air ? .5 : s.tuck * .85 + Math.min(.3, v * .012)) - crouch) * Math.min(1, dt * 8); const roll = s.turn * Math.min(.62, v * .042);
      body.rotation.z = roll; if (B) { body.rotation.y = -s.brake * 1.15 - s.turn * .1; upper.rotation.set(-.12 - crouch * .42, .4 + s.brake * .5, 0); } else upper.rotation.set(-.12 - crouch * .85, -s.turn * .12, -roll * .45); const lump = terrain.height(s.x, s.z) - terrain.base(s.x, s.z); squash += (lump * s.bumps - squash) * Math.min(1, dt * 18); upper.position.y = .955 - crouch * .14 - Math.max(-.12, squash * .5); upper.rotation.x -= Math.max(0, squash) * .5;
      if (!B) legs.forEach((l, i) => { const k = i ? 1 : -1; l.rotation.y = k * s.brake * .42; l.position.x = k * (.125 + s.brake * .2); l.rotation.x = air ? .22 : 0; });
      const skate = v < 5 && s.pushing ? Math.sin(wob * 6) : 0; arms.forEach((a, i) => { a.rotation.x = B ? .35 + (i ? -1 : 1) * s.turn * .25 : -crouch * .7 + skate * .5; a.rotation.z = (i ? 1 : -1) * (air ? 1.1 : B ? .5 + Math.min(.4, v * .02) : .12); }); if (skate && B) body.rotation.y = skate * .22; if (skate && !B) legs.forEach((l, i) => l.rotation.y = (i ? -1 : 1) * .25);
      if (s.safe > 0 && last === 'crash') upper.rotation.y = Math.sin(wob * 14) * .3;   // shake the snow off
    }
    if (s.mode === 'crash' && last !== 'crash') for (let i = 0; i < 90; i++) puff(s.x, s.y + .3, s.z, s.vx * .4, 1.5, s.vz * .4, 6);
    if (s.mode !== 'ski' || s.safe <= 0) last = s.mode;
    blob.visible = s.mode !== 'lift'; blob.position.set(s.x, gnd + .06, s.z); blob.quaternion.setFromUnitVectors(up, new THREE.Vector3(-s.g[0], 1, -s.g[1]).normalize()); blob.scale.setScalar(1 + Math.min(2, (s.y - gnd) * .12)); sunK.value += (sunAt(s.x, s.z) - sunK.value) * Math.min(1, dt * 5); lay.p.value.set(s.x, gnd + .05, s.z); lay.n.value.set(-s.g[0], 1, -s.g[1]).normalize(); const high = s.y - gnd; lay.a.value = .62 * sunK.value * Math.max(0, 1 - high / 14); casts.forEach(c => c.visible = lay.a.value > .02); blob.material.uniforms.a.value = .3 / (1 + (s.y - gnd) * .25);
    track(s);
    if (s.grounded && s.mode !== 'lift') { owe += dt * Math.min(170, s.mode === 'crash' ? v * 14 : s.slip * 26 + s.brake * v * 9 + (v > 12 ? v * 1.2 : 0)); while (owe > 1) { owe--; puff(s.x, s.y, s.z, s.vx * .55, .7 + s.slip * .22, s.vz * .55, 1 + s.slip * .3); } }
    for (let i = 0; i < P; i++) if (pl[i] > 0) { pl[i] = Math.max(0, pl[i] - dt * 1.5); pv[i * 3 + 1] -= 5 * dt; for (let k = 0; k < 3; k++) pp[i * 3 + k] += pv[i * 3 + k] * dt; }
    pg.attributes.position.needsUpdate = pg.attributes.life.needsUpdate = true;
  }
  return { objects: [group, blob, tracks, spray, candy], group, fig, sprinkle, dress: fig.dress, update, clearTracks() { tp.fill(0); ta.needsUpdate = true; prev = null; } };
}

// The boundary: orange rope on bamboo poles.
export function buildRope(map, terrain) {
  const g = new THREE.Group(), P = map.boundary, pts = [];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; pts.push(new THREE.Vector3(x, terrain.height(x, z), z)); } }
  const pole = new THREE.InstancedMesh(merge([[new THREE.CylinderGeometry(.035, .045, 2.2, 6), 0xd8a24a, T(0, .7, 0)], [box(.02, .28, .4), 0xff5a1f, T(0, 1.55, .2)]]), litMaterial(0), pts.length); pts.forEach((p, i) => pole.setMatrixAt(i, new THREE.Matrix4().makeRotationY(i * 1.7).setPosition(p.x, p.y, p.z))); pole.frustumCulled = false;
  const strip = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], v = (a, h) => [a.x, a.y + h, a.z]; strip.push(...v(p, 1.32), ...v(p, 1.42), ...v(q, 1.32), ...v(q, 1.32), ...v(p, 1.42), ...v(q, 1.42)); });
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3)); g.add(pole, new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: 0xff6a1f, side: THREE.DoubleSide }))); return g;
}
