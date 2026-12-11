/* RAIDBOUND — #164 Greywater, the Quarantine City (Mother Rotweald, the Plague Saint: Disease and the burning city)
   and four new dungeons: Stormcrag Aerie (wind and flight), Glimmercap Grotto (darkness and spore madness),
   The Twilight Court (mirror images) and The Serpent Sun Temple (collapse and traps).
   Pictures: own id (img) plus a borrowed painting (alt) until painted from the Gemini prompt page. */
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
  const heroTs = E => E.heroes().map(h => E.heroT(h));
  const minionsDmg = async (E, c, n) => { for (const t of E.aoe(E.minions(), n)) await E.dmg(t, n, { p: c.p, kind: 'effect' }); };
  const strongestEach = E => E.heroes().map(h => E.allAllies().filter(t => t.p === h).sort((a, b) => E.atkOf(b) - E.atkOf(a))[0]).filter(Boolean);
  const pick = (E, a) => a.length ? a[Math.floor(E.rnd() * a.length)] : null;
  const sick = (E, t, k) => E.disease(t, k || 1);
  const myChars = (E, p) => [E.heroT(p), ...E.allAllies().filter(t => t.p === p)];
  // Spore madness: an ally lashes out at a random friend (its own hero or another ally on its side) for its ATK
  const madness = async (E, t) => { if (!t) return; const pool = myChars(E, t.p).filter(x => !E.same(x, t)); const v = pick(E, pool); if (!v) return; E.log(`${E.nameOf(t)} goes mad and strikes ${E.nameOf(v)}!`, 'boss'); await E.dmg(v, E.atkOf(t), { kind: 'boss' }); };
  RB.DISEASE_CAP = 5;
  RB.KEYWORDS.disease = ['Disease', 'A stacking sickness on a hero or ally. At the start of its owner\'s turn it takes 1 damage for each stack. Healing it spends 1 point of the healing to cure a stack first.'];

  /* ============================== GREYWATER, THE QUARANTINE CITY ============================== */
  const bite = async (E, t) => { if (t.t === 'hero' || t.t === 'ally') sick(E, t, 1); };
  tok('pl_rat', { name: 'Plague Rat', atk: 1, hp: 1, aiKill: 3, kw: ['ferocity'], race: 'Beast', ai: 'random', text: 'Its bite spreads 1 Disease.', onHit: bite, art: P('pl_rat', 'scarab') });
  tok('pl_penitent', { name: 'Rotting Penitent', atk: 2, hp: 4, aiKill: 3, race: 'Undead', ai: 'random', text: 'Its blows spread 1 Disease.', onHit: bite, art: P('pl_penitent', 'ghoul') });
  tok('pl_bloat', { name: 'Bloated Corpse', atk: 0, hp: 5, aiKill: -6, race: 'Undead', ai: 'random', text: 'When destroyed, it bursts: each hero catches 1 Disease.', onDeath: async E => { for (const t of heroTs(E)) sick(E, t, 1); }, art: P('pl_bloat', 'thrall') });
  tok('pl_knight', { name: 'Plague Knight', atk: 4, hp: 5, race: 'Undead', ai: 'lowest', text: 'Its blows spread 1 Disease.', onHit: bite, art: P('pl_knight', 'revenant') });

  RB.RAIDS.plague = {
    id: 'plague', name: 'Greywater, the Quarantine City', boss: 'Mother Rotweald, the Plague Saint', short: 'Rotweald', difficulty: 'Veteran', hp: 90, hpPer: 80, strike: 5, retaliation: 1,
    intro: 'The king\'s soldiers have sealed Greywater\'s gates. Inside, the city\'s beloved healer has become the sickness.',
    rules: [
      { name: 'Disease', text: 'Rotweald\'s strike, her rats, penitents and knights spread Disease. Each stack deals 1 damage to its hero or ally at the start of its owner\'s turn (up to 5 stacks). Healing spends 1 point to cure a stack first.' },
      { name: 'Plague Doctor', text: 'On your turn, pay 1 resource to cure 2 Disease from your most diseased character (your hero or one of your allies). Once per turn.' },
      { name: 'Contagion', text: 'When a diseased ally dies, its Disease passes to its hero.' },
      { name: 'The City Burns (round 12)', text: 'From round 12 the soldiers outside set the city alight. Each boss turn the fire deals 1 damage to each hero and ally, 1 more every 2 rounds after that (up to 4). The flames burn away 1 Disease from everyone they touch.' },
      { name: 'Omens: the Plague Bell', text: 'An omen every boss turn with 3 or 4 heroes, every other boss turn with 2, every third with 1. The next three are shown above Rotweald.' },
      { name: 'The Bell Tolls (60%)', text: 'Every hero and ally catches 1 Disease.' },
      { name: 'Saint\'s Blessing (30%)', text: 'Rotweald reveals 1 more boss card each turn, and her minions get +1 ATK and +1 health.' },
    ],
    onStrike: async (E, t) => sick(E, t, 1),
    onAllyDeath: async (E, p, a) => { if (a.disease > 0 && !p.hero.dead) { E.log('Contagion: the sickness passes to its hero.', 'boss'); sick(E, E.heroT(p), a.disease); } },
    bail: { cost: 1, icon: '⚕', label: 'Plague doctor', verb: 'calls the plague doctor', title: 'Pay 1 resource to cure 2 Disease from your most diseased character. Once per turn.', cant: 'No one on your side is diseased.',
      can: (E, p) => myChars(E, p).some(t => E.diseaseOf(t) > 0),
      run: async (E, p) => { const t = myChars(E, p).sort((a, b) => E.diseaseOf(b) - E.diseaseOf(a))[0]; E.log(`${E.pdef(p).name} calls the plague doctor.`, 'def'); E.cure(t, 2); },
      aiScore: (E, p, reserve) => { const tot = myChars(E, p).reduce((s, t) => s + E.diseaseOf(t), 0), me = E.diseaseOf(E.heroT(p)); return me >= 1 ? 8 + me : tot >= 1 ? 5 : -1; /* cure early: every stack hurts every turn (sim: +2-4% wins) */ } },
    bossTurn: async E => {
      const r = E.g.round; if (r < 12) return;
      const k = Math.min(4, 1 + Math.floor((r - 12) / 2));
      E.log(`The city burns! The fire deals ${k} damage to each hero and ally.`, 'boss'); if (r === 12) E.banner('The city burns', 'boss');
      for (const t of E.friendlyChars()) { await E.dmg(t, k, { kind: 'boss' }); if (E.g.over) return; if (E.isAlive(t) && E.diseaseOf(t) > 0) E.cure(t, 1); }
    },
    omens: ['pl_o_miasma', 'pl_o_miasma', 'pl_o_rats', 'pl_o_fog', 'pl_o_cart', 'pl_o_gates', 'pl_o_fever', 'pl_o_herbs'],
    phases: [
      { at: 0.6, name: 'The Bell Tolls', text: 'The great plague bell rings over Greywater: every hero and ally catches 1 Disease.', run: async E => { for (const t of E.friendlyChars()) sick(E, t, 1); } },
      { at: 0.3, name: 'Saint\'s Blessing', text: 'Rotweald now reveals 1 more boss card each turn, and her minions get +1 ATK and +1 health.', run: async E => { E.g.boss.cardsPerTurn += 1; E.buffMinions(1, 1); } },
    ],
    deck: [], treasure: [], theme: '#a8d44a', music: 'plague', packTheme: 'void',
    art: P('boss_rotweald', 'necromancer'),
  };
  const pl = (id, o, n) => boss('plague', id, o, n);
  pl('pl_rats', { name: 'Rats in the Gutters', kind: 'summon', text: 'Summon two Plague Rats (1/1, Swift; their bite spreads Disease).', run: async E => E.summonMinion('pl_rat', 2), art: TK.pl_rat.art }, 2);
  pl('pl_penitents', { name: 'Rotting Penitents', kind: 'summon', text: 'Summon a Rotting Penitent (2/4; its blows spread Disease).', run: async E => E.summonMinion('pl_penitent', 1), art: TK.pl_penitent.art }, 2);
  pl('pl_cart', { name: 'Corpse Cart', kind: 'summon', text: 'Summon a Bloated Corpse (0/5). When destroyed, each hero catches 1 Disease.', run: async E => E.summonMinion('pl_bloat', 1), art: P('pl_cart', 'thrall') });
  pl('pl_knights', { name: 'Plague Knight', kind: 'summon', text: 'Summon a Plague Knight (4/5; its blows spread Disease).', run: async E => E.summonMinion('pl_knight', 1), art: TK.pl_knight.art });
  pl('pl_miasma', { name: 'Miasma', kind: 'curse', text: 'Each hero catches 1 Disease.', run: async E => { for (const t of heroTs(E)) sick(E, t, 1); }, art: P('pl_miasma', 'chokesmoke') }, 2);
  pl('pl_touch', { name: 'Saint\'s Touch', kind: 'attack', text: 'Deal 4 damage to the hero with the most threat. That hero catches 1 Disease.', run: async E => { const h = E.threatTarget(); if (h) { await hit(E, h, 4); sick(E, E.heroT(h), 1); } }, art: P('pl_touch', 'siphon') }, 2);
  pl('pl_fever', { name: 'Fever', kind: 'curse', text: 'Each diseased hero discards a random card.', run: async E => { for (const h of E.heroes()) if (E.diseaseOf(E.heroT(h)) > 0) E.discardRandom(h); }, art: P('pl_fever', 'whispers') });
  pl('pl_contagion', { name: 'Contagion', kind: 'curse', text: 'Each ally of a diseased hero catches 1 Disease.', run: async E => { for (const t of E.allAllies()) if (E.diseaseOf(E.heroT(t.p)) > 0) sick(E, t, 1); }, art: P('pl_contagion', 'blightedglade') });
  pl('pl_blessing', { name: 'Unholy Blessing', kind: 'heal', text: 'Rotweald heals 3, plus 1 for each Disease stack on the heroes (up to 10 in all).', run: async E => { const k = heroTs(E).reduce((s, t) => s + E.diseaseOf(t), 0); await E.bossHeal(Math.min(10, 3 + k)); }, art: P('pl_blessing', 'blackaltar') });
  pl('pl_bile', { name: 'Black Bile', kind: 'attack', text: 'Deal 2 damage to each ally.', run: async E => dmgEach(E, E.allAllies(), 2), art: P('pl_bile', 'brinehex') }, 2);
  pl('pl_pyre', { name: 'The Saint\'s Flock', kind: 'buff', text: 'Each boss minion gets +1 ATK and +1 health.', run: async E => E.buffMinions(1, 1), art: P('pl_pyre', 'pact') });
  pl('pl_seal', { name: 'Seal the Quarter', kind: 'curse', text: 'Exhaust all allies. (Bulwark allies can\'t cover this round.)', run: async E => E.exhaustAllies(), art: P('pl_seal', 'citadel') });
  // the five extras every raid has
  pl('pl_bell', { name: 'The Plague Bell', kind: 'curse', text: 'Each hero and ally catches 1 Disease.', run: async E => { for (const t of E.friendlyChars()) sick(E, t, 1); }, art: P('pl_bell', 'cr_bell') });
  pl('pl_leeches', { name: 'Leech Swarm', kind: 'attack', text: 'Deal 3 damage to a random hero. Rotweald heals 3.', run: async E => { await hit(E, E.randomHero(), 3); await E.bossHeal(3); }, art: P('pl_leeches', 'mistfen') });
  pl('pl_weakness', { name: 'Wasting Fever', kind: 'event', turns: 2, dmgTakenMod: 1, text: 'Lasts 2 rounds: heroes take 1 extra damage from every source.', art: P('pl_weakness', 'frailty') });
  pl('pl_pustules', { name: 'Burst Pustules', kind: 'attack', text: 'Each hero takes damage equal to their Disease (up to 3), plus 1.', run: async E => { for (const t of heroTs(E)) await E.dmg(t, 1 + Math.min(3, E.diseaseOf(t)), { kind: 'boss' }); }, art: P('pl_pustules', 'soulrend') });
  pl('pl_swarm', { name: 'The Rat Tide', kind: 'summon', text: 'Summon a Plague Rat for each hero, plus one.', run: async E => E.summonMinion('pl_rat', nH(E) + 1), art: P('pl_swarm', 'scarab') });
  omen('pl_o_miasma', { name: 'Miasma Cloud', soak: true, text: soakText, run: async E => E.soak(2 + 3 * nH(E), 'Miasma Cloud'), art: P('pl_o_miasma', 'chokesmoke') });
  omen('pl_o_rats', { name: 'Rats in the Walls', text: 'Summon a Plague Rat (1/1, Swift) for each hero.', run: async E => E.summonMinion('pl_rat', nH(E)), art: TK.pl_rat.art });
  omen('pl_o_fog', { name: 'Plague Fog', text: 'Each hero catches 1 Disease.', run: async E => { for (const t of heroTs(E)) sick(E, t, 1); }, art: P('pl_o_fog', 'mistfen') });
  omen('pl_o_cart', { name: 'The Death Cart', text: 'Summon a Bloated Corpse (0/5).', run: async E => E.summonMinion('pl_bloat', 1), art: P('pl_o_cart', 'thrall') });
  omen('pl_o_gates', { name: 'Bar the Gates', text: 'Rotweald\'s strike this turn deals 2 more damage.', run: async E => E.strikeUp(2), art: P('pl_o_gates', 'citadel') });
  omen('pl_o_fever', { name: 'Fever Dreams', text: 'Each hero with 2 or more Disease discards a random card.', run: async E => { for (const h of E.heroes()) if (E.diseaseOf(E.heroT(h)) >= 2) E.discardRandom(h); }, art: P('pl_o_fever', 'whispers') });
  omen('pl_o_herbs', { name: 'Burning Herbs', text: 'A clean breeze: each hero is cured of 1 Disease and heals 1.', run: async E => { for (const t of heroTs(E)) { E.cure(t, 1); await E.heal(t, 1); } }, art: P('pl_o_herbs', 'smeltbrew') });

  { const order = ['ogre', 'crypt', 'spider', 'plague', 'molten', 'tide'], R0 = RB.RAIDS;
    RB.RAIDS = {}; for (const k of [...order, ...Object.keys(R0).filter(k => !order.includes(k))]) RB.RAIDS[k] = R0[k]; }

  /* ---------- treasure and Mythic ---------- */
  const addT = (id, o) => { o.id = id; o.fac = o.fac || 'neutral'; o.rarity = o.rarity || 'r'; o.set = 'plague'; C[id] = o; RB.RAIDS.plague.treasure.push(id); };
  addT('pl_mask', { name: 'Plague Doctor\'s Mask', type: 'item', cost: 2, tags: ['shield', 'heal'], text: 'At the start of your turn, cure 1 Disease from your hero. If it had none, prevent the next 1 damage to your hero instead.', start: async (E, p) => { if (!E.cure(E.heroT(p), 1)) E.shield(p, 1); }, art: P('pl_mask', 'leatherhood') });
  addT('pl_lancet', { name: 'Physician\'s Lancet', type: 'weapon', wtype: 'dagger', cost: 2, atk: 3, strike: 1, cls: ['rogue', 'mage'], text: 'When your hero attacks with this, cure 1 Disease from your hero.', onAttack: async (E, c) => { E.cure(E.heroT(c.p), 1); }, art: P('pl_lancet', 'stiletto') });
  addT('pl_censer', { name: 'Censer of Cleansing Smoke', type: 'weapon', wtype: 'mace', cost: 3, atk: 3, strike: 1, cls: ['priest', 'paladin'], tags: ['healAll', 'heal'], text: 'When your hero attacks with this, heal 1 damage from each friendly hero.', onAttack: async (E, c) => { for (const t of heroTs(E)) await E.heal(t, 1, { p: c.p }); }, art: P('pl_censer', 'lantern') });
  addT('pl_halberd', { name: 'Gatewarden\'s Halberd', type: 'weapon', wtype: 'polearm', cost: 3, atk: 4, strike: 1, cls: ['warrior', 'ranger'], rarity: 'u', art: P('pl_halberd', 'halberd') });
  addT('pl_coat', { name: 'Waxed Plague Coat', type: 'armor', slot: 'chest', atype: 'leather', cost: 2, def: 2, use: 1, rarity: 'u', art: P('pl_coat', 'oilcloak') });
  addT('pl_gauntlets', { name: 'Lazaret Gauntlets', type: 'armor', slot: 'hands', atype: 'plate', cost: 2, def: 2, use: 1, art: P('pl_gauntlets', 'forgegauntlets') });
  addT('pl_herbs', { name: 'Bundle of Healing Herbs', type: 'ability', speed: 'instant', cost: 1, target: 'friendlyHero', tags: ['heal'], heal: 3, text: 'Heal 3 damage from a friendly hero.', run: async (E, c) => E.heal(c.target, 3, { p: c.p }), art: P('pl_herbs', 'gardensatchel') });
  addT('pl_purge', { name: 'Purging Flame', type: 'ability', speed: 'basic', cost: 3, target: 'none', tags: ['aoeMinion'], dmg: 2, text: 'Deal 2 damage to each enemy minion. Cure 1 Disease from each friendly hero.', run: async (E, c) => { await minionsDmg(E, c, 2); for (const t of heroTs(E)) E.cure(t, 1); }, art: P('pl_purge', 'flamewall') });
  addT('pl_hesk', { name: 'Doctor Hesk', type: 'ally', cost: 3, atk: 2, hp: 4, kw: ['unique'], race: 'Human', rarity: 'e', target: 'friendlyHero', tags: ['heal'], text: 'The last honest physician in Greywater. When Hesk enters play, cure all Disease from a friendly hero and heal it 2.', onEnter: async (E, c) => { const t = c.target || E.heroT(c.p); E.cure(t, 9); await E.heal(t, 2, { p: c.p }); }, art: P('pl_hesk', 'fieldmedic') });
  addT('pl_ratcatcher', { name: 'Greywater Ratcatcher', type: 'ally', cost: 2, atk: 2, hp: 2, race: 'Human', rarity: 'u', tags: ['aoeMinion'], text: 'When this enters play, deal 1 damage to each enemy minion.', onEnter: async (E, c) => minionsDmg(E, c, 1), art: P('pl_ratcatcher', 'scout') });
  addT('pl_sergeant', { name: 'City Watch Sergeant', type: 'ally', cost: 4, atk: 3, hp: 5, kw: ['protector'], race: 'Human', art: P('pl_sergeant', 'manatarms') });
  addT('pl_pits', { name: 'Burn the Plague Pits', type: 'quest', cost: 0, qcost: 2, text: 'Play as a resource. Complete (pay 2): draw 2 cards and cure 1 Disease from each friendly hero.', reward: async (E, c) => { await E.draw(c.p, 2); for (const t of heroTs(E)) E.cure(t, 1); }, art: P('pl_pits', 'flamewall') });
  addT('pl_lazaret', { name: 'The Greywater Lazaret', type: 'location', cost: 0, lcost: 2, target: 'friendlyHero', tags: ['heal'], text: 'Play as a resource. Once per turn: pay 2 to heal 3 damage from a friendly hero.', lrun: async (E, c) => E.heal(c.target || E.heroT(c.p), 3, { p: c.p }), art: P('pl_lazaret', 'fieldmedic') });
  addT('pl_water', { name: 'Flask of Clean Water', type: 'item', cost: 1, rarity: 'u', tags: ['heal'], text: 'When this enters play, heal 3 damage from your hero.', onEnter: async (E, c) => E.heal(E.heroT(c.p), 3, { p: c.p }), art: P('pl_water', 'waterskin') });
  const addM = (id, o) => { o.id = id; o.fac = o.fac || 'neutral'; o.rarity = o.rarity || 'r'; o.set = 'plague'; o.mythic = true; C[id] = o; const R = RB.RAIDS.plague; (R.mythic = R.mythic || []).push(id); };
  addM('my_saintstaff', { name: 'Staff of the Fallen Saint', type: 'weapon', wtype: 'staff', cost: 5, atk: 5, strike: 1, kw: ['unique'], cls: ['mage', 'priest'], rarity: 'l', tags: ['aoeMinion', 'heal'], text: 'When your hero attacks with this, deal 1 damage to each enemy minion and heal 2 damage from your hero.', onAttack: async (E, c) => { await minionsDmg(E, c, 1); await E.heal(E.heroT(c.p), 2, { p: c.p }); }, art: P('my_saintstaff', 'livingstaff') });
  addM('my_warden', { name: 'The Beaked Warden', type: 'ally', cost: 6, atk: 5, hp: 7, kw: ['protector', 'thickhide'], race: 'Human', rarity: 'e', flavor: 'Nobody has seen the face behind the mask. Nobody has seen it get sick, either.', art: P('my_warden', 'sentinel') });
  addM('my_panacea', { name: 'Panacea', type: 'item', cost: 3, rarity: 'e', tags: ['healAll', 'heal'], text: 'At the start of your turn, cure 1 Disease from each friendly hero and heal each 1.', start: async (E, p) => { for (const t of heroTs(E)) { E.cure(t, 1); await E.heal(t, 1, { p }); } }, art: P('my_panacea', 'giantelixir') });
  addM('my_pyreplate', { name: 'Pyrewarden Plate', type: 'armor', slot: 'chest', atype: 'plate', cost: 4, def: 4, use: 1, art: P('my_pyreplate', 'moltenplate') });
  addM('my_cleanse', { name: 'Cleansing Fire', type: 'ability', speed: 'basic', cost: 5, target: 'none', rarity: 'e', tags: ['aoe', 'dmg'], dmg: 3, text: 'Deal 3 damage to each enemy.', run: async (E, c) => { for (const t of E.enemies()) await E.dmg(t, 3, { p: c.p, kind: 'spell' }); }, art: P('my_cleanse', 'holyfire') });
  addM('my_quarantine', { name: 'Quarantine Ward', type: 'ability', speed: 'instant', react: 'hero', cost: 2, target: 'none', tags: ['shield'], shield: 4, text: 'Prevent the next 4 damage to your hero and cure 1 Disease from it.', run: async (E, c) => { E.shield(c.p, 4); E.cure(E.heroT(c.p), 1); }, art: P('my_quarantine', 'divineshield') });
  addM('my_gate', { name: 'The Burning Gate', type: 'location', cost: 0, lcost: 2, tags: ['dmgRandom'], text: 'Play as a resource. Once per turn: pay 2 to deal 2 damage to a random enemy.', lrun: async (E, c) => { const t = E.randomEnemy(); if (t) await E.dmg(t, 2, { p: c.p, kind: 'effect' }); }, art: P('my_gate', 'citadel') });

  /* ============================== DUNGEONS ============================== */
  const dtok = (id, o) => { o.id = id; TK[id] = o; };
  const dcard = (id, o) => { o.id = id; o.dungeonCard = true; BC[id] = o; };
  const summon = (tid, k) => Object.assign(async E => E.summonMinion(tid, k || 1), { summons: tid });
  const D0 = RB.DUNGEONS.thornwood, rules = extra => [...D0.rules, ...extra];

  /* ---- 1. Stormcrag Aerie: wind and flight ---- */
  dtok('d_harpy', { name: 'Harpy Shrieker', atk: 2, hp: 2, kw: ['ferocity'], ai: 'random', art: P('d_harpy', 'peakhawk') });
  dtok('d_eagle', { name: 'Storm Eagle', atk: 3, hp: 2, kw: ['elusive'], ai: 'random', art: P('d_eagle', 'peakhawk') });
  dtok('d_wyvern', { name: 'Cliff Wyvern', atk: 3, hp: 4, ai: 'lowest', art: P('d_wyvern', 'loot_stormwing') });
  dtok('d_windspirit', { name: 'Wind Spirit', atk: 1, hp: 3, kw: ['elusive'], ai: 'random', art: P('d_windspirit', 'voidmote') });
  dcard('ae_harpies', { name: 'Harpy Flock', kind: 'summon', text: 'Summon two Harpy Shriekers (2/2, Swift).', run: summon('d_harpy', 2), art: TK.d_harpy.art });
  dcard('ae_eagle', { name: 'Storm Eagle', kind: 'summon', text: 'Summon a Storm Eagle (3/2, Shrouded).', run: summon('d_eagle'), art: TK.d_eagle.art });
  dcard('ae_wyvern', { name: 'Cliff Wyvern', kind: 'summon', text: 'Summon a Cliff Wyvern (3/4).', run: summon('d_wyvern'), art: TK.d_wyvern.art });
  dcard('ae_spirit', { name: 'Wind Spirit', kind: 'summon', text: 'Summon a Wind Spirit (1/3, Shrouded).', run: summon('d_windspirit'), art: TK.d_windspirit.art });
  dcard('ae_mantle', { name: 'Storm-Feather Mantle', kind: 'equip', text: 'Equipment: the boss strikes for 1 more and melee attackers take 1 more damage back.', run: async E => E.equipBoss('Storm-Feather Mantle', 1, 1), art: P('ae_mantle', 'spellmantle') });
  dcard('ae_talons', { name: 'Iron Talons', kind: 'equip', text: 'Equipment: the boss strikes for 2 more.', run: async E => E.equipBoss('Iron Talons', 2, 0), art: P('ae_talons', 'scorchclaw') });
  dcard('ae_lightning', { name: 'Lightning Strike', kind: 'attack', text: 'Deal 5 damage to the hero with the most health.', run: async E => hit(E, E.mostHealth(), 5), art: P('ae_lightning', 'chainlightning') });
  dcard('ae_gale', { name: 'Gale', kind: 'curse', text: 'Return the most expensive ally to its owner\'s hand.', run: async E => { const t = E.allyBy('cost', 'max'); if (t) await E.bounce(t); }, art: P('ae_gale', 'wingbuffet') });
  dcard('ae_thunder', { name: 'Thunderclap', kind: 'attack', text: 'Deal 1 damage to each hero and ally.', run: async E => dmgEach(E, E.friendlyChars(), 1), art: P('ae_thunder', 'thundertotem') });
  dcard('ae_dive', { name: 'Diving Strike', kind: 'attack', text: 'Deal 4 damage to a random hero.', run: async E => hit(E, E.randomHero(), 4), art: P('ae_dive', 'gryphon') });
  dcard('ae_storm', { name: 'Rising Storm', kind: 'buff', text: 'Each dungeon ally gets +1 ATK and +1 health.', run: async E => E.buffMinions(1, 1), art: P('ae_storm', 'tempest') });
  dcard('ae_shriek', { name: 'Harpy Shriek', kind: 'curse', text: 'Each hero discards a random card.', run: async E => { for (const h of E.heroes()) E.discardRandom(h); }, art: P('ae_shriek', 'battleshout') });

  /* ---- 2. Glimmercap Grotto: darkness, lanterns and spore madness ---- */
  dtok('d_sprout', { name: 'Myconid Sprout', atk: 1, hp: 3, ai: 'random', art: P('d_sprout', 'glimmercap') });
  dtok('d_sporebat', { name: 'Spore Bat', atk: 2, hp: 1, kw: ['ferocity', 'elusive'], ai: 'random', art: P('d_sporebat', 'lanternfly') });
  dtok('d_lurker', { name: 'Grotto Lurker', atk: 3, hp: 4, kw: ['ambush'], ai: 'lowest', art: P('d_lurker', 'lurker') });
  dtok('d_puffball', { name: 'Puffball', atk: 0, hp: 3, ai: 'random', text: 'When destroyed, it bursts: a random hero\'s strongest ally goes mad.', onDeath: async E => { const s = strongestEach(E); await madness(E, pick(E, s)); }, art: P('d_puffball', 'glimmercap') });
  dcard('gg_sprouts', { name: 'Sprouting Caps', kind: 'summon', text: 'Summon two Myconid Sprouts (1/3).', run: summon('d_sprout', 2), art: TK.d_sprout.art });
  dcard('gg_bats', { name: 'Spore Bats', kind: 'summon', text: 'Summon two Spore Bats (2/1, Swift, Shrouded).', run: summon('d_sporebat', 2), art: TK.d_sporebat.art });
  dcard('gg_lurker', { name: 'Grotto Lurker', kind: 'summon', text: 'Summon a Grotto Lurker (3/4, Ambush).', run: summon('d_lurker'), art: TK.d_lurker.art });
  dcard('gg_puffs', { name: 'Puffballs', kind: 'summon', text: 'Summon two Puffballs (0/3). When one is destroyed, a random hero\'s strongest ally goes mad.', run: summon('d_puffball', 2), art: TK.d_puffball.art });
  dcard('gg_cap', { name: 'Toadstool Cap', kind: 'equip', text: 'Equipment: melee attackers take 2 more damage back from the boss.', run: async E => E.equipBoss('Toadstool Cap', 0, 2), art: P('gg_cap', 'glimmercap') });
  dcard('gg_spines', { name: 'Spore Spines', kind: 'equip', text: 'Equipment: the boss strikes for 2 more.', run: async E => E.equipBoss('Spore Spines', 2, 0), art: P('gg_spines', 'thornseed') });
  dcard('gg_madness', { name: 'Spore Madness', kind: 'curse', text: 'The ally with the highest ATK goes mad: it strikes a random friend (its hero or another ally) for its ATK.', run: async E => madness(E, E.allyBy('atk', 'max')), art: P('gg_madness', 'mindrend') });
  dcard('gg_frenzy', { name: 'Maddening Bloom', kind: 'curse', text: 'Each hero\'s strongest ally goes mad and strikes a random friend for its ATK.', run: async E => { for (const t of strongestEach(E)) { await madness(E, t); if (E.g.over) return; } }, art: P('gg_frenzy', 'moonpetals') });
  dcard('gg_cloud', { name: 'Spore Cloud', kind: 'attack', text: 'Deal 2 damage to each hero.', run: async E => dmgEach(E, heroTs(E), 2), art: P('gg_cloud', 'thw_spores') });
  dcard('gg_dark', { name: 'Creeping Dark', kind: 'curse', text: 'The Darkness deepens by 2.', run: async E => E.addCounter(2), art: P('gg_dark', 'eclipse') });
  dcard('gg_regrow', { name: 'Regrowth', kind: 'heal', text: 'The boss heals 6.', run: async E => E.bossHeal(6), art: P('gg_regrow', 'mendingbloom') });
  dcard('gg_engulf', { name: 'Engulf', kind: 'attack', text: 'Destroy the ally with the least health.', run: async E => { const t = E.allyBy('hp', 'min'); if (t) await E.destroyAlly(t); }, art: P('gg_engulf', 'dragbelow') });

  /* ---- 3. The Twilight Court: mirror images ---- */
  dtok('d_mirror', { name: 'Mirror Image', atk: 0, hp: 1, kw: ['guardian'], ai: 'random', text: 'A perfect copy of the boss. It shatters when struck.', art: P('d_mirror', 'mirage') });
  dtok('d_pixie', { name: 'Pixie Prankster', atk: 1, hp: 2, kw: ['ferocity', 'elusive'], ai: 'random', art: P('d_pixie', 'seedsprite') });
  dtok('d_thornguard', { name: 'Thornguard Sentinel', atk: 2, hp: 5, ai: 'lowest', art: P('d_thornguard', 'grovewarden') });
  dtok('d_satyr', { name: 'Dusk Satyr', atk: 3, hp: 3, kw: ['ferocity'], ai: 'allies', art: P('d_satyr', 'bard') });
  const images = E => E.g.boss.minions.filter(m => m.id === 'd_mirror').length;
  dcard('tc_pixies', { name: 'Pixie Pranksters', kind: 'summon', text: 'Summon two Pixie Pranksters (1/2, Swift, Shrouded).', run: summon('d_pixie', 2), art: TK.d_pixie.art });
  dcard('tc_thornguard', { name: 'Thornguard Sentinel', kind: 'summon', text: 'Summon a Thornguard Sentinel (2/5).', run: summon('d_thornguard'), art: TK.d_thornguard.art });
  dcard('tc_satyr', { name: 'Dusk Satyr', kind: 'summon', text: 'Summon a Dusk Satyr (3/3, Swift).', run: summon('d_satyr'), art: TK.d_satyr.art });
  dcard('tc_mirrors', { name: 'Hall of Mirrors', kind: 'summon', text: 'Summon two Mirror Images (0/1, Guardian).', run: summon('d_mirror', 2), art: TK.d_mirror.art });
  dcard('tc_crown', { name: 'Crown of Dusk', kind: 'equip', text: 'Equipment: the boss strikes for 1 more and melee attackers take 1 more damage back.', run: async E => E.equipBoss('Crown of Dusk', 1, 1), art: P('tc_crown', 'hollowcrown') });
  dcard('tc_thornmail', { name: 'Thornmail', kind: 'equip', text: 'Equipment: melee attackers take 2 more damage back from the boss.', run: async E => E.equipBoss('Thornmail', 0, 2), art: P('tc_thornmail', 'thw_bark') });
  dcard('tc_bewitch', { name: 'Bewitch', kind: 'curse', text: 'Return a random ally to its owner\'s hand.', run: async E => { const t = E.randomAlly(); if (t) await E.bounce(t); }, art: P('tc_bewitch', 'polymorph') });
  dcard('tc_sleep', { name: 'Sleep Dust', kind: 'curse', text: 'Each hero\'s strongest ally falls asleep (frozen): it won\'t ready on its owner\'s next turn.', run: async E => { for (const t of strongestEach(E)) E.freeze(t); }, art: P('tc_sleep', 'moonpetals') });
  dcard('tc_moonbeam', { name: 'Moonbeam', kind: 'attack', text: 'Deal 5 damage to the hero with the most health.', run: async E => hit(E, E.mostHealth(), 5), art: P('tc_moonbeam', 'moonwell') });
  dcard('tc_dance', { name: 'The Endless Dance', kind: 'event', turns: 2, text: 'Lasts 2 rounds: at the start of each hero\'s turn, that hero dances until it drops and takes 1 damage.', heroStart: async (E, p) => E.dmg(E.heroT(p), 1, { kind: 'boss' }), art: P('tc_dance', 'miragedancer') });
  dcard('tc_shards', { name: 'Twilight Shards', kind: 'attack', text: 'Deal 1 damage to each hero and ally.', run: async E => dmgEach(E, E.friendlyChars(), 1), art: P('tc_shards', 'starfall') });
  dcard('tc_glamour', { name: 'Glamour', kind: 'heal', text: 'The boss heals 5 and summons a Mirror Image.', run: async E => { await E.bossHeal(5); await E.summonMinion('d_mirror', 1); }, art: P('tc_glamour', 'moonweave') });

  /* ---- 4. The Serpent Sun Temple: collapse and traps ---- */
  dtok('d_cultist', { name: 'Serpent Cultist', atk: 2, hp: 2, ai: 'random', art: P('d_cultist', 'voidacolyte') });
  dtok('d_viper', { name: 'Temple Viper', atk: 2, hp: 1, kw: ['ferocity'], ai: 'random', art: P('d_viper', 'serpentling') });
  dtok('d_jade', { name: 'Jade Guardian', atk: 3, hp: 5, ai: 'lowest', art: P('d_jade', 'gcgolem') });
  dtok('d_croc', { name: 'River Croc', atk: 4, hp: 4, kw: ['crushing'], ai: 'allies', art: P('d_croc', 'basilisk') });
  dcard('st_cultists', { name: 'Serpent Cultists', kind: 'summon', text: 'Summon two Serpent Cultists (2/2).', run: summon('d_cultist', 2), art: TK.d_cultist.art });
  dcard('st_vipers', { name: 'Nest of Vipers', kind: 'summon', text: 'Summon two Temple Vipers (2/1, Swift).', run: summon('d_viper', 2), art: TK.d_viper.art });
  dcard('st_jade', { name: 'Jade Guardian', kind: 'summon', text: 'Summon a Jade Guardian (3/5).', run: summon('d_jade'), art: TK.d_jade.art });
  dcard('st_croc', { name: 'River Croc', kind: 'summon', text: 'Summon a River Croc (4/4, Crushing).', run: summon('d_croc'), art: TK.d_croc.art });
  dcard('st_mask', { name: 'Golden Sun Mask', kind: 'equip', text: 'Equipment: the boss strikes for 1 more and melee attackers take 1 more damage back.', run: async E => E.equipBoss('Golden Sun Mask', 1, 1), art: P('st_mask', 'suncirclet') });
  dcard('st_fangs', { name: 'Venom Fangs', kind: 'equip', text: 'Equipment: the boss strikes for 2 more.', run: async E => E.equipBoss('Venom Fangs', 2, 0), art: P('st_fangs', 'poisonblades') });
  dcard('st_sunbeam', { name: 'Sunbeam', kind: 'attack', text: 'Deal 5 damage to the hero with the most health.', run: async E => hit(E, E.mostHealth(), 5), art: P('st_sunbeam', 'sunlance') });
  dcard('st_coil', { name: 'Constrict', kind: 'attack', text: 'Deal 2 damage to the ally with the highest ATK and freeze it.', run: async E => { const t = E.allyBy('atk', 'max'); if (t) { await E.dmg(t, 2, { kind: 'boss' }); if (E.isAlive(t)) E.freeze(t); } }, art: P('st_coil', 'serpentling') });
  dcard('st_tremor', { name: 'Tremor', kind: 'curse', text: 'The temple shakes: Collapse +2.', run: async E => E.addCounter(2), art: P('st_tremor', 'eruption') });
  dcard('st_venom', { name: 'Venom Spit', kind: 'attack', text: 'Deal 2 damage to each hero.', run: async E => dmgEach(E, heroTs(E), 2), art: P('st_venom', 'poisonblades') });
  dcard('st_shed', { name: 'Shed Skin', kind: 'heal', text: 'The boss heals 6.', run: async E => E.bossHeal(6), art: P('st_shed', 'renewal') });
  dcard('st_idol', { name: 'Cursed Idol', kind: 'curse', text: 'Each hero discards a random card.', run: async E => { for (const h of E.heroes()) E.discardRandom(h); }, art: P('st_idol', 'sunkenrelic') });
  const TRAPS = [
    { name: 'Dart Trap', text: 'darts fly from the walls: 2 damage to a random hero', run: async E => hit(E, E.randomHero(), 2) },
    { name: 'Rolling Boulder', text: 'a boulder rolls through: 2 damage to each ally', run: async E => dmgEach(E, E.allAllies(), 2) },
    { name: 'Poison Vines', text: 'thorny vines lash out: 3 damage to the ally with the most health', run: async E => { const t = E.allyBy('hp', 'max'); if (t) await E.dmg(t, 3, { kind: 'boss' }); } },
    { name: 'Spike Floor', text: 'spikes shoot up: 1 damage to each hero', run: async E => dmgEach(E, heroTs(E), 1) },
  ];

  Object.assign(RB.DUNGEONS, {
    aerie: {
      id: 'aerie', dungeon: true, name: 'Stormcrag Aerie', boss: 'Vorrak Skyrend, the Thunderbird', short: 'Vorrak', difficulty: 'Dungeon III', hp: 56, hpPer: 66, strike: 4, retaliation: 1,
      flip: [2, 2, 3, 4], maxLevel: 4, music: 'aerie', theme: '#9ad0ff', art: P('boss_vorrak', 'gcphoenix'),
      intro: 'High above the clouds, on peaks where the storms are born, the thunderbird and its flock rule the sky.',
      rules: rules([{ name: 'Howling Winds', text: 'Each dungeon turn the wind shifts. A Gust blows the newest ally of a random hero back to its owner\'s hand, or a Crosswind makes the boss strike 1 harder that turn.' }]),
      flight: { ground: n => 8 + 6 * (n - 1), turns: 2, crash: 0, strafe: 1 },
      bossTurn: async E => {
        if (E.rnd() < 0.5) { const hs = E.heroes().filter(h => E.allAllies().some(t => t.p === h)); const h = pick(E, hs); if (h) { const mine = E.allAllies().filter(t => t.p === h); const t = mine[mine.length - 1]; E.log('A Gust howls over the peak!', 'boss'); await E.bounce(t); } }
        else { E.log('A Crosswind howls over the peak.', 'boss'); E.strikeUp(1); }
      },
      phases: D0.phases,
      deck: [['ae_harpies', 3], ['ae_eagle', 2], ['ae_wyvern', 2], ['ae_spirit', 1], ['ae_mantle', 2], ['ae_talons', 1], ['ae_lightning', 2], ['ae_gale', 2], ['ae_thunder', 2], ['ae_dive', 2], ['ae_storm', 2], ['ae_shriek', 1]],
      reward: 'back_aerie',
      stages: [
        { boss: 'Kessa, the Harpy Matriarch', short: 'Kessa', art: P('ub_kessa', 'peakhawk'), frac: 0.24, strike: 3, retaliation: 1, intro: 'The mother of the harpy flock screeches from her nest of bones.',
          rule: { name: 'Shriek of the Flock', text: 'When Kessa arrives, two Harpy Shriekers (2/2, Swift) dive in with her.', onEnter: async E => E.summonMinion('d_harpy', 2) } },
        { boss: 'Galecrest, the Storm Griffon', short: 'Galecrest', art: P('ub_galecrest', 'gryphon'), frac: 0.28, strike: 4, retaliation: 1, intro: 'A griffon with lightning in its feathers.',
          rule: { name: 'On the Wing', text: 'Galecrest takes to the air when it arrives: only Volley and Skyward attacks, and abilities, can reach it, and it strafes the party for 1 each turn. Deal enough damage to ground it.', onEnter: async E => E.takeOff() } },
        { main: true, frac: 0.7 },
      ],
    },
    grotto: {
      id: 'grotto', dungeon: true, name: 'Glimmercap Grotto', boss: 'Mycelia, the Mother Mushroom', short: 'Mycelia', difficulty: 'Dungeon I', hp: 58, hpPer: 68, strike: 3, retaliation: 1,
      flip: [2, 2, 3, 4], maxLevel: 4, music: 'grotto', theme: '#7affc8', art: P('boss_mycelia', 'glimmercap'),
      intro: 'Deep underground, a forest of glowing mushrooms has grown a mind of its own, and its spores drive visitors mad.',
      rules: rules([
        { name: 'Darkness', text: 'Each dungeon turn the Darkness deepens by 1. At 4, the lights go out: each hero takes 3 damage, the boss heals 4, and the Darkness starts again. On your turn, pay 1 resource to light a lantern and lower the Darkness by 1 (once per turn).' },
        { name: 'Spore Madness', text: 'Some spores drive allies mad: a mad ally strikes a random friend (its own hero or another ally) for its ATK.' },
      ]),
      counter: { name: 'Darkness', max: 4, riseText: 'The Darkness deepens: {v} of {max}.', fallText: 'A lantern flares: the Darkness falls to {v} of {max}.', resetText: 'The glow returns: the Darkness is back to 0.',
        onMax: async E => { E.log('The lights go out!', 'boss'); E.banner('Lights out', 'boss'); for (const t of heroTs(E)) await E.dmg(t, 3, { kind: 'boss' }); if (!E.g.over) await E.bossHeal(4); } },
      counterPerTurn: 1,
      bail: { cost: 1, icon: '🏮', label: 'Light a lantern', verb: 'lights a lantern', title: 'Pay 1 resource to lower the Darkness by 1. Once per turn.' },
      phases: D0.phases,
      deck: [['gg_sprouts', 3], ['gg_bats', 2], ['gg_lurker', 2], ['gg_puffs', 2], ['gg_cap', 2], ['gg_spines', 1], ['gg_madness', 2], ['gg_frenzy', 1], ['gg_cloud', 2], ['gg_dark', 2], ['gg_regrow', 2], ['gg_engulf', 1]],
      reward: 'back_grotto',
      stages: [
        { boss: 'Old Shroomwise, the Myconid Shaman', short: 'Shroomwise', art: P('ub_shroomwise', 'glimmercap'), frac: 0.24, strike: 3, retaliation: 1, intro: 'An ancient walking mushroom with a staff of twisted root.',
          rule: { name: 'Healing Spores', text: 'At the start of each of his turns, each dungeon minion gets +1 health.', bossTurn: async E => E.buffMinions(0, 1) } },
        { boss: 'Durrik Spore-Eyed, the Mad Miner', short: 'Durrik', art: P('ub_durrik', 'tombdelver'), frac: 0.28, strike: 4, retaliation: 2, intro: 'A dwarf miner who breathed too many spores. Mushrooms grow from his beard.',
          rule: { name: 'Madness Spreads', text: 'When Durrik arrives, each hero\'s strongest ally goes mad and strikes a random friend for its ATK.', onEnter: async E => { for (const t of strongestEach(E)) { await madness(E, t); if (E.g.over) return; } } } },
        { main: true, frac: 0.7 },
      ],
    },
    court: {
      id: 'court', dungeon: true, name: 'The Twilight Court', boss: 'Queen Maelis of the Twilight Court', short: 'Maelis', difficulty: 'Dungeon I', hp: 60, hpPer: 70, strike: 4, retaliation: 1,
      flip: [2, 2, 3, 4], maxLevel: 4, music: 'court', theme: '#d8a0ff', art: P('boss_maelis', 'noctyra'),
      intro: 'A fey palace caught forever at dusk. Its queen dances, smiles, and is never quite where she seems to be.',
      rules: rules([{ name: 'Mirror Images', text: 'The court\'s masters hide behind Mirror Images (0/1, Guardian): while one stands, the boss can\'t be attacked, and striking one only shatters it. Each dungeon turn with no Images left, the boss splits off a new one.' }]),
      bossTurn: async E => { if (!images(E)) { E.log('The boss shimmers and splits off a Mirror Image.', 'boss'); await E.summonMinion('d_mirror', 1); } },
      phases: D0.phases,
      deck: [['tc_pixies', 3], ['tc_thornguard', 2], ['tc_satyr', 2], ['tc_mirrors', 1], ['tc_crown', 2], ['tc_thornmail', 1], ['tc_bewitch', 2], ['tc_sleep', 2], ['tc_moonbeam', 2], ['tc_dance', 1], ['tc_shards', 2], ['tc_glamour', 2]],
      reward: 'back_court',
      stages: [
        { boss: 'Pipwhistle, the Trickster', short: 'Pipwhistle', art: P('ub_pipwhistle', 'seedsprite'), frac: 0.24, strike: 3, retaliation: 1, intro: 'A giggling pixie who plays tricks on everyone who enters the court.',
          rule: { name: 'Now You See Me', text: 'When Pipwhistle arrives, two Mirror Images appear beside him.', onEnter: async E => E.summonMinion('d_mirror', 2) } },
        { boss: 'Ser Bramblewyn, the Thorn Knight', short: 'Bramblewyn', art: P('ub_bramblewyn', 'grovewarden'), frac: 0.28, strike: 4, retaliation: 3, intro: 'The queen\'s champion, a knight of living thorns.',
          rule: { name: 'Coat of Thorns', text: 'Melee attackers take 3 damage back from Bramblewyn.' } },
        { main: true, frac: 0.7 },
      ],
    },
    temple: {
      id: 'temple', dungeon: true, name: 'The Serpent Sun Temple', boss: 'Ssolune, the Serpent Sun', short: 'Ssolune', difficulty: 'Dungeon III', hp: 52, hpPer: 62, strike: 3, retaliation: 1,
      flip: [2, 2, 3, 4], maxLevel: 4, music: 'temple', theme: '#ffc24a', art: P('boss_ssolune', 'serpentling'),
      intro: 'A golden temple is sinking into the jungle. Its serpent god still waits inside, and the whole place is crumbling.',
      rules: rules([
        { name: 'Collapse', text: 'Each dungeon turn the temple crumbles: Collapse +1. At 8, the ceiling caves in: 3 damage to each hero and ally, and the boss heals 3. Then Collapse starts again.' },
        { name: 'Traps', text: 'Every other dungeon turn a random trap goes off: darts, a rolling boulder, poison vines or a spike floor.' },
      ]),
      counter: { name: 'Collapse', max: 8, riseText: 'The temple crumbles: Collapse {v} of {max}.', fallText: 'Collapse falls to {v} of {max}.', resetText: 'The dust settles: Collapse is back to 0.',
        onMax: async E => { E.log('The ceiling caves in!', 'boss'); E.banner('Cave-in', 'boss'); for (const t of E.friendlyChars()) { await E.dmg(t, 3, { kind: 'boss' }); if (E.g.over) return; } await E.bossHeal(3); } },
      counterPerTurn: 1,
      bossTurn: async E => { if (E.g.round % 2) return; const tr = pick(E, TRAPS); E.log(`${tr.name}: ${tr.text}.`, 'boss'); await tr.run(E); },
      phases: D0.phases,
      deck: [['st_cultists', 3], ['st_vipers', 2], ['st_jade', 2], ['st_croc', 1], ['st_mask', 2], ['st_fangs', 1], ['st_sunbeam', 2], ['st_coil', 2], ['st_tremor', 1], ['st_venom', 2], ['st_shed', 2], ['st_idol', 1]],
      reward: 'back_temple',
      stages: [
        { boss: 'Sszarith, the Snake-Priest', short: 'Sszarith', art: P('ub_sszarith', 'voidacolyte'), frac: 0.24, strike: 3, retaliation: 1, intro: 'A hooded priest with a serpent\'s face, chanting at the temple steps.',
          rule: { name: 'Charm the Vipers', text: 'Every other turn, Sszarith calls a Temple Viper (2/1, Swift).', bossTurn: async E => { if (E.g.round % 2 === 0) await E.summonMinion('d_viper', 1); } } },
        { boss: 'Old Coil, the Great Constrictor', short: 'Old Coil', art: P('ub_oldcoil', 'serpentling'), frac: 0.28, strike: 4, retaliation: 1, intro: 'A snake as thick as a tree trunk, coiled around the temple pillars.',
          rule: { name: 'Crushing Coils', text: 'When Old Coil arrives, it wraps up each hero\'s strongest ally (frozen).', onEnter: async E => { for (const t of strongestEach(E)) E.freeze(t); } } },
        { main: true, frac: 0.7 },
      ],
    },
  });

  /* ---------- seven more card backs (35 in all) ---------- */
  Object.assign(RB.COSMETICS, {
    back_plague: { kind: 'back', name: 'Greywater', get: 'win:plague', desc: 'A plague doctor\'s beaked mask over a sealed city gate on sickly green.' },
    back_plaguesaint: { kind: 'back', name: 'Fallen Saint', get: 'heroic:plague', desc: 'A cracked golden halo wrapped in withered vines on black.' },
    back_aerie: { kind: 'back', name: 'Stormcrag', get: 'dclear:aerie', desc: 'A gold thunderbird with spread wings over storm clouds and lightning.' },
    back_grotto: { kind: 'back', name: 'Glimmercap', get: 'dclear:grotto', desc: 'Glowing teal mushrooms in a ring on deep cave purple.' },
    back_court: { kind: 'back', name: 'Twilight Court', get: 'dclear:court', desc: 'A silver mirror framed in thorny roses under a dusk-violet moon.' },
    back_temple: { kind: 'back', name: 'Serpent Sun', get: 'dclear:temple', desc: 'A gold sun disc circled by a jade serpent on jungle green.' },
    back_masterdelver: { kind: 'back', name: 'Master Delver', get: 'dlevel:10', desc: 'A crossed pickaxe and lantern over a gold crown on old dungeon stone.' },
  });

  /* ---------- stories ---------- */
  const lore = {
    plague: [
      'Greywater was a river city of bridges and bathhouses, and its pride was Mother Rotweald, a healer so gentle that people walked for days to be touched by her. When the grey plague came up the river, she nursed the sick until there were too many to nurse. Then she made a terrible choice: she drank the plague herself, hoping to understand it, to find its cure from the inside. She found something else. The sickness spoke to her, and she listened.',
      'Now the king\'s soldiers have sealed the city gates, and nobody leaves. Inside, the Plague Saint walks the streets in her stained white robes, blessing the dying and raising them as penitents. Rats pour from the gutters, the corpse carts never stop, and the great bell tolls for every house she visits. Raiders who go in must fight the sickness as much as the saint. And they must be quick, because the soldiers outside have run out of patience and have brought torches.'
    ],
    aerie: [
      'The Stormcrag is the tallest mountain in the north, so tall that its peaks pierce the clouds. Shepherds below say the storms are born up there, hatched like eggs in the nest of Vorrak Skyrend, a thunderbird whose wings can blot out the sun. For centuries it left the valleys alone. Then the harpies came, and the storms began to fall on the villages every night.',
      'Climbing to the aerie means fighting the wind itself. Kessa, the harpy matriarch, guards the lower ledges with her shrieking flock. Higher up, Galecrest the storm griffon hunts from the air and only comes down when it is forced to. And at the summit, in a nest of lightning-scorched bones, the thunderbird waits for anyone foolish enough to climb that high.'
    ],
    grotto: [
      'Miners digging under the Ashgrey Hills broke into a cavern full of light: a forest of mushrooms as tall as trees, glowing teal and gold in the dark. It was beautiful. It was also alive, in a way no mushroom should be. The spores drifted up the tunnels, and the miners began to hear a soft voice humming in their heads. Most of them went back down to listen, and stayed.',
      'At the heart of the grotto grows Mycelia, the Mother Mushroom, and every cap and spore in the cavern is part of her. Old Shroomwise, her shaman, tends the sprouts. Durrik, a dwarf who breathed too deeply, now swings his pickaxe at anyone who comes near, mushrooms sprouting from his beard. Bring lanterns, because when the glow goes out, things move in the dark.'
    ],
    court: [
      'Some evenings, travellers on the old west road see a palace that is not on any map, its towers silver against a sky that never finishes turning to night. Those who go inside find music, feasting and dancing that never ends. Those who come out find that years have passed. This is the Twilight Court, and Queen Maelis rules it with a smile that never quite reaches her eyes.',
      'The court plays games with its guests, and the games are never fair. Pipwhistle, the queen\'s jester, hides among mirror copies of himself and laughs at every wasted blow. Ser Bramblewyn, her champion, wears armour of living thorns. And the queen herself is never where she seems to be. Strike at her reflection and the glass shatters, and somewhere behind you she laughs.'
    ],
    temple: [
      'Deep in the southern jungle, the Serpent Sun Temple was built of gold and jade by a people who worshipped a snake that swallowed the sun every evening and spat it out every dawn. The people are long gone. The temple is sinking into the swamp, one cracked step at a time. But its god is still inside, coiled around the golden altar, and its priests still keep the old traps oiled and ready.',
      'Treasure hunters go in and few come out. Sszarith, the snake-priest, charms the vipers on the temple steps. Old Coil, a constrictor as thick as a tree, lies wrapped around the inner pillars. And beyond them, Ssolune, the Serpent Sun, waits in a hall of gold while the ceiling groans above. Every turn you spend inside, the temple crumbles a little more.'
    ],
  };
  Object.assign(RB.LORE, lore);
  for (const [k, v] of Object.entries(lore)) { const r = RB.RAIDS[k] || RB.DUNGEONS[k]; if (r) r.lore = v; }

  // Heroic and Mythic tuned per raid from bot simulations (Dec 10 2026, re-checked with 50-card decks): aim for about 50 percent wins on Heroic and 33 on Mythic.
  // cards = extra boss cards per turn (0.5 = every other turn); partyStrikes = extra strikes by party size; hp = boss health multiplier.
  RB.RAID_TUNE = {ogre: {heroic: {cards: 0.75, partyStrikes: [0, 0.5, 0.5, 1], hp: 1.62}, mythic: {cards: 1, partyStrikes: [0, 0.5, 1, 1], hp: 1.21}}, crypt: {heroic: {cards: 1, partyStrikes: [0, 0, 0, 0], hp: 1.47}, mythic: {cards: 0.5, partyStrikes: [0, 0.25, 0.5, 0.5], hp: 1.5}}, spider: {heroic: {cards: 0.25, partyStrikes: [0, 0.25, 0.25, 0.5], hp: 1.15}, mythic: {cards: 0.25, partyStrikes: [0, 0.25, 0.5, 0.5], hp: 1.51}}, plague: {heroic: {cards: 0.25, partyStrikes: [0, 0, 0, 0], hp: 1.3}, mythic: {cards: 0.5, partyStrikes: [0, 0, 0, 0], hp: 1.23}}, molten: {heroic: {cards: 0, partyStrikes: [0, 0.25, 0.25, 0.5], hp: 1.29}, mythic: {cards: 0.5, partyStrikes: [0, 0, 0, 0], hp: 1.49}}, tide: {heroic: {cards: 0, partyStrikes: [0, 0, 0, 0], hp: 1.27}, mythic: {cards: 0, partyStrikes: [0, 0, 0, 0], hp: 1.51}}};
  for (const [id, t] of Object.entries(RB.RAID_TUNE)) if (RB.RAIDS[id]) RB.RAIDS[id].tune = t;
})(globalThis.RB);
