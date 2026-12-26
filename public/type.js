// Headlines. Each section moves its words in its own way, taken from what happens to a payment there.
import { animate, stagger } from '/motion.js';
const EASE = [.22, 1, .36, 1], wait = ms => new Promise(r => setTimeout(r, ms)), all = list => Promise.all(list.map(a => a.finished ?? a));

/** Splits the text into words or letters, keeping the markup, and gives back a way to undo it. */
function cut(el, by) {
  const saved = [...el.childNodes].map(n => n.cloneNode(true)), parts = [];
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 1 && n.tagName !== 'BR') { walk(n); return; }
    if (n.nodeType !== 3) return;
    const f = document.createDocumentFragment();
    n.data.split(/(\s+)/).forEach(t => {
      if (!t.trim()) { if (t) f.append(' '); return; }
      const w = document.createElement('t-w'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      if (by === 'word') { w.textContent = t; parts.push(w); } else for (const ch of t) { const s = document.createElement('t-c'); s.className = 'ch'; s.textContent = ch; w.append(s); parts.push(s); }
      f.append(w);
    });
    n.replaceWith(f);
  });
  walk(el);
  return { parts, done: () => { el.replaceChildren(...saved); } };
}

const WAYS = {
  // First screen: the words fly past their place, turn round and come back.
  async back(el) { const { parts, done } = cut(el, 'word'); await all(parts.map((w, i) => animate(w, { x: ['-2.2em', '.7em', 0], opacity: [0, 1, 1], skewX: [-14, 9, 0] }, { duration: .95, delay: i * .065, times: [0, .5, 1], ease: ['easeOut', EASE] }))); done(); },
  // Follow one payment: the letters roll in like the ball.
  async roll(el) { const { parts, done } = cut(el, 'char'); await all(parts.map((c, i) => { const d = (parts.length - i) * .012; c.style.transformOrigin = '50% 58%'; animate(c, { opacity: [0, 1] }, { duration: .12, delay: d }); return animate(c, { x: ['-3.4em', 0], rotate: [-540, 0] }, { duration: 1.05, delay: d, ease: [.16, .84, .3, 1] }); })); done(); },
  // One polite nudge: each word arrives and gives the last one a small push.
  async nudge(el) { const { parts, done } = cut(el, 'word'); parts.forEach(w => { w.style.opacity = 0; }); for (const [i, w] of parts.entries()) { w.style.opacity = 1; animate(w, { x: ['1.1em', '-.05em', 0] }, { duration: .34, times: [0, .7, 1], ease: ['easeIn', 'easeOut'] }); if (i) setTimeout(() => animate(parts[i - 1], { x: [0, '-.13em', 0] }, { duration: .3, ease: 'easeOut' }), 190); await wait(i < 3 ? 170 : 88); } await wait(500); done(); },
  // Five reasons to stop: they come in fast and brake.
  async brake(el) { const { parts, done } = cut(el, 'word'); await all(parts.map((w, i) => { w.style.transformOrigin = '0% 100%'; animate(w, { opacity: [0, 1] }, { duration: .08, delay: i * .04 }); return animate(w, { x: ['-7em', 0, 0, 0], skewX: [16, 16, -13, 0], scaleX: [1.2, 1, .93, 1] }, { duration: .88, delay: i * .04, times: [0, .46, .64, 1], ease: ['linear', 'easeOut', EASE] }); })); done(); },
  // It got 13 wrong first: the letters start in the wrong places and swap back.
  async swap(el) {
    const { parts, done } = cut(el, 'char'), at = parts.map(c => c.getBoundingClientRect()), order = parts.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.max(0, i - 1 - Math.floor(Math.random() * 7)); [order[i], order[j]] = [order[j], order[i]]; }
    const off = order.map((o, i) => [at[o].left - at[i].left, at[o].top - at[i].top]); parts.forEach((c, i) => { c.style.transform = `translate(${off[i][0]}px,${off[i][1]}px)`; }); await animate(parts, { opacity: [0, 1] }, { duration: .3 }).finished; await wait(380);
    await all(parts.map((c, i) => animate(c, { x: [off[i][0], 0], y: [off[i][1], off[i][1] / 2 - (i % 2 ? 26 : -20), 0] }, { duration: .8, delay: i * .014, ease: 'easeInOut' }))); done();
  },
  // What it doesn't do yet: a switch that won't stay on.
  async flick(el) { const { parts, done } = cut(el, 'word'); await all(parts.map((w, i) => animate(w, { opacity: [0, .2, 1, .16, .16, 1, .3, 1] }, { duration: 1.1, delay: i * .05, times: [0, .1, .16, .3, .52, .58, .72, .8], ease: 'linear' }))); done(); },
  // Ask once, ask kindly: the first is said plainly, the second softly.
  async once(el) { const { parts, done } = cut(el, 'word'), a = parts.slice(0, 2), b = parts.slice(2); b.forEach(w => { w.style.opacity = 0; }); animate(a, { opacity: [0, 1], y: ['.5em', 0] }, { duration: .28, ease: 'easeOut' }); await wait(620); await animate(b, { opacity: [0, 1], y: ['-.3em', 0], filter: ['blur(.22em)', 'blur(0em)'] }, { duration: 1.5, delay: stagger(.24), ease: EASE }).finished; done(); },
};
/** Plays the headline's own movement. Anything without one gets the first. */
export const headline = el => { el.style.opacity = 1; return (WAYS[el.dataset.ty] || WAYS.back)(el); };
