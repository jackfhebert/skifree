// The skiers: a man and a woman, each a body (MakeHuman, public domain) in loose ski clothes, made once by a cloth simulation.
// Each file holds the points and how much each one follows each bone. See docs/PLAN.md.
import * as THREE from 'three';
export const BONES = ['pelvis', 'chest', 'head', 'uarmL', 'uarmR', 'farmL', 'farmR', 'thighL', 'thighR', 'shinL', 'shinR'];

async function load(name) {
  const r = await fetch(`data/people/${name}.bin`); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const b = await r.arrayBuffer(), h = new DataView(b).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), { n, lo, hi } = info; let o = 4 + h;
  const q = new Uint16Array(b, o, n * 3); o += n * 6; o += -o & 3; const ix = new Uint16Array(b, o, info.i); o += info.i * 2; const nm = new Int8Array(b, o, n * 3); o += n * 3; const bone = new Uint8Array(b, o, n * 4); o += n * 4; const w = new Uint8Array(b, o, n * 4); o += n * 4; const paint = new Uint8Array(b, o, n); o += n; const kind = new Uint8Array(b, o, n);
  const P = new Float32Array(n * 3); for (let i = 0; i < P.length; i++) { const k = i % 3; P[i] = lo[k] + q[i] / 65535 * (hi[k] - lo[k]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nm, 3, true)); g.setAttribute('kind', new THREE.BufferAttribute(Float32Array.from(kind), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  const J = {}; for (const k in info.joints) J[k] = new THREE.Vector3(...info.joints[k]); return { g, paint, J, info };
}
export const people = await Promise.all(['man', 'woman'].map(load));

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), A = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Quaternion();
export const about = (m, c, q) => m.compose(X.copy(c).sub(Y.copy(c).applyQuaternion(q)), q, ONE);   // a turn around a joint
const frame = (m, from, to, front) => { Y.subVectors(to, from).normalize(); Z.copy(front).addScaledVector(Y, -front.dot(Y)).normalize(); X.crossVectors(Y, Z); return m.makeBasis(X, Y, Z).setPosition(from); };
// carries a bone from where it was baked to a new place, facing the same way
export const swing = (m, a0, b0, f0, a1, b1, f1) => m.multiplyMatrices(frame(A, a1, b1, f1), frame(B, a0, b0, f0).invert());
