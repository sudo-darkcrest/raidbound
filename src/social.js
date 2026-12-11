/* RAIDBOUND — friends, invites, ranked 1v1, card trading and weekly raid leaderboards.
   Everything here talks to the accounts server on the DL380 (accounts/accounts.js) through RB.ACCOUNT.api.
   The game itself still runs in each browser, so results and collections are taken on trust (a game among friends). */
(function (RB) {
  const U = RB.UI, A = RB.ACCOUNT, esc = U.esc, save = U.save, C = RB.CARDS, H = RB.HEROES, $ = U.$;
  if (!A) return;
  const user = () => A.user && A.user();
  const S = { tab: 'friends', friends: null, me: null, top: null, trades: null, err: '', busy: false,
    board: { raid: 'crypt', diff: 'normal', week: 'cur' }, boards: null, deal: null, seenInv: new Set(), badge: 0 };
  const RAR = { c: 'Common', u: 'Uncommon', r: 'Rare', e: 'Epic', l: 'Legendary' };
  const MODE = { raid: 'raid', dungeon: 'dungeon run', duel1: '1v1 duel', duel2: '2v2 duel', race: 'boss race', ffa: 'free-for-all', ffarace: 'free-for-all race', bossvs: 'Boss vs heroes fight' };
  const cardName = id => (C[id] && C[id].name) || id;
  const cardsText = o => Object.entries(o || {}).map(([id, k]) => `${k}× ${esc(cardName(id))}`).join(', ') || 'nothing';
  const onSocial = () => { const el = document.querySelector('#social'); return el && !el.classList.contains('hidden'); };

  /* ---------- presence: every minute, plus invites and deliveries ---------- */
  async function beat() {
    if (!user()) return;
    const party = RB.onlineParty ? RB.onlineParty() : null;
    let r; try { r = await A.api('POST', '/api/presence', { party }); } catch (e) { return; }
    for (const inv of r.invites || []) { const k = inv.from + inv.code + inv.at; if (!S.seenInv.has(k)) { S.seenInv.add(k); invitePop(inv); } }
    const badge = (r.incoming || 0) + (r.trades || 0);
    if (badge !== S.badge) { S.badge = badge; U.socialBadge = badge; const d = document.querySelector('.topnav [data-nav=social] .navdot'); if (d) d.textContent = badge || ''; }
    if (r.deliveries) await takeDeliveries();
  }
  setInterval(beat, 60000); setTimeout(beat, 5000);
  U.socialPing = () => setTimeout(beat, 300); // after joining or leaving a party, tell friends right away

  function invitePop(inv) {
    const d = document.createElement('div'); d.className = 'invitepop'; d.setAttribute('role', 'alert');
    d.innerHTML = `<b>${esc(inv.from)}</b> invited you to a ${esc(MODE[inv.mode] || 'game')}.<div class="row"><button class="btn small primary" data-i="join">Join</button><button class="btn small ghost" data-i="no">Not now</button></div>`;
    document.body.appendChild(d); if (U.sfx && U.sfx.chat) U.sfx.chat();
    d.onclick = async e => {
      const b = e.target.closest('[data-i]'); if (!b) return; d.remove();
      try { await A.api('POST', '/api/invite/dismiss', { from: inv.from, code: inv.code }); } catch (x) { }
      if (b.dataset.i === 'join') { if (U.currentGame && U.currentGame.g && !U.currentGame.g.over && document.querySelector('#battle:not(.hidden)')) return U.toast('Finish or leave your current fight first.'); U.onlineJoin(inv.code); }
    };
    setTimeout(() => d.remove(), 120000);
  }
  // cards from trades (and cards coming back from a cancelled trade)
  async function takeDeliveries() {
    let r; try { r = await A.api('GET', '/api/trades'); } catch (e) { return; }
    save.gotDeliv = save.gotDeliv || [];
    const ids = [];
    for (const d of r.deliveries || []) {
      ids.push(d.id);
      if (save.gotDeliv.includes(d.id)) continue; // already added (the server hadn't heard back)
      for (const [id, k] of Object.entries(d.add || {})) if (C[id]) save.owned[id] = (save.owned[id] || 0) + k;
      save.gotDeliv.push(d.id); save.gotDeliv = save.gotDeliv.slice(-200);
      U.toast(`${d.why}: ${Object.entries(d.add || {}).map(([id, k]) => `${k}× ${cardName(id)}`).join(', ')}`);
    }
    if (ids.length) { U.persist(); try { await A.api('POST', '/api/trade/ack', { ids }); } catch (e) { } }
    if (onSocial() && S.tab === 'trades') load('trades');
  }

  /* ---------- results from fights ---------- */
  // ranked 1v1: both players report; the loser's report (or both agreeing) makes it count
  U.onRankedEnd = async (E, el) => {
    const cfg = E.g.cfg, box = el && el.querySelector('.rankres');
    const me = user(); if (!me || !cfg.ranked) return;
    const players = cfg.party.map(s => ({ user: s.acct, team: s.team })).filter(p => p.user);
    const match = `${cfg.seed}-${players.map(p => p.user.toLowerCase()).sort().join('-')}`.slice(0, 40);
    const show = t => { if (box) box.innerHTML = t; };
    show('Recording the ranked result…');
    for (let i = 0; i < 3; i++) {
      try {
        const r = await A.api('POST', '/api/ranked/report', { match, players, winTeam: E.g.winTeam });
        if (r.rating > (save.rankPeak || 0)) { save.rankPeak = r.rating; U.persist(); }
        show(r.applied ? `<b>Rating ${r.rating}</b> (${r.delta >= 0 ? '+' : ''}${r.delta}) · ${esc(r.rank)} · ${r.w} wins, ${r.l} losses` : `Result sent. It counts as soon as your opponent's game confirms it (or in 10 minutes). Your rating: <b>${r.rating}</b> · ${esc(r.rank)}`);
        return;
      } catch (e) { if (e.offline) { await new Promise(res => setTimeout(res, 3000)); continue; } show(esc(e.message)); return; }
    }
    show('The account server can\'t be reached, so this match wasn\'t rated.');
  };
  // weekly leaderboards: your best (fewest rounds) and your most damage to the boss, per raid and difficulty
  U.onRaidWin = async (E, el) => {
    const me = user(); if (!me) return;
    const g = E.g, cfg = g.cfg; if (cfg.pvp || cfg.bossPlayer) return;
    const mine = g.players.filter(p => cfg.online ? (cfg.party[p.idx] && cfg.party[p.idx].acct === me) || (U.netMine && U.netMine(p.idx)) : !p.auto || g.players.every(q => q.auto));
    const dmg = mine.reduce((t, p) => t + (p.stats.bossDmg || 0), 0);
    const diff = cfg.dungeon ? (cfg.dungeonMode || cfg.difficulty || 'normal') : (cfg.difficulty || 'normal');
    try {
      const r = await A.api('POST', '/api/board/submit', { raid: g.raid.id, diff, rounds: g.round, dmg, size: g.players.length, heroes: g.players.map(p => p.heroId), party: (cfg.party || []).map((s, i) => s.name || (H[g.players[i].heroId] || {}).name || '') });
      const box = el && el.querySelector('.boardres');
      if (box && (r.fastPlace || r.dmgPlace)) box.innerHTML = `This week's leaderboard: <b>#${r.fastPlace}</b> fastest, <b>#${r.dmgPlace}</b> most damage. <button class="btn small ghost" data-go-board="${esc(g.raid.id)}|${esc(diff)}">See the board</button>`;
    } catch (e) { }
  };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-go-board]'); if (!b) return; const [raid, diff] = b.dataset.goBoard.split('|'); S.tab = 'boards'; S.board = { raid, diff, week: 'cur' }; S.boards = null; U.social(); });

  /* ---------- the screen ---------- */
  async function load(what) {
    S.err = '';
    try {
      if (what === 'friends') S.friends = await A.api('GET', '/api/friends');
      if (what === 'ranked') { const [me, top] = await Promise.all([user() ? A.api('GET', '/api/ranked/me') : null, A.api('GET', '/api/ranked/top')]); S.me = me; S.top = top; if (me && me.rating > (save.rankPeak || 0)) { save.rankPeak = me.rating; U.persist(); } }
      if (what === 'trades') { const [t, f] = await Promise.all([A.api('GET', '/api/trades'), A.api('GET', '/api/friends')]); S.trades = t; S.friends = f; }
      if (what === 'boards') S.boards = await A.api('GET', `/api/boards?raid=${encodeURIComponent(S.board.raid)}&diff=${encodeURIComponent(S.board.diff)}&week=${S.board.week}`);
    } catch (e) { S.err = e.status === 404 ? 'The account server on the DL380 needs its update before this part works.' : e.message; }
    if (onSocial()) draw();
  }
  U.social = function (tab) {
    if (tab) S.tab = tab;
    if (!A.on || !A.on()) return draw();
    const need = { friends: !S.friends, ranked: !S.top, trades: !S.trades, boards: !S.boards }[S.tab];
    draw();
    if (S.tab === 'boards' || S.tab === 'ranked' || user()) load(S.tab);
    else if (need) draw();
  };
  const TABS = [['friends', 'Friends'], ['ranked', 'Ranked'], ['trades', 'Trades'], ['boards', 'Leaderboards']];
  function draw() {
    const me = user(), tab = S.tab;
    const tabs = `<span class="seg">${TABS.map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}${k === 'friends' && S.friends && S.friends.incoming.length ? ` <i class="tdot">${S.friends.incoming.length}</i>` : k === 'trades' && S.trades && S.trades.incoming.length ? ` <i class="tdot">${S.trades.incoming.length}</i>` : ''}</button>`).join('')}</span>`;
    let body = '';
    if (!A.on || !A.on()) body = '<p class="lede">Accounts are switched off in this copy of the game.</p>';
    else if (!me && tab !== 'boards' && tab !== 'ranked') body = loginBox();
    else body = { friends: friendsHTML, ranked: rankedHTML, trades: tradesHTML, boards: boardsHTML }[tab]();
    const el = U.show('social', `<div class="page"><div class="pagehead"><h2>Friends & ranked</h2>${tabs}<span class="sp"></span>${me ? `<span class="chip">Logged in as <b>${esc(me)}</b></span>` : ''}</div>
      ${S.err ? `<p class="neterr">${esc(S.err)}</p>` : ''}${body}</div>`, true);
    el.onclick = onClick;
    el.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'addfriend') { e.preventDefault(); onClick({ target: el.querySelector('[data-s=addfriend]') }); } };
    el.oninput = e => { if (e.target.id === 'cardsearch') { S.deal.q = e.target.value; const l = el.querySelector('.dealpick'); if (l) l.innerHTML = pickList(); } };
    el.onchange = e => {
      const t = e.target;
      if (t.id === 'brd-raid') { S.board.raid = t.value; const isD = !!(RB.DUNGEONS || {})[t.value]; S.board.diff = isD ? 'novice' : 'normal'; S.boards = null; draw(); load('boards'); }
      if (t.id === 'brd-diff') { S.board.diff = t.value; S.boards = null; draw(); load('boards'); }
      if (t.id === 'brd-week') { S.board.week = t.value; S.boards = null; draw(); load('boards'); }
      if (t.id === 'dealto') { S.deal.to = t.value; }
      if (t.id === 'dealnote') { S.deal.note = t.value; }
    };
  }
  const loginBox = () => `<div class="netbox"><h3 class="sec">Log in first</h3><p>Friends, invites, ranked play and trading need an account, so the game knows who you are. Your account also keeps your collection safe in the cloud.</p><button class="btn primary" data-s="login">Log in or create an account</button></div>`;

  /* friends */
  function friendsHTML() {
    const F = S.friends; if (!F) return '<p class="sub">Loading your friends…</p>';
    const party = RB.onlineParty ? RB.onlineParty() : null;
    const row = f => `<div class="frow ${f.online ? 'on' : ''}"><i class="odot" title="${f.online ? 'Online' : 'Offline'}"></i><div class="finfo"><b>${esc(f.user)}</b>${f.rank ? ` <span class="chip rk ${f.rank.toLowerCase()}">${esc(f.rank)} ${f.rating}</span>` : ''}
      <div class="sub">${f.online ? (f.party ? `In a ${esc(MODE[f.party.mode] || 'party')}${f.party.started ? ' (playing)' : ''}` : 'Online') : 'Offline'}</div></div>
      <div class="facts">${f.party && !f.party.started ? `<button class="btn small primary" data-s="join" data-code="${f.party.code}">Join</button>` : ''}${f.party && f.party.started ? `<button class="btn small" data-s="watch" data-code="${f.party.code}">Watch</button>` : ''}
      ${party && !party.started ? `<button class="btn small" data-s="invite" data-user="${esc(f.user)}" title="Invite to your party (${party.code})">Invite</button>` : ''}<button class="btn small ghost" data-s="trade" data-user="${esc(f.user)}">Trade</button><button class="btn small ghost" data-s="unfriend" data-user="${esc(f.user)}" title="Remove friend">✕</button></div></div>`;
    const online = F.friends.filter(f => f.online), offline = F.friends.filter(f => !f.online);
    return `<div class="netcols"><div>
      <h3 class="sec">Friends (${F.friends.length})</h3>
      ${F.friends.length ? online.concat(offline).map(row).join('') : '<p class="sub">No friends yet. Add someone by their account name.</p>'}
      ${party ? `<p class="sub">You're in a party (${party.code}). Press <b>Invite</b> next to a friend who is online; they get a pop-up to join.</p>` : '<p class="sub">To invite friends, open a party in <b>Play online</b> first, then come back here and press Invite.</p>'}
      </div><div>
      <h3 class="sec">Add a friend</h3><div class="addf"><input id="addfriend" placeholder="Their account name" maxlength="20" autocomplete="off"><button class="btn primary" data-s="addfriend">Send request</button></div>
      ${F.incoming.length ? `<h3 class="sec">Friend requests</h3>${F.incoming.map(u => `<div class="frow"><div class="finfo"><b>${esc(u)}</b><div class="sub">wants to be friends</div></div><div class="facts"><button class="btn small primary" data-s="accept" data-user="${esc(u)}">Accept</button><button class="btn small ghost" data-s="decline" data-user="${esc(u)}">Decline</button></div></div>`).join('')}` : ''}
      ${F.outgoing.length ? `<h3 class="sec">Waiting for an answer</h3>${F.outgoing.map(u => `<div class="frow"><div class="finfo"><b>${esc(u)}</b></div><div class="facts"><button class="btn small ghost" data-s="decline" data-user="${esc(u)}">Cancel</button></div></div>`).join('')}` : ''}
      <button class="btn small ghost" data-s="refresh" style="margin-top:1rem">↻ Refresh</button></div></div>`;
  }

  /* ranked */
  function rankedHTML() {
    const M = S.me, T = S.top; if (!T) return '<p class="sub">Loading the ladder…</p>';
    const ranks = (M && M.ranks) || [{ min: 1550, name: 'Diamond' }, { min: 1400, name: 'Platinum' }, { min: 1250, name: 'Gold' }, { min: 1100, name: 'Silver' }, { min: 0, name: 'Bronze' }];
    const cos = id => (RB.COSMETICS[id] || {}).name || id;
    const mon = s => { const [y, m] = String(s).split('-'); return new Date(+y, +m - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' }); };
    return `<div class="netcols"><div>
      ${M ? `<div class="rankcard ${M.rank.toLowerCase()}"><div class="rkname">${esc(M.rank)}</div><div class="rkrating">${M.rating}</div><div class="sub">${M.w} wins · ${M.l} losses${M.place ? ` · #${M.place} this season` : ''}</div><div class="sub">Season: ${esc(mon(M.season))}${M.g < M.minGames ? ` · play ${M.minGames - M.g} more to earn this month's reward` : ''}</div></div>
        ${M.rewards.length ? `<div class="newvault"><b>Season rewards waiting!</b> ${M.rewards.map(r => `${esc(mon(r.season))}: ${r.champ ? '🏆 Season champion! ' : ''}${esc(r.rank)} · ${r.gold} gold${r.cos.length ? ' + ' + r.cos.map(cos).map(esc).join(', ') : ''}`).join('<br>')} <button class="btn small primary" data-s="claim">Claim</button></div>` : ''}`
        : `<div class="netbox"><p>Log in to play ranked and get a rating.</p><button class="btn primary" data-s="login">Log in</button></div>`}
      <p>Ranked is a 1v1 duel in the Arena between two logged-in players. Everyone starts at 1000. Win and you go up, lose and you go down, by more against a stronger player. Each month is a season; at the end, your rank earns a reward and every rating moves halfway back to 1000.</p>
      ${M ? `<button class="btn primary" data-s="playranked">🏆 Find a ranked match</button>` : ''}
      <h3 class="sec">Ranks and monthly rewards</h3><table class="ranktable"><tr><th>Rank</th><th>Rating</th><th>Reward</th></tr>${ranks.map((r, i) => `<tr class="${r.name.toLowerCase()}"><td><b>${esc(r.name)}</b></td><td>${r.min}${i ? `–${ranks[i - 1].min - 1}` : '+'}</td><td>${r.reward ? `${r.reward.gold} gold${r.reward.cos.length ? ' + ' + r.reward.cos.map(cos).map(esc).join(', ') : ''}` : ''}</td></tr>`).join('')}</table>
      <p class="sub">Rewards need at least ${(M && M.minGames) || 5} ranked games in the season. The player who finishes the season at <b>#1</b> also gets the <b>Diamond Crest</b> card back, which nobody else can earn.</p>
      </div><div><h3 class="sec">Top players this season</h3>
      ${T.top.length ? `<table class="ladder"><tr><th>#</th><th>Player</th><th>Rank</th><th>Rating</th><th>W–L</th></tr>${T.top.map((p, i) => `<tr class="${p.user === user() ? 'me' : ''}"><td>${i + 1}</td><td>${esc(p.user)}</td><td><span class="chip rk ${p.rank.toLowerCase()}">${esc(p.rank)}</span></td><td>${p.rating}</td><td>${p.w}–${p.l}</td></tr>`).join('')}</table>` : '<p class="sub">Nobody has played ranked this season yet. Be the first!</p>'}
      </div></div>`;
  }

  /* trades */
  function tradesHTML() {
    const T = S.trades; if (!T) return '<p class="sub">Loading trades…</p>';
    if (S.deal) return dealHTML();
    const own = id => save.owned[id] || 0;
    const tradeRow = (t, inc) => `<div class="traderow"><div class="finfo"><b>${inc ? esc(t.from) + ' offers' : 'You offered ' + esc(t.to)}</b>: ${cardsText(t.give)}<div class="sub">${Object.keys(t.want).length ? `${inc ? 'and asks for' : 'asking for'}: ${cardsText(t.want)}` : 'as a gift'}${t.note ? ` · “${esc(t.note)}”` : ''}</div>
      ${inc && Object.entries(t.want).some(([id, k]) => own(id) < k) ? `<div class="warnmsg">You don't have enough of: ${Object.entries(t.want).filter(([id, k]) => own(id) < k).map(([id]) => esc(cardName(id))).join(', ')}</div>` : ''}</div>
      <div class="facts">${inc ? `<button class="btn small primary" data-s="taccept" data-id="${t.id}" ${Object.entries(t.want).some(([id, k]) => own(id) < k) ? 'disabled' : ''}>Accept</button><button class="btn small ghost" data-s="tdecline" data-id="${t.id}">Decline</button>` : `<button class="btn small ghost" data-s="tcancel" data-id="${t.id}">Cancel</button>`}</div></div>`;
    const friends = (S.friends && S.friends.friends) || [];
    return `<p class="lede">Trade cards with your friends. The cards you offer are set aside right away and come back if the trade is declined or cancelled. Your friend's game delivers the cards the next time it's open.</p>
      <button class="btn primary" data-s="newdeal" ${friends.length ? '' : 'disabled title="Add a friend first"'}>New trade</button>
      <h3 class="sec">Offers to you</h3>${T.incoming.length ? T.incoming.map(t => tradeRow(t, true)).join('') : '<p class="sub">None right now.</p>'}
      <h3 class="sec">Your offers</h3>${T.outgoing.length ? T.outgoing.map(t => tradeRow(t, false)).join('') : '<p class="sub">None waiting.</p>'}`;
  }
  function pickList() {
    const D = S.deal, side = D.side, q = (D.q || '').toLowerCase().trim();
    const pool = Object.values(C).filter(d => !d.token && d.set !== 'boss' && (side === 'give' ? (save.owned[d.id] || 0) > (D.give[d.id] || 0) : true) && (!q || d.name.toLowerCase().includes(q)));
    pool.sort((a, b) => a.name.localeCompare(b.name));
    return pool.slice(0, 40).map(d => `<button class="pickrow" data-s="addcard" data-id="${d.id}"><b>${esc(d.name)}</b><span class="sub">${esc(RAR[d.rarity] || '')} ${esc(d.type)}${side === 'give' ? ` · you have ${save.owned[d.id] || 0}` : (save.owned[d.id] ? ` · you have ${save.owned[d.id]}` : '')}</span></button>`).join('') + (pool.length > 40 ? '<p class="sub">Type more of the name to narrow the list.</p>' : !pool.length ? '<p class="sub">No cards match.</p>' : '');
  }
  function dealHTML() {
    const D = S.deal, friends = (S.friends && S.friends.friends) || [];
    const list = (side) => Object.entries(D[side]).map(([id, k]) => `<div class="dealitem"><span>${k}× ${esc(cardName(id))}</span><button class="btn small ghost" data-s="rmcard" data-side="${side}" data-id="${id}">−</button></div>`).join('') || '<p class="sub">Nothing yet.</p>';
    return `<div class="dealbox"><h3 class="sec">New trade</h3>
      <label>With <select id="dealto">${friends.map(f => `<option ${f.user === D.to ? 'selected' : ''}>${esc(f.user)}</option>`).join('')}</select></label>
      <div class="netcols"><div><h4>You give</h4>${list('give')}<h4>You ask for</h4>${list('want')}<p class="sub">Leave “ask for” empty to send a gift.</p>
        <label>Note <input id="dealnote" maxlength="140" value="${esc(D.note || '')}" placeholder="Optional"></label>
        <div class="row" style="margin-top:.8rem"><button class="btn primary" data-s="senddeal" ${Object.keys(D.give).length ? '' : 'disabled'}>Send offer</button><button class="btn ghost" data-s="canceldeal">Cancel</button></div></div>
      <div><span class="seg"><button class="${D.side === 'give' ? 'on' : ''}" data-s="side" data-side="give">Add cards to give</button><button class="${D.side === 'want' ? 'on' : ''}" data-s="side" data-side="want">Add cards to ask for</button></span>
        <input id="cardsearch" placeholder="Search card names" value="${esc(D.q || '')}" autocomplete="off"><div class="dealpick">${pickList()}</div></div></div></div>`;
  }

  /* leaderboards */
  function boardsHTML() {
    const b = S.board, raids = Object.values(RB.RAIDS), duns = Object.values(RB.DUNGEONS || {}), isD = !!(RB.DUNGEONS || {})[b.raid];
    const diffs = isD ? Object.entries(RB.DUNGEON_MODES).map(([k, m]) => [k, m.name]) : [['normal', 'Normal'], ['heroic', 'Heroic'], ['mythic', 'Mythic']];
    const B = S.boards;
    const tbl = (rows, val, head) => rows.length ? `<table class="ladder"><tr><th>#</th><th>Player</th><th>${head}</th><th>Party</th></tr>${rows.map((e, i) => `<tr class="${e.user === user() ? 'me' : ''}"><td>${i + 1}</td><td>${esc(e.user)}</td><td>${val(e)}</td><td><span class="bheroes">${(e.heroes || []).map(h => H[h] ? `<img alt="${esc(H[h].name)}" title="${esc(H[h].name)}" src="${U.cardArt(h)}">` : '').join('')}</span> ${e.size} hero${e.size > 1 ? 'es' : ''}</td></tr>`).join('')}</table>` : '<p class="sub">No wins recorded yet. Win this one while logged in to get on the board.</p>';
    return `<p class="lede">Each week has fresh boards for every raid and dungeon on each difficulty: the <b>fastest</b> wins (fewest rounds) and the <b>most damage</b> you dealt to the boss in a win. Wins count when you're logged in.</p>
      <div class="filters"><label>Fight <select id="brd-raid"><optgroup label="Raids">${raids.map(r => `<option value="${r.id}" ${r.id === b.raid ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup><optgroup label="Dungeons">${duns.map(r => `<option value="${r.id}" ${r.id === b.raid ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup></select></label>
      <label>Difficulty <select id="brd-diff">${diffs.map(([k, n]) => `<option value="${k}" ${k === b.diff ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <label>Week <select id="brd-week"><option value="cur" ${b.week === 'cur' ? 'selected' : ''}>This week</option><option value="last" ${b.week === 'last' ? 'selected' : ''}>Last week</option></select></label></div>
      ${B ? `<p class="sub">Week ${esc(B.week)}</p><div class="netcols"><div><h3 class="sec">Fastest</h3>${tbl(B.fast, e => `<b>${e.rounds}</b> rounds`, 'Rounds')}</div><div><h3 class="sec">Most damage</h3>${tbl(B.dmg, e => `<b>${e.dmg}</b>`, 'Damage')}</div></div>` : '<p class="sub">Loading…</p>'}`;
  }

  async function onClick(e) {
    const t = e.target, tb = t.closest && t.closest('[data-tab]');
    if (tb) { S.tab = tb.dataset.tab; S.deal = null; return U.social(); }
    const b = t.closest && t.closest('[data-s]'); if (!b) return;
    const act = b.dataset.s, who = b.dataset.user;
    const call = async (method, p, body, ok) => { try { const r = await A.api(method, p, body); if (ok) U.toast(ok); return r; } catch (x) { U.toast(x.message); return null; } };
    switch (act) {
      case 'login': return U.settings();
      case 'refresh': S.friends = null; draw(); return load('friends');
      case 'addfriend': { const v = (document.querySelector('#addfriend') || {}).value || ''; if (!/^[A-Za-z0-9_]{3,20}$/.test(v.trim())) return U.toast('Account names are 3 to 20 letters, numbers or _.'); const r = await call('POST', '/api/friends/request', { user: v.trim() }); if (r) U.toast(r.friends ? `You and ${v.trim()} are now friends.` : r.already ? 'Already friends.' : `Friend request sent to ${v.trim()}.`); return load('friends'); }
      case 'accept': await call('POST', '/api/friends/accept', { user: who }, `You and ${who} are now friends.`); return load('friends');
      case 'decline': await call('POST', '/api/friends/decline', { user: who }); return load('friends');
      case 'unfriend': { const v = await U.dialog(`<h3>Remove ${esc(who)}?</h3><p>You can add each other again later.</p><div class="acts"><button class="btn ghost" data-v="no">Keep</button><button class="btn primary" data-v="yes">Remove</button></div>`); if (v !== 'yes') return; await call('POST', '/api/friends/remove', { user: who }); return load('friends'); }
      case 'invite': { const party = RB.onlineParty && RB.onlineParty(); if (!party) return U.toast('Open a party in Play online first.'); const r = await call('POST', '/api/invite', { user: who, code: party.code, mode: party.mode }); if (r) U.toast(r.online ? `Invite sent to ${who}.` : `Invite sent. ${who} is offline and will see it if they open the game in the next 15 minutes.`); return; }
      case 'join': return U.onlineJoin(b.dataset.code);
      case 'watch': return U.onlineWatch(b.dataset.code);
      case 'trade': S.tab = 'trades'; S.deal = { to: who, give: {}, want: {}, side: 'give', q: '', note: '' }; if (!S.trades) await load('trades'); return draw();
      case 'playranked': return U.onlineQuick('ranked');
      case 'claim': {
        const r = await call('POST', '/api/ranked/claim'); if (!r) return;
        let gold = 0; const got = [];
        for (const x of r.rewards) { gold += x.gold || 0; for (const id of x.cos || []) if (RB.COSMETICS[id] && !save.cos.includes(id)) { save.cos.push(id); got.push(RB.COSMETICS[id].name); } }
        save.gold = (save.gold || 0) + gold; U.persist();
        U.toast(`Season rewards: +${gold} gold${got.length ? ' and ' + got.join(', ') + ' (in the Vault)' : ''}.`);
        return load('ranked');
      }
      case 'newdeal': { const f = (S.friends && S.friends.friends) || []; S.deal = { to: f[0] && f[0].user, give: {}, want: {}, side: 'give', q: '', note: '' }; return draw(); }
      case 'canceldeal': S.deal = null; return draw();
      case 'side': S.deal.side = b.dataset.side; S.deal.q = ''; return draw();
      case 'addcard': { const D = S.deal, id = b.dataset.id, m = D[D.side];
        if (Object.keys(m).length >= 12 && !m[id]) return U.toast('Up to 12 different cards on each side.');
        if ((m[id] || 0) >= 9) return U.toast('Up to 9 of one card.');
        if (D.side === 'give' && (m[id] || 0) >= (save.owned[id] || 0)) return U.toast('You have no more copies of that card.');
        m[id] = (m[id] || 0) + 1; return draw(); }
      case 'rmcard': { const m = S.deal[b.dataset.side], id = b.dataset.id; if (m[id] > 1) m[id]--; else delete m[id]; return draw(); }
      case 'senddeal': {
        const D = S.deal; if (!D.to) return U.toast('Pick a friend.');
        for (const [id, k] of Object.entries(D.give)) if ((save.owned[id] || 0) < k) return U.toast(`You don't have ${k} of ${cardName(id)}.`);
        // set the offered cards aside now; they come back through a delivery if the trade doesn't happen
        for (const [id, k] of Object.entries(D.give)) save.owned[id] -= k;
        U.persist();
        const r = await call('POST', '/api/trade/offer', { to: D.to, give: D.give, want: D.want, note: D.note || '' });
        if (!r) { for (const [id, k] of Object.entries(D.give)) save.owned[id] = (save.owned[id] || 0) + k; U.persist(); return; }
        U.toast(`Offer sent to ${D.to}. Your cards are set aside until they answer.`); S.deal = null; return load('trades');
      }
      case 'taccept': {
        const tr = S.trades.incoming.find(x => x.id === b.dataset.id); if (!tr) return;
        for (const [id, k] of Object.entries(tr.want)) if ((save.owned[id] || 0) < k) return U.toast(`You don't have ${k} of ${cardName(id)}.`);
        const v = await U.dialog(`<h3>Accept this trade?</h3><p>You give <b>${cardsText(tr.want)}</b> and get <b>${cardsText(tr.give)}</b> from ${esc(tr.from)}.</p><p class="sub">If a deck uses a card you give away, open it afterwards to fill the gap.</p><div class="acts"><button class="btn ghost" data-v="no">Not yet</button><button class="btn primary" data-v="yes">Trade</button></div>`);
        if (v !== 'yes') return;
        for (const [id, k] of Object.entries(tr.want)) save.owned[id] -= k;
        U.persist();
        const r = await call('POST', '/api/trade/accept', { id: tr.id });
        if (!r) { for (const [id, k] of Object.entries(tr.want)) save.owned[id] = (save.owned[id] || 0) + k; U.persist(); return load('trades'); }
        await takeDeliveries(); U.toast('Trade done!'); return load('trades');
      }
      case 'tdecline': await call('POST', '/api/trade/decline', { id: b.dataset.id }, 'Trade declined.'); return load('trades');
      case 'tcancel': await call('POST', '/api/trade/decline', { id: b.dataset.id }, 'Trade cancelled. Your cards are on their way back.'); await takeDeliveries(); return load('trades');
    }
  }
})(globalThis.RB);
