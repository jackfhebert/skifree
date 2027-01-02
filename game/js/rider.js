// The skier you see: body, poses, tumbling, tracks and flying snow.
import * as THREE from 'three';
import { litMaterial, U, GLSL } from './common.js';
import { detailMaterial, skierParts, rough, PAINT } from './models.js';
import { merge, T } from './built.js';
import { people, BONES, about, swing } from './people.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// The person: on skis, or sideways on a snowboard. dress() sets which, and the colours.
// upper, arms and legs are handles: turn or move them, then call solve() and hips, knees and elbows follow.
export const HANG = .955;
export function makeFigure(mat = detailMaterial()) {
  const G = () => new THREE.Group(), body = G(), stance = G(), upper = G(), legs = [], arms = [G(), G()], hi = skierParts(), low = rough(.45, skierParts), solid = [], f = { body, stance, upper, legs, arms, solid, board: false };
  const mesh = (k, i, to) => { const g = i === undefined ? hi[k] : hi[k][i], m = new THREE.Mesh(g, mat); m.userData = { low: i === undefined ? low[k] : low[k][i], was: g.attributes.color.array.slice() }; to.add(m); solid.push(m); return m; };
  const rigid = () => { const g = G(); g.matrixAutoUpdate = false; stance.add(g); return g; }, skull = rigid(), back = rigid(), waist = rigid(), hands = [rigid(), rigid()];
  body.add(stance); const skis = [], poles = []; for (const k of [0, 1]) { const l = G(); skis.push(mesh('skis', k, l)); mesh('legs', k, l); stance.add(l); legs.push(l); poles.push(mesh('poles', k, hands[k])); }
  const plank = f.plank = mesh('plank', undefined, stance), hat = G(); skull.add(hat); mesh('head', undefined, hat); const hair = [0, 1].map(k => mesh('hair', k, hat)), horn = mesh('horn', undefined, hat), tutu = mesh('tutu', undefined, waist);
  const bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; stance.add(b); return b; }), bone = Object.fromEntries(BONES.map((n, i) => [n, bones[i].matrix])), skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  const skinned = people.map(p => { const g = new THREE.BufferGeometry(); for (const k in p.g.attributes) g.setAttribute(k, p.g.attributes[k]); g.setIndex(p.g.index); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.paint.length * 3), 3)); const m = new THREE.SkinnedMesh(g, mat); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.userData = { low: g, paint: p.paint, skeleton }; stance.add(m); solid.push(m); return m; });
  let worn = '', who = people[0], J = who.J; const hood = mesh('hood', undefined, back);
  f.gear = (on, short) => { skis.forEach(m => { m.visible = on && !f.board; m.scale.z = short ? .55 : 1; }); plank.visible = on && f.board; plank.scale.z = short ? .62 : 1; };
  f.dress = o => { const { ride, coat, pants, helmet } = o, key = [ride, coat, pants, helmet, o.tutu, o.horn, o.kid].join(); if (key === worn) return; worn = key; const w = o.kid === 'girl' ? 1 : 0; f.board = ride === 'board'; skis.concat(poles).forEach(m => { m.visible = !f.board; }); plank.visible = f.board; tutu.visible = !!o.tutu; horn.visible = !!o.horn; [hair, skinned].forEach(s => s.forEach((m, i) => { m.visible = i === w; })); who = people[w]; J = who.J;
    const c = new THREE.Color(coat), p = new THREE.Color(pants), h = new THREE.Color(helmet), seam = p.clone().lerp(new THREE.Color(p.r + p.g + p.b > 1 ? 0x000000 : 0xffffff), .12), to = { coat: c, trim: c.clone().multiplyScalar(.42), pants: p, seam, helmet: h }, dye = [null, c, to.trim, p, new THREE.Color(0x1a1f28), new THREE.Color(0x262c38), new THREE.Color(0x262c38), new THREE.Color(0xe2ab88)];
    for (const m of solid) { const at = m.geometry.attributes.color, o = m.userData.was, q = m.userData.paint; if (q) for (let i = 0; i < q.length; i++) at.setXYZ(i, dye[q[i]].r, dye[q[i]].g, dye[q[i]].b); else for (let i = 0; i < at.count; i++) for (const k in PAINT) { const q = PAINT[k][1]; if (Math.abs(o[i * 3] - q[0]) + Math.abs(o[i * 3 + 1] - q[1]) + Math.abs(o[i * 3 + 2] - q[2]) < .01) at.setXYZ(i, to[k].r, to[k].g, to[k].b); } at.needsUpdate = true; }
    // fit the helmet, hood, tutu and poles to this body
    const I = who.info, k = (I.half + .036) / .146; hat.scale.setScalar(k); hat.position.set(0, I.top - .092 - .745 * k, (I.front + I.back) / 2 + .012 + .055 * k); tutu.position.set(0, I.hem + .05 - 1.2 * 1.035, J.hipL.z - .03); tutu.scale.setScalar(1.2); tutu.rotation.x = -.12; hood.position.set(...I.hood[0]).add(new THREE.Vector3(0, .015, .045)); hood.rotation.x = -.35;
    poles.forEach((m, i) => { const s = i ? 'R' : 'L'; m.position.copy(J['knuck' + s]).add(J['grip' + s]).add(J['tip' + s]).divideScalar(3); }); };
  let turned = 0; f.look = a => { turned = a; };
  const Rq = new THREE.Quaternion(), Eu = new THREE.Euler(), M = new THREE.Matrix4(), V = () => new THREE.Vector3(), hip = V(), mid = V(), foot = V(), knee = V(), front = V(), dir = V(), AHEAD = new THREE.Vector3(0, 0, -1), sole = V(), rot = (x, y, z) => Rq.setFromEuler(Eu.set(x, y, z));
  f.solve = () => {
    const u = upper.rotation, d = upper.position.y - HANG, P = bone.pelvis; mid.addVectors(J.hipL, J.hipR).multiplyScalar(.5); about(P, mid, rot(u.x * .4, u.y * .35, u.z * .3)); P.elements[13] += d; P.elements[14] -= d * .55;
    legs.forEach(l => l.updateMatrix());
    for (let n = 0; n < 3; n++) for (const s of ['L', 'R']) {   // no leg stretches further than it can
      hip.copy(J['hip' + s]).applyMatrix4(P); foot.copy(J['ankle' + s]); foot.x = 0; foot.applyMatrix4(legs[s === 'R' ? 1 : 0].matrix); const reach = (J['hip' + s].distanceTo(J['knee' + s]) + J['knee' + s].distanceTo(J['ankle' + s])) * .985, flat = Math.hypot(hip.x - foot.x, hip.z - foot.z), most = Math.sqrt(Math.max(.01, reach * reach - flat * flat)), over = hip.y - foot.y - most; if (over > 0) P.elements[13] -= over;
    }
    bone.chest.multiplyMatrices(P, about(M, J.waist, rot(u.x * .6, u.y * .65, u.z * .7))); bone.head.multiplyMatrices(bone.chest, about(M, J.neck, rot(.12 - u.x * .7, turned, -u.z * .5)));
    for (const [i, s] of ['L', 'R'].entries()) {
      const a = arms[i], leg = legs[i].matrix; bone['uarm' + s].multiplyMatrices(bone.chest, about(M, J['shoulder' + s], Rq.setFromEuler(a.rotation))); bone['farm' + s].multiplyMatrices(bone['uarm' + s], about(M, J['elbow' + s], rot(a.userData.bend || 0, 0, 0)));
      // hip to ankle, with the knee bent forward between them
      hip.copy(J['hip' + s]).applyMatrix4(P); foot.copy(J['ankle' + s]); foot.x = 0; foot.applyMatrix4(leg); front.copy(AHEAD).transformDirection(leg); dir.subVectors(foot, hip); const A = J['hip' + s].distanceTo(J['knee' + s]), B = J['knee' + s].distanceTo(J['ankle' + s]), D = Math.min(dir.length(), (A + B) * .999), along = (A * A - B * B + D * D) / (2 * D), out = Math.sqrt(Math.max(0, A * A - along * along)); dir.normalize(); knee.copy(front).addScaledVector(dir, -front.dot(dir)).normalize().multiplyScalar(out).addScaledVector(dir, along).add(hip);
      swing(bone['thigh' + s], J['hip' + s], J['knee' + s], AHEAD, hip, knee, front); swing(bone['shin' + s], J['knee' + s], J['ankle' + s], AHEAD, knee, foot, front);
    }
    skull.matrix.copy(bone.head); back.matrix.copy(bone.chest); waist.matrix.copy(P); hands[0].matrix.copy(bone.farmL); hands[1].matrix.copy(bone.farmR);
    for (const o of [...bones, skull, back, waist, ...hands]) o.matrixWorldNeedsUpdate = true;
  };
  // on a chair the feet hang in front of the seat
  f.seat = () => J.hipL.y - .1;
  f.rest = (seated = false) => { const b = f.board, A = J.hipL.distanceTo(J.kneeL), B = J.kneeL.distanceTo(J.ankleL), up = seated ? J.hipL.y - .04 - B * .97 - J.ankleL.y : 0, fore = seated ? J.hipL.z - A * .97 + .05 - J.ankleL.z : 0; body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); stance.rotation.y = b ? seated ? -.2 : -1.42 : 0; plank.rotation.y = b ? seated ? 1.5 : 1.42 : 0; plank.position.set(0, up, fore); upper.position.y = HANG; upper.rotation.set(seated ? .42 : b ? -.05 : 0, b && !seated ? .4 : 0, 0); f.look(b && !seated ? .85 : 0);
    arms.forEach((a, i) => { a.rotation.set(seated ? -.15 : b ? .35 : 0, 0, b ? (i ? 1 : -1) * .42 : 0); a.userData.bend = 0; }); legs.forEach((l, i) => { const k = i ? 1 : -1; l.rotation.set(0, 0, b ? k * .13 : 0); l.position.set(k * (b ? .27 : .15), up, fore); }); f.solve(); };
  // Skating along on flats and uphill. k: how much (0 to 1); p: where in the stride; steep: 0 on the flat, 1 on a real climb.
  const ease = u => u * u * (3 - 2 * u), stride = q => { const u = (q / (2 * Math.PI) % 1 + 1) % 1; return u < .5 ? [ease(u * 2), 0] : [1 - ease(u * 2 - 1), Math.sin((u - .5) * 2 * Math.PI)]; };   // [how far the push has gone, how high the foot is lifted]
  f.skate = (k, p, steep) => {
    const mix = (a, b) => a + (b - a) * k;
    if (f.board) {   // front foot strapped in, back foot out and kicking beside the board
      const [push, lift] = stride(p), yaw = mix(-1.42, -.62), c = Math.cos(-yaw), s = Math.sin(-yaw), put = (o, x, y, z) => o.position.set(x * c + z * s, y, -x * s + z * c), lean = .2 * k; stance.rotation.y = yaw; body.position.z -= lean; body.position.x += .07 * k; plank.rotation.y = -yaw; put(plank, -.07 * k, 0, lean);
      put(legs[0], -.07 * k, 0, -.27 + lean); legs[0].rotation.y = -1.42 - yaw; put(legs[1], mix(0, .2), lift * .17 * k, mix(.27, -.12 + push * (.66 - .2 * steep)) + lean); legs[1].rotation.set((push - .4) * -.45 * k * (1 - lift * .5), mix(-1.42, -.12) - yaw, mix(.13, 0));
      upper.position.y -= (.05 + .05 * Math.sin(p)) * k; upper.rotation.set(upper.rotation.x - (.2 + .12 * steep) * k, mix(upper.rotation.y, .5 + Math.sin(p) * .12), upper.rotation.z); f.look(mix(.85, .14)); arms.forEach((a, i) => { a.rotation.x = mix(a.rotation.x, -.12 + (i ? -1 : 1) * Math.cos(p) * -.45); a.rotation.z = mix(a.rotation.z, (i ? 1 : -1) * .16); a.userData.bend = .35 * k; });
    } else {   // skis in a V, pushing off one inside edge and then the other
      const V = .27 + .15 * steep, wide = .12, sway = Math.sin(p) * .15 * k; body.position.x -= sway; body.rotation.z += Math.sin(p) * .07 * k; upper.rotation.z -= Math.sin(p) * .1 * k;
      legs.forEach((l, i) => { const m = i ? 1 : -1, [push, lift] = stride(p + i * Math.PI); l.position.set(mix(l.position.x, m * (.25 + wide * push)) + sway, lift * (.13 + .05 * steep) * k, (push * .24 - .1 - steep * .06 * (1 - push)) * k); l.rotation.set(lift * .16 * k, mix(l.rotation.y, -m * V), m * (.05 + .16 * push) * k); });
      const pull = (1 - Math.cos(p * 2 + .6)) / 2; upper.position.y += (.03 - .04 * pull) * k; upper.rotation.x -= (.06 + .16 * pull + .08 * steep) * k; arms.forEach((a, i) => { a.rotation.x = mix(a.rotation.x, .5 - pull * .95); a.rotation.z = mix(a.rotation.z, (i ? 1 : -1) * .1); a.userData.bend = (.3 - .25 * pull) * k; }); f.look(0);
    }
  };
  f.dress({ ride: 'ski', coat: '#e4572e', pants: '#1d2229', helmet: '#1d2229' }); f.rest(); return f;
}
export function makeRider(terrain, sunAt = () => 1) {
  const sunK = { value: 1 }, fig = makeFigure(detailMaterial({ sunK })), group = new THREE.Group(), { body, upper, legs, arms, solid } = fig; group.add(body);
  // the skier's own shadow: the same shape laid along the sun onto the snow
  const lay = { p: { value: new THREE.Vector3() }, n: { value: new THREE.Vector3(0, 1, 0) }, a: { value: .5 } }, shade = new THREE.ShaderMaterial({ uniforms: { sunDir: U.sunDir, ...lay }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: 'uniform vec3 sunDir,p,n;\n#include <skinning_pars_vertex>\nvoid main(){ vec3 transformed=position;\n#include <skinbase_vertex>\n#include <skinning_vertex>\nvec3 w=(modelMatrix*vec4(transformed,1.)).xyz; w-=sunDir*max(0.,dot(w-p,n))/max(.2,dot(sunDir,n)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor=vec4(.17,.27,.45,a); }' });
  const casts = solid.map(m => { const k = m.userData.skeleton, s = k ? new THREE.SkinnedMesh(m.userData.low, shade) : new THREE.Mesh(m.userData.low, shade); if (k) s.bind(k, new THREE.Matrix4()); s.frustumCulled = false; m.add(s); return s; });

  const blob = new THREE.Mesh(new THREE.CircleGeometry(.75, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { a: { value: .5 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; void main(){gl_FragColor=vec4(.12,.2,.36,a*smoothstep(1.,.1,length(u)));}' }));

  // two ribbons of track behind the skis
  const N = 700, tp = new Float32Array(N * 12 * 3), tg = new THREE.BufferGeometry(), ta = new THREE.BufferAttribute(tp, 3); ta.setUsage(THREE.DynamicDrawUsage); tg.setAttribute('position', ta);
  const tracks = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x7f9cc4, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); tracks.frustumCulled = false;
  let ti = 0, prev = null;
  function track(s) {
    if (s.mode !== 'ski' || !s.grounded) { prev = null; return; }
    const rx = Math.cos(s.h), rz = -Math.sin(s.h), w = .05 + Math.min(.16, s.slip * .03), e = []; for (const k of fig.board ? [-.07, .07] : [-.15, .15]) for (const q of fig.board ? [-.07 - w * .3, .07 + w * .3] : [-w, w]) { const x = s.x + rx * (k + q), z = s.z + rz * (k + q); e.push([x, terrain.height(x, z) + .035, z]); }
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

  // sparks off bare rock: each is a hot dot with a tapering tail. And splinters, for when the skis give up
  const SP = 200, TR = 7, sp = new Float32Array(SP * TR * 3), sl = new Float32Array(SP * TR), sg = new THREE.BufferGeometry(), dots = Array.from({ length: SP }, () => ({ t: 0, x: 0, y: 0, z: 0, u: 0, v: 0, w: 0 })); let si = 0, hot = 0; sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('life', new THREE.BufferAttribute(sl, 1));
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute float life; varying float l; void main(){ l=life; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=life<=0.?0.:clamp((.3+life)*46./-p.z,1.5,16.); }', fragmentShader: 'varying float l; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; vec3 c=mix(vec3(1.,.25,.0),vec3(1.,.66,.05),l); c=mix(c,vec3(1.,1.,.7),smoothstep(.35,.7,l)*smoothstep(.8,.1,d)); gl_FragColor=vec4(c,smoothstep(1.,.45,d)*min(1.,l*2.2)); }' })); sparks.frustumCulled = false; sparks.visible = false;
  const spark = (s, k) => { const o = dots[si++ % SP], e = (Math.random() < .5 ? -1 : 1) * .16, r = () => Math.random() - .5, b = -.3 - Math.random() * .5; o.t = .5 + Math.random() * .5; o.x = s.x + Math.cos(s.h) * e - Math.sin(s.h) * b; o.z = s.z - Math.sin(s.h) * e - Math.cos(s.h) * b; o.y = terrain.height(o.x, o.z) + .06; o.u = s.vx * .55 + r() * 7 * k; o.w = s.vz * .55 + r() * 7 * k; o.v = 1 + Math.random() * 4.6 * k; };
  const SH = 18, shards = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .025, .42), new THREE.MeshBasicMaterial(), SH), bit = Array.from({ length: SH }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), k: 1 })); shards.frustumCulled = false; shards.visible = false; let shardT = 0, broke = 0; for (let i = 0; i < SH; i++) shards.setColorAt(i, new THREE.Color(['#d6246e', '#ffc72c', '#1c55c8', '#14181d'][i % 4]));
  function gearBits(s, dt) {
    if (s.broke !== broke) { if (s.broke > broke) { shardT = 6; for (const b of bit) { const a = Math.random() * 6.28, f = 1.5 + Math.random() * 4; b.p.set(s.x, s.y + .3, s.z); b.v.set(s.vx * .7 + Math.cos(a) * f, 2.5 + Math.random() * 5, s.vz * .7 + Math.sin(a) * f); b.r.set(a, a * 3, a * 5); b.k = .5 + Math.random() * 1.1; } for (let i = 0; i < 70; i++) spark(s, 1.6); } broke = s.broke; }
    if (shardT > 0) { shardT -= dt; shards.visible = shardT > 0; bit.forEach((b, i) => { const g = terrain.height(b.p.x, b.p.z) + .04; if (b.p.y > g || b.v.y > 0) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); b.r.x += dt * 11; b.r.z += dt * 8; if (b.p.y < g) { b.p.y = g; if (b.v.y < -2) { b.v.multiplyScalar(.4); b.v.y *= -1; } } } shards.setMatrixAt(i, cm.compose(b.p, cq.setFromEuler(b.r), c1.set(1, 1, b.k).multiplyScalar(Math.min(1, shardT)))); }); shards.instanceMatrix.needsUpdate = true; }
    if (s.rock > 0) { hot += dt * (60 + Math.hypot(s.vx, s.vz) * 20) * s.rock; while (hot > 1) { hot--; spark(s, 1); } }
    let live = 0; if (!sparks.visible && !dots.some(o => o.t > 0)) return; dots.forEach((o, i) => { if (o.t > 0) { live++; o.t -= dt * 1.7; o.v -= 9.8 * dt; o.x += o.u * dt; o.y += o.v * dt; o.z += o.w * dt; } for (let j = 0; j < TR; j++) { const q = (i * TR + j) * 3, h = j * .0085; sp[q] = o.x - o.u * h; sp[q + 1] = o.y - o.v * h; sp[q + 2] = o.z - o.w * h; sl[i * TR + j] = Math.max(0, o.t * (1 - j * .13)); } }); sparks.visible = live > 0; if (live) sg.attributes.position.needsUpdate = sg.attributes.life.needsUpdate = true;
  }

  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(0, 1, 0), nq = new THREE.Quaternion(), yq = new THREE.Quaternion(), e = new THREE.Euler(); let squash = 0, crouch = 0, last = 'ski', wob = 0, skating = 0, steep = 0, step = 0;
  function update(s, dt) {
    moveCandy(dt); gearBits(s, dt); fig.gear(!s.shattered, s.wear >= 1); wob += dt; const v = Math.hypot(s.vx, s.vz), gnd = terrain.height(s.x, s.z);
    n.lerp(e.isEuler && s.grounded && s.mode !== 'lift' ? new THREE.Vector3(-s.g[0], 1, -s.g[1]).normalize() : up, Math.min(1, dt * (s.grounded ? 14 : 2.5))).normalize(); nq.setFromUnitVectors(up, n); yq.setFromAxisAngle(up, s.h); group.quaternion.copy(nq).multiply(yq); group.position.set(s.x, s.y + .03, s.z);
    const B = fig.board; fig.rest(s.mode === 'lift');
    if (s.mode !== 'ski') skating = 0;
    if (s.mode === 'lift') { group.quaternion.copy(yq); body.position.set(0, -.52 - fig.seat(), -.17 - .16); legs.forEach((l, i) => { l.rotation.x = B ? 0 : Math.sin(wob * 1.6 + i * 2.2) * .03; }); fig.plank.rotation.x = 0; }
    else if (s.mode === 'crash') { body.position.y = .45; body.rotation.set(-s.spin * .9, s.spin * .35, s.spin * .5); arms.forEach((a, i) => a.rotation.set(-1.4, 0, (i ? 1 : -1) * (1.5 + Math.sin(s.spin * 2)))); if (!B) legs.forEach((l, i) => l.rotation.set(Math.sin(s.spin + i * 2) * .7, 0, (i ? 1 : -1) * .55)); }
    else {
      const air = s.air > .15; crouch += ((air ? .5 : s.tuck * .85 + Math.min(.3, v * .012)) - crouch) * Math.min(1, dt * 8); const roll = s.turn * Math.min(.62, v * .042), over = Math.abs(s.flip) > .02; if (over) crouch += (.95 - crouch) * Math.min(1, dt * 14);
      body.rotation.z = roll; if (B) { body.rotation.y = -s.brake * 1.15 - s.turn * .1; upper.rotation.set(-crouch * .4, .4 + s.brake * .5, 0); } else upper.rotation.set(.06 - crouch * .75, -s.turn * .12, -roll * .45); const lump = terrain.height(s.x, s.z) - terrain.base(s.x, s.z); squash += (lump * s.bumps - squash) * Math.min(1, dt * 18); upper.position.y = HANG - crouch * .2 - Math.max(-.12, squash * .5); upper.rotation.x -= Math.max(0, squash) * .5;
      if (!B) legs.forEach((l, i) => { const k = i ? 1 : -1; l.rotation.y = k * s.brake * .42; l.position.x = k * (.15 + s.brake * .2); l.rotation.x = air ? .22 : 0; });
      arms.forEach((a, i) => { a.rotation.x = B ? .35 + (i ? -1 : 1) * s.turn * .25 : -crouch * .35; a.rotation.z = (i ? 1 : -1) * (air ? .8 : B ? .5 + Math.min(.4, v * .02) : .04); });
      if (s.grab > .02) { const q = s.grab, mix = (o, k, v) => { o[k] += (v - o[k]) * q; }; crouch += (1 - crouch) * Math.min(1, dt * 12 * q); upper.position.y -= .24 * q; mix(upper.rotation, 'x', B ? -.5 : -.95); mix(arms[1].rotation, 'x', B ? .1 : .55); mix(arms[1].rotation, 'z', B ? .1 : .3); mix(arms[0].rotation, 'x', -.3); mix(arms[0].rotation, 'z', -2.5); mix(body.rotation, 'z', B ? .5 : .32); if (!B) legs.forEach((l, k) => { l.rotation.y += (k ? 1 : -1) * .34 * q; l.rotation.x += .2 * q; }); }   // knees up, skis crossed, one hand down to the edge and one up for show
      if (over) { upper.position.y -= .14 * Math.min(1, Math.abs(Math.sin(s.flip / 2)) * 2); body.rotation.x = s.flip; body.position.y += .85 * (1 - Math.cos(s.flip)); body.position.z -= .85 * Math.sin(s.flip); }   // round the middle, not the feet
      const climb = -(s.g[0] * Math.sin(s.h) + s.g[1] * Math.cos(s.h)), go = s.pushing && !air && s.brake < .3 && climb > -.12 && v < 6.5; skating += ((go ? 1 : 0) - skating) * Math.min(1, dt * (go ? 7 : 5)); steep += (Math.min(1, Math.max(0, climb / .4)) - steep) * Math.min(1, dt * 4);
      if (skating > .02) { step += dt * (4.6 + 1.2 * steep); fig.skate(skating, step, steep); } else step = 0;
      if (s.safe > 0 && last === 'crash') upper.rotation.y = Math.sin(wob * 14) * .3;   // shake the snow off
    }
    fig.solve();
    if (s.mode === 'crash' && last !== 'crash') for (let i = 0; i < 90; i++) puff(s.x, s.y + .3, s.z, s.vx * .4, 1.5, s.vz * .4, 6);
    if (s.mode !== 'ski' || s.safe <= 0) last = s.mode;
    blob.visible = s.mode !== 'lift'; blob.position.set(s.x, gnd + .06, s.z); blob.quaternion.setFromUnitVectors(up, new THREE.Vector3(-s.g[0], 1, -s.g[1]).normalize()); blob.scale.setScalar(1 + Math.min(2, (s.y - gnd) * .12)); sunK.value += (sunAt(s.x, s.z) - sunK.value) * Math.min(1, dt * 5); lay.p.value.set(s.x, gnd + .05, s.z); lay.n.value.set(-s.g[0], 1, -s.g[1]).normalize(); const high = s.y - gnd; lay.a.value = .62 * sunK.value * Math.max(0, 1 - high / 14); casts.forEach(c => c.visible = lay.a.value > .02); blob.material.uniforms.a.value = .3 / (1 + (s.y - gnd) * .25);
    track(s);
    if (s.grounded && s.mode !== 'lift') { owe += dt * Math.min(170, s.mode === 'crash' ? v * 14 : s.slip * 26 + s.brake * v * 9 + (v > 12 ? v * 1.2 : 0)); while (owe > 1) { owe--; puff(s.x, s.y, s.z, s.vx * .55, .7 + s.slip * .22, s.vz * .55, 1 + s.slip * .3); } }
    for (let i = 0; i < P; i++) if (pl[i] > 0) { pl[i] = Math.max(0, pl[i] - dt * 1.5); pv[i * 3 + 1] -= 5 * dt; for (let k = 0; k < 3; k++) pp[i * 3 + k] += pv[i * 3 + k] * dt; }
    pg.attributes.position.needsUpdate = pg.attributes.life.needsUpdate = true;
  }
  return { objects: [group, blob, tracks, spray, candy, sparks, shards], group, fig, sprinkle, dress: fig.dress, update, clearTracks() { tp.fill(0); ta.needsUpdate = true; prev = null; } };
}

