const $ = id => document.getElementById(id);
const hdr = { 'content-type': 'application/json', 'x-ag-csrf': '1' };
const me = await fetch('/api/auth/me').then(r => r.json()).catch(() => null);
// A reset link opens here. The secret sits after the #, so it is never sent to a server log.
const reset = me && me.authEnabled && !me.needsSetup ? /^#reset=([\w-]{20,90})$/.exec(location.hash)?.[1] : null;
if (!reset && me && (me.user && me.authEnabled)) location.replace('/app.html');
if (me && !me.authEnabled) location.replace('/app.html');
const setup = !!(me && me.needsSetup);
if (setup) {
  $('title').textContent = 'Set up Comeback';
  $('lede').textContent = 'Create the first administrator. They can add approvers and viewers afterwards.';
  $('fn').hidden = false; $('pl').textContent = 'Password (10 characters or more)'; $('password').autocomplete = 'new-password';
  $('ft').hidden = !me.setupTokenRequired; $('go').textContent = 'Create administrator';
}
if (reset) {
  $('title').textContent = 'Choose a new password'; $('lede').textContent = 'This link works once. Every device signed in to your account will be signed out.';
  $('fe').hidden = true; $('forgot').hidden = true; $('pl').textContent = 'New password (10 characters or more)'; $('password').autocomplete = 'new-password'; $('go').textContent = 'Set my password'; $('password').focus();
}
addEventListener('hashchange', () => location.reload());
$('form').addEventListener('submit', async e => {
  e.preventDefault(); $('err').textContent = ''; $('go').disabled = true;
  try {
    const res = await fetch(reset ? '/api/auth/reset' : setup ? '/api/auth/setup' : '/api/auth/login', { method: 'POST', headers: hdr, body: JSON.stringify({ token: reset ?? undefined, name: $('name').value, email: $('email').value, password: $('password').value, setupToken: $('setupToken').value }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || 'Something went wrong');
    if (reset) { sessionStorage.setItem('fresh', data.email); location.replace('/login.html'); return; }
    location.replace('/app.html');
  } catch (x) { $('err').textContent = x.message; $('go').disabled = false; }
});
// Just back from choosing a new password: fill in the email and say so.
if (!reset && !setup) { try { const who = sessionStorage.getItem('fresh'); if (who) { sessionStorage.removeItem('fresh'); $('email').value = who; $('lede').textContent = 'Your new password is set. Sign in with it.'; $('password').focus(); } } catch { /* storage blocked */ } }
