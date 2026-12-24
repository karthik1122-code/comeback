// The Comeback dashboard. Four pages in one file: the queue, what arrived, a place to try one, and the log.
const $ = id => document.getElementById(id);
/** Everything goes in as text. Payment messages come from outside, so nothing is ever parsed as HTML. */
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v); } for (const k of kids.flat(9)) if (k != null && k !== false) n.append(k); return n; };
const show = (...nodes) => $('view').replaceChildren(...nodes.flat(9).filter(n => n != null && n !== false));
const rupees = paise => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format((paise || 0) / 100);
const ago = iso => { const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
const toast = (text, bad) => { const t = el('div', { class: `toast${bad ? ' bad' : ''}` }, text); $('toasts').append(t); while ($('toasts').children.length > 2) $('toasts').firstChild.remove(); setTimeout(() => t.remove(), 3600); };
async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, { method, cache: 'no-store', headers: { 'content-type': 'application/json', 'x-ag-csrf': '1' }, body: body === undefined ? undefined : JSON.stringify(body) }), data = await res.json().catch(() => ({}));
  if (!res.ok && !(path === '/api/draft-message' && res.status === 422)) throw new Error(data.message || (res.status === 403 ? 'Your role can look, but not do this.' : 'The server didn’t answer. Try again.'));
  return data;
}

/* What the engine's labels mean, and what it would do, in plain words. */
const WHY = { transient_bank_failure: 'The bank didn’t answer', insufficient_funds: 'Not enough money in the account', mandate_or_card_issue: 'The card or mandate ran out', high_intent_abandonment: 'They left at the checkout', possible_duplicate: 'It may be charged twice already', dispute_risk: 'There’s an open dispute', retry_limit_reached: 'Already tried again today', unknown: 'Not enough to go on' };
const STEP = { transient_bank_failure: 'Try once more', insufficient_funds: 'Send one payment link', mandate_or_card_issue: 'Ask for a new card', high_intent_abandonment: 'Send one reminder' };
const HELD = { NO_CONSENT: 'They haven’t agreed to be contacted.', HIGH_VALUE_REVIEW: 'It’s over ₹5,00,000, so the accounts owner decides.', EXCEPTION_QUEUE: 'This kind is never handled automatically.', LOW_CONFIDENCE: 'The reason isn’t clear enough.' };
const why = c => WHY[c.diagnosis?.label] ?? 'Not enough to go on', who = c => c.customer ?? c.id;

let cases = [], me = null, view = 'queue', tab = 'waiting', opened = new Set(), stamp = '', timer = 0;
const mayAct = () => me && (!me.authEnabled || ['approver', 'admin'].includes(me.user?.role));

