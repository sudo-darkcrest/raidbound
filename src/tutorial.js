/* RAIDBOUND — a short guided first fight (Dec 12, 2026). A weak herald of the Hollow King, a fixed starter hero,
   and a coach box that walks a new player through resources, playing cards, attacking, powers and ending the turn.
   Offered in the welcome message and from How to play; it pays 100 gold the first time. */
(function (RB) {
  const U = RB.UI, $ = U.$, esc = U.esc, save = U.save;
  const base = RB.RAIDS.crypt;
  RB.TUTORIAL = Object.assign({}, base, {
    id: 'tutorial', name: 'First Steps: the Crypt Gate', boss: 'Herald of the Hollow King', short: 'The Herald', difficulty: 'Training',
    hp: 34, hpPer: 0, strike: 3, retaliation: 1, phases: [], omens: null, healSears: false, onAllyDeath: null, tune: null, mythic: null, lore: null,
    intro: 'A lone herald guards the crypt gate. A good place to learn the ropes.',
    rules: [{ name: 'Training', text: 'A gentle fight with a coach to show you how to play. No treasure, but 100 gold the first time you win.' }],
    deck: [['raisedead', 2], ['shadowbolt', 2], ['chill', 2], ['deathcoil', 2], ['whispers', 1]],
  });
  U.tutorial = () => {
    const hid = 'aldric', ids = RB.buildDeck(hid, null, 1);
    U.coachStep = 0;
    U.battle({ raid: 'tutorial', difficulty: 'normal', tutorial: true, noMulligan: true, seed: 4242,
      party: [{ hero: hid, auto: false, deck: ids.map(id => ({ id, holo: false })), lands: RB.defaultLands(hid), name: 'You', pet: null }],
      settings: { autoDefend: true, pauseForInstants: false } });
  };

  /* ---------------- the coach ---------------- */
  // each step: what to say, and when it is done (a test on the game, or a button)
  const STEPS = [
    { t: 'Welcome to your first raid!', b: 'Your hero is at the bottom. The boss, the Herald, is at the top. Bring its health bar to zero to win; if your hero falls, you lose.', next: 'Show me' },
    { t: 'Step 1: make a resource', b: 'Once per turn you may turn any card in your hand into a resource. Click a card, then choose <b>Play as a resource</b>. Resources pay for your other cards.', done: (E, p) => p.resPlayed || E.g.round > 1 },
    { t: 'Step 2: play a card', b: 'The number in a card\'s top-left corner is its cost. Click a card you can afford and play it. <b>Allies</b> stay on the table and fight for you; <b>abilities</b> happen at once.', done: (E, p) => (E.g.stats.cardsPlayed || 0) >= 1 || E.g.round > 1 },
    { t: 'Step 3: attack', b: 'Click your <b>hero</b>, then click the <b>boss</b>. Your hero may attack once every turn, even without a weapon. The boss hits back a little (its retaliation).', done: (E, p) => E.g.boss.damage > 0 || p.hero.ex || E.g.round > 1 },
    { t: 'Step 4: end your turn', b: 'When you have done all you want, press <b>End turn</b>. The boss then plays its own cards and strikes one of you.', done: (E) => E.g.round > 1 },
    { t: 'Your hero power', b: 'Every hero has one <b>power</b> to use once per fight. Aldric\'s heals 10 damage. Click your hero\'s power button when it helps most — often after the boss has hurt you.', next: 'Got it' },
    { t: 'Allies and gear', b: 'Allies you played can attack too, from the turn after they arrive. Weapons and armor attach to your hero. Hover or long-press any card to read it.', next: 'Got it' },
    { t: 'You\'ve got this', b: 'Bring the Herald down! If you ever want help, <b>Auto-play turn</b> plays a turn for you. Mulligan, Instants and more are explained in How to play.', next: 'Let\'s go' },
  ];
  let box = null, iv = null;
  const close = () => { if (box) { box.remove(); box = null; } };
  const draw = () => {
    const s = STEPS[U.coachStep]; if (!s) { close(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'coach'; document.body.appendChild(box);
      box.addEventListener('click', e => { const b = e.target.closest('[data-coach]'); if (!b) return; if (b.dataset.coach === 'skip') U.coachStep = STEPS.length; else U.coachStep++; draw(); }); }
    box.innerHTML = `<div class="ct">${esc(s.t)}<small>${Math.min(U.coachStep + 1, STEPS.length)} / ${STEPS.length}</small></div><p>${s.b}</p><div class="cacts">${s.next ? `<button class="btn small primary" data-coach="next">${esc(s.next)}</button>` : '<span class="cwait">Do it now…</span>'}<button class="btn small ghost" data-coach="skip">Hide the coach</button></div>`;
  };
  const tick = () => {
    const E = U.currentGame, on = E && E.g && E.g.cfg && E.g.cfg.tutorial && !E.g.over && !$('#battle').classList.contains('hidden');
    if (!on) { close(); return; }
    const s = STEPS[U.coachStep]; if (!s) { close(); return; }
    if (s.done && s.done(E, E.g.players[0])) { U.coachStep++; }
    draw();
  };
  if (typeof document !== 'undefined' && !iv) iv = setInterval(tick, 400);

  // a special end screen for the training fight
  U.tutorialEnd = (E, win) => {
    close();
    const firstWin = win && !save.tutorialDone;
    if (firstWin) { save.tutorialDone = true; save.gold = (save.gold || 0) + 100; U.persist(); }
    if (win) { U.sfx.win(); RB.AUDIO.music('victory'); } else { RB.AUDIO.music(null); U.sfx.lose(); }
    const el = U.show('end', `<div class="endscreen ${win ? '' : 'lose'}"><h2>${win ? 'Training complete' : 'The Herald holds the gate'}</h2>
      <p class="tagline">${win ? 'You\'re ready for real raids. Next: try the Crypt of the Hollow King on Normal, or a dungeon.' : 'No harm done. Try again, or use Auto-play turn to watch how it\'s done.'}</p>
      <div class="goldbox"><div class="gtitle">${firstWin ? `+100 gold <span>(you have ${save.gold})</span>` : 'No reward'}</div><div class="gnote">${firstWin ? 'A thank-you for finishing the training.' : win ? 'The training gold is paid once.' : 'Win the training fight once for 100 gold.'}</div></div>
      <div class="menu" style="flex-direction:row;justify-content:center"><button class="btn primary" data-act="raid">${win ? 'Choose a raid' : 'Try again'}</button><button class="btn" data-act="dungeons">Dungeons</button><button class="btn ghost" data-act="title">Title</button></div></div>`);
    el.onclick = e => { const a = e.target.closest('[data-act]'); if (!a) return; if (a.dataset.act === 'raid') return win ? U.setup() : U.tutorial(); if (a.dataset.act === 'dungeons') return U.dungeons(); if (a.dataset.act === 'title') return U.title(); };
  };
})(globalThis.RB);
