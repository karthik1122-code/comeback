import { reveal, animate, inView, still } from '/reveal.js';
import { roll } from '/roll.js';
const $ = id => document.getElementById(id);
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
const nap = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
const inr = n => `₹${Math.round(n).toLocaleString('en-IN')}`;
reveal(); roll();

/* ---------- the real engine, asked once per payment ---------- */
const asked = new Map();
function engine(event, language = 'en') {
  const key = JSON.stringify([event, language]);
  if (!asked.has(key)) { const got = fetch(`/api/play/diagnose?language=${language}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ag-csrf': '1' }, body: JSON.stringify(event) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); got.catch(() => asked.delete(key)); asked.set(key, got); }
  return asked.get(key);
}

/* ---------- nine payments, nine lanes ---------- */
const PAY = [
  ['Mira Patel', 'Bank timed out after the code', { id: 's1', amount: 1249900, error_description: 'issuer network timeout after OTP', customer_opted_in: true, retry_count: 0 }],
  ['Nora Collective', 'Looks like a duplicate', { id: 's3', amount: 780000, duplicate_suspected: true, customer_opted_in: true, retry_count: 0 }],
  ['Aarav Mehta', 'Not enough balance', { id: 's2', amount: 899900, error_description: 'insufficient balance', customer_opted_in: true, retry_count: 0 }],
  ['Kabir Shah', 'Opted out of messages', { id: 's5', amount: 650000, error_description: 'insufficient balance', customer_opted_in: false, retry_count: 0 }],
  ['Leela Rao', 'Card has expired', { id: 's8', amount: 1849900, error_description: 'card expired', customer_opted_in: true, retry_count: 0 }],
  ['Orbit Labs', 'Bank timed out', { id: 's7', amount: 62000000, error_description: 'issuer network timeout after OTP', customer_opted_in: true, retry_count: 0 }],
  ['Kavya Iyer', 'Already retried today', { id: 's6', amount: 1199900, error_description: 'issuer timeout', customer_opted_in: true, retry_count: 1 }],
  ['Dev Anand', 'Left at checkout, 12 minutes', { id: 's9', amount: 349900, checkout_open_minutes: 12, customer_opted_in: true, retry_count: 0 }],
  ['Studio Nila', 'Invoice overdue, no reason given', { id: 's4', amount: 4500000, error_description: 'invoice overdue 14 days', customer_opted_in: true, retry_count: 0 }],
];
const ball = new Image(); ball.src = '/ball.webp';
/* The lanes in run.webp, in the units it was rendered in: 14 by 11.2, turning at x = 6. */
const LANE = i => .95 + i * .5, GATE = { 1: 168, 3: 186, 5: 160, 6: 178, 8: 196 }, U = 14, CX = 6, R = .185;
const at = (i, d) => { const r = LANE(i), turn = Math.PI * r; if (d < 8) return [U - d, 5.6 - r]; if (d < 8 + turn) { const a = Math.PI / 2 + (d - 8) / r; return [CX + r * Math.cos(a), 5.6 - r * Math.sin(a)]; } return [CX + d - 8 - turn, 5.6 + r]; };
const lanes = (() => {
  const c = $('run').querySelector('canvas'), g = c.getContext('2d'); let W = 0, k = 1, balls = [], on = false, going = false, prev = 0;
  const put = (i, d) => { const [x, y] = at(i, d), s = R * 3 * k; g.drawImage(ball, x * k - s / 2, y * k - s / 2, s, s); };
  const paint = () => { g.clearRect(0, 0, W, W); if (ball.naturalWidth) balls.forEach(b => put(b.i, b.d)); };
  const size = () => { const d = Math.min((devicePixelRatio || 1) * (c.currentCSSZoom || 1), 2); W = c.clientWidth; k = W / U; c.width = W * d; c.height = c.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); paint(); };
  const step = t => { if (!on || document.hidden) { going = false; return; } const dt = Math.min(.04, (t - prev) / 1000); prev = t;
    balls = balls.filter(b => { if (b.rest) return true; b.d += b.v * dt; if (b.stop && b.d >= b.stop) { b.d = b.stop; b.v *= -.28; if (Math.abs(b.v) < .5) b.rest = true; } else if (b.stop) b.v += 13 * dt; return b.d < 22 + Math.PI * LANE(b.i); });
    paint(); if (balls.some(b => !b.rest)) requestAnimationFrame(step); else going = false; };
  const wake = () => { if (!still && on && !going) { going = true; prev = performance.now(); requestAnimationFrame(step); } };
  new ResizeObserver(size).observe(c); new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(c); document.addEventListener('visibilitychange', wake); ball.onload = paint;
  return { clear: () => { balls = []; paint(); }, roll: (i, held) => { balls = balls.filter(b => b.i !== i || !b.rest); const stop = held && GATE[i] ? 8 + LANE(i) * (GATE[i] - 90) * Math.PI / 180 - R - .05 : 0; balls.push(still ? { i, d: stop || 13 + Math.PI * LANE(i), rest: true } : { i, d: 0, v: 8.5, stop }); if (still) paint(); wake(); } };
})();
const CAUSE = { transient_bank_failure: 'A temporary bank problem', insufficient_funds: 'Not enough balance', mandate_or_card_issue: 'The card or mandate needs updating', high_intent_abandonment: 'Left at checkout', possible_duplicate: 'Possible duplicate charge', dispute_risk: 'Open dispute', retry_limit_reached: 'Retry limit reached', unknown: 'Not clear from the message' };
const TICK = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#2347f5"/><path d="m5.5 9.3 2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>', STOP = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#6d3dff"/><path d="M5.5 9h7" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg>';
const checks = e => [['Agreed to be contacted', 'Has not agreed to be contacted', e.customer_opted_in], ['Under ₹5,00,000', 'Over ₹5,00,000', e.amount <= 50000000], ['Not a duplicate', 'Might be a duplicate', !e.duplicate_suspected], ['No open dispute', 'Has an open dispute', !e.dispute_open], ['Not retried today', 'Already retried today', !e.retry_count]];
let turn = 0; const verdict = new Map();
const rows = PAY.map(([name, what, e], i) => { const li = el('li'), b = el('button'); b.type = 'button'; b.append(el('span', 'nm', name), el('span', 'ds', what), el('span', 'am', inr(e.amount / 100)), el('span', 'vd', '…')); b.onclick = () => { turn++; judge(i); }; li.append(b); $('rows').append(li); return b; });
const count = (id, to) => { const n = $(id), from = +(n.dataset.v || 0); n.dataset.v = to; if (still || from === to) n.textContent = inr(to); else animate(from, to, { duration: .7, ease: [.22, 1, .36, 1], onUpdate: v => { n.textContent = inr(v); } }); };
const totals = () => { let a = 0, h = 0; verdict.forEach((ask, i) => { const v = PAY[i][2].amount / 100; if (ask) a += v; else h += v; }); count('k-ask', a); count('k-hold', h); $('k-n').textContent = `${verdict.size} of 9`; };
async function judge(i) {
  const [name, what, e] = PAY[i], b = rows[i], box = $('detail'); let d;
  try { d = await engine(e); } catch (x) { box.replaceChildren(el('h3', '', 'The engine did not answer'), el('p', '', x.message === '429' ? 'That was a lot of checks. Wait a minute, then try again.' : 'Check your connection and try again.')); return false; }
  rows.forEach(r => r.setAttribute('aria-current', String(r === b)));
  const ask = d.decision.status === 'approval_required', pc = Math.round(d.diagnosis.confidence * 100); b.className = ask ? 'ask' : 'hold'; b.lastChild.textContent = ask ? 'Ask' : 'Hold'; verdict.set(i, ask); totals(); lanes.roll(i, !ask);
  const head = el('div'); head.append(el('h3', '', `${name}, ${inr(e.amount / 100)}`), el('p', '', CAUSE[d.diagnosis.label] || what)); head.lastChild.style.color = 'var(--mute)';
  const sure = el('div', 'sure'), line = el('div'), track = el('s'), fill = el('b'); line.append(el('span', '', 'How sure'), el('span', '', `${pc}%`)); track.append(fill); sure.append(line, track, el('small', '', 'Below the mark at 75%, it always holds.')); fill.style.width = still ? `${pc}%` : '0'; if (!still) requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${pc}%`; }));
  const list = el('ul', 'checks'); checks(e).forEach(([y, n, ok]) => { const li = el('li', ok ? '' : 'bad'); li.innerHTML = ok ? TICK : STOP; li.append(ok ? y : n); list.append(li); });
  const v = el('div', ask ? 'verdict' : 'verdict no'); v.append(el('b', '', ask ? 'Safe to ask' : 'Leave it alone'), ask ? `${d.diagnosis.recommended_action}.` : d.decision.reason);
  box.replaceChildren(head, sure, list, v); if (!still) animate([...list.children, v], { opacity: [0, 1], x: [-6, 0] }, { duration: .3, delay: (k) => .08 + k * .05 });
  return true;
}
async function run() { const mine = ++turn; verdict.clear(); totals(); lanes.clear(); rows.forEach(r => { r.className = ''; r.lastChild.textContent = '…'; }); await nap(500); for (let i = 0; i < 9; i++) { if (mine !== turn || !await judge(i)) return; await nap(1300); } if (still) judge(0); }
$('replay').onclick = run; run();

