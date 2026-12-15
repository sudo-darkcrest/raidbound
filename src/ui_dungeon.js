/* RAIDBOUND — #63 Dungeons screen, setup and results (XP, levels, gold, card-back rewards). */
(function (RB) {
  const U = RB.UI, C = RB.CARDS;
  const { esc } = U;
  const save = U.save;
  const st = U.dungeonState = { id: 'thornwood', mode: 'novice', seats: [{ hero: 'aldric', auto: false }, { hero: 'grukka', auto: true }, { hero: 'lyssara', auto: true }] };

  const dxp = () => save.dxp || 0;
  const lvl = () => RB.dungeonLevel(dxp());
  function xpBar() {
    const L = lvl(), T = RB.DXP_LEVELS, cur = dxp();
    if (L >= T.length) return `<div class="dxp"><b>Dungeon level ${L}</b> (max) · ${cur} XP<div class="xpbar"><i style="width:100%"></i></div></div>`;
    const a = T[L - 1], b = T[L], pct = Math.round((cur - a) / (b - a) * 100);
    return `<div class="dxp"><b>Dungeon level ${L}</b> · ${cur} / ${b} XP to level ${L + 1}<div class="xpbar"><i style="width:${pct}%"></i></div><small>Each level lets <b>3 more of your own cards</b> into a dungeon: added to the starter deck for you, or in a deck you built. Right now: <b>${RB.dungeonSwaps(L)}</b>.</small></div>`;
  }

  // #147: a hero can bring "My deck" when it holds no more of your own cards than your dungeon level allows
  const myCheck = s => RB.dungeonDeckCheck(s.hero, save.decks[s.hero], RB.landsFor(s.hero, save.lands[s.hero]), lvl());
  const deckNote = s => {
    if (!U.heroOpen(s.hero)) return `<p class="dnote"><b>Guest.</b> The AI plays ${esc(RB.HEROES[s.hero].name)} with their starter deck. To unlock them: ${esc(RB.HEROES[s.hero].unlock.text)}.</p>`;
    if (!s.custom) return `<p class="dnote">Dungeon deck: the starter deck plus your best <b>${RB.dungeonSwaps(lvl())}</b> cards.</p>`;
    const c = myCheck(s);
    return c.ok ? `<p class="dnote ok">My deck: brings <b>${c.extra}</b> of your own cards (dungeon level ${lvl()} allows ${c.allow}).</p>` : `<p class="dnote warn">${esc(c.why)}</p>`;
  };
  U.dungeons = function (keep) {
    RB.AUDIO.music('title');
    const D = RB.DUNGEONS, d = D[st.id], M = RB.DUNGEON_MODES;
    const heroes = Object.keys(RB.HEROES).filter(id => U.heroOpen(id));
    // #155: the first seat is always a hero you own; the others may bring guests (AI-played, starter deck), never the same hero twice
    { const used = [], pool = [...heroes, ...(RB.START_HEROES || []).filter(h => !heroes.includes(h)), ...Object.keys(RB.HEROES)];
      st.seats.forEach((s, i) => { if ((i === 0 ? !heroes.includes(s.hero) : !RB.HEROES[s.hero]) || used.includes(s.hero)) s.hero = (i === 0 ? heroes : pool).find(h => !used.includes(h)) || heroes[0]; used.push(s.hero); if (!U.heroOpen(s.hero)) { s.auto = true; s.custom = false; } }); }
    // sorted easiest to hardest by how often the bots win (RB.DUNGEON_RATING, measured), then by tier label
    const tierN = x => ({ I: 1, II: 2, III: 3, IV: 4, V: 5 })[String(x.difficulty).split(' ').pop()] || 9, rate = x => (RB.DUNGEON_RATING || {})[x.id];
    const dlist = Object.values(D).sort((a, b) => (rate(b) != null && rate(a) != null ? rate(b) - rate(a) : 0) || tierN(a) - tierN(b) || (a.hp + 10 * a.strike) - (b.hp + 10 * b.strike));
    const dcols = dlist.length % 4 === 0 ? 4 : 3; // 3 per row until the count fills rows of 4
    // clears broken down by mode; clears from before modes were recorded (Dec 10 2026) show as "earlier"
    U.dungeonClearText = id => {
      const all = (save.dclears || {})[id] || 0, by = (save.dclearsBy || {})[id] || {};
      const parts = Object.keys(RB.DUNGEON_MODES).filter(k => by[k]).map(k => `${by[k]} ${RB.DUNGEON_MODES[k].name}`);
      const known = Object.values(by).reduce((a, b) => a + b, 0); if (all > known) parts.push(`${all - known} earlier`);
      return `Cleared ${all}×: ${parts.join(' · ')}`;
    };
    const cards = dlist.map(x => { const clr = (save.dclears || {})[x.id] || 0;
      return `<button class="dcard ${x.id === st.id ? 'on' : ''}" data-did="${x.id}" style="--dc:${x.theme}"><img alt="" src="${U.art(x.art, 'raid:' + x.id)}"><div><span class="chip tier">${x.difficulty}</span><h4>${esc(x.name)}</h4><div class="boss">${esc(x.boss)}</div>${clr ? `<div class="done">${U.dungeonClearText(x.id)}</div>` : ''}</div></button>`; }).join('');
    // #121: pick heroes from pictures (hover one to see its full card), like the raid screen
    const seats = st.seats.map((s, i) => `<div class="dseat" data-dseat="${i}"><header><img alt="" src="${U.cardArt(s.hero)}"><div><strong>Hero ${i + 1}</strong><small>${esc(RB.HEROES[s.hero].name)}</small></div>${st.seats.length > 1 && i > 0 ? `<button class="btn ghost small" data-rm="${i}" aria-label="Remove hero ${i + 1}">✕</button>` : ''}</header>
      <div class="heropick">${(i === 0 ? heroes : Object.keys(RB.HEROES)).map(h => { const x = RB.HEROES[h], g = !U.heroOpen(h); return `<button class="${h === s.hero ? 'on' : ''} ${g ? 'locked' : ''}" data-hero="${h}" title="${esc(g ? x.name + ' (guest: the AI plays them with their starter deck)' : x.name)}" aria-label="${esc(x.name)}"><img alt="" src="${U.cardArt(h)}">${g ? '<i class="lockicon" aria-hidden="true"></i>' : ''}<span>${g ? 'Guest' : esc(x.name.replace(/^Ser /, '').split(' ')[0])} · ${RB.CLASSES[x.cls].name}</span></button>`; }).join('')}</div>
      <div class="opts"><span class="seg"><button class="${s.custom ? '' : 'on'}" data-ddeck="starter" title="The starter deck plus your best ${RB.dungeonSwaps(lvl())} cards, picked for you">Dungeon deck</button><button class="${s.custom ? 'on' : ''}" data-ddeck="custom" title="The deck you built for this hero, if it fits your dungeon level">My deck</button></span><button class="btn small" data-dedit="${i}">Edit deck</button></div>
      ${deckNote(s)}
      <label class="toggle"><input type="checkbox" data-auto="${i}" ${s.auto ? 'checked' : ''} ${i === 0 ? 'disabled' : ''}> ${i === 0 ? 'You' : 'AI plays this hero'}</label></div>`).join('');
    const n = st.seats.length, hp = d.hp + d.hpPer * (n - 1), mode = M[st.mode];
    const el = U.show('dungeons', `<div class="page"><div class="pagehead"><h2>Dungeons</h2><span class="sp"></span></div>
      <p class="lede">A dungeon runs itself: no boss player needed. Up to three heroes go in with their <b>starter decks</b>. Each turn the dungeon <b>flips</b> cards from its deck (allies, equipment and attacks), then <b>marks</b> one hero at random — and everything it has attacks that hero. Fight through <b>two under-bosses</b>, then the master of the dungeon, in one fight. The dungeon levels up each time an under-boss falls. Win to earn Dungeon XP: every level lets more of your own cards into your deck.</p>
      ${xpBar()}
      <div class="dcards" style="--dcols:${dcols}">${cards}</div>
      <div class="dinfo" style="--dc:${d.theme}"><h3>${esc(d.name)}</h3><p class="lede">${esc(d.intro)}</p>${d.lore ? `<div class="lore inline">${d.lore.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}${d.stages ? `<ol class="gauntlet">${d.stages.map((s, i) => `<li><img alt="" src="${U.art(s.main ? d.art : s.art, s.main ? 'raid:' + d.id : 'ub:' + i + d.id)}"><div><b>${esc(s.main ? d.boss : s.boss)}</b><small>${s.main ? 'Master of the dungeon' : `Under-boss ${i + 1}${s.rule ? ` · ${esc(s.rule.name)}: ${esc(s.rule.text)}` : ''}`}</small></div></li>`).join('')}</ol>` : ''}<ul>${d.rules.map(r => `<li><b>${esc(r.name)}:</b> ${esc(r.text)}</li>`).join('')}</ul></div>
      <h3 class="sec">Difficulty</h3><div class="difficulty"><span class="seg">${Object.entries(M).map(([k, m]) => `<button class="${k === st.mode ? 'on' : ''}" data-mode="${k}">${m.name}</button>`).join('')}</span><p class="kwhat">${esc(mode.text)}</p></div>
      <h3 class="sec">Your party (up to 3)</h3><div class="dseats">${seats}${n < 3 ? `<button class="btn" data-act="add">+ Add a hero</button>` : ''}</div>
      <div class="bossscale"><b>${esc(d.short)} for ${n} hero${n > 1 ? 'es' : ''}:</b> ${hp} health · strikes for ${d.strike + (n - 1) + mode.level - 1} · starts at level ${mode.level} · ${mode.first ? 'goes first' : 'you go first'}</div>
      <div class="startbar"><span class="summary">${esc(d.name)} · ${mode.name} · ${n} hero${n > 1 ? 'es' : ''} · decks: ${st.seats.map(s => s.custom && myCheck(s).ok ? 'my deck' : 'dungeon deck').join(', ')}</span><button class="btn" data-act="online" title="Friends join with a code from their own computer or phone">Play online with friends</button><button class="btn primary big" data-act="go">Enter the dungeon</button></div></div>`, keep);
    el.onclick = e => {
      const t = e.target;
      if (t.closest('[data-act=back]')) return U.title();
      const c = t.closest('[data-did]'); if (c) { st.id = c.dataset.did; return U.dungeons(true); }
      const m = t.closest('[data-mode]'); if (m) { st.mode = m.dataset.mode; return U.dungeons(true); }
      const r = t.closest('[data-rm]'); if (r) { st.seats.splice(+r.dataset.rm, 1); return U.dungeons(true); }
      const dd = t.closest('.dseat [data-ddeck]'); if (dd) { const se = st.seats[+dd.closest('[data-dseat]').dataset.dseat]; if (!U.heroOpen(se.hero)) return U.toast('A guest always brings their starter deck.'); se.custom = dd.dataset.ddeck === 'custom'; return U.dungeons(true); }
      const de = t.closest('[data-dedit]'); if (de) { const s = st.seats[+de.dataset.dedit]; s.custom = true; return U.deckbuilder(s.hero, () => U.dungeons()); }
      const hb = t.closest('.dseat [data-hero]'); if (hb) { st.seats[+hb.closest('[data-dseat]').dataset.dseat].hero = hb.dataset.hero; return U.dungeons(true); }
      if (t.closest('[data-act=add]')) { const used = st.seats.map(s => s.hero); st.seats.push({ hero: [...heroes, ...(RB.START_HEROES || []), ...Object.keys(RB.HEROES)].find(h => !used.includes(h)) || heroes[0], auto: true }); return U.dungeons(true); }
      if (t.closest('[data-act=go]')) return U.startDungeon();
      if (t.closest('[data-act=online]')) return U.online({ dungeon: { id: st.id, diff: st.mode } });
    };
    el.onchange = e => {
      const a = e.target.closest('[data-auto]'); if (a) { const se = st.seats[+a.dataset.auto]; if (!U.heroOpen(se.hero)) { a.checked = true; return U.toast(`${RB.HEROES[se.hero].name} is a guest, so the AI plays them.`); } se.auto = a.checked; }
    };
  };

  U.startDungeon = function () {
    const mode = RB.DUNGEON_MODES[st.mode], swaps = RB.dungeonSwaps(lvl());
    const party = st.seats.map((s, i) => {
      const mine = s.custom && myCheck(s).ok; // #147
      const guest = !U.heroOpen(s.hero), ids = mine && !guest ? save.decks[s.hero].slice() : RB.dungeonDeck(s.hero, save.owned, guest ? 0 : swaps);
      const holoLeft = Object.assign({}, save.holo);
      return { hero: s.hero, auto: i === 0 ? false : s.auto || guest, guest, lands: mine && !guest ? RB.landsFor(s.hero, save.lands[s.hero]) : RB.defaultLands(s.hero), name: 'Hero ' + (i + 1), pet: i === 0 && U.ownsCos(save.sel.pet) ? save.sel.pet : null, deck: ids.map(id => { const h = holoLeft[id] > 0; if (h) holoLeft[id]--; return { id, holo: h }; }) };
    });
    U.battle({ raid: st.id, dungeon: true, difficulty: st.mode, dungeonLevel: mode.level, dungeonFirst: mode.first, party, settings: { autoDefend: save.settings.autoDefend, pauseForInstants: save.settings.pauseForInstants } });
  };

  U.dungeonEnd = function (g, win, cfg, E) {
    const d = g.raid, mode = RB.DUNGEON_MODES[cfg.difficulty] || RB.DUNGEON_MODES.novice;
    const before = lvl(), xp = RB.dungeonXp(g, win, cfg.difficulty);
    save.dxp = dxp() + xp;
    const gold = RB.goldFor(g, win); gold.total = Math.round(gold.total * 0.8); save.gold = (save.gold || 0) + gold.total;
    if (win) { save.dclears = save.dclears || {}; save.dclears[d.id] = (save.dclears[d.id] || 0) + 1; save.dclearsBy = save.dclearsBy || {}; const by = save.dclearsBy[d.id] = save.dclearsBy[d.id] || {}; by[cfg.difficulty] = (by[cfg.difficulty] || 0) + 1; if (cfg.difficulty === 'legendary') save.dlegend = (save.dlegend || 0) + 1; }
    U.persist();
    const fresh = U.checkUnlocks(), after = lvl();
    if (win) { U.sfx.win(); RB.AUDIO.music('victory'); } else { RB.AUDIO.music(null); U.sfx.lose(); }
    const stats = `<div class="stats"><div><b>${g.round}</b>rounds</div><div><b>${g.boss.level}</b>dungeon level reached</div><div><b>${g.stats.dmgDealt}</b>damage dealt</div><div><b>${g.players.filter(p => !p.hero.dead).length}/${g.players.length}</b>heroes standing</div></div>`;
    const lvlUp = after > before ? `<div class="newvault"><b>Dungeon level ${after}!</b> You can now add ${RB.dungeonSwaps(after)} of your own cards to your starter deck in dungeons.</div>` : '';
    const unl = fresh.length ? `<div class="newvault"><b>Unlocked:</b> ${fresh.map(id => esc(RB.COSMETICS[id].name)).join(', ')} — find it in the Vault.</div>` : '';
    const el = U.show('end', `<div class="endscreen ${win ? '' : 'lose'}"><h2>${win ? 'Dungeon cleared' : 'The party has fallen'}</h2><p class="tagline">${win ? `${esc(d.boss)} is defeated on ${mode.name}.` : `${esc(d.short)} still stands with ${Math.max(0, E.bossHp())} health.`}</p>${stats}
      <div class="goldbox"><div class="gtitle">+${xp} Dungeon XP · +${gold.total} gold</div><div class="gparts"><span>Dungeon level <b>${after}</b></span><span>Total XP <b>${save.dxp}</b></span><span>Gold <b>${save.gold}</b></span></div></div>${lvlUp}${unl}
      <div class="menu" style="flex-direction:row;justify-content:center">${cfg.online ? `<button class="btn primary" data-act="lobby">Back to the party lobby</button>` : `<button class="btn primary" data-act="again">${win ? 'Next dungeon' : 'Try again'}</button><button class="btn" data-act="dun">Dungeons</button>`}<button class="btn" data-act="market">Market</button><button class="btn ghost" data-act="title">Title</button></div></div>`);
    el.onclick = e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'again') { if (win) { const ids = Object.keys(RB.DUNGEONS); st.id = ids[(ids.indexOf(d.id) + 1) % ids.length]; return U.dungeons(); } return U.startDungeon(); }
      if (a.dataset.act === 'dun') return U.dungeons();
      if (a.dataset.act === 'lobby') return U.online();
      if (a.dataset.act === 'market') return U.market();
      if (a.dataset.act === 'title') return U.title();
    };
  };
})(globalThis.RB);