/* ---------- queue ---------- */
async function decide(c, decision, row) {
  row?.querySelectorAll('button').forEach(b => { b.disabled = true; });
  try { await api(`/api/cases/${c.id}/decision`, { method: 'POST', body: { decision, note: row?.querySelector('.note')?.value } }); toast(decision === 'approve' ? `Approved. ${rupees(c.amount)} can go ahead.` : c.state === 'held' ? 'Closed. Nothing will happen.' : 'Refused. Nothing will happen.'); if (row && !matchMedia('(prefers-reduced-motion: reduce)').matches) await row.animate(decision === 'approve' ? [{ transform: 'none', opacity: 1 }, { transform: 'translateX(70px) rotate(1deg)', opacity: 0 }] : [{ opacity: 1 }, { transform: 'translateY(16px)', opacity: 0 }], { duration: 260, easing: 'ease-in' }).finished; }
  catch (e) { toast(e.message, true); }
  await load(true);
}
async function samples(method) { try { const r = await api('/api/cases/samples', { method }); toast(method === 'POST' ? `${r.added} sample payments added` : 'Samples cleared. The log keeps them.'); opened.clear(); tab = 'waiting'; } catch (e) { toast(e.message, true); } await load(true); }
function draft(c) {
  const out = el('p', { class: 'draft', 'aria-live': 'polite', hidden: true }), get = async language => { try { const r = await api('/api/draft-message', { method: 'POST', body: { event: c, language } }); out.hidden = false; out.textContent = r.allowed ? r.message.replace('[PAYMENT_LINK]', '[secure link]') : r.reason; } catch (e) { toast(e.message, true); } };
  return el('div', { class: 'msg' }, el('span', { class: 'k' }, 'Message for the customer'), el('div', { class: 'bar' }, el('button', { class: 'thin', type: 'button', onclick: () => get('en') }, 'Write it in English'), el('button', { class: 'thin', type: 'button', onclick: () => get('hinglish') }, 'Hinglish')), out, el('small', {}, 'A draft only. Comeback never sends it.'));
}
function slip(c, i) {
  const done = c.state === 'approved' || c.state === 'refused', open = opened.has(c.id), act = mayAct() && !done;
  const more = el('div', { class: 'more', id: `m-${c.id}`, hidden: !open },
    el('dl', {}, el('div', {}, el('dt', {}, 'What it saw'), el('dd', {}, (c.diagnosis?.evidence ?? []).join(', ') || 'Nothing clear')), el('div', {}, el('dt', {}, 'How sure'), el('dd', {}, `${Math.round((c.diagnosis?.confidence ?? 0) * 100)}%`)), el('div', {}, el('dt', {}, 'Bank’s message'), el('dd', {}, c.error_description || 'None')), el('div', {}, el('dt', {}, 'Payment'), el('dd', {}, c.id)), el('div', {}, el('dt', {}, 'Rule'), el('dd', {}, c.decision?.policy_code ?? ''))),
    c.state === 'waiting' && mayAct() ? draft(c) : null, act ? el('label', { class: 'k' }, 'Note for the log', el('input', { class: 'note', maxlength: 200, placeholder: 'Optional' })) : null);
  const row = el('li', { class: `slip ${c.state}` });
  row.style.setProperty('--i', i);
  row.append(el('div', { class: 'line' },
    el('button', { class: 'open', type: 'button', 'aria-expanded': String(open), 'aria-controls': `m-${c.id}`, onclick: e => { const on = opened.has(c.id) ? (opened.delete(c.id), false) : (opened.add(c.id), true); more.hidden = !on; e.currentTarget.setAttribute('aria-expanded', String(on)); } }, el('b', { class: 'amt' }, rupees(c.amount)), el('span', { class: 'what' }, el('strong', {}, why(c)), el('small', {}, `${who(c)}, ${ago(c.received_at)}${c.sample ? ', sample' : ''}`))),
    el('div', { class: 'do' }, c.state === 'waiting' ? [act ? el('button', { class: 'go', type: 'button', onclick: () => decide(c, 'approve', row) }, STEP[c.diagnosis?.label] ?? 'Approve') : el('span', { class: 'tagx' }, STEP[c.diagnosis?.label]), act ? el('button', { class: 'thin', type: 'button', onclick: () => decide(c, 'refuse', row) }, 'Leave it') : null]
      : c.state === 'held' ? [el('span', { class: 'why' }, HELD[c.decision?.policy_code] ?? c.decision?.reason), act ? el('button', { class: 'thin', type: 'button', onclick: () => decide(c, 'refuse', row) }, 'Close it') : null]
        : el('span', { class: `by ${c.state}` }, `${c.state === 'approved' ? 'Approved' : 'Refused'} by ${c.outcome.by}, ${ago(c.outcome.at)}`))), more);
  return row;
}
function drawQueue(fresh) {
  const by = s => cases.filter(c => c.state === s), waiting = by('waiting'), held = by('held'), decided = cases.filter(c => c.outcome).sort((a, b) => b.outcome.at.localeCompare(a.outcome.at)), sum = l => l.reduce((n, c) => n + (c.amount || 0), 0), list = { waiting, held, decided }[tab], approved = by('approved');
  const lead = waiting.length ? [el('h1', {}, el('span', {}, rupees(sum(waiting))), ' is waiting on you'), el('p', {}, `${waiting.length} payment${waiting.length > 1 ? 's' : ''} failed for a reason you can fix. Nothing happens until you say so.`)] : cases.length ? [el('h1', {}, 'All decided'), el('p', {}, approved.length ? `You cleared ${rupees(sum(approved))}. The log has every name and time.` : 'Nothing needs you right now.')] : [el('h1', {}, 'No failed payments'), el('p', {}, 'When one fails, it lands here with the reason and one safe next step.')];
  const tabs = [['waiting', 'Waiting', waiting.length], ['held', 'On hold', held.length], ['decided', 'Decided', decided.length]];
  show(el('section', { class: `band${fresh ? ' in' : ''}` }, el('div', {}, lead, mayAct() ? el('div', { class: 'bar' }, cases.some(c => c.sample) ? el('button', { class: 'clear', type: 'button', onclick: () => samples('DELETE') }, 'Clear the samples') : el('button', { class: 'gold', type: 'button', onclick: () => samples('POST') }, 'Add sample payments'), cases.length ? null : el('a', { class: 'clear', href: '#events' }, 'Connect Razorpay')) : null), el('div', { class: 'coin', 'aria-hidden': 'true' })),
    el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Payments' }, tabs.map(([id, name, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; drawQueue(); $('view').querySelector('[aria-selected=true]').focus(); } }, name, el('i', {}, n)))),
    list.length ? el('ul', { class: `slips${fresh ? ' in' : ''}` }, list.map(slip)) : el('p', { class: 'none' }, { waiting: 'Nothing is waiting.', held: 'Nothing is on hold.', decided: 'No decisions yet.' }[tab]));
}