// The boundary: orange rope on bamboo poles.
export function buildRope(map, terrain) {
  const g = new THREE.Group(), P = map.boundary, pts = [];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; pts.push(new THREE.Vector3(x, terrain.height(x, z), z)); } }
  const pole = new THREE.InstancedMesh(merge([[new THREE.CylinderGeometry(.035, .045, 2.2, 6), 0xd8a24a, T(0, .7, 0)], [box(.02, .28, .4), 0xff5a1f, T(0, 1.55, .2)]]), litMaterial(0), pts.length); pts.forEach((p, i) => pole.setMatrixAt(i, new THREE.Matrix4().makeRotationY(i * 1.7).setPosition(p.x, p.y, p.z))); pole.frustumCulled = false;
  for (const q of map.gates || []) {   // the way out into side country: two poles and a banner to ski under
    const [x, z] = q.p, yaw = Math.atan2(-(q.to[0] - x), -(q.to[1] - z)), y = terrain.height(x, z), c = document.createElement('canvas'); c.width = 1024; c.height = 160; const d = c.getContext('2d'); d.fillStyle = '#ff6a1f'; d.fillRect(0, 0, 1024, 160); d.fillStyle = '#fff'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.font = '900 84px Overpass, sans-serif'; d.fillText(q.name, 512, 58); d.font = '700 40px Overpass, sans-serif'; d.fillText('Side country', 512, 124);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const gate = new THREE.Group(), face = new THREE.PlaneGeometry(7.6, 1.19), m = new THREE.MeshBasicMaterial({ map: tex }); for (const s of [0, Math.PI]) { const f = new THREE.Mesh(face, m); f.position.set(0, 4.4, s ? -.02 : .02); f.rotation.y = s; gate.add(f); }
    const sx = Math.cos(yaw), sz = -Math.sin(yaw), leg = k => { const low = terrain.height(x + sx * k, z + sz * k) - y - .5; return [new THREE.CylinderGeometry(.07, .09, 5.1 - low, 8), 0xd8a24a, T(k, (5.1 + low) / 2, 0)]; }; gate.add(new THREE.Mesh(merge([leg(-3.9), leg(3.9)]), litMaterial(0))); gate.position.set(x, y, z); gate.rotation.y = yaw; g.add(gate);
  }
  const strip = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], v = (a, h) => [a.x, a.y + h, a.z]; strip.push(...v(p, 1.32), ...v(p, 1.42), ...v(q, 1.32), ...v(q, 1.32), ...v(p, 1.42), ...v(q, 1.42)); });
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3)); g.add(pole, new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: 0xff6a1f, side: THREE.DoubleSide }))); return g;
}
