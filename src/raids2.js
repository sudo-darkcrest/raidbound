/* RAIDBOUND — #163 two new raids (The Ogre's Larder, the easiest raid; The Broodmaw Caverns, a spider queen and her swarm)
   and two new dungeons (Ravenhold Keep: gate, hall, vault; The Frostfang Den: the pass, the cave, the den).
   Every picture has its own id (img) and borrows an existing painting (alt) until it is painted from the Gemini prompt page. */
(function (RB) {
  const C = RB.CARDS, TK = RB.TOKENS, BC = RB.BOSSCARDS;
  const P = (img, alt) => ({ img, alt });
  const nH = E => E.heroes().length;
  const soakText = 'Soak: 2 damage, plus 3 for each hero, is shared by the heroes who step into the circle. If no one does, it hits every hero in full.';
  const tok = (id, o) => { o.id = id; o.type = o.type || 'ally'; TK[id] = o; };
  const boss = (raid, id, o, n) => { o.id = id; BC[id] = o; RB.RAIDS[raid].deck.push([id, n || 1]); };
  const omen = (id, o) => { o.id = id; o.kind = 'omen'; o.omen = true; BC[id] = o; };
  const dmgEach = async (E, list, n) => { for (const t of list) await E.dmg(t, n, { kind: 'boss' }); };
  const hit = async (E, h, n) => { if (h) await E.dmg(E.heroT(h), n, { kind: 'boss' }); };
  const minionsDmg = async (E, c, n) => { for (const t of E.aoe(E.minions(), n)) await E.dmg(t, n, { p: c.p, kind: 'effect' }); };
  const strongestEach = E => E.heroes().map(h => E.allAllies().filter(t => t.p === h).sort((a, b) => E.atkOf(b) - E.atkOf(a))[0]).filter(Boolean);

  /* ============================== THE OGRE'S LARDER (easiest raid) ============================== */
  tok('og_scullion', { name: 'Goblin Scullion', atk: 1, hp: 2, race: 'Goblin', ai: 'random', art: P('og_scullion', 'campcook') });
  tok('og_boar', { name: 'War Boar', atk: 2, hp: 2, kw: ['ferocity'], race: 'Beast', ai: 'random', art: P('og_boar', 'boar_t') });
  tok('og_brute', { name: 'Ogre Brute', atk: 4, hp: 5, race: 'Ogre', ai: 'lowest', art: P('og_brute', 'ogre') });
  tok('og_mauler', { name: 'Ogre Mauler', atk: 3, hp: 4, kw: ['crushing'], race: 'Ogre', ai: 'allies', art: P('og_mauler', 'emberbrute') });

  RB.RAIDS.ogre = {
    id: 'ogre', name: 'The Ogre\'s Larder', boss: 'Grubnak, the Gorger', short: 'Grubnak', difficulty: 'Initiate', hp: 92, hpPer: 80, strike: 5, retaliation: 1,
    intro: 'A hill ogre has emptied every farm in the valley into his cave. He is still hungry.',
    rules: [
      { name: 'Hunger', text: 'Each boss turn adds 1 Hunger. At 4 Hunger, Grubnak has a Feast: he bites the ally with the most health for 5 damage (or the hero with the most health, if there are no allies) and heals 5. Then his Hunger is back to 0.' },
      { name: 'Thick Skull', text: 'Melee attackers take 1 damage back when they strike Grubnak.' },
      { name: 'Omens: Rumbling Belly', text: 'An omen every boss turn with 3 or 4 heroes, every other boss turn with 2, every third with 1. The next three are shown above Grubnak.' },
      { name: 'Belly Rage (50%)', text: 'An Ogre Brute (4/5) lumbers in to help, and Grubnak\'s strike deals 1 more damage.' },
      { name: 'Second Helping (25%)', text: 'Grubnak reveals 1 more boss card each turn.' },
    ],
    counter: { name: 'Hunger', max: 4, riseText: 'Grubnak\'s belly rumbles: Hunger {v} of {max}.', fallText: 'Grubnak\'s Hunger falls to {v} of {max}.', resetText: 'Grubnak is full, for now: Hunger is back to 0.',
      onMax: async E => { E.log('Grubnak has a Feast!', 'boss'); E.banner('Feast', 'boss'); const a = E.allyBy('hp', 'max'); if (a) await E.dmg(a, 5, { kind: 'boss' }); else await hit(E, E.mostHealth(), 5); if (!E.g.over) await E.bossHeal(5); } },
    counterPerTurn: 1,
    omens: ['og_o_rumble', 'og_o_rumble', 'og_o_smell', 'og_o_gut', 'og_o_hangry', 'og_o_rocks', 'og_o_pantry', 'og_o_nap'],
    phases: [
      { at: 0.5, name: 'Belly Rage', text: 'An Ogre Brute lumbers in to help, and Grubnak\'s strike deals 1 more damage.', run: async E => { await E.summonMinion('og_brute', 1); E.g.boss.strikeBonus += 1; } },
      { at: 0.25, name: 'Second Helping', text: 'Grubnak now reveals 1 more boss card each turn.', run: async E => { E.g.boss.cardsPerTurn += 1; } },
    ],
    deck: [], treasure: [], theme: '#e0a050', music: 'ogre', packTheme: 'ember',
    art: P('boss_grubnak', 'ogre'),
  };
  const ogre = (id, o, n) => boss('ogre', id, o, n);
  ogre('og_clubsmash', { name: 'Club Smash', kind: 'attack', text: 'Deal 5 damage to the hero with the most health.', run: async E => hit(E, E.mostHealth(), 5), art: P('og_clubsmash', 'ogre') }, 2);
  ogre('og_bellyflop', { name: 'Belly Flop', kind: 'attack', text: 'Deal 2 damage to each ally.', run: async E => dmgEach(E, E.allAllies(), 2), art: P('og_bellyflop', 'rampage') }, 2);
  ogre('og_kitchen', { name: 'Kitchen Help', kind: 'summon', text: 'Summon two Goblin Scullions (1/2).', run: async E => E.summonMinion('og_scullion', 2), art: TK.og_scullion.art }, 2);
  ogre('og_boars', { name: 'Loose the Boars', kind: 'summon', text: 'Summon two War Boars (2/2, Swift).', run: async E => E.summonMinion('og_boar', 2), art: TK.og_boar.art }, 2);
  ogre('og_brutes', { name: 'Call the Brute', kind: 'summon', text: 'Summon an Ogre Brute (4/5).', run: async E => E.summonMinion('og_brute', 1), art: TK.og_brute.art });
  ogre('og_boulder', { name: 'Hurl Boulder', kind: 'attack', text: 'Deal 4 damage to a random hero.', run: async E => hit(E, E.randomHero(), 4), art: P('og_boulder', 'gcstormgiant') }, 2);
  ogre('og_stew', { name: 'Hearty Stew', kind: 'heal', text: 'Grubnak heals 6 and gains 1 Hunger.', run: async E => { await E.bossHeal(6); await E.addCounter(1); }, art: P('og_stew', 'campcook') });
  ogre('og_bellow', { name: 'Hungry Bellow', kind: 'curse', text: 'Each hero discards a random card.', run: async E => { for (const h of E.heroes()) E.discardRandom(h); }, art: P('og_bellow', 'battleshout') });
  ogre('og_snack', { name: 'Grab a Snack', kind: 'attack', text: 'Destroy the ally with the least health. Grubnak heals 2.', run: async E => { const t = E.allyBy('hp', 'min'); if (t) await E.destroyAlly(t); await E.bossHeal(2); }, art: P('og_snack', 'devour') });
  ogre('og_stomp', { name: 'Ground Stomp', kind: 'curse', text: 'Exhaust all allies. (Bulwark allies can\'t cover this round.)', run: async E => E.exhaustAllies(), art: P('og_stomp', 'bracingslam') });
  ogre('og_meat', { name: 'Toss the Scraps', kind: 'buff', text: 'Each boss minion gets +1 ATK and +1 health.', run: async E => E.buffMinions(1, 1), art: P('og_meat', 'campcook') });
  ogre('og_gnaw', { name: 'Gnaw', kind: 'attack', text: 'Deal 4 damage to the hero with the most threat.', run: async E => hit(E, E.threatTarget(), 4), art: P('og_gnaw', 'ogre') });
  // the five extras every raid has
  ogre('og_breath', { name: 'Onion Breath', kind: 'attack', text: 'Deal 1 damage to each hero and ally.', run: async E => dmgEach(E, E.friendlyChars(), 1), art: P('og_breath', 'chokesmoke') });
  ogre('og_stewpot', { name: 'Fling the Stewpot', kind: 'attack', text: 'Deal 3 damage to a random hero twice.', run: async E => { for (let i = 0; i < 2; i++) await hit(E, E.randomHero(), 3); }, art: P('og_stewpot', 'firebomb') });
  ogre('og_maulers', { name: 'Ogre Mauler', kind: 'summon', text: 'Summon an Ogre Mauler (3/4, Crushing).', run: async E => E.summonMinion('og_mauler', 1), art: TK.og_mauler.art });
  ogre('og_grease', { name: 'Greasy Floor', kind: 'event', turns: 2, text: 'Lasts 2 rounds: at the start of each hero\'s turn, that hero slips and takes 1 damage.', heroStart: async (E, p) => E.dmg(E.heroT(p), 1, { kind: 'boss' }), art: P('og_grease', 'smeltbrew') });
  ogre('og_seconds', { name: 'Seconds, Please', kind: 'heal', text: 'Grubnak heals 4 and gains 2 Hunger.', run: async E => { await E.bossHeal(4); await E.addCounter(2); }, art: P('og_seconds', 'campcook') });
  const OO = 'Omen: The Ogre\'s Larder';
  omen('og_o_rumble', { name: 'Rumbling Belly', soak: true, text: soakText, run: async E => E.soak(2 + 3 * nH(E), 'Rumbling Belly'), art: P('og_o_rumble', 'ogre') });
  omen('og_o_smell', { name: 'Smell of Supper', text: 'Summon a War Boar (2/2, Swift) for each hero.', run: async E => E.summonMinion('og_boar', nH(E)), art: TK.og_boar.art });
  omen('og_o_gut', { name: 'Grumbling Gut', text: 'Grubnak gains 1 Hunger.', run: async E => E.addCounter(1), art: P('og_o_gut', 'ogre') });
  omen('og_o_hangry', { name: 'Hangry', text: 'Grubnak\'s strike this turn deals 2 more damage.', run: async E => E.strikeUp(2), art: P('og_o_hangry', 'rampage') });
  omen('og_o_rocks', { name: 'Falling Rocks', text: 'Deal 1 damage to each ally.', run: async E => dmgEach(E, E.allAllies(), 1), art: P('og_o_rocks', 'eruption') });
  omen('og_o_pantry', { name: 'Pantry Raid', text: 'Grubnak heals 4.', run: async E => E.bossHeal(4), art: P('og_o_pantry', 'campcook') });
  omen('og_o_nap', { name: 'Afternoon Nap', text: 'A moment of quiet: each hero heals 2.', run: async E => { for (const h of E.heroes()) await E.heal(E.heroT(h), 2); }, art: P('og_o_nap', 'sleepinggrove') });

  /* ============================== THE BROODMAW CAVERNS (a spider queen and her swarm) ============================== */
  tok('sp_spiderling', { name: 'Spiderling', atk: 2, hp: 1, kw: ['ferocity'], race: 'Beast', ai: 'random', art: P('sp_spiderling', 'scarab') });
  tok('sp_venomfang', { name: 'Venomfang Hunter', atk: 2, hp: 3, kw: ['ambush'], race: 'Beast', ai: 'lowest', art: P('sp_venomfang', 'lurker') });
  tok('sp_webspinner', { name: 'Webspinner', atk: 1, hp: 4, race: 'Beast', ai: 'random', art: P('sp_webspinner', 'lurker') });
  tok('sp_eggsac', { name: 'Egg Sac', atk: 0, hp: 4, aiKill: 4, race: 'Beast', ai: 'random', text: 'When the Brood hatches, each Egg Sac adds a Spiderling.', art: P('sp_eggsac', 'infernalbrood') });
  tok('sp_guardian', { name: 'Brood Guardian', atk: 3, hp: 6, kw: ['guardian'], race: 'Beast', ai: 'lowest', art: P('sp_guardian', 'basilisk') });
  tok('sp_pet', { name: 'Tamed Spiderling', atk: 1, hp: 1, kw: ['ferocity'], race: 'Beast', art: P('sp_spiderling', 'scarab') });
  const eggs = E => E.g.boss.minions.filter(m => m.id === 'sp_eggsac').length;

  RB.RAIDS.spider = {
    id: 'spider', name: 'The Broodmaw Caverns', boss: 'Vexxara, the Brood Queen', short: 'Vexxara', difficulty: 'Veteran', hp: 124, hpPer: 112, strike: 6, retaliation: 2,
    intro: 'Under the old silver mines, a spider the size of a house has filled the tunnels with her children.',
    rules: [
      { name: 'The Brood', text: 'Each boss turn adds 1 to the Brood. At 3 the eggs hatch: a Spiderling (2/1, Swift) for each hero, plus one more for each Egg Sac on Vexxara\'s side. Then the Brood is back to 0.' },
      { name: 'Egg Sacs', text: 'Vexxara begins the fight with two Egg Sacs (0/4), or one for each hero if there are more. Smash them to slow the swarm.' },
      { name: 'Chitin Plates', text: 'Melee attackers take 2 damage back when they strike Vexxara.' },
      { name: 'Omens: the Silken Dark', text: 'An omen every boss turn with 3 or 4 heroes, every other boss turn with 2, every third with 1. The next three are shown above Vexxara.' },
      { name: 'Web of Silk (60%)', text: 'Vexxara wraps the strongest ally of each hero in silk (frozen) and calls a Brood Guardian (3/6, Guardian).' },
      { name: 'Queen\'s Fury (30%)', text: 'Vexxara reveals 1 more boss card each turn.' },
    ],
    setup: async E => E.summonMinion('sp_eggsac', Math.max(2, E.g.players.length)),
    counter: { name: 'Brood', max: 3, riseText: 'The egg sacs pulse: Brood {v} of {max}.', fallText: 'The Brood falls to {v} of {max}.', resetText: 'The hatchlings scatter: the Brood is back to 0.',
      onMax: async E => { const k = nH(E) + eggs(E); E.log('The eggs hatch!', 'boss'); E.banner('The Brood Hatches', 'boss'); await E.summonMinion('sp_spiderling', Math.max(1, k)); } },
    counterPerTurn: 1,
    omens: ['sp_o_collapse', 'sp_o_collapse', 'sp_o_tremble', 'sp_o_skitter', 'sp_o_mist', 'sp_o_bonds', 'sp_o_hunger', 'sp_o_still'],
    phases: [
      { at: 0.6, name: 'Web of Silk', text: 'Vexxara wraps the strongest ally of each hero in silk and calls a Brood Guardian.', run: async E => { for (const t of strongestEach(E)) E.freeze(t); await E.summonMinion('sp_guardian', 1); } },
      { at: 0.3, name: 'Queen\'s Fury', text: 'Vexxara now reveals 1 more boss card each turn.', run: async E => { E.g.boss.cardsPerTurn += 1; } },
    ],
    deck: [], treasure: [], theme: '#b070ff', music: 'spider', packTheme: 'void',
    art: P('boss_vexxara', 'lurker'),
  };
  const spider = (id, o, n) => boss('spider', id, o, n);
  spider('sp_brood', { name: 'Skittering Brood', kind: 'summon', text: 'Summon three Spiderlings (2/1, Swift).', run: async E => E.summonMinion('sp_spiderling', 3), art: TK.sp_spiderling.art }, 2);
  spider('sp_hunter', { name: 'Venomfang Hunter', kind: 'summon', text: 'Summon a Venomfang Hunter (2/3, Ambush).', run: async E => E.summonMinion('sp_venomfang', 1), art: TK.sp_venomfang.art }, 2);
  spider('sp_spinner', { name: 'Webspinner', kind: 'summon', text: 'Summon a Webspinner (1/4). It freezes the ally with the highest ATK.', run: async E => { await E.summonMinion('sp_webspinner', 1); const t = E.allyBy('atk', 'max'); if (t) E.freeze(t); }, art: TK.sp_webspinner.art });
  spider('sp_lay', { name: 'Lay Eggs', kind: 'summon', text: 'Summon an Egg Sac (0/4). The Brood grows by 1.', run: async E => { await E.summonMinion('sp_eggsac', 1); await E.addCounter(1); }, art: TK.sp_eggsac.art }, 2);
  spider('sp_guard', { name: 'Brood Guardian', kind: 'summon', text: 'Summon a Brood Guardian (3/6, Guardian).', run: async E => E.summonMinion('sp_guardian', 1), art: TK.sp_guardian.art });
  spider('sp_web', { name: 'Web Snare', kind: 'curse', text: 'The strongest ally of each hero is frozen: it won\'t ready on its owner\'s next turn.', run: async E => { for (const t of strongestEach(E)) E.freeze(t); }, art: P('sp_web', 'snare') }, 2);
  spider('sp_cocoon', { name: 'Cocoon', kind: 'attack', text: 'Destroy the ally with the least health. Vexxara heals 3.', run: async E => { const t = E.allyBy('hp', 'min'); if (t) await E.destroyAlly(t); await E.bossHeal(3); }, art: P('sp_cocoon', 'entomb') });
  spider('sp_venom', { name: 'Venom Spray', kind: 'event', turns: 2, text: 'Lasts 2 rounds: at the start of each hero\'s turn, that hero takes 1 damage.', heroStart: async (E, p) => E.dmg(E.heroT(p), 1, { kind: 'boss' }), art: P('sp_venom', 'poisonblades') }, 2);
  spider('sp_bite', { name: 'Queen\'s Bite', kind: 'attack', text: 'Deal 5 damage to the hero with the most threat.', run: async E => hit(E, E.threatTarget(), 5), art: P('sp_bite', 'lurker') }, 2);
  spider('sp_fangs', { name: 'Rain of Fangs', kind: 'attack', text: 'Deal 2 damage to each hero.', run: async E => dmgEach(E, E.heroes().map(h => E.heroT(h)), 2), art: P('sp_fangs', 'fanknives') });
  spider('sp_feed', { name: 'Feed the Brood', kind: 'buff', text: 'Each boss minion gets +1 ATK and +1 health.', run: async E => E.buffMinions(1, 1), art: P('sp_feed', 'infernalbrood') });
  spider('sp_drop', { name: 'Ceiling Drop', kind: 'attack', text: 'Deal 4 damage to a random hero.', run: async E => hit(E, E.randomHero(), 4), art: P('sp_drop', 'ambush') }, 2);
  // the five extras every raid has
  spider('sp_wrap', { name: 'Silk Wrap', kind: 'curse', text: 'Exhaust all allies. (Bulwark allies can\'t cover this round.)', run: async E => E.exhaustAllies(), art: P('sp_wrap', 'inkcloud') });
  spider('sp_paralyze', { name: 'Paralytic Venom', kind: 'event', turns: 2, dmgTakenMod: 1, text: 'Lasts 2 rounds: heroes take 1 extra damage from every source.', art: P('sp_paralyze', 'frailty') });
  spider('sp_swarm', { name: 'The Swarm', kind: 'summon', text: 'Summon a Spiderling (2/1, Swift) for each hero, plus one.', run: async E => E.summonMinion('sp_spiderling', nH(E) + 1), art: P('sp_swarm', 'scarab') });
  spider('sp_molt', { name: 'Molting', kind: 'heal', text: 'Vexxara heals 6. Each boss minion gets +1 health.', run: async E => { await E.bossHeal(6); E.buffMinions(0, 1); }, art: P('sp_molt', 'renewal') });
  spider('sp_acid', { name: 'Acid Spit', kind: 'curse', text: 'Destroy a random piece of armor on each hero.', run: async E => { for (const h of E.heroes()) await E.destroyArmor(h); }, art: P('sp_acid', 'meltarmor') });
  omen('sp_o_collapse', { name: 'Web Collapse', soak: true, text: soakText, run: async E => E.soak(2 + 3 * nH(E), 'Web Collapse'), art: P('sp_o_collapse', 'snare') });
  omen('sp_o_tremble', { name: 'The Eggs Tremble', text: 'The Brood grows by 1.', run: async E => E.addCounter(1), art: TK.sp_eggsac.art });
  omen('sp_o_skitter', { name: 'Skittering in the Dark', text: 'Summon a Spiderling (2/1, Swift) for each hero.', run: async E => E.summonMinion('sp_spiderling', nH(E)), art: TK.sp_spiderling.art });
  omen('sp_o_mist', { name: 'Venom Mist', text: 'Deal 1 damage to each hero.', run: async E => dmgEach(E, E.heroes().map(h => E.heroT(h)), 1), art: P('sp_o_mist', 'chokesmoke') });
  omen('sp_o_bonds', { name: 'Silken Bonds', text: 'The ally with the highest ATK is frozen: it won\'t ready on its owner\'s next turn.', run: async E => { const t = E.allyBy('atk', 'max'); if (t) E.freeze(t); }, art: P('sp_o_bonds', 'snare') });
  omen('sp_o_hunger', { name: 'Hungry Brood', text: 'Each boss minion gets +1 ATK.', run: async E => E.buffMinions(1, 0), art: P('sp_o_hunger', 'scarab') });
  omen('sp_o_still', { name: 'Still Webs', text: 'A moment of quiet: each hero heals 2.', run: async E => { for (const h of E.heroes()) await E.heal(E.heroT(h), 2); }, art: P('sp_o_still', 'moonwell') });

  // the easiest raid goes first in every list
  const order = ['ogre', 'crypt', 'spider', 'molten', 'tide'], R0 = RB.RAIDS;
  RB.RAIDS = {}; for (const k of [...order, ...Object.keys(R0).filter(k => !order.includes(k))]) RB.RAIDS[k] = R0[k];
  Object.assign(RB.RAIDS.crypt, { packTheme: 'void' }); Object.assign(RB.RAIDS.tide, { packTheme: 'frost' }); Object.assign(RB.RAIDS.molten, { packTheme: 'ember' });

  /* ---------- raid treasure: 14 for each new raid ---------- */
  const addT = (raid, id, o) => { o.id = id; o.fac = o.fac || 'neutral'; o.rarity = o.rarity || 'r'; o.set = raid; C[id] = o; RB.RAIDS[raid].treasure.push(id); };
  const T1 = (id, o) => addT('ogre', id, o);
  T1('og_cleaver', { name: 'Grubnak\'s Meat Cleaver', type: 'weapon', wtype: 'axe', cost: 3, atk: 4, strike: 1, cls: ['warrior', 'ranger'], tags: ['heal'], text: 'When your hero attacks with this, heal 1 damage from your hero.', onAttack: async (E, c) => E.heal(E.heroT(c.p), 1, { p: c.p }), art: P('og_cleaver', 'cleaver') });
  T1('og_club', { name: 'Ogre-Bone Club', type: 'weapon', wtype: 'mace', cost: 2, atk: 3, strike: 1, cls: ['paladin', 'warrior', 'priest'], art: P('og_club', 'earthmace') });
  T1('og_belt', { name: 'Gorger\'s Belt', type: 'armor', slot: 'legs', atype: 'leather', cost: 2, def: 2, use: 1, heroAtk: 1, text: 'Your hero has +1 ATK.', art: P('og_belt', 'pouchbelt') });
  T1('og_hide', { name: 'Ogrehide Vest', type: 'armor', slot: 'chest', atype: 'mail', cost: 3, def: 3, use: 1, art: P('og_hide', 'hidejerkin') });
  T1('og_pot', { name: 'Bottomless Stewpot', type: 'item', cost: 2, tags: ['heal'], text: 'At the start of your turn, heal 2 damage from your hero.', start: async (E, p) => E.heal(E.heroT(p), 2, { p }), art: P('og_pot', 'smeltbrew') });
  T1('og_pip', { name: 'Pip, the Runaway Scullion', type: 'ally', cost: 1, atk: 1, hp: 2, race: 'Goblin', tags: ['draw'], text: 'When Pip enters play, draw a card.', onEnter: async (E, c) => E.draw(c.p, 1), flavor: 'He took the good ladle with him.', art: P('og_pip', 'campcook') });
  T1('og_hillboar', { name: 'Hill Boar', type: 'ally', cost: 3, atk: 3, hp: 3, kw: ['ferocity'], race: 'Beast', rarity: 'u', art: P('og_hillboar', 'thornboar') });
  T1('og_mog', { name: 'Gentle Mog', type: 'ally', cost: 5, atk: 4, hp: 7, kw: ['protector'], race: 'Ogre', rarity: 'e', tags: ['shield'], text: 'An ogre who would rather cook than fight. When Mog enters play, prevent the next 3 damage to your hero.', onEnter: async (E, c) => E.shield(c.p, 3), art: P('og_mog', 'ogre') });
  T1('og_toss', { name: 'Boulder Toss', type: 'ability', speed: 'basic', cost: 3, target: 'enemy', tags: ['dmg'], dmg: 5, text: 'Deal 5 damage to an enemy.', run: async (E, c) => E.dmg(c.target, 5, { p: c.p, kind: 'spell' }), art: P('og_toss', 'gcstormgiant') });
  T1('og_feast', { name: 'Hearty Feast', type: 'ability', speed: 'basic', cost: 3, target: 'none', tags: ['healAll', 'heal'], heal: 3, text: 'Heal 3 damage from each friendly hero and ally.', run: async (E, c) => { for (const t of E.friendlyChars()) await E.heal(t, 3, { p: c.p }); }, art: P('og_feast', 'campcook') });
  T1('og_raid', { name: 'Raid the Larder', type: 'quest', cost: 0, qcost: 2, text: 'Play as a resource. Complete (pay 2): draw 2 cards and heal 3 damage from your hero.', reward: async (E, c) => { await E.draw(c.p, 2); await E.heal(E.heroT(c.p), 3, { p: c.p }); }, art: P('og_raid', 'supplyraid') });
  T1('og_hills', { name: 'The Ogre Hills', type: 'location', cost: 0, lcost: 2, tags: ['dmgRandom'], text: 'Play as a resource. Once per turn: pay 2 to roll a rock down the hill: 2 damage to a random enemy.', lrun: async (E, c) => { const t = E.randomEnemy(); if (t) await E.dmg(t, 2, { p: c.p, kind: 'effect' }); }, art: P('og_hills', 'land_foothills') });
  T1('og_tooth', { name: 'Ogre Tooth Charm', type: 'item', cost: 1, heroAtk: 1, rarity: 'u', text: 'Your hero has +1 ATK.', art: P('og_tooth', 'warcharm') });
  T1('og_stomach', { name: 'Iron Stomach', type: 'ability', speed: 'instant', react: 'hero', cost: 1, target: 'none', tags: ['shield'], shield: 3, text: 'Prevent the next 3 damage to your hero.', run: async (E, c) => E.shield(c.p, 3), art: P('og_stomach', 'recuperate') });

  const T2 = (id, o) => addT('spider', id, o);
  T2('sp_fangdagger', { name: 'Broodfang Dagger', type: 'weapon', wtype: 'dagger', cost: 2, atk: 3, strike: 1, cls: ['rogue', 'mage'], tags: ['aoeMinion'], text: 'When your hero attacks with this, deal 1 damage to a random enemy minion.', onAttack: async (E, c) => { const m = E.minions(); if (m.length) await E.dmg(m[Math.floor(E.rnd() * m.length)], 1, { p: c.p, kind: 'effect' }); }, art: P('sp_fangdagger', 'stiletto') });
  T2('sp_silkbow', { name: 'Silkstring Bow', type: 'weapon', wtype: 'bow', cost: 3, atk: 3, strike: 1, kw: ['longrange'], cls: ['ranger'], art: P('sp_silkbow', 'hornbow') });
  T2('sp_silkrobe', { name: 'Robe of Spun Silk', type: 'armor', slot: 'chest', atype: 'cloth', cost: 2, def: 2, use: 0, spell: 1, text: 'Your spells and powers deal +1 damage.', art: P('sp_silkrobe', 'moonweave') });
  T2('sp_chitin', { name: 'Chitin Helm', type: 'armor', slot: 'head', atype: 'mail', cost: 2, def: 2, use: 1, art: P('sp_chitin', 'ironhelm') });
  T2('sp_venomvial', { name: 'Vial of Brood Venom', type: 'item', cost: 2, heroAtk: 1, text: 'Your hero has +1 ATK.', art: P('sp_venomvial', 'poisonblades') });
  T2('sp_charm', { name: 'Silk Cocoon Charm', type: 'item', cost: 2, rarity: 'u', tags: ['shield'], text: 'At the start of your turn, prevent the next 1 damage to your hero.', start: async (E, p) => E.shield(p, 1), art: P('sp_charm', 'warcharm') });
  T2('sp_tamed', { name: 'Tamed Cave Spider', type: 'ally', cost: 2, atk: 2, hp: 2, kw: ['elusive'], race: 'Beast', rarity: 'u', art: P('sp_tamed', 'lurker') });
  T2('sp_hermit', { name: 'Silkweaver Hermit', type: 'ally', cost: 3, atk: 2, hp: 4, race: 'Human', target: 'friendlyHero', tags: ['shield'], text: 'When this enters play, give a friendly hero Ward 2.', onEnter: async (E, c) => { if (c.target) E.shield(c.target.p || c.p, 2); else E.shield(c.p, 2); }, art: P('sp_hermit', 'glassblower') });
  T2('sp_webcutter', { name: 'Webcutter Ranger', type: 'ally', cost: 3, atk: 3, hp: 3, kw: ['longrange'], race: 'Elf', tags: ['aoeMinion'], text: 'When this enters play, deal 1 damage to each enemy minion.', onEnter: async (E, c) => minionsDmg(E, c, 1), art: P('sp_webcutter', 'wildranger') });
  T2('sp_silkthorn', { name: 'Lady Silkthorn', type: 'ally', cost: 5, atk: 4, hp: 6, kw: ['unique', 'protector'], race: 'Elf', rarity: 'e', flavor: 'She has been inside the Broodmaw twice. She came out both times.', art: P('sp_silkthorn', 'mistranger') });
  T2('sp_torch', { name: 'Torch the Webs', type: 'ability', speed: 'basic', cost: 3, target: 'none', tags: ['aoeMinion'], dmg: 2, text: 'Deal 2 damage to each enemy minion.', run: async (E, c) => minionsDmg(E, c, 2), art: P('sp_torch', 'flamewall') });
  T2('sp_antivenom', { name: 'Antivenom', type: 'ability', speed: 'instant', cost: 1, target: 'friendlyHero', tags: ['heal'], heal: 4, text: 'Heal 4 damage from a friendly hero.', run: async (E, c) => E.heal(c.target, 4, { p: c.p }), art: P('sp_antivenom', 'poultice') });
  T2('sp_nest', { name: 'Burn the Egg Nest', type: 'quest', cost: 0, qcost: 2, text: 'Play as a resource. Complete (pay 2): deal 2 damage to each enemy minion and draw a card.', reward: async (E, c) => { await minionsDmg(E, c, 2); await E.draw(c.p, 1); }, art: P('sp_nest', 'infernalbrood') });
  T2('sp_gallery', { name: 'The Silken Gallery', type: 'location', cost: 0, lcost: 2, tags: ['aoeMinion'], text: 'Play as a resource. Once per turn: pay 2 to deal 1 damage to each enemy minion.', lrun: async (E, c) => minionsDmg(E, c, 1), art: P('sp_gallery', 'whispervault') });

  /* ---------- Mythic raid cards: 7 for each new raid ---------- */
  const addM = (raid, id, o) => { o.id = id; o.fac = o.fac || 'neutral'; o.rarity = o.rarity || 'r'; o.set = raid; o.mythic = true; C[id] = o; const R = RB.RAIDS[raid]; (R.mythic = R.mythic || []).push(id); };
  addM('ogre', 'my_gutbuster', { name: 'Grubnak\'s Gutbuster', type: 'weapon', wtype: 'hammer', cost: 5, atk: 7, strike: 2, kw: ['unique'], cls: ['paladin', 'warrior'], rarity: 'l', tags: ['heal'], text: 'When your hero attacks with this, heal 3 damage from your hero.', onAttack: async (E, c) => E.heal(E.heroT(c.p), 3, { p: c.p }), art: P('my_gutbuster', 'warhammer') });
  addM('ogre', 'my_bonecrusher', { name: 'Ogre Bonecrusher', type: 'ally', cost: 6, atk: 6, hp: 8, kw: ['protector', 'thickhide'], race: 'Ogre', rarity: 'e', flavor: 'He was Grubnak\'s cousin. They do not speak.', art: P('my_bonecrusher', 'ogre') });
  addM('ogre', 'my_cauldron', { name: 'Cauldron of Plenty', type: 'item', cost: 4, rarity: 'e', tags: ['healAll', 'heal'], text: 'At the start of your turn, heal 2 damage from each friendly hero.', start: async (E, p) => { for (const h of E.heroes()) await E.heal(E.heroT(h), 2, { p }); }, art: P('my_cauldron', 'smeltbrew') });
  addM('ogre', 'my_girth', { name: 'Plate of the Gorger', type: 'armor', slot: 'chest', atype: 'plate', cost: 4, def: 4, use: 1, heroAtk: 1, text: 'Your hero has +1 ATK.', art: P('my_girth', 'breastplate') });
  addM('ogre', 'my_rockslide', { name: 'Rockslide', type: 'ability', speed: 'basic', cost: 5, target: 'none', rarity: 'e', tags: ['aoe', 'dmg'], dmg: 3, text: 'Deal 3 damage to each enemy.', run: async (E, c) => { for (const t of E.enemies()) await E.dmg(t, 3, { p: c.p, kind: 'spell' }); }, art: P('my_rockslide', 'eruption') });
  addM('ogre', 'my_stomach', { name: 'Second Stomach', type: 'ability', speed: 'instant', react: 'hero', cost: 2, target: 'none', tags: ['heal'], heal: 6, text: 'Heal 6 damage from your hero.', run: async (E, c) => E.heal(E.heroT(c.p), 6, { p: c.p }), art: P('my_stomach', 'recuperate') });
  addM('ogre', 'my_smokehouse', { name: 'The Smokehouse', type: 'location', cost: 0, lcost: 2, target: 'friendlyHero', tags: ['heal'], text: 'Play as a resource. Once per turn: pay 2 to heal 3 damage from a friendly hero.', lrun: async (E, c) => E.heal(c.target || E.heroT(c.p), 3, { p: c.p }), art: P('my_smokehouse', 'campcook') });
  addM('spider', 'my_broodfang', { name: 'Vexxara\'s Broodfang', type: 'weapon', wtype: 'dagger', cost: 4, atk: 5, strike: 1, kw: ['unique'], cls: ['rogue', 'mage'], rarity: 'l', tags: ['aoeMinion'], text: 'When your hero attacks with this, deal 1 damage to each enemy minion.', onAttack: async (E, c) => minionsDmg(E, c, 1), art: P('my_broodfang', 'stiletto') });
  addM('spider', 'my_ysra', { name: 'Silkmother Ysra', type: 'ally', cost: 5, atk: 4, hp: 5, race: 'Elf', rarity: 'e', tags: ['summon'], text: 'When Ysra enters play, summon two 1/1 Tamed Spiderlings with Swift.', onEnter: async (E, c) => E.summonAlly(c.p, 'sp_pet', 2), art: P('my_ysra', 'hedgewitch') });
  addM('spider', 'my_mantle', { name: 'Queen\'s Silk Mantle', type: 'armor', slot: 'chest', atype: 'cloth', cost: 3, def: 3, use: 1, spell: 1, rarity: 'e', text: 'Your spells and powers deal +1 damage.', art: P('my_mantle', 'moonweave') });
  addM('spider', 'my_gland', { name: 'Brood Venom Gland', type: 'item', cost: 3, heroAtk: 2, text: 'Your hero has +2 ATK.', art: P('my_gland', 'giantelixir') });
  addM('spider', 'my_cocoon', { name: 'Silk Cocoon', type: 'ability', speed: 'instant', react: 'hero', cost: 2, target: 'none', tags: ['shield'], shield: 5, text: 'Prevent the next 5 damage to your hero.', run: async (E, c) => E.shield(c.p, 5), art: P('my_cocoon', 'entomb') });
  addM('spider', 'my_webfire', { name: 'Webfire', type: 'ability', speed: 'basic', cost: 4, target: 'none', rarity: 'e', tags: ['aoeMinion'], dmg: 3, text: 'Deal 3 damage to each enemy minion.', run: async (E, c) => minionsDmg(E, c, 3), art: P('my_webfire', 'flamewall') });
  addM('spider', 'my_queenseye', { name: 'Eye of the Brood Queen', type: 'item', cost: 3, tags: ['aoeMinion'], text: 'At the start of your turn, deal 1 damage to each enemy minion.', start: async (E, p) => { for (const t of E.aoe(E.minions(), 1)) await E.dmg(t, 1, { p, kind: 'effect' }); }, art: P('my_queenseye', 'nullorb') });

  /* ============================== DUNGEONS ============================== */
  const dtok = (id, o) => { o.id = id; TK[id] = o; };
  const dcard = (id, o) => { o.id = id; o.dungeonCard = true; BC[id] = o; };
  const summon = (tid, k) => Object.assign(async E => E.summonMinion(tid, k || 1), { summons: tid });
  const D0 = RB.DUNGEONS.thornwood;

  /* ---- Ravenhold Keep: fight from the gate to the treasure vault ---- */
  dtok('d_cutthroat', { name: 'Keep Cutthroat', atk: 2, hp: 2, kw: ['ferocity'], ai: 'random', art: P('d_cutthroat', 'cutpurse') });
  dtok('d_archer', { name: 'Wall Archer', atk: 2, hp: 1, ai: 'random', art: P('d_archer', 'crossbowman') });
  dtok('d_hound', { name: 'Guard Hound', atk: 2, hp: 3, kw: ['ferocity'], ai: 'lowest', art: P('d_hound', 'bramblehound') });
  dtok('d_hired', { name: 'Hired Brute', atk: 3, hp: 5, ai: 'lowest', art: P('d_hired', 'sellsword') });
  dcard('bk_cutthroats', { name: 'Cutthroats', kind: 'summon', text: 'Summon two Keep Cutthroats (2/2, Swift).', run: summon('d_cutthroat', 2), art: TK.d_cutthroat.art });
  dcard('bk_archers', { name: 'Archers on the Walls', kind: 'summon', text: 'Summon two Wall Archers (2/1).', run: summon('d_archer', 2), art: TK.d_archer.art });
  dcard('bk_hound', { name: 'Release the Hound', kind: 'summon', text: 'Summon a Guard Hound (2/3, Swift).', run: summon('d_hound'), art: TK.d_hound.art });
  dcard('bk_brute', { name: 'Hired Brute', kind: 'summon', text: 'Summon a Hired Brute (3/5).', run: summon('d_hired'), art: TK.d_hired.art });
  dcard('bk_mail', { name: 'Stolen Chainmail', kind: 'equip', text: 'Equipment: the boss strikes for 1 more and melee attackers take 1 more damage back.', run: async E => E.equipBoss('Stolen Chainmail', 1, 1), art: P('bk_mail', 'furmail') });
  dcard('bk_crossbow', { name: 'Heavy Crossbow', kind: 'equip', text: 'Equipment: the boss strikes for 2 more.', run: async E => E.equipBoss('Heavy Crossbow', 2, 0), art: P('bk_crossbow', 'arbalest') });
  dcard('bk_gold', { name: 'Fistful of Gold', kind: 'attack', text: 'The boss hurls heavy gold coins: 2 damage to a random hero three times.', run: async E => { for (let i = 0; i < 3; i++) await hit(E, E.randomHero(), 2); }, art: P('bk_gold', 'dragonhoard') });
  dcard('bk_snare', { name: 'Snare Trap', kind: 'curse', text: 'The ally with the highest ATK is frozen: it won\'t ready on its owner\'s next turn.', run: async E => { const t = E.allyBy('atk', 'max'); if (t) E.freeze(t); }, art: P('bk_snare', 'snare') });
  dcard('bk_pit', { name: 'Spike Pit', kind: 'attack', text: 'Deal 5 damage to the hero with the most health.', run: async E => hit(E, E.mostHealth(), 5), art: P('bk_pit', 'gctrap') });
  dcard('bk_volley', { name: 'Arrow Volley', kind: 'attack', text: 'Deal 2 damage to each ally.', run: async E => dmgEach(E, E.allAllies(), 2), art: P('bk_volley', 'volley') });
  dcard('bk_caltrops', { name: 'Caltrops', kind: 'event', turns: 2, text: 'Lasts 2 rounds: at the start of each hero\'s turn, that hero takes 1 damage.', heroStart: async (E, p) => E.dmg(E.heroT(p), 1, { kind: 'boss' }), art: P('bk_caltrops', 'explosivetrap') });
  dcard('bk_shakedown', { name: 'Shakedown', kind: 'curse', text: 'Each hero discards a random card.', run: async E => { for (const h of E.heroes()) E.discardRandom(h); }, art: P('bk_shakedown', 'pickpocket') });

  /* ---- The Frostfang Den: the pass, the frozen cave, the great bear ---- */
  dtok('d_frostwolf', { name: 'Frostfang Wolf', atk: 2, hp: 2, kw: ['ferocity'], ai: 'random', art: P('d_frostwolf', 'rimewolf') });
  dtok('d_wisp', { name: 'Ice Wisp', atk: 1, hp: 3, kw: ['elusive'], ai: 'random', art: P('d_wisp', 'frostmoths') });
  dtok('d_rime', { name: 'Rime Elemental', atk: 3, hp: 5, ai: 'lowest', art: P('d_rime', 'snowsentinel') });
  dtok('d_cub', { name: 'Frost Bear Cub', atk: 2, hp: 3, ai: 'random', art: P('d_cub', 'glacierbear') });
  dcard('fd_wolves', { name: 'Howl of the Pack', kind: 'summon', text: 'Summon two Frostfang Wolves (2/2, Swift).', run: summon('d_frostwolf', 2), art: TK.d_frostwolf.art });
  dcard('fd_wisp', { name: 'Ice Wisp', kind: 'summon', text: 'Summon an Ice Wisp (1/3, Shrouded).', run: summon('d_wisp'), art: TK.d_wisp.art });
  dcard('fd_rime', { name: 'Rime Elemental', kind: 'summon', text: 'Summon a Rime Elemental (3/5).', run: summon('d_rime'), art: TK.d_rime.art });
  dcard('fd_cubs', { name: 'Hungry Cubs', kind: 'summon', text: 'Summon two Frost Bear Cubs (2/3).', run: summon('d_cub', 2), art: TK.d_cub.art });
  dcard('fd_hide', { name: 'Frozen Hide', kind: 'equip', text: 'Equipment: melee attackers take 2 more damage back from the boss.', run: async E => E.equipBoss('Frozen Hide', 0, 2), art: P('fd_hide', 'bearhide') });
  dcard('fd_claws', { name: 'Icicle Claws', kind: 'equip', text: 'Equipment: the boss strikes for 2 more.', run: async E => E.equipBoss('Icicle Claws', 2, 0), art: P('fd_claws', 'icelance') });
  dcard('fd_blizzard', { name: 'Blizzard', kind: 'attack', text: 'Deal 1 damage to each hero and ally, then freeze the ally with the highest ATK.', run: async E => { await dmgEach(E, E.friendlyChars(), 1); const t = E.allyBy('atk', 'max'); if (t) E.freeze(t); }, art: P('fd_blizzard', 'blizzard') });
  dcard('fd_freeze', { name: 'Flash Freeze', kind: 'curse', text: 'The strongest ally of each hero is frozen: it won\'t ready on its owner\'s next turn.', run: async E => { for (const t of strongestEach(E)) E.freeze(t); }, art: P('fd_freeze', 'frostnova') });
  dcard('fd_maul', { name: 'Glacial Maul', kind: 'attack', text: 'Deal 6 damage to the hero with the most health.', run: async E => hit(E, E.mostHealth(), 6), art: P('fd_maul', 'glacierbear') });
  dcard('fd_roar', { name: 'Frozen Roar', kind: 'curse', text: 'Each hero discards a random card.', run: async E => { for (const h of E.heroes()) E.discardRandom(h); }, art: P('fd_roar', 'moltenroar') });
  dcard('fd_hibernate', { name: 'Deep Slumber', kind: 'heal', text: 'The boss heals 6.', run: async E => E.bossHeal(6), art: P('fd_hibernate', 'sleepinggrove') });
  dcard('fd_whiteout', { name: 'Whiteout', kind: 'event', turns: 2, dmgTakenMod: 1, text: 'Lasts 2 rounds: heroes take 1 extra damage from every source.', art: P('fd_whiteout', 'northlights') });

  const commonRules = D0.rules; // same Flip, Marked, Gauntlet and Levels rules as the other dungeons
  Object.assign(RB.DUNGEONS, {
    banditkeep: {
      id: 'banditkeep', dungeon: true, name: 'Ravenhold Keep', boss: 'Varro Goldhand, the Bandit King', short: 'Varro', difficulty: 'Dungeon III', hp: 50, hpPer: 60, strike: 3, retaliation: 1,
      flip: [2, 2, 3, 4], maxLevel: 4, music: 'banditkeep', theme: '#e8c060', art: P('boss_varro', 'gcransom'),
      intro: 'Bandits have taken the old Ravenhold Keep. Fight from the gate to the great hall and down to the vault where their king counts his gold.',
      rules: commonRules, phases: D0.phases,
      deck: [['bk_cutthroats', 3], ['bk_archers', 2], ['bk_hound', 2], ['bk_brute', 2], ['bk_mail', 2], ['bk_crossbow', 1], ['bk_gold', 2], ['bk_snare', 2], ['bk_pit', 2], ['bk_volley', 2], ['bk_caltrops', 1], ['bk_shakedown', 1]],
      reward: 'back_banditkeep',
      stages: [
        { boss: 'Captain Brask of the Gate', short: 'Brask', art: P('ub_brask', 'crossbowman'), frac: 0.24, strike: 3, retaliation: 1, intro: 'The gate captain, with archers lining the walls above him.',
          rule: { name: 'Archers on the Walls', text: 'At the start of each of his turns, the archers loose: 1 damage to each hero.', bossTurn: async E => { for (const h of E.heroes()) await hit(E, h, 1); } } },
        { boss: 'Sable, the Bandit Lieutenant', short: 'Sable', art: P('ub_sable', 'gcassassin'), frac: 0.28, strike: 3, retaliation: 1, intro: 'The king\'s right hand holds the great hall with a smile and a lot of knives.',
          rule: { name: 'Smoke and Knives', text: 'When Sable arrives she throws a smoke bomb: every ally is exhausted.', onEnter: async E => E.exhaustAllies() } },
        { main: true, frac: 0.7 },
      ],
    },
    frostden: {
      id: 'frostden', dungeon: true, name: 'The Frostfang Den', boss: 'Hrimgar, the Frost Bear', short: 'Hrimgar', difficulty: 'Dungeon II', hp: 60, hpPer: 70, strike: 4, retaliation: 1,
      flip: [2, 2, 3, 4], maxLevel: 4, music: 'frostden', theme: '#a8e4ff', art: P('boss_hrimgar', 'glacierbear'),
      intro: 'Up the snowbound pass, through a cave of blue ice, lies the den of a bear as old as the glacier.',
      rules: commonRules, phases: D0.phases,
      deck: [['fd_wolves', 3], ['fd_wisp', 2], ['fd_rime', 2], ['fd_cubs', 1], ['fd_hide', 2], ['fd_claws', 1], ['fd_blizzard', 2], ['fd_freeze', 2], ['fd_maul', 2], ['fd_roar', 1], ['fd_hibernate', 2], ['fd_whiteout', 1]],
      reward: 'back_frostden',
      stages: [
        { boss: 'Skarl, the Pack Leader', short: 'Skarl', art: P('ub_skarl', 'greatwolf'), frac: 0.24, strike: 3, retaliation: 1, intro: 'A huge white wolf leads his pack down the snowy pass.',
          rule: { name: 'The Pack', text: 'When Skarl arrives, two Frostfang Wolves (2/2, Swift) run in with him.', onEnter: async E => E.summonMinion('d_frostwolf', 2) } },
        { boss: 'Grimjaw, the Ice Troll', short: 'Grimjaw', art: P('ub_grimjaw', 'frostjarl'), frac: 0.28, strike: 4, retaliation: 1, intro: 'A troll with ice in his beard guards the frozen cave.',
          rule: { name: 'Troll Blood', text: 'At the start of each of his turns, Grimjaw heals 3.', bossTurn: async E => E.bossHeal(3) } },
        { main: true, frac: 0.7 },
      ],
    },
  });

  /* ---------- cosmetics: seven new card backs (raid wins, Heroic wins, dungeon clears, dungeon level 8) ---------- */
  Object.assign(RB.COSMETICS, {
    back_grubnak: { kind: 'back', name: 'Ogre\'s Cleaver', get: 'win:ogre', desc: 'A huge iron meat cleaver over a bubbling stewpot on warm brown leather.' },
    back_larder: { kind: 'back', name: 'Gorger\'s Feast', get: 'heroic:ogre', desc: 'A gold platter piled with a roast feast, framed in carved hill-stone.' },
    back_brood: { kind: 'back', name: 'Broodmaw', get: 'win:spider', desc: 'A silver spider web stretched across deep violet, a gold spider at its heart.' },
    back_silk: { kind: 'back', name: 'Queen\'s Silk', get: 'heroic:spider', desc: 'Shimmering pale silk threads woven into a crown shape on black.' },
    back_banditkeep: { kind: 'back', name: 'Ravenhold', get: 'dclear:banditkeep', desc: 'A black raven over a spill of gold coins on a dark red field.' },
    back_frostden: { kind: 'back', name: 'Frostfang', get: 'dclear:frostden', desc: 'A white bear\'s paw print in frost on glacier blue, ringed with icicles.' },
    back_deepdelver: { kind: 'back', name: 'Deep Delver', get: 'dlevel:8', desc: 'A lantern glowing at the bottom of a long spiral stair of old stone.' },
  });

  /* ---------- the story of each new raid and dungeon ---------- */
  const lore = {
    ogre: [
      'Grubnak was never the strongest ogre in the hills, only the hungriest. When the old chieftain fell asleep after a three-day feast, Grubnak ate his dinner, then his throne, and then, the story goes, most of the chieftain. The other ogres decided he was in charge after that. Now he sends his brutes down into the valley every week, and they come back with carts full of grain, cheese, pigs and anything else that was not nailed down.',
      'His cave has become a larder the size of a cathedral. Hams hang from the ceiling, goblin scullions stir a stewpot big enough to bathe in, and war boars snuffle through the scraps on the floor. Grubnak is not clever and he is not fast, but he hits like a falling tree, and when his belly rumbles he will bite anything within reach. Raiders say he is the best place to start: if you cannot beat an ogre with his mouth full, you are not ready for a dragon.'
    ],
    spider: [
      'The silver mines under Greyhollow were the richest in the north until the miners broke into a cavern no map had shown. The few who came back spoke of webs as thick as sails and eyes in the dark, hundreds of them, all blinking at once. The mine was sealed. Twenty years later the seals are broken from the inside, and spiderlings the size of dogs have started hunting the roads at night.',
      'At the bottom of the Broodmaw waits Vexxara, a spider queen as big as a house, with a shell like polished black iron and venom that turns blood to ice. She is never alone. Egg sacs line the walls, guardians crouch in the tunnels, and her children pour out of every crack whenever she calls. Bring fire, bring blades that can cut silk, and smash the eggs before they hatch, or the swarm will bury you.'
    ],
    banditkeep: [
      'Ravenhold Keep guarded the king\'s road for two hundred years, until the king forgot to pay the garrison. The soldiers left, the ravens stayed, and a smooth-talking thief named Varro Goldhand moved in with every cutthroat he could hire. Now nothing passes on the king\'s road without paying his toll, and the merchants who refuse are never seen again.',
      'Getting to Varro means taking his keep one room at a time. Captain Brask holds the gate with archers on the walls above him. Sable, his lieutenant, holds the great hall with smoke bombs and too many knives. And Varro himself waits in the vault on a mountain of stolen gold, flinging coins hard enough to break bones and laughing as his traps go off. He has never lost a fight. He has also never fought fair.'
    ],
    frostden: [
      'Above the tree line, where the pass climbs into the glacier, the hunters of the north leave offerings at a stone cairn and turn back. Beyond it is Hrimgar\'s country. The Frost Bear has lived in its den of blue ice for longer than anyone can remember, and its breath freezes the air into a blizzard. The northern clans say it is the winter itself, wearing fur.',
      'Lately Hrimgar has grown restless, and its wolves have started raiding the valley farms. Skarl, a great white wolf, leads the pack down the snowy pass. Grimjaw, an ice troll with frost in his beard, guards the frozen cave and heals as fast as you can cut him. Past them, in the den, the great bear wakes, and the cold comes with it.'
    ],
  };
  Object.assign(RB.LORE, lore);
  for (const [k, v] of Object.entries(lore)) { const r = RB.RAIDS[k] || RB.DUNGEONS[k]; if (r) r.lore = v; }
})(globalThis.RB);