/* ---------- events ---------- */
async function drawEvents() {
  const m = await api('/api/metrics'), url = `${location.origin}/webhooks/razorpay`, peak = Math.max(1, ...m.per_minute), rows = Object.entries(m.by_diagnosis).sort((a, b) => b[1] - a[1]), most = Math.max(1, ...rows.map(r => r[1]));
  show(el('h1', { class: 'ttl' }, 'What arrived'), el('p', { class: 'sub' }, 'Razorpay sends an event when a payment fails. Each one is checked for a real signature and counted once.'),
    el('ul', { class: 'nums' }, [['Received', m.received], ['Counted', m.accepted], ['Repeats ignored', m.duplicates_blocked], ['Bad signatures', m.signature_failures], ['Errors', m.errors]].map(([k, v]) => el('li', {}, el('b', {}, v), k))),
    el('div', { class: 'cols' }, el('section', {}, el('h2', {}, 'Last 30 minutes'), el('div', { class: 'spark', role: 'img', 'aria-label': `${m.per_minute.reduce((a, b) => a + b, 0)} events in the last 30 minutes` }, m.per_minute.map(n => { const i = el('i', { class: n ? 'on' : '' }); i.style.height = `${Math.max(3, (n / peak) * 100)}%`; return i; })), el('h2', {}, 'Why they failed'), rows.length ? el('ul', { class: 'bars' }, rows.map(([k, n]) => { const i = el('i'); i.style.width = `${(n / most) * 100}%`; return el('li', {}, el('span', {}, WHY[k] ?? k), el('div', {}, i), el('b', {}, n)); })) : el('p', { class: 'sub' }, 'No payments recorded yet.')),
      el('section', { class: 'hook' }, el('h2', {}, 'Connect Razorpay'), el('ol', {}, el('li', {}, 'Set ', el('code', {}, 'RAZORPAY_WEBHOOK_SECRET'), ' on the server.'), el('li', {}, 'In Razorpay test mode, open Webhooks and add this address.'), el('li', {}, 'Make a test payment fail. It shows up in the queue.')), el('div', { class: 'copy' }, el('code', {}, url), el('button', { class: 'thin', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(url); toast('Address copied'); } catch { toast('Select the address to copy it', true); } } }, 'Copy')), el('p', { class: 'sub' }, m.store === 'postgres' ? 'Saved in Postgres.' : 'Kept in memory, so a restart clears it. Set DATABASE_URL to keep it.'))));
}

