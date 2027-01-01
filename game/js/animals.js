// The racers: each one built from round shapes, facing -z like the skier. Feet at 0. `move` waves whatever it has to wave.
import * as THREE from 'three';
import { detailMaterial, yetiParts, build, limb, ball, at, tube, CLOTH, HARD, FUR, PLAIN } from './models.js';

// k: pace compared with the yeti (over 1 is slower). pay: skittles for a gold medal.
export const RACERS = [
  { id: 'penguin', name: 'Penguin', icon: '🐧', k: 1.3, pay: 400, says: 'Easy. Slides on its belly' },
  { id: 'bear', name: 'Bear', icon: '🐻', k: 1.15, pay: 600, says: 'Not bad for just waking up' },
  { id: 'moose', name: 'Moose', icon: '🦌', k: 1.07, pay: 800, says: 'Big, but quicker than it looks' },
  { id: 'yeti', name: 'Yeti', icon: '👣', k: 1, pay: 1000, says: 'Knows every shortcut' },
  { id: 'fox', name: 'Fox', icon: '🦊', k: .88, pay: 1500, says: 'Fastest on the mountain' },
];
const cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), BLACK = 0x14161a;
const eyes = (x, y, z, r) => [-1, 1].flatMap(s => [[ball(r), 0xf8fafc, HARD, at(s * x, y, z)], [ball(r * .62, 12, 8), 0x0c1016, HARD, at(s * x * .96, y, z - r * .6)], [ball(r * .2, 8, 6), 0xffffff, PLAIN, at(s * x * .96 + r * .2, y + r * .25, z - r * 1.15)]]);
const skis = (c, w = .3, y = .05) => [-1, 1].flatMap(s => [[new THREE.BoxGeometry(.22, .07, 3.4), c, HARD, at(s * w, y, -.25)], [new THREE.BoxGeometry(.22, .07, .5), c, HARD, at(s * w, y + .1, -2.12, .42)]]);