/* ---------- the message ---------- */
(async () => {
  const bub = $('bub'), coin = $('coin'), input = coin.querySelector('input'), disc = coin.querySelector('.disc'), put = v => { coin.style.setProperty('--p', v / 100); const f = Math.round(v / 100 * 72) % 36; disc.style.backgroundPosition = `${f % 6 * 20}% ${Math.floor(f / 6) * 20}%`; }; let token = 0;
  const write = async lang => { const mine = ++token; let d; try { d = await engine(PAY[0][2], lang); } catch { bub.textContent = 'The message did not load. Reload the page to try again.'; return; } if (mine !== token) return; const t = d.message.replace('[PAYMENT_LINK]', 'pay.example/mira'); if (still) { bub.textContent = t; return; } for (let i = 2; i <= t.length + 1; i += 2) { if (mine !== token) return; bub.textContent = t.slice(0, i); await nap(14); } };
  [...$('lang').children].forEach((b, i, all) => { b.onclick = () => { all.forEach(x => x.setAttribute('aria-pressed', String(x === b))); write(i ? 'hinglish' : 'en'); }; });
  if (still) write('en'); else inView(bub, () => { write('en'); }, { amount: .5 });
  let ok = false;
  input.oninput = () => { put(input.value); if (+input.value >= 96 && !ok) { ok = true; put(100); input.disabled = true; coin.querySelector('.track').textContent = 'Approved'; const s = $('sent'); s.hidden = false; s.textContent = 'In the app, your approval is logged here. This page sends nothing.'; if (!still) animate(s, { opacity: [0, 1], y: [8, 0] }, { duration: .4 }); } };
  input.onchange = () => { if (ok) return; const from = +input.value; input.value = 0; if (still) put(0); else animate(from, 0, { type: 'spring', stiffness: 240, damping: 24, onUpdate: put }); };
})();

