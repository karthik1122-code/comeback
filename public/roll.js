// One payment and the five questions it has to pass. The pictures are 62 frames of one 3D scene; scrolling picks the frame.
import { animate, still } from '/reveal.js';
const $ = id => document.getElementById(id), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), FRAMES = 62, PER = 11, OPEN = 7;
const STEPS = [
  ['Did she agree to be contacted?', 'Yes, at checkout.'],
  ['Is it under ₹5,00,000?', 'Yes. It’s ₹12,499.'],
  ['Could it be a duplicate?', 'No, there’s only one.'],
  ['Is there an open dispute?', 'No, nothing open.'],
  ['Did we already ask today?', 'No, not yet.'],
  ['Now it stops, and waits for you.', 'Nothing is sent until a person presses the button.'],
];
export function roll() {
  const sec = $('journey'), c = $('rl'); if (!sec || !c) return;
  const g = c.getContext('2d'), pics = [], ask = $('rl-q'), say = $('rl-a'), dots = [...$('rl-d').children]; let W = 0, H = 0, D = 1, on = false, cur = 0, last = 0, drawn = -1, step = -1, open = null, asked = false;
  const size = () => { D = Math.min(2, (devicePixelRatio || 1) * (c.currentCSSZoom || 1)); W = c.clientWidth; H = c.clientHeight; c.width = W * D; c.height = H * D; drawn = -1; };
  // keep the ball in view whatever the shape of the window
  const paint = f => { let i = f; while (i > 0 && !pics[i]?.ready) i--; if (!pics[i]?.ready) { i = pics.findIndex(p => p?.ready); if (i < 0) return; } if (i === drawn) return; drawn = i; const p = pics[i], small = W < 800, s = Math.max(W / p.width, H / p.height) * (small ? 1.02 : 1), w = p.width * s, h = p.height * s, fx = small ? .6 : .5, x = clamp(W / 2 - w * fx, W - w, 0), y = clamp(H * .5 - h * .56, H - h, 0); g.setTransform(D, 0, 0, D, 0, 0); g.drawImage(p, x, y, w, h); };
  const load = () => { if (asked) return; asked = true; const order = Array.from({ length: FRAMES }, (_, i) => i).sort((a, b) => (a % 4 - b % 4) || a - b); let k = 0; const next = () => { if (k >= order.length) return; const i = order[k++], m = new Image(); pics[i] = m; m.onload = () => { m.ready = true; drawn = -1; paint(Math.round(cur)); next(); }; m.onerror = next; m.src = `/roll/${String(i).padStart(2, '0')}.webp`; }; for (let n = 0; n < 5; n++) next(); };
  const words = f => {
    const s = Math.min(5, Math.floor(f / PER)), o = s === 5 ? f > FRAMES - 4 : f - s * PER >= OPEN - .5;
    if (s !== step) { step = s; open = null; ask.textContent = STEPS[s][0]; say.textContent = STEPS[s][1]; sec.classList.toggle('last', s === 5); if (!still) animate(ask, { opacity: [0, 1], x: [-26, 0] }, { duration: .4, ease: [.22, 1, .36, 1] }); }
    if (o !== open) { open = o; sec.classList.toggle('open', o); } dots.forEach((d, i) => d.classList.toggle('on', i < s || (i === s && o)));
  };
  const go = t => { if (!on) return; const r = sec.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - innerHeight)), want = clamp(p * 1.04) * (FRAMES - 1), dt = Math.min(.05, (t - last) / 1000 || .016); last = t; cur += (want - cur) * (1 - Math.pow(.0009, dt)); if (Math.abs(want - cur) < .01) cur = want; paint(Math.round(cur)); words(cur); requestAnimationFrame(go); };
  new ResizeObserver(() => { size(); paint(Math.round(cur)); }).observe(c); size();
  if (still) { cur = FRAMES - 1; load(); words(cur); sec.classList.add('flat'); return; }
  words(0); new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on) load(); if (on && !was) { last = performance.now(); requestAnimationFrame(go); } }, { rootMargin: '70% 0px' }).observe(sec);
}
