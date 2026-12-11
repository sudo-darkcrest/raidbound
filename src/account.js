/* RAIDBOUND — #154 log-in and cloud saves.
   The accounts server runs on the user's DL380 (accounts/accounts.js) behind Tailscale Funnel.
   The game keeps working exactly as before with the browser's own save; when you log in, that save is
   copied to your account after every change and fetched again when you open the game on another device.
   - acct (localStorage 'raidbound.acct'): { user, token, rev, dirty, synced }
     rev   = the account save revision this device last matched
     dirty = this device changed the save since it last matched the account
*/
(function (RB) {
  const U = RB.UI, esc = U.esc;
  const SAVE_KEY = 'raidbound.save.v1', ACCT_KEY = 'raidbound.acct';
  // the accounts server's public address (Tailscale Funnel on the DL380). A tester can point at another one with
  // localStorage 'raidbound.acctUrl'. Empty = accounts are switched off and nothing below shows.
  RB.ACCOUNT_URL = RB.ACCOUNT_URL || 'https://kilo04.tail14c65d.ts.net'; // Tailscale Funnel on the DL380 (kilo04)
  const base = () => { try { return localStorage.getItem('raidbound.acctUrl') || RB.ACCOUNT_URL; } catch (e) { return RB.ACCOUNT_URL; } };
  const on = () => !!base();
  let acct = {};
  try { acct = JSON.parse(localStorage.getItem(ACCT_KEY) || '{}') || {}; } catch (e) { acct = {}; }
  const keep = () => { try { localStorage.setItem(ACCT_KEY, JSON.stringify(acct)); } catch (e) { } };
  const logged = () => !!(acct.user && acct.token);
  const A = RB.ACCOUNT = { state: () => Object.assign({}, acct), status: 'idle' };

  async function api(method, p, body) {
    const h = { 'content-type': 'application/json' };
    if (logged()) { h.authorization = 'Bearer ' + acct.token; h['x-raidbound-user'] = acct.user; }
    let r;
    try { r = await fetch(base().replace(/\/$/, '') + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { const err = new Error('The account server can\'t be reached right now. Your progress is still saved on this device.'); err.offline = true; throw err; }
    let j = {}; try { j = await r.json(); } catch (e) { }
    if (!r.ok) { const err = new Error(j.error || ('Error ' + r.status)); err.status = r.status; err.data = j; throw err; }
    return j;
  }
  const localSave = () => U.save;
  const summary = s => {
    if (!s) return 'empty';
    const cards = Object.keys(s.owned || {}).filter(k => s.owned[k] > 0).length, wins = Object.values(s.wins || {}).reduce((a, b) => a + b, 0);
    return `${s.gold || 0} gold · ${cards} different cards · ${wins} raid win${wins === 1 ? '' : 's'}`;
  };
  // replace this device's save with one from the account, then reload so every screen starts from it
  function adopt(cloud, rev) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(cloud)); } catch (e) { U.toast('This browser would not store the save.'); return; }
    acct.rev = rev; acct.dirty = false; acct.synced = Date.now(); keep();
    location.reload();
  }

  /* ---------- pushing changes ---------- */
  let timer = null, pushing = false, again = false;
  function schedule(ms) { if (!on() || !logged()) return; clearTimeout(timer); timer = setTimeout(push, ms == null ? 3000 : ms); }
  async function push(force) {
    if (!on() || !logged()) return;
    if (pushing) { again = true; return; }
    pushing = true; A.status = 'saving'; paint();
    try {
      const r = await api('PUT', '/api/save', { save: localSave(), baseRev: acct.rev || 0, force: !!force });
      acct.rev = r.rev; acct.dirty = false; acct.synced = Date.now(); keep(); A.status = 'ok';
    } catch (e) {
      if (e.status === 409) { A.status = 'conflict'; paint(); pushing = false; return conflict(e.data); }
      if (e.status === 401) { acct.token = ''; keep(); A.status = 'out'; U.toast('Your log-in expired. Log in again to keep saving to your account.'); }
      else A.status = 'offline';
    }
    pushing = false; paint();
    if (again) { again = false; schedule(1000); }
  }
  // every save on this device marks it changed and sends it a few seconds later
  const persist0 = U.persist;
  U.persist = function () { persist0.apply(this, arguments); if (logged()) { acct.dirty = true; keep(); schedule(); } };
  // (no push on page close: a change made in the last few seconds stays marked and is sent next time the game opens)

  /* ---------- both sides changed ---------- */
  async function conflict(info) {
    let cloud = null;
    try { cloud = await api('GET', '/api/save'); } catch (e) { A.status = 'offline'; paint(); return; }
    const v = await U.dialog(`<h3>Two different saves</h3><p>Your account was played on another device since this one last synced, and this device has changes too. Which one do you want to keep?</p>
      <p><b>Account:</b> ${esc(summary(cloud.save))}<br><b>This device:</b> ${esc(summary(localSave()))}</p>
      <div class="acts"><button class="btn primary" data-v="cloud">Keep the account's save</button><button class="btn" data-v="local">Keep this device's save</button></div>`);
    if (v === 'cloud' && cloud.save) return adopt(cloud.save, cloud.rev);
    acct.rev = cloud.rev; keep(); return push(true);
  }

  /* ---------- opening the game ---------- */
  async function startup() {
    if (!on() || !logged()) return;
    A.status = 'checking'; paint();
    let cloud;
    try { cloud = await api('GET', '/api/save'); }
    catch (e) { if (e.status === 401) { acct.token = ''; keep(); A.status = 'out'; } else A.status = 'offline'; paint(); return; }
    const rev = cloud.rev || 0;
    if (rev > (acct.rev || 0)) {
      if (!acct.dirty && cloud.save) return adopt(cloud.save, rev);
      return conflict(cloud);
    }
    if (acct.dirty || rev < (acct.rev || 0)) { if (rev < (acct.rev || 0)) acct.rev = rev; keep(); return push(); }
    A.status = 'ok'; paint();
  }

  /* ---------- logging in ---------- */
  async function signedIn(user, token) {
    acct = { user, token, rev: 0, dirty: false, synced: 0 }; keep();
    const cloud = await api('GET', '/api/save');
    if (!cloud.save) { acct.dirty = true; keep(); await push(true); U.toast(`Logged in as ${user}. This device's progress is now saved to your account.`); return; }
    const v = await U.dialog(`<h3>Welcome back, ${esc(user)}</h3><p>Your account already has a save. Which one do you want to play with?</p>
      <p><b>Account:</b> ${esc(summary(cloud.save))}<br><b>This device:</b> ${esc(summary(localSave()))}</p>
      <div class="acts"><button class="btn primary" data-v="cloud">Use my account's save</button><button class="btn" data-v="local">Replace it with this device's save</button></div>`);
    if (v === 'local') { acct.rev = cloud.rev; acct.dirty = true; keep(); await push(true); U.toast('Your account now has this device\'s save.'); return; }
    adopt(cloud.save, cloud.rev);
  }
  A.login = async (user, pass, create) => { const r = await api('POST', create ? '/api/register' : '/api/login', { user, pass }); await signedIn(r.user, r.token); };
  A.logout = async () => {
    if (acct.dirty) await push();
    try { await api('POST', '/api/logout'); } catch (e) { }
    acct = {}; keep(); A.status = 'idle';
  };

  /* ---------- screens ---------- */
  const when = t => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : new Date(t).toLocaleString(); };
  const STATUS = { idle: '', checking: 'Checking your account…', saving: 'Saving…', ok: 'Saved to your account', offline: 'Can\'t reach the account server; saving on this device for now', conflict: 'Two different saves: choose one', out: 'Logged out: log in again' };
  function chipHTML() {
    if (!on()) return '';
    return logged() ? `<button class="acctchip" data-act="acct" title="${esc(STATUS[A.status] || '')}"><i class="dot ${A.status === 'offline' || A.status === 'conflict' ? 'warn' : A.status === 'saving' || A.status === 'checking' ? 'busy' : ''}"></i>${esc(acct.user)}</button>`
      : `<button class="acctchip out" data-act="acct">Log in</button>`;
  }
  function paint() {
    const t = document.querySelector('#title .acctchip'); if (t) t.outerHTML = chipHTML();
    const s = document.querySelector('#settings .acctbox'); if (s) s.outerHTML = boxHTML();
  }
  function boxHTML() {
    if (!on()) return '';
    if (!logged()) return `<div class="acctbox"><h3 class="sec" style="margin-top:0">Account</h3>
      <p class="small">Log in to keep your collection, gold and decks safe and play them on any device. Without an account, your progress stays in this browser only.</p>
      <form class="acctform" autocomplete="on"><input name="user" placeholder="Name" autocomplete="username" maxlength="20" required>
      <input name="pass" type="password" placeholder="Password (8 or more characters)" autocomplete="current-password" required>
      <div class="row"><button class="btn primary small" data-mode="login">Log in</button><button class="btn small" data-mode="create">Create account</button></div>
      <div class="accterr" role="alert"></div></form></div>`;
    return `<div class="acctbox"><h3 class="sec" style="margin-top:0">Account</h3>
      <p>Logged in as <b>${esc(acct.user)}</b>. ${esc(STATUS[A.status] || '')}${A.status === 'ok' || A.status === 'idle' ? ` · last saved ${when(acct.synced)}` : ''}</p>
      <div class="row"><button class="btn small" data-acct="sync">Save now</button><button class="btn small ghost" data-acct="pw">Change password</button><button class="btn small ghost" data-acct="logout">Log out</button></div>
      <p class="small">If you log out, this device keeps a copy of your progress.</p></div>`;
  }
  async function doForm(form, mode) {
    const err = form.querySelector('.accterr'), user = form.user.value.trim(), pass = form.pass.value;
    err.textContent = '';
    if (!/^[A-Za-z0-9_]{3,20}$/.test(user)) { err.textContent = 'Names are 3 to 20 letters, numbers or _.'; return; }
    if (pass.length < 8) { err.textContent = 'Passwords need at least 8 characters.'; return; }
    form.querySelectorAll('button').forEach(b => b.disabled = true);
    try { await A.login(user, pass, mode === 'create'); A.status = 'ok'; if (document.querySelector('#settings')) U.settings(); }
    catch (e) { err.textContent = e.message; }
    form.querySelectorAll('button').forEach(b => b.disabled = false);
  }
  async function changePw() {
    let msg = '';
    for (;;) {
      const v = await U.dialog(`<h3>Change password</h3><form class="acctform"><input name="old" type="password" placeholder="Current password" autocomplete="current-password">
        <input name="pass" type="password" placeholder="New password (8 or more)" autocomplete="new-password"><div class="accterr">${esc(msg)}</div></form>
        <div class="acts"><button class="btn primary" data-v="ok">Change</button><button class="btn ghost" data-v="no">Cancel</button></div>`,
        { onMount: (o, done) => { o.querySelector('[data-v=ok]').onclick = e => { e.stopPropagation(); const f = o.querySelector('form'); done({ old: f.old.value, pass: f.pass.value }); }; } });
      if (!v || v === 'no') return;
      try { await api('POST', '/api/password', v); U.toast('Password changed. Other devices were logged out.'); return; }
      catch (e) { msg = e.message; }
    }
  }

  // the title screen gets a small account button; Settings gets the account box at the top
  const title0 = U.title;
  U.title = function () {
    const r = title0.apply(this, arguments);
    const el = document.querySelector('#title');
    if (el && on() && !el.querySelector('.acctchip')) { const c = el.querySelector('.center') || el; c.insertAdjacentHTML('afterbegin', chipHTML()); }
    return r;
  };
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#title [data-act=acct]')) { e.stopPropagation(); U.settings(); } }, true);
  const settings0 = U.settings;
  U.settings = function () {
    const r = settings0.apply(this, arguments);
    const grid = document.querySelector('#settings .settingsgrid');
    if (grid && on()) {
      grid.insertAdjacentHTML('afterbegin', boxHTML());
      grid.addEventListener('click', async e => {
        const m = e.target.closest('.acctform [data-mode]'); if (m) { e.preventDefault(); e.stopPropagation(); return doForm(m.closest('form'), m.dataset.mode); }
        const b = e.target.closest('[data-acct]'); if (!b) return; e.stopPropagation();
        if (b.dataset.acct === 'sync') { await push(); paint(); }
        if (b.dataset.acct === 'pw') changePw();
        if (b.dataset.acct === 'logout') { await A.logout(); U.toast('Logged out. This device keeps a copy of your progress.'); U.settings(); }
      }, true);
      grid.addEventListener('submit', e => { e.preventDefault(); const f = e.target.closest('.acctform'); if (f) doForm(f, 'login'); });
    }
    return r;
  };
  A.sync = push; A.startup = startup;
  // for the social screen (friends, ranked, trades, leaderboards)
  A.api = api; A.user = () => (on() && logged() ? acct.user : null); A.on = on;
  setTimeout(startup, 300);
})(globalThis.RB);