/* ---------- build your own failure ---------- */
(() => {
  const amount = () => Math.round((100 * 10 ** (+$('amount-in').value / 100 * 4)) / 100) * 100; let n = 0; // ₹100 to ₹10,00,000
  async function go() {
    const mine = ++n; $('amount-out').textContent = inr(amount());
    let d; try { d = await engine({ id: 'lab', amount: amount() * 100, error_description: $('reason-in').value, customer_opted_in: $('opt').checked, retry_count: $('retried').checked ? 1 : 0, duplicate_suspected: $('dup').checked, dispute_open: $('disp').checked }); } catch (e) { if (mine === n) { $('o-word').textContent = 'No answer'; $('o-why').textContent = e.message === '429' ? 'That was a lot of checks. Wait a minute, then try again.' : 'Check your connection and try again.'; } return; }
    if (mine !== n) return; const ask = d.decision.status === 'approval_required', box = $('o-word').parentElement, word = ask ? 'Ask once' : 'Leave it';
    if ($('o-word').textContent !== word && !still) animate($('o-word'), { opacity: [0, 1], y: [16, 0] }, { duration: .4, ease: [.22, 1, .36, 1] });
    box.classList.toggle('ask', ask); box.classList.toggle('hold', !ask); $('o-word').textContent = word; $('o-why').textContent = d.decision.reason; $('o-cause').textContent = CAUSE[d.diagnosis.label] || d.diagnosis.label; $('o-sure').textContent = `${Math.round(d.diagnosis.confidence * 100)}%, set by the rule`; $('o-step').textContent = d.diagnosis.recommended_action;
  }
  let wait; $('lab').oninput = () => { $('amount-out').textContent = inr(amount()); clearTimeout(wait); wait = setTimeout(go, 160); }; $('lab').onsubmit = e => e.preventDefault(); go();
})();

