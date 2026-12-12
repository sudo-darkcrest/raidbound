/* RAIDBOUND — online co-op (#29): lobby codes + a lockstep relay.
   Every computer runs the same game with the same seed; the server only orders commands. */
(function (RB) {
  const U = RB.UI, H = RB.HEROES, R = RB.RAIDS;
  const { $, $$, esc } = U;
  const save = U.save;
  RB.NET_URL = RB.NET_URL || 'wss://raidbound-lobby.onrender.com';
  const HTTP_URL = () => RB.NET_URL.replace(/^ws/, 'http');
  const S = { ws: null, id: null, code: null, lobby: null, status: '', err: '', name: '', mySeat: { hero: 'aldric', deckMode: 'starter' }, net: null, computing: false };
  try { const k = JSON.parse(sessionStorage.getItem('raidbound.online') || 'null'); if (k) { S.id = k.id; S.code = k.code; } } catch (e) { }
  const remember = () => { try { sessionStorage.setItem('raidbound.online', JSON.stringify({ id: S.id, code: S.code })); } catch (e) { } };
  const forget = () => { try { sessionStorage.removeItem('raidbound.online'); } catch (e) { } S.id = null; S.code = null; };
  S.name = save.netName || 'Adventurer';

  /* ---------- connection ---------- */
  function connect(first) {
    return new Promise((resolve, reject) => {
      // #64: a socket left open by an earlier attempt must still carry this request
      if (S.ws && S.ws.readyState === 1) { S.ws.send(JSON.stringify(first)); return resolve(); }
      setStatus('Waking the game server… (the free server naps when nobody is playing; this can take up to a minute)');
      // a plain web request wakes a sleeping free server faster than a socket attempt
      try { fetch(HTTP_URL(), { mode: 'no-cors' }).catch(() => { }); } catch (e) { }
      let tries = 0;
      const open = () => {
        const ws = new WebSocket(RB.NET_URL);
        let opened = false;
        ws.onopen = () => { opened = true; S.ws = ws; setStatus(''); ws.send(JSON.stringify(first)); resolve(); };
        ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg(m); };
        ws.onclose = () => {
          if (S.ws === ws) S.ws = null;
          if (!opened) { if (++tries < 14) return setTimeout(open, 5000); setStatus(''); return reject(new Error('Could not reach the game server. Check your internet and try again.')); }
          if (S.net && !S.net.closed) { U.toast('Connection lost — reconnecting…'); setTimeout(() => connect(S.watching ? { t: 'watch', code: S.code, name: S.name } : { t: 'join', code: S.code, id: S.id }).catch(() => U.toast('Could not reconnect. Your hero is now played by the AI.')), 2000); }
        };
      };
      open();
    });
  }
  const sendRaw = m => { if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(m)); };
  setInterval(() => sendRaw({ t: 'ping' }), 25000); // keeps the free server awake during a raid
  function setStatus(t) { S.status = t; const el = $('#online .netstatus'); if (el) el.textContent = t; }

  function onMsg(m) { onMsg0(m); chatSync(); }
  function onMsg0(m) {
    if (m.t === 'chat') return chatIn(m);
    if (m.t === 'chatlog') { CH.log = Array.isArray(m.log) ? m.log.slice(-CHAT_KEEP) : []; CH.lastN = CH.log.reduce((a, x) => Math.max(a, x.n || 0), 0); CH.dirty = true; return; }
    if (m.t === 'chatslow') return U.toast('Slow down a little: too many messages at once.');
    if (m.t === 'welcome') { if (U.socialPing) U.socialPing(); S.id = m.id; S.code = m.code; S.rejoining = !!m.rejoin; S.autoJoin = false; S.watching = !!m.watch; if (!m.watch) remember(); if (S.wantMode && !m.rejoin) { const w = S.wantMode; S.wantMode = null; sendRaw({ t: 'settings', mode: 'dungeon', raid: w.id, diff: w.diff }); } return; }
    if (m.t === 'error') {
      if (/No raid with that code|No game with that code/.test(m.why)) { forget(); S.lobby = null; S.watching = false; if (S.autoJoin) { S.autoJoin = false; S.err = ''; U.toast('Your last online party has closed. Create or join a new one.'); return draw(); } }
      S.err = m.why; U.toast(m.why); if (/removed you/.test(m.why)) { forget(); S.lobby = null; } return draw();
    }
    if (m.t === 'lobby') {
      const key = m.mode + '|' + m.raid + '|' + m.players.length, prevMode = S.lobby && S.lobby.mode, changed = S.lobbyKey && S.lobbyKey !== key && !m.started;
      S.lobbyKey = key; S.lobby = m;
      const modeChanged = prevMode && prevMode !== m.mode;
      if (changed && (S.mySeat.deckMode === 'auto' || m.mode === 'dungeon' || modeChanged)) sendSeat(); // auto and dungeon decks depend on the raid, mode and party size
      if (modeChanged && m.host === S.id) m.players.filter(x => x.bot).forEach(b => sendRaw({ t: 'botset', id: b.id, hero: b.hero, deck: botDeck(b.hero, m) }));
      if (S.net && S.net.over && !m.started) { S.net = null; if (!$('#online').classList.contains('hidden')) draw(); }
      if (!S.net) draw(); return;
    }
    if (m.t === 'start') return startGame(m.cfg, !!m.replay);
    if (m.t === 'cmd') { if (S.net) S.net.push(m); return; }
    if (m.t === 'caughtup') { if (S.net) S.net.catchUp(m.seq); return; }
  }


  /* ---------- party chat (#123): quick phrases plus free typing, in the lobby and during the fight ----------
     Chat lines travel beside the game's commands, never inside them, so they can't disturb the lockstep.
     Everything is shown as plain text. Muting is per player and only on this computer. */
  const CHAT_KEEP = 50, CHAT_LEN = 200;
  const QUICK = {
    lobby: ['Hello!', 'Ready when you are', 'One moment…', 'Which raid?', 'Good luck!', 'Good game'],
    battle: ['Heal me!', 'I\'ll take the hit', 'Save your Instants', 'Focus the boss', 'Clear the minions', 'Step into the circle!', 'Nice one!', 'Good game'],
  };
  const NAMECOL = ['#ffd27a', '#9ae8ff', '#b8f0a0', '#f3a9e6'];
  const CH = { log: [], lastN: 0, open: false, unread: 0, muted: new Set(), el: null, code: null, dirty: false, peekT: 0, mode: '' };
  const chatOn = () => !!(S.lobby && S.code && S.id);
  const others = () => (S.lobby ? S.lobby.players : []).filter(p => !p.bot && p.id !== S.id);
  const nameCol = id => { const i = (S.lobby ? S.lobby.players : []).findIndex(p => p.id === id); return NAMECOL[(i < 0 ? 0 : i) % NAMECOL.length]; };
  function chatIn(m) {
    if (m.n && m.n <= CH.lastN) return; // already have it
    if (m.n) CH.lastN = m.n;
    CH.log.push(m); if (CH.log.length > CHAT_KEEP) CH.log.shift();
    CH.dirty = true;
    if (m.id === S.id || CH.muted.has(m.id)) return;
    if (!CH.open) { CH.unread++; CH.peek = m; }
    if (U.sfx && U.sfx.chat) U.sfx.chat();
  }
  function chatSend(text, quick) {
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_LEN);
    if (!text) return;
    if (!S.ws || S.ws.readyState !== 1) return U.toast('Not connected right now. Your message was not sent.');
    sendRaw(quick ? { t: 'chat', text, q: 1 } : { t: 'chat', text });
  }
  function chatDock() {
    if (CH.el) return CH.el;
    const d = CH.el = document.createElement('div'); d.id = 'chatdock'; d.className = 'chatdock';
    d.innerHTML = `<button type="button" class="chatpeek" hidden></button>
      <button type="button" class="chatfab" aria-expanded="false" aria-controls="chatpanel" title="Party chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 012 2v9a2 2 0 01-2 2h-7l-5 4v-4H4a2 2 0 01-2-2V6a2 2 0 012-2z"/></svg><span class="chatlabel">Chat</span><span class="chatdot" hidden></span></button>
      <section class="chatpanel" id="chatpanel" aria-label="Party chat" hidden>
        <header class="chathead"><b>Party chat</b><button type="button" class="chatx" aria-label="Close chat">✕</button></header>
        <div class="chatmute" hidden></div>
        <div class="chatlist" role="log" aria-live="polite"></div>
        <div class="chatquick"></div>
        <form class="chatform" autocomplete="off"><input class="chatin" maxlength="${CHAT_LEN}" placeholder="Say something…" aria-label="Message" enterkeyhint="send"><button class="btn small" type="submit">Send</button></form>
      </section>`;
    const q = sel => d.querySelector(sel);
    const setOpen = CH.setOpen = v => { CH.open = v; if (v) { CH.unread = 0; CH.peek = null; } CH.dirty = true; chatSync(); if (v) { const l = q('.chatlist'); l.scrollTop = l.scrollHeight; if (matchMedia('(hover: hover)').matches) q('.chatin').focus(); } };
    q('.chatfab').onclick = () => setOpen(!CH.open);
    q('.chatpeek').onclick = () => setOpen(true);
    q('.chatx').onclick = () => setOpen(false);
    q('.chatform').onsubmit = e => { e.preventDefault(); const i = q('.chatin'); chatSend(i.value); i.value = ''; };
    q('.chatquick').onclick = e => { const b = e.target.closest('button'); if (b) chatSend(b.textContent, true); };
    q('.chatmute').onclick = e => { const b = e.target.closest('[data-mute]'); if (!b) return; const id = b.dataset.mute; if (CH.muted.has(id)) CH.muted.delete(id); else CH.muted.add(id); CH.dirty = true; chatSync(); };
    // typing must never reach the game's own keys; Escape closes the panel
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && CH.open) { setOpen(false); const b = $('#battle .chatbtn'); (b && b.offsetParent ? b : q('.chatfab')).focus(); } });
    document.body.appendChild(d);
    return d;
  }
  function chatSync() {
    if (!chatOn()) { if (CH.el) { CH.el.remove(); CH.el = null; } CH.open = false; CH.unread = 0; CH.peek = null; if (!S.code) { CH.log = []; CH.lastN = 0; CH.code = null; CH.muted.clear(); } return; }
    if (CH.code !== S.code) { if (CH.code) { CH.log = []; CH.lastN = 0; CH.muted.clear(); } CH.code = S.code; CH.dirty = true; }
    const d = chatDock(), q = sel => d.querySelector(sel);
    const mode = S.net ? 'battle' : 'lobby';
    d.classList.toggle('inbattle', !!S.net); d.classList.toggle('open', CH.open);
    q('.chatpanel').hidden = !CH.open; q('.chatfab').setAttribute('aria-expanded', CH.open ? 'true' : 'false');
    const dot = q('.chatdot'); dot.hidden = !CH.unread; dot.textContent = CH.unread > 9 ? '9+' : CH.unread || '';
    // without the side column (tablets, phones) the fight's top bar carries the chat button; the panel hangs below it
    const tb = S.net && $('#battle .chatbtn');
    if (tb) { const td = tb.querySelector('.chatdot'); td.hidden = !CH.unread; td.textContent = dot.textContent; tb.setAttribute('aria-expanded', CH.open ? 'true' : 'false'); if (tb.offsetParent) d.style.setProperty('--chattop', Math.round((tb.closest('.topbar') || tb).getBoundingClientRect().bottom + 6) + 'px'); }
    q('.chatfab').setAttribute('aria-label', CH.unread ? `Party chat, ${CH.unread} new` : 'Party chat');
    if (CH.mode !== mode || !q('.chatquick').firstChild) { CH.mode = mode; q('.chatquick').innerHTML = QUICK[mode].map(t => `<button type="button">${esc(t)}</button>`).join(''); }
    // who can be muted: the other people in the party
    const ppl = others(), mk = ppl.map(p => p.id + (CH.muted.has(p.id) ? '!' : '') + p.name).join('|');
    if (CH.muteKey !== mk) { CH.muteKey = mk; const mu = q('.chatmute'); mu.hidden = !ppl.length; mu.innerHTML = ppl.length ? '<span>Mute:</span>' + ppl.map(p => `<button type="button" data-mute="${esc(p.id)}" aria-pressed="${CH.muted.has(p.id)}" class="${CH.muted.has(p.id) ? 'on' : ''}" title="${CH.muted.has(p.id) ? 'Muted. Click to hear them again' : 'Hide this player\'s messages'}">${CH.muted.has(p.id) ? '🔇' : '🔈'} ${esc(p.name)}</button>`).join('') : ''; }
    if (CH.dirty) {
      CH.dirty = false;
      const l = q('.chatlist'), stick = l.scrollHeight - l.scrollTop - l.clientHeight < 40;
      const shown = CH.log.filter(m => !CH.muted.has(m.id));
      l.innerHTML = shown.length ? shown.map(m => `<p class="chatline${m.id === S.id ? ' me' : ''}${m.q ? ' q' : ''}"><b style="color:${nameCol(m.id)}">${esc(m.from || 'Hero')}</b> <span>${esc(m.text)}</span></p>`).join('')
        : `<p class="chatempty">No messages yet. Tap a quick phrase or type below. ${ppl.length ? '' : 'Your friends will see it once they join.'}</p>`;
      if (stick || CH.open) l.scrollTop = l.scrollHeight;
    }
    // a closed chat shows the newest line for a few seconds
    const pk = q('.chatpeek');
    if (CH.peek && !CH.open) { const m = CH.peek; CH.peek = null; pk.innerHTML = `<b style="color:${nameCol(m.id)}">${esc(m.from || 'Hero')}</b> ${esc(m.text)}`; pk.hidden = false; clearTimeout(CH.peekT); CH.peekT = setTimeout(() => { pk.hidden = true; }, 6000); }
    else if (CH.open) { pk.hidden = true; clearTimeout(CH.peekT); }
  }
  U.chatState = () => CH; // for tests
  U.chatToggle = () => { if (!chatOn()) return; chatDock(); CH.setOpen(!CH.open); };
  U.chatBtnHTML = () => `<button class="btn small ghost narrow-only chatbtn" data-act="chat" aria-label="Party chat" aria-expanded="${CH.open ? 'true' : 'false'}">💬<span class="chatdot" ${CH.unread ? '' : 'hidden'}>${CH.unread > 9 ? '9+' : CH.unread || ''}</span></button>`;
  if (typeof window !== 'undefined') window.addEventListener('resize', () => { if (CH.el) chatSync(); });

  /* ---------- the link handed to the battle screen ---------- */
  function makeNet(cfg) {
    const queue = [], waiters = [], liveWaiters = [], ansWaiters = [];
    let applied = 0, upTo = -1, handlers = null, started = false, waitEl = null, pumping = false, lastSeq = -1;
    const net = {
      id: S.id, closed: false, replaying: false,
      mine: idx => idx === -1 ? !!cfg.bossOwner && cfg.bossOwner === S.id : !!(cfg.party[idx] && cfg.party[idx].owner === S.id),
      spectator: !!S.watching,
      send: c => { if (!S.watching) sendRaw({ t: 'cmd', c }); }, // spectators never send moves
      push(m) {
        if (m.seq <= lastSeq) return; // already have it (rejoin replay)
        lastSeq = m.seq;
        // #70: speed changes are for everyone and don't touch the game, so they apply at once
        if (m.c.t === 'speed') { const v = +m.c.v; if (v > 0 && v <= 1) { cfg.speed = v; if (handlers && handlers.speed) handlers.speed(v); } applied++; check(); return; }
        queue.push(m);
        if (m.c.t === 'ans' && ansWaiters.length) ansWaiters.filter(w => w.k === m.c.k).forEach(w => { ansWaiters.splice(ansWaiters.indexOf(w), 1); w.res(); });
        if (liveWaiters.length) liveWaiters.splice(0).forEach(r => r(false)); // #127: another replayed command is here
        if (waiters.length) waiters.shift()(queue.shift());
        else pump();
      },
      next() { return new Promise(res => { if (queue.length) { applied++; res(queue.shift()); } else waiters.push(m => { applied++; res(m); }); }); },
      catchUp(seq) { upTo = seq; check(); if (liveWaiters.length && net.live()) liveWaiters.splice(0).forEach(r => r(true)); },
      // #127: after a reconnect the log is replayed. 'live' = the replay has caught up and nothing is left to replay
      live() { if (net.replaying && upTo >= 0 && applied >= upTo && !queue.length) { net.replaying = false; U.toast('You\'re back in the raid.'); } return !net.replaying; },
      // true once live, false as soon as another replayed command is waiting (it may be the answer we're looking for)
      // #145 safety net: catch-up mode that never receives its 'caught up' marker would freeze the raid
      forceLive() { if (!net.replaying) return; net.replaying = false; if (liveWaiters.length) liveWaiters.splice(0).forEach(r => r(true)); },
      hasUpTo: () => upTo >= 0,
      // #149: resolves when an answer to question k arrives (e.g. the AI answered for this player after 1:30)
      waitAns(k) { return new Promise(res => { if (queue.some(m => m.c.t === 'ans' && m.c.k === k)) return res(); ansWaiters.push({ k, res }); }); },
      liveOrQueued() { return new Promise(res => { if (net.live()) return res(true); if (queue.length) return res(false); liveWaiters.push(res); }); },
      behind: () => queue.length > 2, // #123: a command or two waiting is normal; only hurry when really behind
      attach(h) { handlers = h; },
      ready() { started = true; pump(); },
      wait(text) {
        if (!text) { if (waitEl) waitEl.remove(); waitEl = null; return; }
        if (!waitEl) { waitEl = document.createElement('div'); waitEl.className = 'netwait'; document.body.appendChild(waitEl); }
        waitEl.innerHTML = text;
      },
      leave() { net.closed = true; S.net = null; if (S.watching) { S.watching = false; S.lobby = null; S.code = null; S.id = null; } else forget(); try { S.ws && S.ws.close(); } catch (e) { } chatSync(); },
    };
    function check() { if (net.replaying && upTo >= 0 && applied >= upTo) { net.replaying = false; U.toast('You\'re back in the raid.'); } }
    async function pump() {
      if (pumping || !started || !handlers) return;
      pumping = true;
      while (queue.length && !waiters.length) {
        const m = await net.next();
        if (m.c.t === 'ans') { check(); continue; } // stray answer (already handled)
        await handlers.apply(m.c, m.from === S.id);
        check();
      }
      pumping = false;
      check();
    }
    return net;
  }

  function startGame(cfg, replay) {
    // every computer builds the identical game from this config
    cfg.party.forEach(s => { s.deck = s.deck.map(id => ({ id, holo: false })); });
    cfg.settings = { autoDefend: true, pauseForInstants: true };
    if (S.net) S.net.closed = true;
    if (S.lobby) S.lobby.started = true; // so the host reopens the lobby after this run
    S.net = makeNet(cfg);
    // #145: only a start the server marks as a replay puts this computer into catch-up mode. (Before, any "welcome back"
    // did, even in the lobby, where no replay ever follows, and the next raid froze at this player's first choice.)
    const net = S.net;
    if (replay) { net.replaying = true; setTimeout(() => { if (S.net === net && net.replaying && !net.hasUpTo()) net.forceLive(); }, 10000); }
    S.rejoining = false;
    U.battle(cfg, S.net);
    chatSync();
  }

  /* ---------- screens ---------- */
  U.online = function (opts) {
    opts = opts || {};
    if (opts.join) S.joinCode = opts.join;
    if (opts.dungeon) S.wantMode = opts.dungeon;
    // back from a finished run: drop the old game; the host opens the lobby for the next one
    if (S.net && (S.net.closed || S.net.over || (U.currentGame && U.currentGame.g.over))) { S.net.closed = true; S.net = null; if (S.lobby && S.lobby.started && S.lobby.host === S.id) sendRaw({ t: 'reopen' }); }
    S.err = '';
    draw();
    // came back to an open lobby?
    if (!S.ws && S.code && S.id && !S.lobby) { S.autoJoin = true; connect({ t: 'join', code: S.code, id: S.id }).catch(e => { S.autoJoin = false; forget(); S.err = e.message; draw(); }); }
  };
  const isDungeon = L => L && L.mode === 'dungeon';
  // #PvP lobby modes
  const PVPM = { duel1: { name: '1v1', size: 2, what: '1v1 duel' }, duel2: { name: '2v2', size: 4, what: '2v2 duel' }, race: { name: '2v2 vs Boss', size: 4, what: 'boss race' },
    ffa: { name: 'Free-for-all', size: 4, what: 'free-for-all', ffa: true }, ffarace: { name: 'Free-for-all vs Boss', size: 4, what: 'free-for-all race', ffa: true } };
  const isPvp = L => !!(L && PVPM[L.mode]);
  const isDuel = L => !!(L && (L.mode === 'duel1' || L.mode === 'duel2' || L.mode === 'ffa'));
  const isFfa = L => !!(L && PVPM[L.mode] && PVPM[L.mode].ffa);
  const isTeams = L => isPvp(L) && !isFfa(L);
  const isBossVs = L => !!(L && L.mode === 'bossvs');
  const TEAMN = k => (RB.TEAM_NAMES && RB.TEAM_NAMES[k]) || ('Team ' + (k + 1));
  const myDungeonLevel = () => RB.dungeonLevel(save.dxp || 0);
  const myDungeonCheck = hid => RB.dungeonDeckCheck(hid, save.decks[hid], RB.landsFor(hid, save.lands[hid]), myDungeonLevel()); // #147
  function botDeck(hid, L) { return isDungeon(L) ? RB.dungeonDeck(hid, null, 0) : isPvp(L) ? RB.buildDeck(hid, null, 2) : RB.buildDeck(hid, null, L.players.length); }
  const MODE_NAMES = { raid: 'Raid', dungeon: 'Dungeon', duel1: '1v1 duel', duel2: '2v2 duel', race: '2v2 vs Boss', ffa: 'Free-for-all', ffarace: 'Free-for-all vs Boss', bossvs: 'Boss vs heroes' };
  // Find a game: parties listed as open, plus games in progress to watch
  function fetchRooms() {
    if (S.roomsBusy) return; S.roomsBusy = true;
    const done = () => { S.roomsBusy = false; if (!S.lobby && !S.net && !$('#online').classList.contains('hidden')) draw(); };
    fetch(HTTP_URL() + '/rooms', { cache: 'no-store' }).then(r => r.json()).then(j => { S.rooms = j.rooms || []; S.roomsErr = ''; S.roomsAt = Date.now(); done(); })
      .catch(() => { S.roomsErr = 'Waking the game server… press Refresh in a moment.'; done(); });
  }
  function findHTML() {
    if (S.rooms == null && !S.roomsBusy) setTimeout(fetchRooms, 0);
    const open = (S.rooms || []).filter(r => !r.started && r.n < r.max), live = (S.rooms || []).filter(r => r.started);
    const where = r => r.mode === 'duel1' || r.mode === 'duel2' || r.mode === 'ffa' ? 'the Arena' : r.mode === 'dungeon' ? ((RB.DUNGEONS || {})[r.raid] || {}).name || 'a dungeon' : (R[r.raid] || {}).name || 'a raid';
    const row = (r, act) => `<div class="roomrow"><div class="rheroes">${r.heroes.slice(0, 5).map(h => `<img alt="" src="${U.cardArt(H[h] ? h : 'aldric')}">`).join('')}</div><div class="rinfo"><b>${r.ranked ? '🏆 Ranked 1v1' : esc(MODE_NAMES[r.mode] || r.mode)}</b> · ${esc(where(r))}${r.diff && r.mode !== 'duel1' && r.mode !== 'duel2' && r.mode !== 'ffa' ? ` · ${esc(r.diff[0].toUpperCase() + r.diff.slice(1))}` : ''}<div class="sub">${esc(r.host)}'s party · ${r.n}/${r.max} heroes${r.watchers ? ` · 👁 ${r.watchers}` : ''}</div></div>${act}</div>`;
    const quick = ['raid', 'dungeon', 'duel1', 'ffa', 'bossvs'].map(m => `<button class="btn small" data-quick="${m}">${esc(MODE_NAMES[m])}</button>`).join('') + `<button class="btn small primary" data-quick="ranked" title="A rated 1v1 against another logged-in player">🏆 Ranked 1v1</button>`;
    return `<div class="netbox findbox"><h3 class="sec">Find a game <button class="btn small ghost" data-act="refresh" title="Refresh the list">↻ Refresh</button></h3>
      <p><b>Quick Match:</b> join an open party of that kind, or open one for others to find.</p><div class="filters quickrow">${quick}</div>
      ${S.roomsErr ? `<p class="sub">${esc(S.roomsErr)}</p>` : S.rooms == null ? '<p class="sub">Looking for open parties…</p>' : ''}
      ${S.rooms ? `<h4>Open parties</h4>${open.length ? open.map(r => row(r, `<button class="btn small primary" data-joinroom="${r.code}">Join</button><button class="btn small ghost" data-watch="${r.code}">Watch</button>`)).join('') : '<p class="sub">No open parties right now. Try Quick Match, or host one and tick <b>List this party</b>.</p>'}
        ${live.length ? `<h4>Games in progress</h4>${live.map(r => row(r, `<button class="btn small" data-watch="${r.code}">Watch</button>`)).join('')}` : ''}` : ''}
      <h4>Watch with a code</h4><div><input id="watchcode" class="codein" maxlength="5" placeholder="ABCDE"><button class="btn" data-act="watch">Watch</button></div>
      <p class="sub">Watchers see the whole table but no one's hand, and can chat.</p></div>`;
  }
  function heroesOpen() { return Object.values(H).filter(h => U.heroOpen(h.id)); }
  function draw() {
    chatSync();
    if (S.net) return;
    const L = S.lobby;
    let body;
    if (!L) {
      body = `<p class="lede">Play together with friends on their own computers or phones. One of you creates a party and shares the code; everyone else types it in. Each player controls their own hero. Raids take up to 4 heroes, dungeons up to 3. You can also fight each other: a <b>1v1</b> or <b>2v2</b> duel in the Arena, <b>2v2 vs Boss</b>, a race to bring down a raid boss first, or a <b>free-for-all</b> for 3 or 4 heroes (with or without a boss). In <b>Boss vs heroes</b>, one of you plays the raid boss against everyone else. The host can fill empty seats with AI heroes.</p>${S.wantMode ? `<p class="newvault">You'll host a <b>dungeon run</b>: ${esc(RB.DUNGEONS[S.wantMode.id].name)} on ${esc(RB.DUNGEON_MODES[S.wantMode.diff].name)}. You can change it in the lobby.</p>` : ''}
        <div class="netform"><label>Your name <input id="netname" maxlength="24" value="${esc(S.name)}"></label></div>
        <div class="netcols"><div class="netbox"><h3 class="sec">Host a game</h3><p>Get a code to share with your friends. You choose a raid or a dungeon in the lobby.</p><button class="btn primary" data-act="create">Create a party</button></div>
        <div class="netbox"><h3 class="sec">Join a game</h3><p>Type the code your friend shared.</p><input id="netcode" class="codein" maxlength="5" placeholder="ABCDE" value="${esc(S.joinCode || '')}"><button class="btn primary" data-act="join">Join</button></div></div>
        ${findHTML()}`;
    } else if (S.watching) {
      const rows = L.players.map(p => { const h = H[p.hero] || H.aldric; return `<div class="netp ${p.bot ? 'bot' : ''} ${p.boss ? 'isboss' : ''}"><img alt="" src="${U.cardArt(h.id)}"><div><b>${esc(p.name)}${p.bot ? ' <span class="chip">AI</span>' : ''}${p.boss ? ' <span class="chip bosschip">👑 Raid boss</span>' : ''}</b><div class="sub">${esc(h.name)}</div></div></div>`; }).join('');
      body = `<div class="codebar"><div><div class="sub">Watching</div><div class="bigcode">${L.code}</div></div><span class="sp"></span><button class="btn ghost small" data-act="leave">Stop watching</button></div>
        <p class="lede">You're watching <b>${esc(MODE_NAMES[L.mode] || 'a game')}</b>${R[L.raid] && !isDuel(L) ? ` · ${esc((RB.DUNGEONS || {})[L.raid] ? RB.DUNGEONS[L.raid].name : R[L.raid].name)}` : ''}. ${L.started ? 'The game is under way…' : 'The game hasn\'t started yet. It will appear here as soon as the host starts it.'} You see what everyone sees, but not anyone's hand.</p>
        <div class="netplayers">${rows}</div>`;
    } else {
      const me = L.players.find(p => p.id === S.id) || {}, host = L.host === S.id;
      const link = location.protocol.startsWith('http') ? `${location.origin}${location.pathname}?join=${L.code}` : '';
      const rows = L.players.map(p => { const h = H[p.hero] || H.aldric;
        const botPick = p.bot && host ? `<select class="botpick" data-bot="${p.id}" aria-label="AI hero">${heroesOpen().map(x => `<option value="${x.id}" ${x.id === p.hero ? 'selected' : ''}>${esc(x.name)} · ${RB.CLASSES[x.cls].name}</option>`).join('')}</select>` : '';
        const half = (PVPM[L.mode] || {}).size / 2, other = 1 - (p.team || 0), room = L.players.filter(x => (x.team || 0) === other).length < half;
        const teamUI = isBossVs(L) ? (p.boss ? ' <span class="chip bosschip">👑 Raid boss</span>' : (p.id === S.id || (host && !p.bot)) ? ` <button class="btn small ghost" data-role="${p.id}" title="${p.id === S.id ? 'Play the raid boss yourself' : 'Let this player be the raid boss'}">👑 ${p.id === S.id ? 'Play the boss' : 'Make boss'}</button>` : '') : isTeams(L) ? ` <span class="teamtag t${p.team || 0}">${esc(TEAMN(p.team || 0))}</span>${(p.id === S.id || (host && p.bot)) && room ? ` <button class="btn small ghost" data-team="${other}" data-who="${p.id}" title="Move ${p.id === S.id ? 'yourself' : 'this AI hero'} to the ${esc(TEAMN(other))} team">→ ${esc(TEAMN(other))}</button>` : ''}` : '';
        return `<div class="netp ${p.id === S.id ? 'me' : ''} ${p.bot ? 'bot' : ''} ${isTeams(L) ? 'team t' + (p.team || 0) : ''} ${p.boss ? 'isboss' : ''}"><img alt="" src="${p.boss && R[L.raid] ? U.art(R[L.raid].art, 'raid:' + L.raid) : U.cardArt(h.id)}"><div><b>${esc(p.name)}${p.title ? ` <i class="ptitle">${esc(p.title)}</i>` : ''}${p.bot ? ' <span class="chip">AI</span>' : ''}${p.id === L.host ? ' <span class="chip">Host</span>' : ''}${p.id === S.id ? ' <span class="chip ok">You</span>' : ''}${teamUI}</b><div class="sub">${p.boss ? `Plays ${esc((R[L.raid] || {}).boss || 'the raid boss')}` : `${esc(h.name)} · ${RB.CLASSES[h.cls].name} · ${p.bot ? 'Starter deck · played by the AI' : p.deckMode === 'auto' ? 'Auto deck' : p.deckMode === 'custom' ? 'Own deck' : 'Starter deck'}`}</div>${botPick}<div class="sub">${p.ready ? '<span style="color:var(--verd-hi)">Ready</span>' : 'Choosing…'}${p.online || p.bot ? '' : ' · offline'}</div></div>${host && p.id !== S.id ? `<button class="btn small ghost" data-kick="${p.id}">Remove</button>` : ''}</div>`; }).join('')
        + (host && !L.ranked && L.players.length < (L.max || 4) ? (isTeams(L) ? [0, 1].filter(k => L.players.filter(x => (x.team || 0) === k).length < L.max / 2).map(k => `<button class="addseat small" data-act="addbot" data-bteam="${k}">+ Add an AI hero to the ${esc(TEAMN(k))} team</button>`).join('') : `<button class="addseat small" data-act="addbot">+ Add an AI hero to an empty seat</button>`) : '');
      const pick = heroesOpen().map(h => `<button class="${h.id === S.mySeat.hero ? 'on' : ''}" data-hero="${h.id}" title="${esc(h.name)}"><img alt="" src="${U.cardArt(h.id)}"><span>${esc(h.name.replace(/^Ser /, '').split(' ')[0])} · ${RB.CLASSES[h.cls].name}</span></button>`).join('');
      const D = isDungeon(L), P = isPvp(L), DU = isDuel(L), FF = isFfa(L), BV = isBossVs(L), dis = host ? '' : 'disabled';
      const meBoss = BV && me.boss, nHeroes = BV ? Math.max(1, L.players.length - 1) : L.players.length;
      const raids = DU ? '' : (D ? Object.values(RB.DUNGEONS) : Object.values(R)).map(r => `<button class="btn small ${L.raid === r.id ? '' : 'ghost'}" data-raid="${r.id}" ${dis}>${esc(D ? r.name : r.short)}</button>`).join('');
      const diffs = DU ? '' : D ? Object.entries(RB.DUNGEON_MODES).map(([k, mm]) => `<button class="btn small ${L.diff === k ? '' : 'ghost'}" data-diff="${k}" ${dis} title="${esc(mm.text)}">${mm.name}</button>`).join('')
        : `<button class="btn small ${L.diff === 'normal' ? '' : 'ghost'}" data-diff="normal" ${dis}>Normal</button><button class="btn small ${L.diff === 'heroic' ? '' : 'ghost'}" data-diff="heroic" ${dis}>Heroic</button><button class="btn small ${L.diff === 'mythic' ? '' : 'ghost'}" data-diff="mythic" ${host && U.mythicOpen(L.raid) ? '' : 'disabled'} title="${U.mythicOpen(L.raid) || !host ? 'The hardest way to raid' : 'Beat this raid on Heroic to unlock Mythic'}">Mythic</button>`;
      const dd = D && RB.DUNGEONS[L.raid], dm = D && (RB.DUNGEON_MODES[L.diff] || RB.DUNGEON_MODES.novice);
      const scale = L.mode === 'ffa' ? `<div class="bossscale"><b>Free-for-all in the Arena:</b> every hero for themselves, 3 or 4 heroes. The last one standing wins. Healing is halved, and from round ${RB.PVP_FATIGUE || 12} every hero tires at the start of each round (fatigue never finishes off the healthiest hero). The first seat moves along each round, so nobody always goes first.</div>`
        : L.mode === 'ffarace' ? `<div class="bossscale"><b>Free-for-all vs ${esc((R[L.raid] || {}).short || 'the boss')}:</b> 3 or 4 heroes, each on their own. Help each other wear the boss down, then turn on each other when it suits you. Land the killing blow on the boss to win. Knocking out your rivals isn't enough: the last one standing still has to beat the boss, and if the boss beats everyone, whoever dealt it the most damage wins. The boss fights each of you as if you were alone.</div>`
        : BV ? `<div class="bossscale"><b>Boss vs heroes:</b> ${L.players.some(p => p.boss) ? `<b>${esc((L.players.find(p => p.boss) || {}).name || '')}</b> plays ${esc((R[L.raid] || {}).boss || 'the raid boss')}` : 'one player plays the raid boss'}: keeps a hand of boss cards, picks which to play and who its minions and strike hit. Everyone else plays a hero. The boss has 15% more health.</div>${U.bossScale(L.raid, nHeroes, L.diff)}`
        : DU ? `<div class="bossscale"><b>The Arena:</b> ${L.mode === 'duel1' ? 'one hero against one' : 'two heroes against two'}. Defeat every enemy hero to win. Healing is halved, and from round ${RB.PVP_FATIGUE || 12} every hero tires. A coin flip decides who goes first; the team that goes second draws an extra card and gets +1 resource on its first turn.</div>`
        : L.mode === 'race' ? `<div class="bossscale"><b>Boss race:</b> two teams of two race to defeat ${esc((R[L.raid] || {}).short || 'the boss')}. The team that lands the killing blow wins. Wiping out the rival team isn't enough: you still have to beat the boss, and if the boss beats everyone, the team that dealt it the most damage wins. The boss attacks both teams; you can attack the rivals too.</div>`
        : D && dd ? `<div class="bossscale"><b>${esc(dd.short)} for ${L.players.length} hero${L.players.length > 1 ? 'es' : ''}:</b> ${dd.hp + dd.hpPer * (L.players.length - 1)} health · starts at level ${dm.level} · ${dm.first ? 'goes first' : 'you go first'}</div>` : U.bossScale(L.raid, L.players.length, L.diff);
      const modeSeg = `<div class="filters"><span class="seg"><button class="${L.mode === 'raid' || !L.mode ? 'on' : ''}" data-mode="raid" ${dis}>Raid</button><button class="${D ? 'on' : ''}" data-mode="dungeon" ${dis || (L.players.length > 3 ? 'disabled title="Dungeons take up to 3 heroes"' : '')}>Dungeon</button></span>
        <span class="seg pvpseg" title="Player vs player"><button class="${L.mode === 'duel1' ? 'on' : ''}" data-mode="duel1" ${dis || (L.players.length > 2 ? 'disabled title="A 1v1 duel takes 2 heroes"' : '')}>⚔ 1v1</button><button class="${L.mode === 'duel2' ? 'on' : ''}" data-mode="duel2" ${dis}>⚔ 2v2</button><button class="${L.mode === 'race' ? 'on' : ''}" data-mode="race" ${dis}>⚔ 2v2 vs Boss</button></span>
        <span class="seg pvpseg" title="Every hero for themselves"><button class="${L.mode === 'ffa' ? 'on' : ''}" data-mode="ffa" ${dis || (L.players.length > 4 ? 'disabled title="A free-for-all takes up to 4 heroes"' : '')}>✦ Free-for-all</button><button class="${L.mode === 'ffarace' ? 'on' : ''}" data-mode="ffarace" ${dis || (L.players.length > 4 ? 'disabled title="A free-for-all takes up to 4 heroes"' : '')}>✦ Free-for-all vs Boss</button></span>
        <span class="seg pvpseg" title="One player is the raid boss"><button class="${BV ? 'on' : ''}" data-mode="bossvs" ${dis}>👑 Boss vs heroes</button></span></div>`;
      const teamsOk = !isTeams(L) || [0, 1].every(k => L.players.filter(x => (x.team || 0) === k).length === L.max / 2);
      const ffaOk = !FF || L.players.length >= 3, bvOk = !BV || (L.players.some(p => p.boss && !p.bot) && L.players.length >= 2);
      const allReady = L.players.every(p => p.ready || p.boss) && teamsOk && ffaOk && bvOk;
      const what = L.ranked ? 'ranked duel' : P ? PVPM[L.mode].what : BV ? 'boss fight' : D ? 'dungeon run' : 'raid';
      body = `<div class="codebar"><div><div class="sub">Party code</div><div class="bigcode">${L.code}</div></div><button class="btn" data-act="copy">Copy code</button>${link ? `<button class="btn ghost" data-act="copylink">Copy invite link</button>` : ''}<span class="sp"></span><button class="btn ghost small" data-act="leave">Leave lobby</button></div>
        <p class="lede">Send the code to your friends. When everyone has picked a hero, the host starts the ${what}.</p>
        ${L.started ? `<p class="newvault">The last run has finished. ${host ? 'Opening the lobby for the next one…' : 'Waiting for the host to open the lobby again.'}</p>` : ''}
        <div class="netcols"><div><h3 class="sec">${isTeams(L) ? 'Teams' : FF ? 'Heroes' : 'Party'} (${L.players.length}/${L.max || 4})</h3><div class="netplayers">${rows}</div>
          ${host ? `<label class="pubtoggle"><input type="checkbox" data-pub ${L.public ? 'checked' : ''}> List this party in <b>Find a game</b>, so anyone can join or watch</label>` : L.public ? '<p class="sub">This party is listed in Find a game.</p>' : ''}${(L.watchers || []).length ? `<p class="sub">👁 Watching: ${L.watchers.map(esc).join(', ')}</p>` : ''}
          ${L.ranked ? `<h3 class="sec">🏆 Ranked 1v1</h3><div class="bossscale"><b>Ranked:</b> a duel in the Arena between two logged-in players. Winning raises your rating, losing lowers it; your rank (Bronze to Diamond) earns rewards at the end of each month. ${L.players.length < 2 ? 'Waiting for an opponent… (this party is listed, so anyone playing ranked can find it)' : ''}</div>` : `<h3 class="sec">What to play</h3>${modeSeg}<div class="filters">${raids}</div><div class="filters">${diffs}</div>${scale}`}
          ${host ? `<button class="btn primary" data-act="start" ${allReady && !L.started ? '' : 'disabled'}>${allReady ? `Start the ${what}` : !ffaOk ? 'A free-for-all needs 3 or 4 heroes (add AI heroes to fill)' : !bvOk ? 'The boss needs a hero to fight (add an AI hero)' : !teamsOk ? `Each team needs ${L.max / 2} hero${L.max > 2 ? 'es' : ''} (add AI heroes to fill)` : 'Waiting for everyone to be ready…'}</button>` : `<p class="sub">Waiting for the host to start the ${what}.</p>`}</div>
        ${meBoss ? `<div><h3 class="sec">You are the raid boss</h3>${R[L.raid] ? `<div class="bossme"><img alt="" src="${U.art(R[L.raid].art, 'raid:' + L.raid)}"><div><b>${esc(R[L.raid].boss)}</b><p>${esc(R[L.raid].intro || '')}</p></div></div>` : ''}
          <p class="sub">On the boss's turn you keep a hand of boss cards and choose which ones to play, then choose who your minions and your strike hit (Taunt still forces the target). The heroes see your cards only when you play them. You can look at every boss card in <b>Collection → Bosses</b>.</p>
          <p class="sub">Want to play a hero instead? Another player can press <b>Play the boss</b>.</p></div></div>` : `
        <div><h3 class="sec">Your hero</h3><div class="heropick">${pick}</div>
          ${D ? `<div class="opts" style="margin-top:.6rem"><span class="seg"><button class="${S.mySeat.deckMode === 'custom' ? '' : 'on'}" data-deck="starter">Dungeon deck</button><button class="${S.mySeat.deckMode === 'custom' ? 'on' : ''}" data-deck="custom">My deck</button></span></div>${(() => { const c = myDungeonCheck(S.mySeat.hero); return S.mySeat.deckMode === 'custom' ? (c.ok ? `<p class="dnote ok">My deck: brings <b>${c.extra}</b> of your own cards (your dungeon level ${myDungeonLevel()} allows ${c.allow}).</p>` : `<p class="dnote warn">${esc(c.why)}</p>`) : `<p class="dnote">Dungeon deck: the starter deck plus your best <b>${RB.dungeonSwaps(myDungeonLevel())}</b> cards (your dungeon level is ${myDungeonLevel()}).</p>`; })()}` : `<div class="opts" style="margin-top:.6rem"><span class="seg"><button class="${S.mySeat.deckMode === 'starter' ? 'on' : ''}" data-deck="starter">Starter deck</button><button class="${S.mySeat.deckMode === 'auto' ? 'on' : ''}" data-deck="auto">Auto deck</button><button class="${S.mySeat.deckMode === 'custom' ? 'on' : ''}" data-deck="custom">My deck</button></span></div>`}
          <p class="sub">${S.computing ? 'Building your deck…' : me.ready ? 'Your deck is locked in. Change it any time before the start.' : ''}</p></div>`}</div>`;
    }
    const el = U.show('online', `<div class="page"><div class="pagehead"><h2>Play online</h2><span class="sp"></span></div>
      ${body}<p class="netstatus">${esc(S.status)}</p>${S.err ? `<p class="neterr">${esc(S.err)}</p>` : ''}
      <p class="sub" style="margin-top:2rem">Good to know: the online server runs on a free plan, so the first connection of the day can take up to a minute. If a friend drops out mid-raid, the AI plays their hero until they come back with the same code.</p></div>`, true);
    el.onclick = onClick;
    el.onchange = e => { const sel = e.target.closest('.botpick'); if (!sel) return; const hid = sel.value; sendRaw({ t: 'botset', id: sel.dataset.bot, hero: hid, name: 'AI ' + H[hid].name.replace(/^Ser /, '').split(' ')[0], deck: botDeck(hid, S.lobby) }); };
  }
  async function sendSeat() {
    const L = S.lobby; if (!L) return;
    const hid = S.mySeat.hero, n = Math.max(1, L.players.length - (isBossVs(L) ? 1 : 0));
    let deck;
    const myD = isDungeon(L) && S.mySeat.deckMode === 'custom' && myDungeonCheck(hid).ok; // #147: my deck, within the dungeon level
    if (myD) deck = save.decks[hid].slice();
    else if (isDungeon(L)) deck = RB.dungeonDeck(hid, save.owned, RB.dungeonSwaps(myDungeonLevel()));
    else if (S.mySeat.deckMode === 'auto') { S.computing = true; draw(); deck = await U.autoDeckFor(hid, isDuel(L) ? 'crypt' : L.raid, isPvp(L) ? 2 : n); S.computing = false; }
    else if (S.mySeat.deckMode === 'custom' && save.decks[hid] && save.decks[hid].length === RB.DECK_SIZE) deck = save.decks[hid].slice();
    else deck = RB.buildDeck(hid, save.owned, isPvp(L) ? 2 : n);
    sendRaw({ t: 'seat', title: save.title || '', hero: hid, deckMode: S.mySeat.deckMode, deck, lands: myD ? RB.landsFor(hid, save.lands[hid]) : isDungeon(L) ? RB.defaultLands(hid) : S.mySeat.deckMode === 'auto' ? RB.autoSide(hid, isDuel(L) ? 'crypt' : L.raid, save.owned) : S.mySeat.deckMode === 'custom' ? RB.landsFor(hid, save.lands[hid]) : RB.defaultLands(hid), pet: (save.sel.pet && U.ownsCos(save.sel.pet)) ? save.sel.pet : null, acct: (RB.ACCOUNT && RB.ACCOUNT.user && RB.ACCOUNT.user()) || null, name: S.name });
  }
  // for the Social screen: the party I'm in (so friends can see it and be invited), and ways in from outside
  RB.onlineParty = () => S.lobby && S.code && !S.watching ? { code: S.code, mode: S.lobby.ranked ? 'ranked' : S.lobby.mode, open: !S.lobby.started && S.lobby.players.length < (S.lobby.max || 4), started: !!S.lobby.started } : null;
  U.onlineJoin = async code => { U.online(); if (S.lobby && S.code === code) return; S.err = ''; S.lobby = null; S.watching = false; forget(); try { await connect({ t: 'join', code, name: S.name, hero: S.mySeat.hero }); setTimeout(sendSeat, 600); } catch (x) { S.err = x.message; draw(); } };
  U.onlineWatch = code => { U.online(); return startWatch(code); };
  U.onlineQuick = async mode => { U.online(); const acct = RB.ACCOUNT && RB.ACCOUNT.user && RB.ACCOUNT.user(); if (mode === 'ranked' && !acct) return U.toast('Log in first (Settings → Account) to play ranked.'); S.err = ''; S.lobby = null; forget(); try { await connect({ t: 'quick', mode, name: S.name, hero: S.mySeat.hero, acct }); setTimeout(sendSeat, 600); } catch (x) { S.err = x.message; draw(); } };
  async function startWatch(code) {
    S.err = ''; forget(); S.watching = true;
    try { await connect({ t: 'watch', code, name: S.name }); } catch (x) { S.watching = false; S.err = x.message; draw(); }
  }
  async function onClick(e) {
    const t = e.target, a = t.closest('[data-act]');
    const nameIn = $('#netname'); if (nameIn) { S.name = nameIn.value.trim() || 'Adventurer'; save.netName = S.name; U.persist(); }
    const hb = t.closest('[data-hero]'); if (hb) { S.mySeat.hero = hb.dataset.hero; draw(); return sendSeat(); }
    const db = t.closest('[data-deck]'); if (db) { S.mySeat.deckMode = db.dataset.deck; draw(); return sendSeat(); }
    const mb = t.closest('[data-mode]'); if (mb && S.lobby && S.lobby.host === S.id) { const want = mb.dataset.mode, L0 = S.lobby; if (want === L0.mode) return;
      if (want === 'dungeon') return sendRaw({ t: 'settings', mode: 'dungeon', raid: (U.dungeonState && U.dungeonState.id) || 'thornwood', diff: (U.dungeonState && U.dungeonState.mode) || 'novice' });
      const raidId = R[L0.raid] ? L0.raid : 'crypt', diff = L0.diff === 'heroic' || L0.diff === 'mythic' ? L0.diff : 'normal';
      return sendRaw({ t: 'settings', mode: want, raid: raidId, diff: (want === 'race' || want === 'ffarace' || want === 'bossvs') && diff === 'mythic' && !U.mythicOpen(raidId) ? 'normal' : diff }); }
    const tb = t.closest('[data-team]'); if (tb && S.lobby) return sendRaw({ t: 'team', team: +tb.dataset.team, id: tb.dataset.who });
    const rl = t.closest('[data-role]'); if (rl && S.lobby) { sendRaw({ t: 'role', id: rl.dataset.role }); setTimeout(sendSeat, 300); return; }
    const rb = t.closest('[data-raid]'); if (rb) { const L0 = S.lobby || {}; sendRaw(Object.assign({ t: 'settings', raid: rb.dataset.raid }, !isDungeon(L0) && L0.diff === 'mythic' && !U.mythicOpen(rb.dataset.raid) ? { diff: 'heroic' } : {})); setTimeout(sendSeat, 300); return; }
    const df = t.closest('[data-diff]'); if (df) return sendRaw({ t: 'settings', diff: df.dataset.diff });
    const kb = t.closest('[data-kick]'); if (kb) return sendRaw({ t: 'kick', id: kb.dataset.kick });
    const pub = t.closest('[data-pub]'); if (pub && S.lobby && S.lobby.host === S.id) return sendRaw({ t: 'settings', public: !!pub.checked });
    const qb = t.closest('[data-quick]'); if (qb) { const acct = RB.ACCOUNT && RB.ACCOUNT.user && RB.ACCOUNT.user(); if (qb.dataset.quick === 'ranked' && !acct) return U.toast('Log in first (Settings → Account) to play ranked.'); S.err = ''; forget(); try { await connect({ t: 'quick', mode: qb.dataset.quick, name: S.name, hero: S.mySeat.hero, acct }); setTimeout(sendSeat, 600); } catch (x) { S.err = x.message; draw(); } return; }
    const jr = t.closest('[data-joinroom]'); if (jr) { S.err = ''; forget(); try { await connect({ t: 'join', code: jr.dataset.joinroom, name: S.name, hero: S.mySeat.hero }); setTimeout(sendSeat, 600); } catch (x) { S.err = x.message; draw(); } return; }
    const wb = t.closest('[data-watch]'); if (wb) return startWatch(wb.dataset.watch);
    if (!a) return;
    switch (a.dataset.act) {
      case 'refresh': S.rooms = S.rooms || []; return fetchRooms();
      case 'watch': { const code = (($('#watchcode') || {}).value || '').toUpperCase().trim(); if (code.length !== 5) return U.toast('Game codes have 5 letters.'); return startWatch(code); }
      case 'back': return U.title();
      case 'create': S.err = ''; forget(); try { await connect({ t: 'create', name: S.name, hero: S.mySeat.hero }); setTimeout(sendSeat, 600); } catch (x) { S.err = x.message; draw(); } return;
      case 'join': {
        const code = ($('#netcode').value || '').toUpperCase().trim(); if (code.length !== 5) return U.toast('Raid codes have 5 letters.');
        S.err = ''; forget(); S.joinCode = code;
        try { await connect({ t: 'join', code, name: S.name, hero: S.mySeat.hero }); setTimeout(sendSeat, 600); } catch (x) { S.err = x.message; draw(); } return;
      }
      case 'copy': try { await navigator.clipboard.writeText(S.lobby.code); U.toast('Code copied — paste it to your friends.'); } catch (x) { U.toast('Your code is ' + S.lobby.code); } return;
      case 'copylink': try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}?join=${S.lobby.code}`); U.toast('Invite link copied.'); } catch (x) { U.toast('Could not copy the link.'); } return;
      case 'leave': S.lobby = null; S.watching = false; forget(); try { S.ws && S.ws.close(); } catch (x) { } S.ws = null; return draw();
      case 'start': return sendRaw({ t: 'start', speed: save.settings.speed || 1 });
      case 'addbot': {
        const L = S.lobby, used = L.players.map(p => p.hero);
        const hid = (heroesOpen().find(h => !used.includes(h.id)) || H.aldric).id;
        return sendRaw({ t: 'addbot', hero: hid, name: 'AI ' + H[hid].name.replace(/^Ser /, '').split(' ')[0], deck: isDungeon(L) ? RB.dungeonDeck(hid, null, 0) : isPvp(L) ? RB.buildDeck(hid, null, 2) : RB.buildDeck(hid, null, L.players.length + (isBossVs(L) ? 0 : 1)), team: a.dataset.bteam != null ? +a.dataset.bteam : undefined });
      }
    }
  }
  // invite links: ...?join=ABCDE opens the online screen with the code filled in
  if (typeof location !== 'undefined') { const m = /[?&]join=([A-Za-z0-9]{5})/.exec(location.search); if (m) setTimeout(() => U.online({ join: m[1].toUpperCase() }), 400); }
})(globalThis.RB);
