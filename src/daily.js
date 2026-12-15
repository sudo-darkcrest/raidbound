/* RAIDBOUND — daily login prize (Dec 15, 2026). Signed-in players roll a D100 once a day. The account server makes the
   roll (so a changed clock can't re-roll). Prizes are scattered across 1-100 so the big ones aren't all at the top.
   A streak of days in a row lets you nudge the roll up or down: by 1 on day 2, up to 5 from day 6. */
(function (RB) {
  const U = RB.UI, save = U.save, esc = U.esc;

  /* ---------- the prize table ---------- */
  const P = {
    g50: { t: 'gold', n: 50, name: '50 gold', tier: 0 },
    g100: { t: 'gold', n: 100, name: '100 gold', tier: 1 },
    holo: { t: 'holo', name: 'A holofoil card', tier: 2 },
    g200: { t: 'gold', n: 200, name: '200 gold', tier: 2 },
    core: { t: 'pack', size: 5, name: 'A Raidbound Core pack', tier: 3 },
    g500: { t: 'gold', n: 500, name: '500 gold', tier: 4 },
    core10: { t: 'pack', size: 10, name: 'A 10-card Core pack', tier: 4 },
    cos: { t: 'cos', name: 'A cosmetic or hero skin', tier: 5 },
    jackpot: { t: 'jackpot', size: 20, n: 1000, name: 'JACKPOT: a Grand Core pack + 1,000 gold', tier: 6 },
    setpack: { t: 'setpack', name: 'A set booster pack', tier: 3 },
    rare: { t: 'card', r: 'r', name: 'A rare card you don\'t have', tier: 3 },
    epic: { t: 'card', r: 'e', name: 'An epic card you don\'t have', tier: 4 },
    fortune: { t: 'fortune', name: 'A Fortune\'s Favor card', tier: 5 },
    seraveth: { t: 'seraveth', name: 'LEGENDARY: Seraveth, Queen of Fortune', tier: 6 },
  };
  const AT = { // which numbers win what; everything not listed is 50 gold
    jackpot: [37],
    seraveth: [58],
    fortune: [27],
    epic: [44],
    rare: [12, 75],
    setpack: [32, 64],
    cos: [14, 68],
    core10: [6, 52, 83],
    g500: [23, 45, 61, 79],
    core: [3, 18, 29, 41, 57, 72, 86, 97],
    g200: [9, 16, 26, 34, 49, 55, 65, 76, 88, 94],
    holo: [1, 11, 20, 31, 39, 47, 59, 70, 74, 81, 92, 99],
    g100: [2, 8, 13, 21, 25, 33, 36, 43, 50, 53, 63, 66, 71, 78, 84, 87, 91, 95, 98, 100],
  };
  const TABLE = Array(101).fill('g50');
  for (const [k, nums] of Object.entries(AT)) for (const n of nums) TABLE[n] = k;
  RB.DAILY = { P, TABLE, prizeAt: n => P[TABLE[Math.max(1, Math.min(100, n))]] };
  const TIER_COL = ['#7a6a4a', '#b89a4a', '#5ab8e8', '#5ae88a', '#c070ff', '#ff8a3a', '#ffd84a'];
  const ICON = { gold: '◉', holo: '✦', pack: '▣', cos: '❖', jackpot: '★', setpack: '▤', card: '♦', fortune: '⚅', seraveth: '♛' };

  /* ---------- giving the prize ---------- */
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function give(prize) {
    if (prize.t === 'gold') { save.gold = (save.gold || 0) + prize.n; return `${prize.n} gold`; }
    if (prize.t === 'pack' || prize.t === 'jackpot') {
      save.freePacks = save.freePacks || {};
      if (prize.size === 5) save.freeCore = (save.freeCore || 0) + 1; else save.freePacks[prize.size] = (save.freePacks[prize.size] || 0) + 1;
      if (prize.t === 'jackpot') save.gold = (save.gold || 0) + prize.n;
      return prize.size === 20 ? 'a free Grand Core pack (20 cards) and 1,000 gold' : prize.size === 10 ? 'a free 10-card Raidbound Core pack' : 'a free Raidbound Core pack';
    }
    if (prize.t === 'holo') { // a holofoil copy of a card you own that isn't all holofoil yet
      const ids = Object.keys(save.owned).filter(id => save.owned[id] > 0 && RB.CARDS[id] && !RB.isResCard(RB.CARDS[id]) && RB.CARDS[id].type !== 'master' && (save.holo[id] || 0) < save.owned[id]);
      if (!ids.length) { save.gold = (save.gold || 0) + 200; return '200 gold (every card you own is already holofoil!)'; }
      const id = pick(ids); save.holo[id] = (save.holo[id] || 0) + 1; return `a holofoil ${RB.CARDS[id].name}`;
    }
    if (prize.t === 'cos') { // a Vault cosmetic that normally comes from loot codes, or a Market hero skin, that you don't own yet
      const cos = Object.keys(RB.COSMETICS).filter(id => RB.COSMETICS[id].get === 'loot' && !U.ownsCos(id)).map(id => ['cos', id]);
      const skins = Object.keys(RB.SKINS || {}).filter(id => !RB.SKINS[id].level && !U.ownsSkin(id)).map(id => ['skin', id]);
      const mine = skins.filter(([, id]) => U.heroOpen(RB.SKINS[id].hero)), pool = [...cos, ...(mine.length ? mine : skins)];
      if (!pool.length) { save.gold = (save.gold || 0) + 1000; return '1,000 gold (you already own every cosmetic and skin!)'; }
      const [k, id] = pick(pool);
      if (k === 'cos') { save.cos.push(id); return `the ${RB.COSMETICS[id].name} ${({ back: 'card back', board: 'table', pet: 'companion' })[RB.COSMETICS[id].kind] || 'cosmetic'}`; }
      (save.skinsOwned = save.skinsOwned || []).push(id); return `the ${RB.SKINS[id].name} skin`;
    }
    const gain = id => { save.owned[id] = (save.owned[id] || 0) + 1; return RB.CARDS[id].name; };
    if (prize.t === 'setpack') { // a 5-card booster from one of the themed sets
      const sets = Object.keys(RB.PACK_SETS).filter(k => k !== 'core' && k !== 'grandcore' && RB.packPool(k).length);
      const k = pick(sets); save.freeSets = save.freeSets || {}; save.freeSets[k] = (save.freeSets[k] || 0) + 1;
      return `a free ${RB.PACK_SETS[k].name} pack`;
    }
    if (prize.t === 'card') { // a card of that rarity from the packs that you don't own yet
      const pool = new Set([...RB.CORE_POOL(), ...Object.keys(RB.PACK_SETS).filter(k => k !== 'core').flatMap(k => RB.packPool(k))]);
      const all = [...pool].filter(d => d.rarity === prize.r && d.type !== 'master' && d.type !== 'land');
      const fresh = all.filter(d => !(save.owned[d.id] > 0));
      if (!all.length) { save.gold = (save.gold || 0) + 300; return '300 gold'; }
      const d = pick(fresh.length ? fresh : all); return `${prize.r === 'e' ? 'the epic card' : 'the rare card'} ${gain(d.id)}`;
    }
    if (prize.t === 'fortune') { const ids = RB.FORTUNE.filter(id => RB.CARDS[id].rarity !== 'l'), fresh = ids.filter(id => !(save.owned[id] > 0)); return `the Fortune's Favor card ${gain(pick(fresh.length ? fresh : ids))}`; }
    if (prize.t === 'seraveth') { if (save.owned.fo_seraveth > 0) { save.gold = (save.gold || 0) + 1000; return '1,000 gold (you already have Seraveth!)'; } return `the legendary ${gain('fo_seraveth')}`; }
    return '';
  }

  RB.DAILY.give = give;

  /* ---------- the popup ---------- */
  const dieSVG = n => `<svg class="d100" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="d1g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".45" stop-color="#d4a040"/><stop offset="1" stop-color="#7a4a10"/></linearGradient></defs>
    <polygon points="60,4 104,30 112,72 84,112 36,112 8,72 16,30" fill="url(#d1g)" stroke="#2a1606" stroke-width="3"/>
    <polygon points="60,4 84,46 60,62 36,46" fill="rgba(255,255,255,.18)"/><polyline points="16,30 36,46 60,62 84,46 104,30 M36,46 36,112 M84,46 84,112 M60,62 36,112 M60,62 84,112" fill="none" stroke="rgba(42,22,6,.45)" stroke-width="2"/>
    <text x="60" y="${n === 100 ? 92 : 94}" text-anchor="middle" font-size="${n === 100 ? 30 : 36}" font-weight="800" fill="#1a0c02" font-family="Cinzel, Georgia, serif">${n}</text></svg>`;
  const tableHTML = (hi, lo, hiRange) => `<div class="dgrid">${Array.from({ length: 100 }, (_, i) => { const n = i + 1, p = RB.DAILY.prizeAt(n);
    return `<i class="${n === hi ? 'hit' : ''} ${n >= lo && n <= hiRange && n !== hi ? 'reach' : ''}" style="--c:${TIER_COL[p.tier]}" title="${n}: ${esc(p.name)}"><b>${n}</b>${ICON[p.t]}</i>`; }).join('')}</div>
    <div class="dlegend">${Object.values(P).sort((a, b) => b.tier - a.tier).map(p => `<span style="--c:${TIER_COL[p.tier]}">${ICON[p.t]} ${esc(p.name)} <small>×${TABLE.slice(1).filter(k => P[k] === p).length}</small></span>`).join('')}</div>`;

  let open = false, checkedDay = '';
  async function show(d) {
    open = true;
    const o = document.createElement('div'); o.className = 'overlay dailyroll';
    let adj = 0;
    const paint = (phase, shown) => {
      const n = Math.max(1, Math.min(100, d.roll + adj)), p = RB.DAILY.prizeAt(phase === 'roll' ? shown : n);
      o.innerHTML = `<div class="dialog daily" role="dialog" aria-modal="true"><h3>Daily roll</h3>
        <p class="dsub">${d.streak > 1 ? `<b>${d.streak}-day streak!</b> ` : ''}${d.nudge ? `You may nudge your roll up or down by up to <b>${d.nudge}</b>.` : 'Come back tomorrow to start a streak: each day in a row lets you nudge your roll a little more (up to 5).'}</p>
        <div class="dtop"><div class="ddie ${phase === 'roll' ? 'spin' : 'land'}">${dieSVG(phase === 'roll' ? shown : n)}</div>
          <div class="dprize" style="--c:${TIER_COL[p.tier]}">${phase === 'roll' ? '<span class="dwait">Rolling…</span>' : phase === 'done' ? `<span class="dwon">You won</span><b>${esc(shown)}</b>` : `<span>${adj ? `Rolled ${d.roll}, nudged to ${n}` : `You rolled ${n}`}</span><b>${ICON[p.t]} ${esc(p.name)}</b>`}
          ${phase === 'pick' && d.nudge ? `<div class="dnudge"><button class="btn small" data-adj="-1" ${adj <= -d.nudge || n <= 1 ? 'disabled' : ''}>− 1</button><span>${adj > 0 ? '+' : ''}${adj}</span><button class="btn small" data-adj="1" ${adj >= d.nudge || n >= 100 ? 'disabled' : ''}>+ 1</button></div>` : ''}</div></div>
        ${tableHTML(phase === 'roll' ? shown : n, phase === 'pick' ? d.roll - d.nudge : 0, phase === 'pick' ? d.roll + d.nudge : 0)}
        <div class="acts">${phase === 'pick' ? '<button class="btn primary" data-claim>Claim prize</button>' : phase === 'done' ? '<button class="btn primary" data-close>Great!</button>' : ''}</div></div>`;
    };
    document.body.appendChild(o);
    // the die tumbles through numbers and slows down onto the server's roll
    U.sfx && U.sfx.click && U.sfx.click();
    let t = 0; const steps = 22;
    await new Promise(res => { const tick = () => { t++; const shown = t >= steps ? d.roll : 1 + Math.floor(Math.random() * 100); paint('roll', shown); if (t >= steps) return res(); setTimeout(tick, 30 + t * t * 0.35); }; tick(); });
    paint('pick');
    o.addEventListener('click', async e => {
      const b = e.target.closest('[data-adj]');
      if (b) { adj = Math.max(-d.nudge, Math.min(d.nudge, adj + +b.dataset.adj)); paint('pick'); return; }
      if (e.target.closest('[data-claim]')) {
        e.target.closest('[data-claim]').disabled = true;
        let r; try { r = await RB.ACCOUNT.api('POST', '/api/daily/claim', { adj }); }
        catch (err) { if (err.status === 409 && err.data && err.data.final) { o.remove(); open = false; return U.toast('Today\'s prize was already claimed on another device.'); } U.toast(err.message); paint('pick'); return; }
        const text = give(RB.DAILY.prizeAt(r.final));
        save.daily = { day: today(), final: r.final, prize: text }; U.persist();
        if (U.sfx && U.sfx.win && RB.DAILY.prizeAt(r.final).tier >= 3) U.sfx.win();
        paint('done', text.charAt(0).toUpperCase() + text.slice(1));
        U.title && document.querySelector('#title:not(.hidden)') && U.title();
        return;
      }
      if (e.target.closest('[data-close]')) { o.remove(); open = false; }
    });
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  // ask the account server for today's roll when the title screen shows (signed-in players only)
  U.dailyCheck = async () => {
    const A = RB.ACCOUNT; if (open || checkedDay === 'off' || !A || !A.user || !A.user() || checkedDay === today() + A.user()) return;
    if (document.querySelector('.overlay')) return; // wait for the welcome or hero-pick screens to close
    checkedDay = today() + A.user();
    let d; try { d = await A.api('POST', '/api/daily', { tz: -new Date().getTimezoneOffset() }); } catch (e) { checkedDay = ''; if (e.status === 404) checkedDay = 'off'; return; }
    if (!d || d.claimed) return;
    show(d);
  };
  const t0 = U.title;
  U.title = function () { const r = t0.apply(this, arguments); setTimeout(() => U.dailyCheck(), 600); return r; };
  if (typeof document !== 'undefined') setInterval(() => { if (document.querySelector('#title:not(.hidden)')) U.dailyCheck(); }, 5000);
})(globalThis.RB);