/* ---------- try one ---------- */
const TRY = [['The bank timed out', { amount: 1249900, error_description: 'issuer network timeout after OTP', customer_opted_in: true, retry_count: 0 }], ['Not enough money', { amount: 899900, error_description: 'insufficient balance', customer_opted_in: true, retry_count: 0 }], ['Maybe charged twice', { amount: 780000, duplicate_suspected: true, customer_opted_in: true, retry_count: 0 }], ['Said no to messages', { amount: 650000, error_description: 'insufficient balance', customer_opted_in: false, retry_count: 0 }], ['Already retried', { amount: 1199900, error_description: 'issuer timeout', customer_opted_in: true, retry_count: 1 }]];
function drawTry() {
  const box = el('textarea', { rows: 7, spellcheck: 'false', id: 'ev' }), out = el('div', { class: 'ans', 'aria-live': 'polite' }, el('p', { class: 'sub' }, 'Pick a failure, or change the event yourself.')), pick = i => { box.value = JSON.stringify(TRY[i][1], null, 2); list.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); };
  const list = el('div', { class: 'picks' }, TRY.map(([name], i) => el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { pick(i); run(); } }, name)));
  async function run() {
    let event; try { event = JSON.parse(box.value); } catch { out.replaceChildren(el('p', { class: 'sub' }, 'That isn’t valid JSON yet.')); return; }
    try { const r = await api('/api/diagnose', { method: 'POST', body: event }), ok = r.decision.status === 'approval_required'; out.replaceChildren(el('span', { class: `lamp ${ok ? 'ok' : 'no'}` }, ok ? 'Would wait for your yes' : 'Would stay on hold'), el('h2', {}, WHY[r.diagnosis.label] ?? r.diagnosis.label), el('p', {}, ok ? `Next step: ${STEP[r.diagnosis.label].toLowerCase()}.` : HELD[r.decision.policy_code] ?? r.decision.reason), el('p', { class: 'sub' }, `${Math.round(r.diagnosis.confidence * 100)}% sure, from: ${r.diagnosis.evidence.join(', ')}.`)); } catch (e) { out.replaceChildren(el('p', { class: 'sub' }, e.message)); }
  }
  show(el('h1', { class: 'ttl' }, 'Try one'), el('p', { class: 'sub' }, 'Give the engine a failure and see what it would do. Nothing is added to the queue.'), list, el('div', { class: 'cols even' }, el('section', {}, el('label', { for: 'ev', class: 'k' }, 'The event'), box, el('button', { class: 'go', type: 'button', onclick: run }, 'Ask the engine')), out)); pick(0); if (mayAct()) run();
}

/* ---------- log ---------- */
async function drawLog() {
  const { audit, integrity } = await api('/api/audit'), save = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ exported: new Date().toISOString(), integrity, audit }, null, 2)], { type: 'application/json' })), download: 'comeback-log.json' }); a.click(); URL.revokeObjectURL(a.href); toast('Log saved'); };
  show(el('div', { class: 'split' }, el('div', {}, el('h1', { class: 'ttl' }, 'The log'), el('p', { class: 'sub' }, 'Each entry carries a fingerprint of the one before it, so a changed line shows.')), audit.length ? el('button', { class: 'thin', type: 'button', onclick: save }, 'Download') : null),
    audit.length ? el('p', { class: `seal ${integrity.valid ? 'ok' : 'no'}` }, integrity.valid ? `Untouched. ${audit.length} ${audit.length === 1 ? 'entry' : 'entries'} checked just now.` : 'A line in this log was changed.') : el('p', { class: 'none' }, 'Nothing has happened yet.'),
    el('ol', { class: 'log' }, audit.slice(0, 120).map(a => el('li', {}, el('time', { datetime: a.at }, new Date(a.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), el('div', {}, el('b', {}, a.title), el('p', {}, a.detail.replaceAll('_', ' '))), el('code', { title: a.integrity_hash }, a.integrity_hash.slice(0, 8))))));
}

