/* RAIDBOUND — the Market (#27, #44, #45, #46, #47, #53).
   Tabs: Booster packs · Card shop (daily stock) · Workshop (dust crafting) · Raid treasure · Heroes & skins. */
(function (RB) {
  const U = RB.UI, C = RB.CARDS, A = RB.ART;
  const { $, esc } = U;
  const save = U.save;

  const SHOP_PRICE = { c: 40, u: 80, r: 160, e: 320 };
  const DUST_VALUE = { c: 5, u: 10, r: 25, e: 60, l: 150 };
  const CRAFT = { c: [20, 20], u: [40, 40], r: [100, 80], e: [240, 160], l: [600, 300] }; // [dust, gold]
  RB.TREASURE_PRICE = { normal: 450, heroic: 650 };
  const RAR = { c: 'Common', u: 'Uncommon', r: 'Rare', e: 'Epic', l: 'Legendary' };

  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const untilMidnight = () => { const d = new Date(), m = new Date(d); m.setHours(24, 0, 0, 0); const mins = Math.round((m - d) / 60000); return `${Math.floor(mins / 60)}h ${mins % 60}m`; };
  // today's stock: one card from each booster set, one wildcard (rare or epic), and one uncommon or rare core card; never Legendary
  RB.shopStock = (key) => {
    const r = A.rng(A.hash('raidbound-shop-' + (key || dayKey())));
    const pool = k => RB.packPool(k).filter(d => d.rarity !== 'l');
    const out = [];
    // #93/#160: always eight cards a day (two rows of four): six themed cards spread over the booster sets (one per set while there are six), a rare find and a core card
    const sets = RB.BOOSTER_SETS.slice();
    for (let i = sets.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sets[i], sets[j]] = [sets[j], sets[i]]; }
    for (let n = 0; n < 6; n++) { const k = sets[n % sets.length], p = pool(k).filter(d => !out.includes(d.id)); out.push(p[Math.floor(r() * p.length)].id); }
    const all = RB.FRONTIER.map(id => C[id]).filter(d => d.rarity !== 'l' && !out.includes(d.id) && (d.rarity === 'r' || d.rarity === 'e'));
    out.push(all[Math.floor(r() * all.length)].id);
    const core = RB.CORE_POOL().filter(d => d.rarity === 'u' || d.rarity === 'r');
    out.push(core[Math.floor(r() * core.length)].id);
    return out;
  };
  const setOf = d => d.set === 'core' ? RB.PACK_SETS.core : RB.PACK_SETS[d.pack];
  const shopState = () => { if (!save.shop || save.shop.day !== dayKey()) save.shop = { day: dayKey(), bought: [] }; return save.shop; };

  // spares = copies beyond what one deck can use (core, booster and raid treasure cards; loot cards never)
  const dustable = d => d && d.set !== 'loot';
  const craftable = d => d && d.type !== 'master' && (d.set === 'core' || d.set === 'frontier');
  const spares = () => Object.entries(save.owned).map(([id, n]) => ({ d: C[id], n: n - RB.maxCopies(C[id] || {}) })).filter(x => dustable(x.d) && x.n > 0);
  const grant = id => { save.owned[id] = (save.owned[id] || 0) + 1; };

  const tabs = [['packs', 'Booster packs'], ['shop', 'Card shop'], ['workshop', 'Workshop'], ['treasure', 'Raid treasure'], ['heroes', 'Heroes & skins']];

  U.market = function (opts) {
    opts = opts || {};
    const tab = opts.tab || U._mtab || 'packs'; U._mtab = tab;
    save.dust = save.dust || 0;
    const price = RB.PACK_PRICE;
    const head = `<div class="pagehead"><h2>The Market</h2><span class="sp"></span><span class="dustchip" title="Dust: made from spare cards in the Workshop">✦ ${save.dust} dust</span><span class="goldchip big">${save.gold} gold</span></div>
      <div class="mtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
    let body = '';

    // #96: one tile per pack; the three Core sizes are separate packs with their own art
    const packTile = o => {
      const k = o.style, PS = RB.PACK_SETS[k], pool = RB.packPool(k), got = pool.filter(d => (save.owned[d.id] || 0) > 0).length, opened = (save.packs || {})[k] || 0, pr = RB.packPrice(k, o.size), free = k === 'core' ? (o.size === 5 ? save.freeCore > 0 : (save.freePacks || {})[o.size] > 0) : (o.size || 5) === 5 && (save.freeSets || {})[k] > 0, can = free || save.gold >= pr;
      const blurb = o.size === 10 ? 'Ten core cards in one pack, with one uncommon or better in every 5. Counts as 2 packs.' : o.size === 20 ? `Fifteen core cards plus five Grand Core cards you can only find in this pack. Counts as 4 packs.` : PS.blurb;
      const core = k === 'core', perCard = Math.round(pr / o.size * 10) / 10;
      return `<div class="packpick setpick" style="--sc:${o.col || PS.col}">${U.packHTML({ theme: k, art: o.art, cls: o.size > 5 ? 'sz' + o.size : '', act: 'buy', set: o.size === 20 && k === 'core' ? 'Grand Core' : (PS.short || PS.name) + ' Set', count: `${o.size} random cards`, data: `data-style="${k}" data-size="${o.size}"`, label: free ? `Open a free ${o.name} pack` : `Buy a ${o.name} for ${pr} gold` })}<div class="pname">${core ? (o.size === 20 ? 'Grand Core Booster · 20 cards' : `Core set · ${o.size} cards`) : o.name}</div><div class="ptheme">${core ? `<span class="sizechip">${o.size === 5 ? 'Small pack' : o.size === 10 ? 'Medium pack' : 'Grand Core'}</span> ${perCard} gold a card` : esc(PS.theme)}</div><p class="pblurb">${esc(core ? (o.size === 5 ? 'Five cards from the Core set: one uncommon or better, the rest mostly commons.' : o.size === 10 ? 'The same Core set, ten cards at once. One uncommon or better in every 5. Counts as 2 packs.' : `Twenty cards: fifteen from the Core set (one uncommon or better in every 5) and five Grand Core cards. Grand Core cards are stronger and only come in this pack. Counts as 4 packs.`) : blurb)}</p><div class="pgot"><b>${got}</b> of ${pool.length} found · ${opened} opened</div><button class="btn small ${can ? 'primary' : ''}" data-act="buy" data-style="${k}" data-size="${o.size}" ${can ? '' : 'disabled'}>${free ? `Open free pack (${save.freeCore} left)` : `Buy — ${pr} gold`}</button></div>`;
    };
    if (tab === 'packs') {
      const fr = RB.FRONTIER, have = fr.filter(id => (save.owned[id] || 0) > 0).length;
      const cheapest = RB.CORE_PACK_PRICE;
      body = `<p class="lede">Every raid pays you gold, win or lose. A pack holds <b>5 cards</b>, and some come as holofoils. The <b>Raidbound Core</b> pack (${RB.CORE_PACK_PRICE} gold) has the core cards every class uses: one uncommon or better, the rest mostly commons. There are also bigger Core packs, each with its own wrapper: <b>10 cards for ${RB.packPrice('core', 10)}</b> and the <b>Grand Core Booster</b>: <b>20 cards for ${RB.packPrice('core', 20)}</b> gold, with one uncommon or better in every 5 and <b>five Grand Core cards</b> you can't get anywhere else. Each themed wrapper (${price} gold) is its own set: at least three cards from that set (one uncommon or better), the rest usually from the set too, with the odd core card. Each themed set hides one very rare <b class="legend">Legendary</b>, and opening 5 of one kind unlocks its table theme.</p>
      ${[...Object.entries(save.freePacks || {}), ...Object.entries(save.freeSets || {})].some(([, n]) => n > 0) ? `<div class="giftnote"><b>Daily roll prize:</b> you have ${[...Object.entries(save.freePacks || {}).filter(([, n]) => n > 0).map(([z, n]) => `<b>${n} free ${z == 20 ? 'Grand Core (20-card)' : z + '-card Core'} pack${n > 1 ? 's' : ''}</b>`), ...Object.entries(save.freeSets || {}).filter(([, n]) => n > 0).map(([k, n]) => `<b>${n} free ${esc(RB.PACK_SETS[k].name)} pack${n > 1 ? 's' : ''}</b>`)].join(' and ')}. ${U.isPhone() ? 'Tap' : 'Click'} that pack below to open it.</div>` : ''}
      ${save.freeCore > 0 ? `<div class="giftnote"><b>Welcome gift:</b> you have <b>${save.freeCore} free Raidbound Core pack${save.freeCore > 1 ? 's' : ''}</b>. ${U.isPhone() ? 'Tap' : 'Click'} the 5-card Raidbound Core pack to open ${save.freeCore > 1 ? 'one' : 'it'}.</div>` : ''}
      <h3 class="packhead">Raidbound Core <small>one set, three pack sizes</small></h3>
      <p class="coreexplain">All three of these packs pull cards from the <b>same Core set</b>, with the same odds. The <b>Grand Core Booster</b> (20 cards) also holds <b>five Grand Core cards</b>: stronger cards found only in that pack.</p><div class="packrow">${RB.packOffers().filter(o => o.style === 'core').map(packTile).join('')}</div>
      <h3 class="packhead">Themed sets</h3><div class="packrow">${RB.packOffers().filter(o => o.style !== 'core').map(packTile).join('')}</div>
      ${save.gold < cheapest && !(save.freeCore > 0) ? `<p class="lede" style="text-align:center;margin-inline:auto">You need ${cheapest - save.gold} more gold for a Core pack. Go raid!</p>` : ''}
      <p class="lede" style="text-align:center;margin-inline:auto">You have found <b>${have} of ${fr.length}</b> booster cards.</p>
      <div class="codebox goldcode"><span>Have a gold code?</span><input id="goldcode" placeholder="RBG-XXXXX-XXXXX" aria-label="Gold code" maxlength="17"><button class="btn" data-act="goldcode">Redeem</button>${opts.msg ? `<span class="${opts.msg.ok ? 'okmsg' : 'errmsg'}">${esc(opts.msg.text)}</span>` : ''}</div>`;
    }

    if (tab === 'shop') {
      const st = shopState(), stock = RB.shopStock();
      body = `<p class="lede">Eight cards for sale today: one from each themed set, a rare find, and a core card. Buy the exact card you want instead of hoping for it in a pack. Each one can be bought once a day. <b>New stock in ${untilMidnight()}.</b></p>
      <div class="shopgrid">${stock.map(id => { const d = C[id], cost = SHOP_PRICE[d.rarity] || 80, bought = st.bought.includes(id), own = save.owned[id] || 0, PS = setOf(d);
        return `<div class="shopitem" style="--sc:${PS ? PS.col : '#d8a84a'}"><div class="shopcard" data-card="${id}">${U.cardHTML(id, {})}</div><div class="sinfo"><span class="rar-${d.rarity}">${RAR[d.rarity]}</span> · ${PS ? PS.name : ''}<br><small>You own ${own}</small></div>
          ${bought ? '<button class="btn small" disabled>Bought today</button>' : `<button class="btn small ${save.gold >= cost ? 'primary' : ''}" data-shop="${id}" ${save.gold >= cost ? '' : 'disabled'}>Buy — ${cost} gold</button>`}</div>`; }).join('')}</div>`;
    }

    if (tab === 'workshop') {
      const sp = spares(), spN = sp.reduce((s, x) => s + x.n, 0), spDust = sp.reduce((s, x) => s + x.n * (DUST_VALUE[x.d.rarity] || 5), 0);
      const ws = U._ws || (U._ws = { set: 'core', missing: true });
      const list = (ws.set === 'core' ? RB.CORE_POOL() : RB.FRONTIER.map(id => C[id]).filter(d => d.pack === ws.set)).filter(d => !ws.missing || !(save.owned[d.id] > 0)).sort((a, b) => 'curel'.indexOf(a.rarity) - 'curel'.indexOf(b.rarity) || a.cost - b.cost);
      body = `<p class="lede">Turn spare cards into <b>dust</b>, then spend dust and a little gold to make the exact card you want. A spare is any copy beyond what a deck can hold (2 of most cards, 1 of Unique cards). Your deck copies are never touched.</p>
      <div class="dustbox"><div><b>${spN}</b> spare card${spN === 1 ? '' : 's'} → <b>✦ ${spDust} dust</b><br><small>${sp.slice(0, 8).map(x => `${esc(x.d.name)} ×${x.n}`).join(', ')}${sp.length > 8 ? '…' : ''}</small></div>
        <button class="btn ${spN ? 'primary' : ''}" data-act="dust" ${spN ? '' : 'disabled'}>Turn all spares into dust</button></div>
      ${spN ? `<details class="sparelist" ${ws.spOpen ? 'open' : ''}><summary>Or choose which spares to turn into dust (${sp.length} different card${sp.length === 1 ? '' : 's'})</summary>
        <div class="sparerows">${sp.slice().sort((a, b) => 'lerUc'.indexOf(a.d.rarity) - 'lerUc'.indexOf(b.d.rarity) || a.d.name.localeCompare(b.d.name)).map(x => { const v = DUST_VALUE[x.d.rarity] || 5; return `<div class="sparerow r-${x.d.rarity}" data-card="${x.d.id}"><img alt="" src="${U.cardArt(x.d.id)}"><div class="sn"><b>${esc(x.d.name)}</b><small>${RAR[x.d.rarity] || 'Common'} · ${x.n} spare${x.n === 1 ? '' : 's'} (you keep ${RB.maxCopies(x.d)}) · ✦ ${v} each</small></div><button class="btn small" data-dust1="${x.d.id}">Dust 1 (✦ ${v})</button>${x.n > 1 ? `<button class="btn small ghost" data-dustall="${x.d.id}">All ${x.n} (✦ ${v * x.n})</button>` : ''}</div>`; }).join('')}</div></details>` : ''}
      <p class="kwhat">Dust per spare: ${Object.entries(DUST_VALUE).map(([r, v]) => `${RAR[r]} ${v}`).join(' · ')}. Crafting costs: ${Object.entries(CRAFT).map(([r, [d, g]]) => `${RAR[r]} ${d} dust + ${g} gold`).join(' · ')}.</p>
      <div class="filters">${Object.keys(RB.PACK_STYLES).map(k => `<button class="btn small ${ws.set === k ? '' : 'ghost'}" data-wsset="${k}">${RB.PACK_SETS[k].short || RB.PACK_SETS[k].name}</button>`).join('')}<label class="toggle" style="margin-left:1rem"><input type="checkbox" data-wsmiss ${ws.missing ? 'checked' : ''}> Only cards I don't have</label></div>
      <div class="craftgrid">${list.map(d => { const [dc, gc] = CRAFT[d.rarity] || CRAFT.c, can = save.dust >= dc && save.gold >= gc, own = save.owned[d.id] || 0;
        return `<div class="craftitem"><div class="shopcard" data-card="${d.id}">${U.cardHTML(d.id, {})}</div><small>Own ${own}</small><button class="btn small ${can ? 'primary' : ''}" data-craft="${d.id}" ${can ? '' : 'disabled'}>Craft — ✦${dc} + ${gc}g</button></div>`; }).join('') || '<p class="lede">You have every card in this set. Nice!</p>'}</div>`;
    }

    if (tab === 'treasure') {
      const P = RB.TREASURE_PRICE;
      body = `<p class="lede">Buy an extra treasure pack from a raid you have already beaten. Same as the pack you win: a guaranteed treasure card from that raid as a holofoil, plus rares and a chance of a loot card. Treasure is precious, so these cost a lot more than booster packs.</p>
      <div class="packrow">${Object.values(RB.RAIDS).map(raid => { const won = (save.wins[raid.id] || 0) > 0, hw = (save.heroicWins[raid.id] || 0) > 0, theme = raid.packTheme || 'ember';
        return `<div class="packpick setpick treasurepick ${won ? '' : 'locked'}" style="--sc:${raid.theme || '#d8a84a'}">${U.packHTML({ theme, img: U.art(raid.art, 'raid:' + raid.id), wide: true, act: won ? 'tbuy' : '', data: `data-raid="${raid.id}" data-h="0"`, cls: 'treasure', title: 'Raid Treasure', set: raid.name, count: '5 cards', label: `Buy a ${raid.name} treasure pack` })}
          <div class="pname">${esc(raid.short)}</div><div class="ptheme">${esc(raid.name)}</div>
          ${won ? `<button class="btn small ${save.gold >= P.normal ? 'primary' : ''}" data-act="tbuy" data-raid="${raid.id}" data-h="0" ${save.gold >= P.normal ? '' : 'disabled'}>Treasure pack — ${P.normal} gold</button>
            ${hw ? `<button class="btn small ${save.gold >= P.heroic ? 'primary' : ''}" data-act="tbuy" data-raid="${raid.id}" data-h="1" ${save.gold >= P.heroic ? '' : 'disabled'}>Heroic treasure — ${P.heroic} gold</button>` : '<small>Beat it on Heroic to buy Heroic treasure.</small>'}`
            : `<span class="chip">🔒 Defeat ${esc(raid.short)} first</span>`}</div>`; }).join('')}</div>`;
    }

    if (tab === 'heroes') {
      const heroes = RB.UNLOCK_HEROES.map(id => {
        const h = RB.HEROES[id], open = U.heroOpen(id), buy = h.unlock.how.startsWith('gold:') ? +h.unlock.how.slice(5) : 0;
        return `<div class="mhero ${open ? 'open' : ''}"><img alt="" src="${U.cardArt(id)}"><div><h4>${esc(h.name)}</h4><div class="sub">${RB.FACTIONS[h.fac].short} ${esc(h.race)} ${RB.CLASSES[h.cls].name} · ${h.hp} health</div><p><b>${esc(h.power.name)}:</b> ${esc(h.power.text)}</p>
          ${open ? '<span class="chip ok">Unlocked — pick them in raid setup</span>' : buy ? `<button class="btn small ${save.gold >= buy ? 'primary' : ''}" data-buyhero="${id}" ${save.gold >= buy ? '' : 'disabled'}>Buy for ${buy} gold</button>` : `<span class="chip">To unlock: ${esc(h.unlock.text)}</span>`}</div></div>`;
      }).join('');
      const G = A.GEN || {}, SP = RB.SKIN_PRICE;
      const skins = Object.entries(RB.SKINS).filter(([, s]) => !s.level).map(([sid, s]) => {
        const h = RB.HEROES[s.hero], own = U.ownsSkin(sid), using = U.heroSkin(s.hero) === sid, open = U.heroOpen(s.hero);
        return `<div class="skin ${using ? 'using' : ''}"><div class="skinimg"><img alt="" title="Show the card in this skin" data-zoomskin="${sid}" data-zoomhero="${s.hero}" src="${G['skin_' + sid] || ''}">${using ? '<span class="eq">In use</span>' : ''}</div><h4>${esc(s.name)}</h4><p class="cdesc">${esc(s.desc)}</p>
          ${!open ? `<span class="chip">Unlock ${esc(h.name.split(' ')[0])} first</span>` : !own ? `<button class="btn small ${save.gold >= SP ? 'primary' : ''}" data-skinbuy="${sid}" ${save.gold >= SP ? '' : 'disabled'}>Buy — ${SP} gold</button>` : using ? `<button class="btn small ghost" data-skinoff="${s.hero}">Use the original look</button>` : `<button class="btn small" data-skinuse="${sid}">Use this skin</button>`}</div>`;
      }).join('');
      body = `<h3 class="sec" style="margin-top:.4rem">Hero skins</h3><p class="lede">A new look for a hero you already play: black obsidian plate, polished gold, winter silver or new robes. Your skin shows on the hero card, in raid setup and in the party list. Just for looks: skins never change the rules.</p>
        <div class="skingrid">${skins}</div>
        <h3 class="sec">Heroes for hire</h3><p class="lede">${RB.UNLOCK_HEROES.length} more heroes join the fight once you earn them. Some are unlocked by beating raids, some are bought here.</p><div class="mheroes">${heroes}</div>`;
    }

    const el = U.show('market', `<div class="page">${head}${body}</div>`, !!opts.keep);
    el.onclick = e => {
      const tb = e.target.closest('[data-tab]'); if (tb) return U.market({ tab: tb.dataset.tab });
      const a = e.target.closest('[data-act]');
      const bh = e.target.closest('[data-buyhero]');
      if (bh) { const id = bh.dataset.buyhero, hd = RB.HEROES[id]; if (!hd || !hd.unlock || !String(hd.unlock.how).startsWith('gold:') || U.heroOpen(id) || save.heroes.includes(id)) return; const cost = +hd.unlock.how.slice(5); if (save.gold < cost) return U.toast('Not enough gold yet.'); save.gold -= cost; save.heroes.push(id); U.persist(); U.sfx.quest(); U.toast(`${RB.HEROES[id].name} joins you! Pick them in raid setup.`); return U.market({ keep: true }); }
      const sh = e.target.closest('[data-shop]');
      if (sh) { const id = sh.dataset.shop; if (!C[id] || !RB.shopStock().includes(id)) return; const cost = SHOP_PRICE[C[id].rarity] || 80, st = shopState(); if (st.bought.includes(id) || save.gold < cost) return; save.gold -= cost; grant(id); st.bought.push(id); U.persist(); U.sfx.treasure(); U.toast(`${C[id].name} added to your collection.`); return U.market({ keep: true }); }
      const cr = e.target.closest('[data-craft]');
      if (cr) { const d = C[cr.dataset.craft]; if (!craftable(d)) return; const [dc, gc] = CRAFT[d.rarity] || CRAFT.c; if (save.dust < dc || save.gold < gc) return; save.dust -= dc; save.gold -= gc; grant(d.id); U.persist(); U.sfx.quest(); U.toast(`Crafted ${d.name}!`); return U.market({ keep: true }); }
      const ss = e.target.closest('[data-wsset]'); if (ss) { U._ws.set = ss.dataset.wsset; return U.market({ keep: true }); }
      const sb = e.target.closest('[data-skinbuy]');
      if (sb) { const sid = sb.dataset.skinbuy; if (!RB.SKINS[sid] || RB.SKINS[sid].level || !U.heroOpen(RB.SKINS[sid].hero) || save.gold < RB.SKIN_PRICE || U.ownsSkin(sid)) return; save.gold -= RB.SKIN_PRICE; (save.skinsOwned = save.skinsOwned || []).push(sid); (save.skins = save.skins || {})[RB.SKINS[sid].hero] = sid; U.persist(); U.sfx.quest(); U.toast(`${RB.SKINS[sid].name} unlocked and in use.`); return U.market({ keep: true }); }
      const su = e.target.closest('[data-skinuse]'); if (su) { const sid = su.dataset.skinuse; (save.skins = save.skins || {})[RB.SKINS[sid].hero] = sid; U.persist(); U.sfx.flip(); return U.market({ keep: true }); }
      const so = e.target.closest('[data-skinoff]'); if (so) { delete (save.skins || {})[so.dataset.skinoff]; U.persist(); U.sfx.flip(); return U.market({ keep: true }); }
      // #137: turn chosen spares into dust, one card or one stack at a time (never below the copies a deck can hold)
      const d1 = e.target.closest('[data-dust1], [data-dustall]');
      if (d1) {
        const id = d1.dataset.dust1 || d1.dataset.dustall, x = spares().find(s => s.d.id === id); if (!x) return;
        const k = d1.dataset.dustall ? x.n : 1, gained = k * (DUST_VALUE[x.d.rarity] || 5);
        save.owned[id] -= k; if (save.holo[id] > save.owned[id]) save.holo[id] = save.owned[id];
        save.dust = (save.dust || 0) + gained; (U._ws || (U._ws = { set: 'core', missing: true })).spOpen = true; U.persist(); U.sfx.heal && U.sfx.heal();
        U.toast(`${k} spare ${x.d.name}${k === 1 ? '' : 's'} turned into ${gained} dust.`); return U.market({ keep: true });
      }
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'back') return U.title();
      if (act === 'goldcode') return U.market({ msg: U.redeemGold($('#goldcode').value) });
      if (act === 'dust') {
        let gained = 0, n = 0;
        for (const x of spares()) { gained += x.n * (DUST_VALUE[x.d.rarity] || 5); n += x.n; save.owned[x.d.id] -= x.n; if (save.holo[x.d.id] > save.owned[x.d.id]) save.holo[x.d.id] = save.owned[x.d.id]; }
        save.dust += gained; U.persist(); U.sfx.heal && U.sfx.heal(); U.toast(`${n} spare card${n === 1 ? '' : 's'} turned into ${gained} dust.`); return U.market({ keep: true });
      }
      if (act === 'buy') {
        const st = RB.PACK_STYLES[a.dataset.style] ? a.dataset.style : 'core', sz = st === 'core' ? (+a.dataset.size || 5) : 5;
        if (!U.payForPack(st, sz)) return;
        if (!U.packLock()) { U.refundPack(st, sz); return; }
        U.persist();
        const packEl = a.classList.contains('tcgpack') ? a : ($(`.tcgpack[data-style="${st}"][data-size="${sz}"]`, el) || $(`.tcgpack[data-style="${st}"]`, el));
        return U.openPack(null, false, packEl, RB.rollBooster(null, st, sz));
      }
      if (act === 'tbuy') {
        const raidId = a.dataset.raid, heroic = a.dataset.h === '1', cost = heroic ? RB.TREASURE_PRICE.heroic : RB.TREASURE_PRICE.normal;
        if (!(save.wins[raidId] > 0) || (heroic && !(save.heroicWins[raidId] > 0))) return;
        if (save.gold < cost) return U.toast(`A treasure pack costs ${cost} gold. You have ${save.gold}.`);
        if (!U.packLock()) return;
        save.gold -= cost; U.persist();
        const packEl = a.classList.contains('tcgpack') ? a : $(`.tcgpack[data-raid="${raidId}"]`, el);
        return U.openPack(raidId, heroic, packEl, null, { market: true });
      }
    };
    el.onchange = e => { if (e.target.matches('[data-wsmiss]')) { U._ws.missing = e.target.checked; U.market({ keep: true }); } };
    el.onkeydown = e => { if (e.key === 'Enter' && /buy|tbuy/.test(e.target.dataset.act || '')) e.target.click(); if (e.key === 'Enter' && e.target.id === 'goldcode') el.querySelector('[data-act=goldcode]').click(); };
    el.onmouseover = e => { const c = e.target.closest('.shopcard'); if (c && innerWidth > 900) U.preview(U.cardHTML(c.dataset.card, {}), c); };
    el.onmouseout = e => { if (e.target.closest('.shopcard')) U.hidePreview(); };
  };
})(globalThis.RB);
