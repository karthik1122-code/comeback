// Loaded before app.js. Adds the CSRF header to same-origin writes, sends signed-out visitors to the sign-in page,
// and shows who is signed in. Text is inserted with textContent only.
(function () {
  const orig = window.fetch.bind(window);
  window.fetch = function (input, init) {
    init = init || {};
    const url = typeof input === 'string' ? input : input.url;
    const same = url.startsWith('/') || url.startsWith(location.origin);
    if (same && init.method && init.method.toUpperCase() !== 'GET') init.headers = Object.assign({ 'x-ag-csrf': '1' }, init.headers || {});
    return orig(input, init).then(res => { if (res.status === 401 && same && !url.includes('/api/auth/')) location.replace('/login.html'); return res; });
  };
  const mk = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  function passwordDialog() {
    const d = mk('dialog', '', 'pwd'), form = mk('form'), err = mk('p', '', 'err'); err.setAttribute('role', 'alert'); form.noValidate = true;
    const field = (id, label, auto) => { const w = mk('div', '', 'f'), l = mk('label', label), i = mk('input'); l.htmlFor = i.id = id; i.type = 'password'; i.autocomplete = auto; w.append(l, i); form.append(w); return i; };
    form.append(mk('h2', 'Change your password'), mk('p', 'Your other devices will be signed out.', 'sub'));
    const cur = field('pw-now', 'Current password', 'current-password'), next = field('pw-new', 'New password (10 characters or more)', 'new-password');
    const bar = mk('div', '', 'bar'), no = mk('button', 'Cancel'), go = mk('button', 'Change password', 'go'); no.type = 'button'; no.addEventListener('click', () => d.close()); bar.append(no, go); form.append(err, bar);
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = ''; go.disabled = true;
      const r = await orig('/api/auth/password', { method: 'POST', headers: { 'x-ag-csrf': '1', 'content-type': 'application/json' }, body: JSON.stringify({ current: cur.value, next: next.value }) }).catch(() => null), b = r ? await r.json().catch(() => ({})) : {};
      go.disabled = false; if (!r || !r.ok) { err.textContent = b.message || 'That did not work. Try again.'; return; }
      d.close(); const t = mk('div', 'Password changed', 'toast'); t.setAttribute('role', 'status'); document.body.append(t); setTimeout(() => t.remove(), 3000);
    });
    d.append(form); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); cur.focus();
  }
  orig('/api/auth/me').then(r => r.json()).then(me => {
    if (!me.authEnabled) { const b = document.querySelector('.side-meta'); if (b) { const note = mk('small', 'Demo mode: no sign-in'); b.before(note); } return; }
    if (!me.user) { location.replace('/login.html'); return; }
    const host = document.querySelector('.side-bottom'); if (!host) return;
    const chip = mk('div', '', 'userchip'); const who = mk('div'); who.append(mk('b', me.user.name), mk('span', `${me.user.role} · ${me.user.email}`)); chip.append(who);
    const row = mk('div', '', 'row');
    if (me.user.role === 'admin') { const a = mk('a', 'Team'); a.href = '/team.html'; row.append(a); }
    const pw = mk('button', 'Password'); pw.type = 'button'; pw.addEventListener('click', () => passwordDialog()); row.append(pw);
    const out = mk('button', 'Sign out'); out.type = 'button';
    out.addEventListener('click', async () => { await orig('/api/auth/logout', { method: 'POST', headers: { 'x-ag-csrf': '1', 'content-type': 'application/json' }, body: '{}' }); location.replace('/login.html'); });
    row.append(out); chip.append(row); host.prepend(chip);
  }).catch(() => {});
})();