/* ---------- team, for administrators ---------- */
/** Makes a one-time link and shows it under that person, ready to send to them. */
async function resetLink(u, btn) {
  btn.disabled = true;
  try {
    const { token, minutes } = await api(`/api/users/${u.id}/reset`, { method: 'POST' }), link = `${location.origin}/login.html#reset=${token}`, li = btn.closest('li'); document.querySelectorAll('.sendit').forEach(x => x.remove());
    const box = el('input', { readonly: true, value: link, 'aria-label': `Reset link for ${u.email}`, onfocus: e => e.target.select() });
    li.after(el('li', { class: 'sendit' }, el('p', {}, `Send this to ${u.name}. It works once, for ${minutes} minutes.`), el('div', {}, box, el('button', { class: 'go', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { box.focus(); toast('Copying is blocked here. Select the link and copy it.', true); } } }, 'Copy'))));
  } catch (x) { toast(x.message, true); } finally { btn.disabled = false; }
}
async function drawTeam() {
  if (me?.authEnabled && me.user?.role !== 'admin') return show(el('p', { class: 'none' }, 'Only an administrator can manage the team.'));
  const users = await api('/api/users'), err = el('p', { class: 'err', role: 'alert' }), f = (id, label, type) => el('div', { class: 'f' }, el('label', { for: id }, label), el('input', { id, type, autocomplete: 'off' }));
  const form = el('form', { novalidate: true }, el('h2', {}, 'Add a person'), f('n', 'Name', 'text'), f('e', 'Email', 'email'), f('p', 'First password, 10 characters or more', 'password'), el('div', { class: 'f' }, el('label', { for: 'r' }, 'They can'), el('select', { id: 'r' }, el('option', { value: 'approver' }, 'look and decide'), el('option', { value: 'viewer' }, 'only look'), el('option', { value: 'admin' }, 'decide and manage people'))), err, el('button', { class: 'go', type: 'submit' }, 'Add them'));
  form.addEventListener('submit', async ev => { ev.preventDefault(); err.textContent = ''; try { await api('/api/users', { method: 'POST', body: { name: $('n').value, email: $('e').value, password: $('p').value, role: $('r').value } }); toast('Added. They can change the password after signing in.'); await drawTeam(); } catch (x) { err.textContent = x.message; } });
  show(el('h1', { class: 'ttl' }, 'Team'), el('p', { class: 'sub' }, 'Every decision in the log carries the email of the person who made it.'), el('div', { class: 'cols people' }, el('ul', { class: 'folk', id: 'rows' }, users.map(u => { const mine = u.id === me?.user?.id; let sure = false; return el('li', {}, el('span', { class: 'face' }, u.name.trim().slice(0, 1).toUpperCase()), el('div', {}, el('b', {}, u.name), el('small', {}, u.email)), el('span', { class: 'tagx' }, u.role), mine ? el('span', { class: 'you' }, 'You') : el('button', { class: 'thin', type: 'button', onclick: e => resetLink(u, e.currentTarget) }, 'Reset link'), mine ? null : el('button', { class: 'thin', type: 'button', onclick: async e => { if (!sure) { sure = true; e.currentTarget.textContent = 'Remove for good?'; return; } try { await api(`/api/users/${u.id}`, { method: 'DELETE' }); toast(`${u.name} is signed out and removed`); await drawTeam(); } catch (x) { toast(x.message, true); } } }, 'Remove')); })), form));
}

/* ---------- routing: redraw only when something changed, so an open row or a typed note is never lost ---------- */
const VIEWS = { queue: drawQueue, events: drawEvents, try: drawTry, log: drawLog, team: drawTeam };
async function load(force) {
  try {
    ({ cases } = await api('/api/cases')); const now = JSON.stringify(cases.map(c => [c.id, c.state])), busy = [...$('view').querySelectorAll('.note')].some(n => n.value);
    if (view === 'queue') { if (force || (now !== stamp && !busy)) { stamp = now; drawQueue(); } } else if (view !== 'try' && view !== 'team' && (force || now !== stamp)) { stamp = now; await VIEWS[view](); }
    const n = cases.filter(c => c.state === 'waiting').length, a = document.querySelector('#nav a[href="#queue"]'); a.dataset.n = n || '';
  } catch (e) { if (force) show(el('p', { class: 'none' }, e.message)); }
}
async function route() {
  view = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'queue'; document.querySelectorAll('#nav a').forEach(a => { if (a.hash === `#${view}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${{ queue: 'Queue', events: 'Events', try: 'Try one', log: 'Log', team: 'Team' }[view]} | Comeback`; scrollTo(0, 0);
  try { if (view === 'queue') { ({ cases } = await api('/api/cases')); stamp = JSON.stringify(cases.map(c => [c.id, c.state])); drawQueue(true); } else await VIEWS[view](); } catch (e) { show(el('p', { class: 'none' }, e.message)); }
  const page = $('view'); page.querySelectorAll('.log li,.nums li,.folk li').forEach((n, i) => n.style.setProperty('--i', Math.min(i, 14))); page.classList.remove('enter'); void page.offsetWidth; page.classList.add('enter'); setTimeout(() => page.classList.remove('enter'), 1200);
}
$('themeToggle').addEventListener('click', () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('rf-theme', t); } catch { /* storage blocked */ } });
addEventListener('hashchange', route);
me = await api('/api/auth/me').catch(() => null);
await route(); load(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden) load(); }, 5000);
