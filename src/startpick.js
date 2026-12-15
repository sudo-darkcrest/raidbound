/* RAIDBOUND — #155 pick your starting heroes (Dec 15, 2026): the screen half.
   New players choose 2 of the 6 starting heroes and get only their starter decks (plus 150 gold). The other four
   unlock by goals that show on the Heroes page and in the Market. Any locked hero can still join a raid or a dungeon
   as an AI-played guest with their starter deck, so parties of three still work. */
(function (RB) {
  const U = RB.UI, H = RB.HEROES, save = U.save, esc = U.esc;
  const TIPS = {
    aldric: ['Easy', 'Sturdy plate and big heals. Forgiving while you learn.'],
    thorgrim: ['Easy', 'Shoots from safety with Volley; good at clearing minions.'],
    lyssara: ['Tricky', 'Huge spell damage, but fragile. Plan your shields.'],
    grukka: ['Easy', 'The most health of all, and hits hard. Just charge in.'],
    hruna: ['Medium', 'Keeps the whole party alive. Best with friends or allies.'],
    snix: ['Tricky', 'Draws lots of cards and dodges hits. Rewards clever play.'],
  };

  // the unpicked starting heroes show their goals everywhere a locked hero's unlock text is shown
  U.applyStartGoals = () => {
    if (!Array.isArray(save.startPick)) return;
    for (const id of RB.START_HEROES) {
      const g = RB.startGoal(id, save);
      if (g) H[id].unlock = g;
    }
    const mine = RB.START_HEROES.filter(id => RB.startGoal(id, save) && !RB.UNLOCK_HEROES.includes(id)); RB.UNLOCK_HEROES.unshift(...mine);
    const first = Object.keys(H).find(h => U.heroOpen(h));
    const s0 = U.setupState && U.setupState.seats[0]; if (s0 && !U.heroOpen(s0.hero) && first) s0.hero = first;
  };
  U.applyStartGoals();

  U.pickHeroes = () => new Promise(resolve => {
    const chosen = [];
    const o = document.createElement('div'); o.className = 'overlay';
    const paint = () => {
      o.innerHTML = `<div class="dialog startpick" role="dialog" aria-modal="true"><h3>Choose your first two heroes</h3>
        <p>Each hero brings their own starter deck. The other four join you later: each has a goal to unlock them, and any of them can already come along as an AI-played guest.</p>
        <div class="spgrid">${RB.START_HEROES.map(id => { const h = H[id], t = TIPS[id] || ['', ''], on = chosen.includes(id);
          return `<button class="sphero ${on ? 'on' : ''}" data-pick="${id}" aria-pressed="${on}"><img alt="" src="${U.cardArt(id)}"><b>${esc(h.name)}</b>
            <small>${RB.FACTIONS[h.fac].short} ${esc(h.race)} ${RB.CLASSES[h.cls].name} · ${h.hp} health</small>
            <span class="sppow"><b>${esc(h.power.name)}:</b> ${esc(h.power.text)}</span><span class="sptip"><i class="lvl ${t[0].toLowerCase()}">${t[0]}</i> ${esc(t[1])}</span>${on ? '<i class="spcheck" aria-hidden="true">✓</i>' : ''}</button>`; }).join('')}</div>
        <div class="acts"><span class="spcount">${chosen.length} of ${RB.START_PICKS} chosen</span><button class="btn primary" data-go ${chosen.length === RB.START_PICKS ? '' : 'disabled'}>Start with ${chosen.length === RB.START_PICKS ? chosen.map(id => esc(H[id].name.replace(/^Ser /, '').split(' ')[0])).join(' and ') : 'these heroes'}</button></div></div>`;
    };
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-pick]');
      if (b) { const id = b.dataset.pick, i = chosen.indexOf(id); if (i >= 0) chosen.splice(i, 1); else { if (chosen.length >= RB.START_PICKS) chosen.shift(); chosen.push(id); } paint(); return; }
      if (e.target.closest('[data-go]') && chosen.length === RB.START_PICKS) {
        save.startPick = chosen.slice();
        save.heroes = Array.from(new Set([...(save.heroes || []), ...chosen]));
        save.gold = (save.gold || 0) + RB.START_GOLD;
        U.syncStarters(); U.applyStartGoals(); U.persist();
        o.remove(); U.title(); resolve(chosen);
      }
    });
    paint(); document.body.appendChild(o);
  });

  /* ---------- guests: a locked hero joins as an AI-played hero with their starter deck ---------- */
  U.isGuest = id => !U.heroOpen(id);
})(globalThis.RB);