/* ---------- 47 cases, before and after ---------- */
(() => {
  const cells = Array.from({ length: 47 }, (_, i) => { const c = el('i'); c.style.setProperty('--d', `${i * .012}s`); $('grid').append(c); return c; });
  const show = after => { cells.forEach((c, i) => { c.className = after ? (i === 46 ? 'no' : '') : i >= 45 ? 'bad' : i >= 34 ? 'no' : ''; }); for (const [b, on] of [[$('r1'), !after], [$('r2'), after]]) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
  $('r1').onclick = () => show(false); $('r2').onclick = () => show(true); show(false); if (!still) inView($('grid'), () => { setTimeout(() => show(true), 1400); }, { amount: .6 }); else show(true);
})();

/* ---------- 200 copies become one ---------- */
(() => {
  const c = $('swarm'), g = c.getContext('2d'), n = 200; let W = 0, H = 0, ps = [], on = false, going = false, t0 = 0, count = -1;
  const seed = () => { ps = Array.from({ length: n }, () => ({ x: (.04 + Math.random() * .92) * W, y: H * (.27 + Math.random() * .52), a: Math.random() * 7, d: Math.random(), r: 5 + Math.random() * 8 })); };
  const dot = (x, y, r) => { if (ball.naturalWidth) g.drawImage(ball, x - r * 1.5, y - r * 1.5, r * 3, r * 3); };
  const text = left => { const v = Math.max(1, left); if (v === count) return; count = v; $('rep-n').textContent = String(v); $('rep-t').textContent = v === 1 ? 'record kept' : 'copies arriving'; };
  const last = () => { g.clearRect(0, 0, W, H); dot(W / 2, H * .54, 92); text(1); };
  const size = () => { const d = Math.min((devicePixelRatio || 1) * (c.currentCSSZoom || 1), 2); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); seed(); if (still) ball.decode().then(last, last); };
  function step(t) {
    if (!on || document.hidden) { going = false; return; } if (!t0) t0 = t; const s = (t - t0) / 1000, k = Math.max(0, (s - 1.6) / 2); if (s > 7.5) { t0 = t; seed(); }
    g.clearRect(0, 0, W, H); const cx = W / 2, cy = H * .54; let left = 0; const inn = Math.min(1, s / .5);
    for (const p of ps) { const q = Math.min(1, Math.max(0, (k - p.d * .6) / .4)); if (q < 1) { left++; const e = q * q * q, dx = p.x - cx, dy = p.y - cy, w = e * 1.8, m = 1 - e; dot(cx + (dx * Math.cos(w) - dy * Math.sin(w)) * m + Math.sin(t / 900 + p.a) * 4 * m, cy + (dx * Math.sin(w) + dy * Math.cos(w)) * m + Math.cos(t / 1000 + p.a) * 4 * m, p.r * inn); } }
    const got = n - left; if (got) dot(cx, cy, 14 + 78 * Math.cbrt(got / n)); text(left); requestAnimationFrame(step);
  }
  const wake = () => { if (!still && on && !going) { going = true; requestAnimationFrame(step); } };
  new ResizeObserver(size).observe(c); new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }, { threshold: .3 }).observe(c); document.addEventListener('visibilitychange', wake);
})();

/* ---------- switches that will not stay on ---------- */
[...$('offs').children].forEach(b => { b.onclick = async () => { const k = v => b.style.setProperty('--k', v); b.classList.add('no'); if (still) { await new Promise(r => setTimeout(r, 400)); b.classList.remove('no'); return; } await animate(0, 1, { duration: .16, onUpdate: k }); await nap(160); b.classList.remove('no'); animate(1, 0, { type: 'spring', stiffness: 420, damping: 14, onUpdate: k }); animate(b, { x: [0, -7, 6, -3, 0] }, { duration: .35 }); }; });

/* ---------- a small real hash chain ---------- */
(async () => {
  const data = [['Mira Patel', 12499], ['Aarav Mehta', 8999], ['Leela Rao', 18499], ['Dev Anand', 3499]], box = $('links');
  if (!globalThis.crypto?.subtle) { box.append(el('p', '', 'This demo needs a secure connection.')); return; }
  const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const chain = async rows => { let p = 'start'; const out = []; for (const r of rows) { p = await hash(`${p}|${r[0]}|${r[1]}`); out.push(p); } return out; }, saved = await chain(data);
  const ui = data.map(([n, a], i) => { const r = el('div', 'lk'), f = el('input'), c = el('code', '', saved[i].slice(0, 10)); f.inputMode = 'numeric'; f.value = a; f.setAttribute('aria-label', `Amount for ${n}`); r.append(el('span', '', n), f, c); box.append(r); f.oninput = check; return { r, f, c }; });
  async function check() { const now = data.map(([n], i) => [n, ui[i].f.value]), got = await chain(now), bad = got.findIndex((x, i) => x !== saved[i]); ui.forEach((u, i) => { u.c.textContent = got[i].slice(0, 10); u.r.className = `lk${bad >= 0 && i === bad ? ' bad' : bad >= 0 && i > bad ? ' after' : ''}`; }); $('undo').hidden = bad < 0; }
  $('undo').onclick = () => { ui.forEach((u, i) => { u.f.value = data[i][1]; }); check(); };
})();