// A round animal standing up on skis, wearing a race bib
function upright({ fur, belly, paw, bib, ski, wide = 1, head }) {
  const w = wide, torso = limb([[0, .55, 0, .42 * w, .4], [0, .9, -.02, .58 * w, .52], [0, 1.3, -.02, .58 * w, .5], [0, 1.7, 0, .48 * w, .42], [0, 2.0, -.03, .32 * w, .32]], 22, 24), vest = limb([[0, 1.02, -.02, .6 * w + .02, .535], [0, 1.3, -.02, .58 * w + .035, .535], [0, 1.72, 0, .47 * w + .035, .45]], 12, 24);
  const body = build([[torso, p => p.z < -.25 && Math.abs(p.x) < .34 * w ? belly : fur, FUR], [vest, p => Math.abs(p.y - 1.36) < .1 ? 0xffffff : bib, CLOTH],
    ...[-1, 1].flatMap(s => [[limb([[s * .27 * w, .75, 0, .24, .26], [s * .3, .42, -.04, .2, .22], [s * .3, .16, 0, .17, .19]], 10, 14), fur, FUR], [ball(.2, 14, 10), paw, FUR, at(s * .3, .16, -.12, 0, 0, 0, .9, .6, 1.5)]]), ...head, ...skis(ski)]);
  const arm = build([[limb([[0, .08, 0, .16, .17], [0, -.3, 0, .18, .19], [0, -.75, -.04, .14, .15]], 12, 14), fur, FUR], [ball(.18, 14, 10), paw, FUR, at(0, -.9, -.05)]]); return { body, arm, side: .5 * w, high: 1.82 };
}
const MAKE = {
  yeti: () => { const p = yetiParts(false); return { ...p, body: p.body, extra: build(skis(0xd6246e, .38)), side: .7, high: 1.95, size: .72, tag: 3 }; },
  bear: () => ({ size: .86, tag: 2.95, ...upright({ fur: 0x6b4327, belly: 0x8a5c38, paw: 0x3d2616, bib: 0x1f9d4d, ski: 0xffc72c, wide: 1.15, head: [
    [ball(.5, 24, 16), 0x6b4327, FUR, at(0, 2.38, -.03, 0, 0, 0, 1.06, .96, 1)], [ball(.26, 18, 12), 0xb98a5c, FUR, at(0, 2.27, -.48, 0, 0, 0, 1, .82, 1)], [ball(.1, 14, 10), BLACK, HARD, at(0, 2.36, -.73, 0, 0, 0, 1.25, .85, .8)], [tube([[-.12, 2.2, -.7], [0, 2.15, -.735], [.12, 2.2, -.7]], .018, 6, 8), 0x3d2616, PLAIN], ...eyes(.2, 2.5, -.44, .075),
    ...[-1, 1].flatMap(s => [[ball(.17, 14, 10), 0x6b4327, FUR, at(s * .38, 2.78, 0, 0, 0, 0, 1, 1, .6)], [ball(.1, 12, 8), 0xb98a5c, FUR, at(s * .38, 2.78, -.08, 0, 0, 0, 1, 1, .5)]])] }) }),
  moose: () => ({ size: .95, tag: 3.75, ...upright({ fur: 0x5b4030, belly: 0x745541, paw: 0x2b2019, bib: 0x1769d2, ski: 0xe8763c, wide: 1.05, head: [
    [limb([[0, 1.9, .05, .3, .3], [0, 2.25, 0, .3, .32], [0, 2.5, -.08, .3, .3]], 10, 16), 0x5b4030, FUR], [limb([[0, 2.62, .12, .16, .18], [0, 2.55, -.15, .3, .29], [0, 2.4, -.55, .23, .22], [0, 2.22, -.95, .29, .24], [0, 2.14, -1.14, .16, .14]], 20, 18), p => p.z < -.72 ? 0x8b6a52 : 0x5b4030, FUR], ...[-1, 1].map(s => [ball(.05, 10, 8), BLACK, PLAIN, at(s * .15, 2.27, -1.16)]), [limb([[0, 2.05, -.3, .1, .12], [0, 1.85, -.32, .08, .09], [0, 1.68, -.3, .02, .03]], 8, 10), 0x4a3326, FUR], ...eyes(.24, 2.66, -.34, .075),
    ...[-1, 1].flatMap(s => [[ball(.2, 12, 10), 0x5b4030, FUR, at(s * .46, 2.62, .05, 0, 0, s * .5, 1.2, .5, .4)], [tube([[s * .16, 2.75, .02], [s * .45, 2.92, .04], [s * .72, 2.98, .02]], .065, 8, 10), 0xd8bd8e, HARD], [ball(.4, 18, 12), 0xd8bd8e, HARD, at(s * .98, 3.12, 0, .2, 0, s * .5, 1, .62, .17)], ...[0, 1, 2, 3].map(i => [cone(.07, .42, 8), 0xe8d3aa, HARD, at(s * (.78 + i * .2), 3.44 - Math.abs(i - 1.2) * .05 + i * .02, 0, 0, 0, -s * (.05 + i * .24))]), [cone(.06, .36, 8), 0xe8d3aa, HARD, at(s * .7, 3.12, -.2, -1)]])] }) }),
  fox: () => ({ size: .74, tag: 3.05, ...upright({ fur: 0xe0702a, belly: 0xf6efe4, paw: 0x2a1d18, bib: 0x7b2cbf, ski: 0x2fb344, wide: .82, head: [
    [ball(.44, 22, 16), 0xe0702a, FUR, at(0, 2.32, 0, 0, 0, 0, 1.05, .9, .95)], [ball(.3, 18, 12), 0xf6efe4, FUR, at(0, 2.18, -.2, 0, 0, 0, 1.3, .7, .9)], [limb([[0, 2.24, -.3, .22, .17], [0, 2.2, -.58, .12, .1], [0, 2.19, -.8, .05, .05]], 12, 14), p => p.y < 2.19 ? 0xf6efe4 : 0xe0702a, FUR], [ball(.07, 12, 8), BLACK, HARD, at(0, 2.215, -.84)], ...eyes(.19, 2.42, -.37, .075),
    ...[-1, 1].flatMap(s => [[cone(.17, .46, 12), p => p.y > .06 ? 0x2a1d18 : 0xe0702a, FUR, at(s * .29, 2.8, .02, 0, 0, -s * .22, 1, 1, .5)], [cone(.1, .3, 10), 0xf6efe4, FUR, at(s * .28, 2.75, -.07, 0, 0, -s * .22, 1, 1, .3)]]), [limb([[0, .75, .35, .1, .1], [.1, .8, .75, .2, .2], [.2, 1.1, 1.15, .27, .27], [.22, 1.5, 1.35, .23, .23], [.18, 1.85, 1.38, .03, .03]], 20, 16), p => p.y > 1.5 ? 0xf6efe4 : 0xe0702a, FUR]] }) }),
  // flat on its belly, head up, feet out behind
  penguin: () => ({ size: 1.25, tag: 1.35, side: .3, high: .42, flat: true, body: build([
    [limb([[0, .3, .72, .06, .06], [0, .31, .5, .24, .22], [0, .33, .1, .34, .3], [0, .37, -.3, .3, .29], [0, .47, -.58, .2, .22]], 24, 22), p => p.y < .3 ? 0xf7f9fb : 0x20252e, PLAIN], [ball(.25, 20, 14), 0x20252e, PLAIN, at(0, .62, -.72)], [ball(.19, 16, 12), 0xf7f9fb, PLAIN, at(0, .57, -.81, 0, 0, 0, 1.1, .85, .9)], [cone(.08, .3, 12), 0xff9a1f, HARD, at(0, .6, -1.06, -Math.PI / 2, 0, 0, 1.1, 1, .7)], ...eyes(.1, .69, -.91, .045),
    [new THREE.TorusGeometry(.225, .055, 10, 22), 0xd81e33, CLOTH, at(0, .49, -.56, .25)], [tube([[.14, .62, -.5], [.24, .72, -.2], [.2, .7, .1]], .06, 8, 10), 0xd81e33, CLOTH], ...[-1, 1].map(s => [ball(.12, 12, 8), 0xff9a1f, PLAIN, at(s * .16, .27, .82, .2, s * .3, 0, .8, .35, 1.4)])]),
    arm: build([[ball(.3, 14, 10), 0x20252e, PLAIN, at(0, -.26, .04, 0, 0, 0, .22, 1, .5)]]) }),
};
export function makeRacer(id) {
  const p = MAKE[id](), mat = detailMaterial(), g = new THREE.Group(); g.add(new THREE.Mesh(p.body, mat)); if (p.extra) g.add(new THREE.Mesh(p.extra, mat));
  const arms = [-1, 1].map(s => { const a = new THREE.Mesh(p.arm, mat); a.position.set(s * p.side, p.high, p.flat ? -.2 : 0); g.add(a); return a; }); g.scale.setScalar(p.size);
  return { group: g, tag: p.tag, near: p.flat ? 2.5 : 4.5, move(t, cheer) { arms.forEach((a, j) => { const s = j ? 1 : -1; if (p.flat) a.rotation.set(.5, 0, s * (1.45 + Math.sin(t * (cheer ? 14 : 6)) * .3)); else if (cheer) a.rotation.set(0, 0, s * (2.4 + Math.sin(t * 8) * .3)); else a.rotation.set(.3 + Math.sin(t * 3.8 + j * 2) * .3, 0, s * (.9 + Math.sin(t * 5 + j) * .25)); }); } };
}
