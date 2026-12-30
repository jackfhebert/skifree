// Thumb controls. Appear on phones and tablets, or the first time a screen is touched.
// pad: -1 to 1 each way (right and up are positive). held: names of the buttons being pressed.
export function makeTouch({ onHop, onShow }) {
  const pad = { x: 0, y: 0 }, held = new Set(), $ = id => document.getElementById(id), box = $('touch'), stick = $('stick'), knob = stick.querySelector('i');
  const clamp = v => Math.max(-1, Math.min(1, v)), dead = v => Math.abs(v) < .12 ? 0 : v; let finger = null;
  const letGo = () => { finger = null; pad.x = pad.y = 0; knob.style.transform = ''; stick.classList.remove('on'); };
  const slide = e => { const r = stick.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width * .32)), y = clamp((r.top + r.height / 2 - e.clientY) / (r.height * .36));
    pad.x = dead(x); pad.y = dead(y); knob.style.transform = `translate(${x * r.width * .3}px,${document.body.dataset.mode === 'fly' ? -y * r.height * .28 : 0}px)`; };
  stick.addEventListener('pointerdown', e => { if (finger !== null) return; finger = e.pointerId; stick.setPointerCapture(finger); stick.classList.add('on'); slide(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === finger) slide(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, e => { if (e.pointerId === finger) letGo(); });
  for (const b of box.querySelectorAll('[data-hold]')) {
    const k = b.dataset.hold, up = () => { held.delete(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); b.classList.add('on'); held.add(k); if (k === 'hop') onHop(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up);
  }
  const clear = () => { letGo(); held.clear(); box.querySelectorAll('.on').forEach(b => b.classList.remove('on')); };
  // stop long-press menus, text selection and double-tap zoom from getting in the way
  box.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); addEventListener('contextmenu', e => document.body.classList.contains('touch') && e.preventDefault());
  addEventListener('blur', clear); document.addEventListener('visibilitychange', clear);
  const show = () => { if (document.body.classList.contains('touch')) return; document.body.classList.add('touch'); box.hidden = false; $('menu').hidden = false; document.querySelector('nav').append(document.querySelector('.credit')); onShow(); };
  return { pad, held, clear, start() { if (matchMedia('(hover:none) and (pointer:coarse)').matches) show(); else addEventListener('pointerdown', e => e.pointerType === 'touch' && show(), true); } };
}
