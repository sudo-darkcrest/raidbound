/* RAIDBOUND — The Six Paths (Dec 12, 2026): six new classes, each with three heroes and twenty class cards.
   Druid (seeds and animal forms), Warlock (Pact: power paid for in your own health), Shaman (Totems and lightning),
   Hunter (Beast companions and traps), Necromancer (the dead rise to fight for you) and Bard (songs that lift the whole party).
   The class cards come in their own booster pack, "The Six Paths" (140 cards with the Ascended cards, a land and a guide).
   Art: drawn with the game's own painter until the paintings are made (prompts are on the Gemini prompt page). */
(function (RB) {
  const C = RB.CARDS, TK = RB.TOKENS, H = RB.HEROES;
  const fig = o => ['fig', o], glow = (x, y, r, c, op) => ['glow', { x, y, r, c, op }];
  const beast = (t, o) => ['beast', Object.assign({ t }, o)], fx = (t, o) => ['fx', Object.assign({ t }, o)], obj = (t, o) => ['obj', Object.assign({ t, x: 150, y: 110 }, o)];
  const pick = (E, a) => a.length ? a[Math.floor(E.rnd() * a.length)] : null;

  /* ---------------- the six classes ---------------- */
  Object.assign(RB.CLASSES, {
    druid: { name: 'Druid', armor: ['leather', 'cloth'], weapons: ['staff', 'mace', 'polearm', 'dagger'], blurb: 'Shapeshifters of the old groves. Plant seeds that bloom into healing, take bear or cat form, and call the wild to your side.' },
    warlock: { name: 'Warlock', armor: ['cloth'], weapons: ['staff', 'wand', 'dagger'], blurb: 'Bargainers with the dark. Pact cards cost you health instead of more resources, and demons answer your call.' },
    shaman: { name: 'Shaman', armor: ['mail', 'leather', 'cloth', 'shield'], weapons: ['mace', 'axe', 'hammer', 'staff'], blurb: 'Speakers for the elements. Totems heal, guard and burn from the back row while lightning jumps between your foes.' },
    hunter: { name: 'Hunter', armor: ['mail', 'leather'], weapons: ['bow', 'crossbow', 'polearm', 'axe', 'dagger'], blurb: 'Beast companions fight beside you, and traps snap shut when the boss\'s minions attack.' },
    necromancer: { name: 'Necromancer', armor: ['cloth'], weapons: ['staff', 'dagger', 'wand', 'polearm'], blurb: 'Masters of the grave. Raise skeletons, feed on every death on the table, and bring your fallen allies back.' },
    bard: { name: 'Bard', armor: ['mail', 'leather', 'cloth'], weapons: ['sword', 'dagger', 'bow'], blurb: 'Songs and stories that lift the whole party: more attack, readied allies, healing verses and an Encore.' },
  });
  Object.assign(RB.BASIC_ATK, { druid: 2, warlock: 1, shaman: 2, hunter: 2, necromancer: 1, bard: 2 });
  RB.NEW_CLASSES = ['druid', 'warlock', 'shaman', 'hunter', 'necromancer', 'bard'];
  RB.KEYWORDS.pact = ['Pact', 'Pact N: when you play this, your hero takes N damage. A Pact never takes your hero below 1 health.'];
  RB.KEYWORDS.totem = ['Totem', 'A Totem has 0 ATK and never attacks. It works from the back row each turn.'];

  // class icons (a gold ring with a coloured stone and a white sign), merged into the card icons by ui_core.js
  const ring = (id, c1, c2, glyph) => `<svg viewBox="0 0 24 24"><defs><linearGradient id="ig${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#c8902c"/><stop offset="1" stop-color="#6a3c08"/></linearGradient><radialGradient id="ig${id}d" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs><circle cx="12" cy="12" r="11.6" fill="#140a04"/><circle cx="12" cy="12" r="10.8" fill="url(#ig${id}r)"/><circle cx="12" cy="12" r="8.6" fill="url(#ig${id}d)"/><g fill="#fff6dc" stroke="#fff6dc" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 .6px 0 rgba(0,0,0,.6))">${glyph}</g><path d="M5.2 9.5A7.4 7.4 0 0 1 11 4.6" stroke="#fff" stroke-opacity=".45" stroke-width="1" fill="none"/></svg>`;
  RB.CLASS_ICONS = {
    druid: ring('druid', '#8ae05a', '#14501a', '<path d="M12 5c4 2.6 5.6 6.6 2.8 10.8-1 1.4-2.8 2.2-2.8 2.2s-1.8-.8-2.8-2.2C6.4 11.6 8 7.6 12 5Z" stroke="none"/><path d="M12 9v10" stroke="#1a5a1a" stroke-width="1.1" fill="none"/>'),
    warlock: ring('warlock', '#b8ff5a', '#2a0a4a', '<path d="M12 4.6c1.2 3 4.4 4.2 4.4 8.2a4.4 4.4 0 0 1-8.8 0c0-2.2 1.1-3.4 2.2-4.4 0 2 1 3.2 2.2 3.2 0-3.2-1-4.4 0-7Z" stroke="none"/>'),
    shaman: ring('shaman', '#7ad0ff', '#0a2a5a', '<path d="M13.4 4.4 7.6 13h3.8l-1 6.6 5.8-8.8h-3.8l1-6.4Z" stroke="none"/>'),
    hunter: ring('hunter', '#ffc06a', '#5a2a08', '<circle cx="12" cy="14.6" r="3.2" stroke="none"/><circle cx="7.8" cy="10.6" r="1.6" stroke="none"/><circle cx="10.4" cy="7.8" r="1.6" stroke="none"/><circle cx="13.6" cy="7.8" r="1.6" stroke="none"/><circle cx="16.2" cy="10.6" r="1.6" stroke="none"/>'),
    necromancer: ring('necromancer', '#9affd8', '#0a2a24', '<path d="M12 5.2a5.4 5.4 0 0 0-5.4 5.4c0 1.8.9 3 1.9 3.8v2.4h7v-2.4c1-.8 1.9-2 1.9-3.8A5.4 5.4 0 0 0 12 5.2Z" stroke="none"/><circle cx="9.9" cy="10.8" r="1.3" fill="#0a2a24" stroke="none"/><circle cx="14.1" cy="10.8" r="1.3" fill="#0a2a24" stroke="none"/><path d="M10 18.6v-1.6M12 18.6v-1.6M14 18.6v-1.6" stroke="#0a2a24" stroke-width=".9"/>'),
    bard: ring('bard', '#ff9ad8', '#5a0a3a', '<path d="M10.2 16.8a2.2 2.2 0 1 1-1-1.8V6.6l7.6-1.8v9.6a2.2 2.2 0 1 1-1-1.8V7.6l-5.6 1.3Z" stroke="none"/>'),
  };

  /* ---------------- shared helpers ---------------- */
  // Pact N: the hero pays N health (never below 1)
  const pact = async (E, p, n) => { const k = Math.min(n, Math.max(0, E.heroHp(p) - 1)); if (k > 0) { p.stats.pact = (p.stats.pact || 0) + k; E.log(`${E.pdef(p).name} pays the Pact: ${k} damage.`, 'loss'); await E.dmg(E.heroT(p), k, { kind: 'effect' }); } };
  const allyRace = (E, a) => (E.allyDef(a).race || '');
  const beasts = (E, p) => p.allies.filter(a => allyRace(E, a) === 'Beast');
  const undead = (E, p) => p.allies.filter(a => allyRace(E, a) === 'Undead');
  const totems = (E, p) => p.allies.filter(a => allyRace(E, a) === 'Totem');
  const party = E => E.heroes();
  const friends = E => [...E.heroes().map(h => E.heroT(h)), ...E.allAllies()];
  const mostHurt = E => { const l = friends(E).filter(t => E.maxHpOf(t) - E.hpOf(t) > 0); return l.length ? l.reduce((a, b) => (E.maxHpOf(b) - E.hpOf(b)) * (b.t === 'hero' ? 1.3 : 1) > (E.maxHpOf(a) - E.hpOf(a)) * (a.t === 'hero' ? 1.3 : 1) ? b : a) : null; };
  const buffList = (E, p, list, atk, hp) => { for (const a of list) E.buffAlly(E.T.ally(p, a), atk || 0, hp || 0); };
  const tempList = (list, k) => list.forEach(a => a.tmp += k);
  const readyList = list => list.forEach(a => { a.ex = false; a.frozen = false; a.sick = false; });
  const partyAllyAtk = (E, k) => { for (const q of party(E)) E.allyTempAtk(q, k); };
  const partyHeroAtk = (E, k) => { for (const q of party(E)) E.tempAtk(q, k); };
  const weakestAlly = p => p.allies.length ? p.allies.reduce((a, b) => (a.token ? 0 : 10) + a.hpB + a.atkB > (b.token ? 0 : 10) + b.hpB + b.atkB ? b : a) : null;
  const strongestFoe = E => { const l = E.enemies(); if (!l.length) return null; const m = l.filter(t => t.t !== 'boss' && t.t !== 'hero'); return (m.length ? m.reduce((a, b) => E.atkOf(b) > E.atkOf(a) ? b : a) : l[0]); };
  RB.PATHS_HELP = { pact, beasts, undead, totems };

  /* ---------------- tokens ---------------- */
  Object.assign(TK, {
    imp: { id: 'imp', name: 'Imp', type: 'ally', atk: 2, hp: 1, kw: ['ferocity'], race: 'Demon' },
    voidspawn: { id: 'voidspawn', name: 'Voidspawn', type: 'ally', atk: 2, hp: 4, kw: ['protector'], race: 'Demon' },
    searingtotem: { id: 'searingtotem', name: 'Searing Totem', type: 'ally', atk: 0, hp: 2, race: 'Totem', text: 'Each turn: deal 1 damage to a random enemy.', start: async (E, p) => { const t = E.randomEnemy(); if (t) await E.dmg(t, 1, { p, kind: 'effect' }); } },
    healingtotem: { id: 'healingtotem', name: 'Healing Stream Totem', type: 'ally', atk: 0, hp: 3, race: 'Totem', text: 'Each turn: heal 2 damage from your party\'s most wounded hero or ally.', start: async (E, p) => { const t = mostHurt(E); if (t) await E.heal(t, 2, { p }); } },
    stonetotem: { id: 'stonetotem', name: 'Stoneclaw Totem', type: 'ally', atk: 0, hp: 4, kw: ['protector'], race: 'Totem' },
    windtotem: { id: 'windtotem', name: 'Windfury Totem', type: 'ally', atk: 0, hp: 2, race: 'Totem', text: 'Each turn: your allies get +1 ATK this turn.', start: async (E, p) => E.allyTempAtk(p, 1) },
    spiritwolf: { id: 'spiritwolf', name: 'Spirit Wolf', type: 'ally', atk: 2, hp: 3, kw: ['protector'], race: 'Spirit' },
    ancestorwolf: { id: 'ancestorwolf', name: 'Ancestral Wolf', type: 'ally', atk: 3, hp: 3, kw: ['ferocity', 'tend'], race: 'Spirit' },
    huntcat: { id: 'huntcat', name: 'Hunting Cat', type: 'ally', atk: 4, hp: 3, kw: ['ferocity'], race: 'Beast' },
    boar: { id: 'boar', name: 'Brown Bear', type: 'ally', atk: 3, hp: 3, race: 'Beast' },
    skeleton: { id: 'skeleton', name: 'Skeleton', type: 'ally', atk: 2, hp: 2, race: 'Undead' },
    bonegolemtk: { id: 'bonegolemtk', name: 'Bone Golem', type: 'ally', atk: 4, hp: 6, kw: ['protector'], race: 'Undead' },
  });
  // each token shows the painting of the card that makes it (Dec 13: they had none, so the picture was broken)
  { const TART = { imp: 'imp', skeleton: 'skeleton', voidspawn: 'wl_voidwalker', searingtotem: 'sh_searing', healingtotem: 'sh_healstream', stonetotem: 'sh_stoneclaw', windtotem: 'sh_windfury', spiritwolf: 'sh_feralspirit', ancestorwolf: 'sh_feralspirit', huntcat: 'hu_lion', boar: 'boar_t', bonegolemtk: 'ne_bonegolem' };
    for (const [k, img] of Object.entries(TART)) if (TK[k] && !TK[k].art) TK[k].art = { img }; }
  const basicTotems = ['searingtotem', 'healingtotem', 'stonetotem', 'windtotem'];

  /* ---------------- cards ---------------- */
  const add = (cls, id, o) => { o.id = id; o.fac = o.fac || 'neutral'; o.rarity = o.rarity || 'c'; o.set = 'frontier'; o.pack = 'paths'; if (cls) o.cls = [cls]; o.art = o.art || { s: 'void', L: [] }; C[id] = o; return o; };
  const D = (id, o) => add('druid', id, o), W = (id, o) => add('warlock', id, o), S = (id, o) => add('shaman', id, o), U = (id, o) => add('hunter', id, o), N = (id, o) => add('necromancer', id, o), B = (id, o) => add('bard', id, o);

  // looks per class for the painter
  const LK = {
    druid: { cloth: '#3a6a2a', trim: '#d8c070', hoodCol: '#2e5a24', paint: '#9ae05a' },
    warlock: { cloth: '#3a1a4a', trim: '#9aff5a', hoodCol: '#2a1236', eye: '#b8ff5a' },
    shaman: { cloth: '#2a5a8a', trim: '#e8d8a0', paint: '#7ad0ff' },
    hunter: { cloth: '#6a4a24', trim: '#c8a060', hoodCol: '#4a3418' },
    necro: { cloth: '#1e2a2a', trim: '#9affd8', hoodCol: '#141e1e', eye: '#9affd8' },
    bard: { cloth: '#8a2a5a', trim: '#ffd060', capeCol: '#2a1a5a', hatCol: '#5a1a3a', mat: 'leather' },
  };
  const F = (k, o) => fig(Object.assign({}, LK[k], o));

  /* ======================= DRUID ======================= */
  D('dr_grovetender', { name: 'Grove Tender', type: 'ally', cost: 2, atk: 1, hp: 3, kw: ['tend'], race: 'Elf', tags: ['heal'],
    text: 'When this enters play, plant a Wild Seed.', onEnter: async (E, c) => E.plant(c.p, 'wildseed', 1), flavor: 'She talks to the saplings. Some of them answer.',
    art: { s: 'grove', L: [glow(150, 120, 80, '#bfff8a', 0.4), F('druid', { race: 'elf', pose: 'pray', helm: 'hair', robe: 1, glowL: '#bfff8a', glowR: '#bfff8a', x: 150, y: 212, s: 0.9, hairCol: '#d8a040' }), ['petals', { n: 18, cols: ['#bfff8a', '#ffffff', '#ffe27a'] }]] } });
  D('dr_thornboar', { name: 'Thornhide Bear', type: 'ally', cost: 3, atk: 3, hp: 3, kw: ['thickhide'], race: 'Beast',
    flavor: 'The thorns grew there on their own. The bear approves.',
    art: { s: 'forest', L: [beast('bear', { x: 150, y: 206, s: 0.62, col: '#5a3a24' }), fx('slash', { x: 210, y: 120 })] } });
  D('dr_owlbear', { name: 'Moonfeather Owlbear', type: 'ally', cost: 4, atk: 3, hp: 5, race: 'Beast', rarity: 'u', tags: ['dmgRandom'],
    text: 'Each turn: deal 1 damage to a random enemy.', start: async (E, p) => { const t = E.randomEnemy(); if (t) await E.dmg(t, 1, { p, kind: 'effect' }); },
    art: { s: 'grove', L: [glow(220, 60, 50, '#e8f0ff', 0.6), beast('bear', { x: 150, y: 210, s: 0.7, col: '#8a7a6a' }), beast('bird', { x: 150, y: 96, s: 0.4, eye: '#ffe27a' })] } });
  D('dr_ancientoak', { name: 'Ancient of the Deep Root', type: 'ally', cost: 6, atk: 5, hp: 8, kw: ['protector', 'tend'], race: 'Treant', rarity: 'r', tags: ['heal'],
    text: 'When this enters play, plant two Vine Seeds.', onEnter: async (E, c) => E.plant(c.p, 'vineseed', 2), flavor: 'It remembers when the mountains were young.',
    art: { s: 'grove', L: [glow(150, 110, 110, '#9ae05a', 0.35), beast('treant', { x: 150, y: 214, s: 1 })] } });
  D('dr_wildshifter', { name: 'Wildshifter Initiate', type: 'ally', cost: 3, atk: 2, hp: 3, race: 'Human', rarity: 'u', tags: ['buff'],
    text: 'When this enters play, your hero gets +2 ATK this turn.', onEnter: async (E, c) => E.tempAtk(c.p, 2),
    art: { s: 'forest', L: [F('druid', { race: 'human', pose: 'charge', w: 'staff', helm: 'hood', x: 120, y: 214, s: 0.86 }), beast('wolf', { x: 220, y: 214, s: 0.55, spectral: 1 })] } });
  D('dr_moonstag', { name: 'Moonwolf of the Silver Glade', type: 'ally', cost: 5, atk: 4, hp: 5, kw: ['tend'], race: 'Beast', rarity: 'u', tags: ['healAll'],
    text: 'When this enters play, heal 3 damage from each friendly hero.', onEnter: async (E, c) => { for (const q of party(E)) await E.heal(E.heroT(q), 3, { p: c.p }); },
    art: { s: 'grove', pal: { sky: '#1a2a4a' }, L: [glow(150, 80, 70, '#e8f0ff', 0.6), beast('wolf', { x: 150, y: 210, s: 0.84, col: '#e8ecff', eye: '#bfe8ff' }), fx('sparkle', { x: 150, y: 100 })] } });
  D('dr_cenwyn', { name: 'Cenwyn, Heart of the Wild', type: 'ally', cost: 7, atk: 6, hp: 7, kw: ['unique', 'tend'], race: 'Treant', rarity: 'l', tags: ['heal'],
    text: 'When she enters play, every seed you have blooms now. Each turn: plant a Wild Seed.', onEnter: async (E, c) => E.bloomAll(c.p), start: async (E, p) => E.plant(p, 'wildseed', 1),
    flavor: 'Where she walks, winter ends early.',
    art: { s: 'grove', L: [glow(150, 100, 120, '#bfff8a', 0.5), ['petals', { n: 40 }], beast('treant', { x: 150, y: 214, s: 0.96 }), F('druid', { race: 'elf', pose: 'cast', helm: 'flowhair', robe: 1, glowL: '#bfff8a', glowR: '#ffe27a', x: 150, y: 150, s: 0.5, spectral: 1 })] } });
  D('dr_bearform', { name: 'Bear Form', type: 'ability', speed: 'basic', cost: 2, rarity: 'u', target: 'none', tags: ['buff', 'shield', 'taunt'],
    text: 'Your hero gets +3 ATK this turn, prevents the next 4 damage, and taunts the enemy until your next turn.', run: async (E, c) => { E.tempAtk(c.p, 3); E.shield(c.p, 4); E.taunt(c.p); },
    aiScore: (E, p) => E.heroHp(p) / E.heroMax(p) > 0.5 ? 9 : 3,
    art: { s: 'forest', L: [glow(150, 120, 100, '#c87a3a', 0.4), beast('bear', { x: 150, y: 210, s: 0.86, col: '#5a3a24', eye: '#bfff8a' }), fx('shout', { x: 190, y: 120 })] } });
  D('dr_catform', { name: 'Cat Form', type: 'ability', speed: 'basic', cost: 1, target: 'none', tags: ['buff', 'ready'],
    text: 'Ready your hero. Your hero gets +3 ATK this turn.', run: async (E, c) => { E.readyHero(c.p); E.tempAtk(c.p, 3); },
    aiScore: (E, p) => p.hero.ex ? 7 : 4,
    art: { s: 'forest', L: [beast('lynx', { x: 150, y: 210, s: 0.8, eye: '#bfff8a' }), fx('slash', { x: 200, y: 130 })] } });
  D('dr_moonfire', { name: 'Moonfire', type: 'ability', speed: 'basic', cost: 2, target: 'enemy', tags: ['dmg'], dmg: 3,
    text: 'Deal 3 damage to an enemy. Plant a Wild Seed.', run: async (E, c) => { await E.dmg(c.target, 3, { p: c.p, kind: 'spell' }); E.plant(c.p, 'wildseed', 1); },
    art: { s: 'grove', pal: { sky: '#1a1a3a' }, L: [['beam', { x1: 150, y1: 0, x2: 150, y2: 190 }], glow(150, 60, 60, '#e8e0ff', 0.7)] } });
  D('dr_starsurge', { name: 'Starsurge', type: 'ability', speed: 'basic', cost: 4, rarity: 'r', target: 'none', tags: ['aoe'], dmg: 3,
    text: 'Deal 3 damage to each enemy.', run: async (E, c) => { for (const t of E.aoe(E.enemies(), 3)) await E.dmg(t, 3, { p: c.p, kind: 'spell' }); },
    art: { s: 'grove', pal: { sky: '#120a2a' }, L: [fx('meteors', { n: 6 }), F('druid', { race: 'elf', pose: 'cast', helm: 'flowhair', robe: 1, glowL: '#e8e0ff', glowR: '#e8e0ff', x: 150, y: 214, s: 0.8 })] } });
  D('dr_rejuvenate', { name: 'Rejuvenation', type: 'ability', speed: 'instant', react: 'friend', cost: 1, target: 'friendly', tags: ['heal'], heal: 3,
    text: 'Heal 3 damage from a friendly hero or ally. Plant a Wild Seed.', run: async (E, c) => { await E.heal(c.target, 3, { p: c.p }); E.plant(c.p, 'wildseed', 1); },
    art: { s: 'grove', L: [fx('heal', { x: 150, y: 120 }), ['petals', { n: 24, cols: ['#bfff8a', '#ffffff'] }]] } });
  D('dr_roots', { name: 'Entangling Roots', type: 'ability', speed: 'basic', cost: 2, target: 'minion', tags: ['stun'],
    text: 'Stun an enemy minion. Plant a Vine Seed.', run: async (E, c) => { E.stun(c.target); E.plant(c.p, 'vineseed', 1); },
    art: { s: 'forest', L: [fx('chains', { x: 150, y: 150, c: '#5a8a2a' }), fig({ race: 'goblin', pose: 'hunch', w: 'dagger', x: 150, y: 214, s: 0.9, cloth: '#5a4a3a' })] } });
  D('dr_barkskin', { name: 'Barkskin', type: 'ability', speed: 'instant', react: 'friendHero', cost: 1, target: 'friendlyHero', tags: ['shield'], shield: 4,
    text: 'Prevent the next 4 damage to a friendly hero.', run: async (E, c) => E.shield(c.target.p, 4),
    art: { s: 'forest', L: [F('druid', { race: 'orc', pose: 'stand', w: 'staff', x: 150, y: 214, s: 0.9 }), fx('barrier', { x: 150, y: 140, c: '#8a6a3a' })] } });
  D('dr_callwild', { name: 'Call of the Greatwood', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['summon'],
    text: 'Summon a 3/3 Greatwood Wolf with Swift and Tend. Plant a Wild Seed.', run: async (E, c) => { await E.summonAlly(c.p, 'greatwolf', 1); E.plant(c.p, 'wildseed', 1); },
    art: { s: 'forest', L: [beast('wolf', { x: 150, y: 212, s: 0.8, col: '#6a5a3a', eye: '#bfff8a' }), ['petals', { n: 14, cols: ['#bfff8a'] }]] } });
  D('dr_tranquility', { name: 'Tranquility', type: 'ability', speed: 'basic', cost: 7, rarity: 'r', target: 'none', tags: ['healAll'], heal: 6,
    text: 'Heal 6 damage from each friendly hero and ally. Every seed you have blooms now.', run: async (E, c) => { for (const t of E.friendlyChars()) await E.heal(t, 6, { p: c.p }); await E.bloomAll(c.p); },
    art: { s: 'grove', L: [glow(150, 100, 130, '#bfff8a', 0.5), ['petals', { n: 50 }], F('druid', { race: 'elf', pose: 'pray', helm: 'flowhair', robe: 1, glowL: '#ffffff', glowR: '#ffffff', x: 150, y: 214, s: 0.86 })] } });
  D('dr_oldgrovestaff', { name: 'Staff of the Old Grove', type: 'weapon', wtype: 'staff', cost: 3, atk: 3, strike: 1, rarity: 'u',
    text: 'When your hero attacks with this, heal 2 damage from your party\'s most wounded hero or ally.', onAttack: async (E, c) => { const t = mostHurt(E); if (t) await E.heal(t, 2, { p: c.p }); },
    art: { s: 'grove', L: [glow(150, 70, 60, '#bfff8a', 0.6), F('druid', { race: 'elf', pose: 'staff', w: 'staff', robe: 1, helm: 'hair', x: 150, y: 214, s: 0.86, wGlow: '#bfff8a' })] } });
  D('dr_cudgel', { name: 'Ironbark Cudgel', type: 'weapon', wtype: 'mace', cost: 2, atk: 3, strike: 1, flavor: 'Cut from a tree that was struck by lightning nine times. It hit back.',
    art: { s: 'forest', L: [obj('hammer', { y: 100, s: 0.9, runes: '#9ae05a' })] } });
  D('dr_bearhide', { name: 'Hide of the Elder Bear', type: 'armor', slot: 'chest', atype: 'leather', cost: 3, def: 3, use: 1, heroAtk: 1, rarity: 'r',
    text: 'Your hero has +1 ATK.', art: { s: 'forest', L: [obj('vest', { y: 110, col: '#5a3a24' })] } });
  D('dr_sacredgrove', { name: 'Tend the Sacred Grove', type: 'quest', cost: 0, qcost: 3, rarity: 'u',
    text: 'Play as a resource. Complete (pay 3): plant three Wild Seeds.', reward: async (E, c) => E.plant(c.p, 'wildseed', 3),
    art: { s: 'grove', L: [glow(150, 120, 100, '#bfff8a', 0.45), ['glade', {}], obj('scroll', { y: 150, s: 0.6 })] } });

  /* ======================= WARLOCK ======================= */
  W('wl_impcaller', { name: 'Imp Caller', type: 'ally', cost: 2, atk: 1, hp: 2, race: 'Human', tags: ['summon'],
    text: 'When this enters play, summon a 2/1 Imp with Swift.', onEnter: async (E, c) => E.summonAlly(c.p, 'imp', 1),
    art: { s: 'void', L: [glow(200, 160, 50, '#9aff5a', 0.6), F('warlock', { race: 'human', pose: 'castF', helm: 'hood', robe: 1, glowR: '#9aff5a', x: 130, y: 214, s: 0.86 }), fig({ race: 'goblin', pose: 'crouch', x: 220, y: 214, s: 0.5, skin: '#c83a2a', eye: '#ffe27a' })] } });
  W('wl_voidwalker', { name: 'Voidwalker', type: 'ally', cost: 3, atk: 2, hp: 5, kw: ['protector'], race: 'Demon',
    flavor: 'It has no face. It still looks disappointed in you.',
    art: { s: 'void', L: [glow(150, 120, 100, '#7a3aff', 0.5), fig({ race: 'giant', pose: 'stand', x: 150, y: 214, s: 0.72, spectral: 1, skin: '#3a2a8a', eye: '#d8a0ff' })] } });
  W('wl_felhound', { pact: 2, name: 'Felhound', type: 'ally', cost: 3, atk: 4, hp: 4, kw: ['ferocity'], race: 'Demon', rarity: 'u',
    text: 'Pact 2.', onEnter: async (E, c) => pact(E, c.p, 2),
    art: { s: 'volcano', L: [glow(150, 150, 90, '#9aff5a', 0.4), beast('wolf', { x: 150, y: 212, s: 0.86, col: '#5a2a1a', eye: '#b8ff5a' })] } });
  W('wl_temptress', { name: 'Shadowveil Temptress', type: 'ally', cost: 4, atk: 3, hp: 4, kw: ['elusive'], race: 'Demon', rarity: 'u', tags: ['stun'],
    text: 'When this enters play, stun the strongest enemy minion.', onEnter: async (E, c) => { const m = E.minions(); if (m.length) E.stun(m.reduce((a, b) => E.atkOf(b) > E.atkOf(a) ? b : a)); },
    art: { s: 'void', L: [glow(150, 110, 90, '#ff5ab8', 0.4), F('warlock', { race: 'elf', pose: 'castF', helm: 'flowhair', robe: 1, glowR: '#ff5ab8', x: 150, y: 214, s: 0.86, cloth: '#5a1a4a', skin: '#b85a8a', hairCol: '#1a0a2a' })] } });
  W('wl_doomguard', { pact: 4, name: 'Doomguard', type: 'ally', cost: 6, atk: 7, hp: 6, kw: ['crushing'], race: 'Demon', rarity: 'r',
    text: 'Pact 4.', onEnter: async (E, c) => pact(E, c.p, 4),
    art: { s: 'volcano', L: [glow(150, 100, 110, '#9aff5a', 0.35), fig({ race: 'giant', pose: 'heroic', w: 'greatsword', helm: 'horned', x: 150, y: 216, s: 0.8, skin: '#7a1a1a', eye: '#b8ff5a', wGlow: '#9aff5a' })] } });
  W('wl_cultist', { name: 'Ashgrave Cultist', type: 'ally', cost: 2, atk: 2, hp: 2, race: 'Human', tags: ['draw'],
    text: 'When this ally is destroyed, draw a card.', onDeath: async (E, c) => E.draw(c.p, 1),
    art: { s: 'crypt', L: [F('warlock', { race: 'human', pose: 'pray', helm: 'hood', robe: 1, glowL: '#9aff5a', x: 150, y: 214, s: 0.88 }), glow(150, 200, 40, '#9aff5a', 0.5)] } });
  W('wl_vexaroth', { pact: 5, name: 'Vex\'aroth, the Bound Pit Lord', type: 'ally', cost: 8, atk: 8, hp: 8, kw: ['unique', 'crushing', 'thickhide'], race: 'Demon', rarity: 'l', tags: ['aoeMinion'],
    text: 'Pact 5. When this enters play, deal 5 damage to each enemy minion.', onEnter: async (E, c) => { await pact(E, c.p, 5); for (const t of E.aoe(E.minions(), 5)) await E.dmg(t, 5, { p: c.p, kind: 'effect' }); },
    flavor: 'The chains are not to keep it in. They are to keep it counting.',
    art: { s: 'volcano', L: [glow(150, 100, 130, '#9aff5a', 0.4), fx('chains', { x: 150, y: 130, c: '#7a7a6a' }), fig({ race: 'giant', pose: 'dual', w: 'battleaxe', off: 'battleaxe', helm: 'horned', x: 150, y: 218, s: 0.9, skin: '#5a1a1a', eye: '#b8ff5a' })] } });
  W('wl_shadowbolt', { pact: 1, name: 'Shadow Bolt', type: 'ability', speed: 'basic', cost: 3, target: 'enemy', tags: ['dmg'], dmg: 5,
    text: 'Pact 1. Deal 5 damage to an enemy.', run: async (E, c) => { await pact(E, c.p, 1); await E.dmg(c.target, 5, { p: c.p, kind: 'spell' }); },
    art: { s: 'void', L: [fx('shadow', { x: 180, y: 110 }), F('warlock', { race: 'human', pose: 'castF', helm: 'hood', robe: 1, glowR: '#7a3aff', x: 100, y: 214, s: 0.8 })] } });
  W('wl_drainlife', { name: 'Drain Life', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'enemy', tags: ['dmg', 'heal'], dmg: 4,
    text: 'Deal 4 damage to an enemy. Heal 4 damage from your hero.', run: async (E, c) => { await E.dmg(c.target, 4, { p: c.p, kind: 'spell' }); await E.heal(E.heroT(c.p), 4, { p: c.p }); },
    art: { s: 'void', L: [['beam', { x1: 230, y1: 90, x2: 110, y2: 130 }], F('warlock', { race: 'elf', pose: 'castF', helm: 'hood', robe: 1, glowR: '#9aff5a', x: 100, y: 214, s: 0.82 })] } });
  W('wl_lifetap', { pact: 3, name: 'Life Tap', type: 'ability', speed: 'basic', cost: 0, target: 'none', tags: ['draw'],
    text: 'Pact 3. Draw 2 cards.', run: async (E, c) => { await pact(E, c.p, 3); await E.draw(c.p, 2); },
    aiScore: (E, p) => E.heroHp(p) >= 14 && p.hand.length <= 6 ? 8 : -1,
    art: { s: 'crypt', L: [obj('heart', { y: 110, s: 0.8 }), fx('runes', { x: 150, y: 110, c: '#9aff5a' })] } });
  W('wl_hellfire', { pact: 3, name: 'Hellfire', type: 'ability', speed: 'basic', cost: 4, rarity: 'r', target: 'none', tags: ['aoe'], dmg: 4,
    text: 'Pact 3. Deal 4 damage to each enemy.', run: async (E, c) => { await pact(E, c.p, 3); for (const t of E.aoe(E.enemies(), 4)) await E.dmg(t, 4, { p: c.p, kind: 'spell' }); },
    art: { s: 'volcano', L: [fx('fireball', { x: 150, y: 120, c: '#9aff5a' }), fx('meteors', { n: 4 })] } });
  W('wl_soulfire', { pact: 2, name: 'Soul Fire', type: 'ability', speed: 'basic', cost: 1, rarity: 'u', target: 'enemy', tags: ['dmg'], dmg: 5,
    text: 'Pact 2. Deal 5 damage to an enemy.', run: async (E, c) => { await pact(E, c.p, 2); await E.dmg(c.target, 5, { p: c.p, kind: 'spell' }); },
    art: { s: 'void', L: [fx('fireball', { x: 170, y: 110, c: '#b8ff5a', ang: 20 }), F('warlock', { race: 'orc', pose: 'castF', helm: 'mohawk', robe: 1, glowR: '#b8ff5a', x: 90, y: 214, s: 0.8 })] } });
  W('wl_darkpact', { name: 'Dark Offering', type: 'ability', speed: 'basic', cost: 1, rarity: 'u', target: 'none', tags: ['draw', 'selfheal'],
    text: 'Destroy your weakest ally. If you did, draw 2 cards and heal 4 damage from your hero.',
    run: async (E, c) => { const a = weakestAlly(c.p); if (!a) { E.log('No ally to offer.', ''); return; } await E.destroyAlly(E.T.ally(c.p, a)); await E.draw(c.p, 2); await E.heal(E.heroT(c.p), 4, { p: c.p }); },
    aiScore: (E, p) => p.allies.some(a => a.token) ? 7 : -1,
    art: { s: 'crypt', L: [glow(150, 140, 60, '#9aff5a', 0.6), obj('heart', { y: 130, s: 0.6 }), F('warlock', { race: 'human', pose: 'cast', helm: 'hood', robe: 1, glowL: '#9aff5a', glowR: '#9aff5a', x: 150, y: 214, s: 0.8 })] } });
  W('wl_terror', { pact: 2, name: 'Howl of Terror', type: 'ability', speed: 'basic', cost: 2, rarity: 'u', target: 'none', tags: ['stunAll'],
    text: 'Pact 2. Stun each enemy minion.', run: async (E, c) => { await pact(E, c.p, 2); for (const t of E.aoe(E.minions(), 0)) E.stun(t); },
    aiScore: (E, p) => E.minions().length >= 2 && E.heroHp(p) > 10 ? 6 + E.minions().length : -1,
    art: { s: 'void', L: [fx('shout', { x: 150, y: 120, c: '#9aff5a' }), fx('skull', { x: 150, y: 100 })] } });
  W('wl_summonimps', { name: 'Summon Imps', type: 'ability', speed: 'basic', cost: 3, target: 'none', tags: ['summon'],
    text: 'Summon two 2/1 Imps with Swift.', run: async (E, c) => E.summonAlly(c.p, 'imp', 2),
    art: { s: 'volcano', L: [fx('runes', { x: 150, y: 190, c: '#9aff5a' }), fig({ race: 'goblin', pose: 'crouch', x: 110, y: 214, s: 0.56, skin: '#c83a2a', eye: '#ffe27a' }), fig({ race: 'goblin', pose: 'charge', x: 190, y: 214, s: 0.56, skin: '#c83a2a', eye: '#ffe27a' })] } });
  W('wl_shadowward', { name: 'Shadow Ward', type: 'ability', speed: 'instant', react: 'hero', cost: 1, target: 'none', tags: ['shield'], shield: 5,
    text: 'Prevent the next 5 damage to your hero.', run: async (E, c) => E.shield(c.p, 5),
    art: { s: 'void', L: [fx('barrier', { x: 150, y: 140, c: '#7a3aff' }), F('warlock', { race: 'human', pose: 'stand', helm: 'hood', robe: 1, x: 150, y: 214, s: 0.8 })] } });
  W('wl_wand', { name: 'Wand of Smouldering Souls', type: 'weapon', wtype: 'wand', cost: 2, atk: 2, strike: 0, tags: ['selfheal'],
    text: 'When your hero attacks with this, heal 1 damage from your hero.', onAttack: async (E, c) => E.heal(E.heroT(c.p), 1, { p: c.p }),
    art: { s: 'void', L: [glow(150, 80, 50, '#9aff5a', 0.7), F('warlock', { race: 'human', pose: 'castF', off: 'wand', helm: 'hood', robe: 1, glowR: '#9aff5a', x: 130, y: 214, s: 0.84 })] } });
  W('wl_pactrobe', { name: 'Robe of the Black Pact', type: 'armor', slot: 'chest', atype: 'cloth', cost: 3, def: 2, use: 1, spell: 1, rarity: 'r',
    text: 'Spells and powers deal +1 damage.', art: { s: 'void', L: [obj('robe', { y: 110, col: '#3a1a4a' }), fx('runes', { x: 150, y: 110, c: '#9aff5a' })] } });
  W('wl_soulstone', { name: 'Soulstone', type: 'item', cost: 2, rarity: 'r', cheatDeath: true, cheatMsg: 'The Soulstone shatters', tags: ['defense'],
    text: 'The first time your hero would be defeated, destroy this instead and set your hero\'s health to 5.',
    art: { s: 'void', L: [glow(150, 110, 60, '#b88aff', 0.8), obj('shard', { y: 110, col: '#b88aff' })] } });
  W('wl_blackaltar', { name: 'Bargain at the Black Altar', type: 'quest', cost: 0, qcost: 0, rarity: 'u', cond: (E, p) => p.hero.damage >= 10, condText: 'your hero has 10 or more damage',
    text: 'Play as a resource. Reward: draw 2 cards and heal 6 damage from your hero.', reward: async (E, c) => { await E.draw(c.p, 2); await E.heal(E.heroT(c.p), 6, { p: c.p }); },
    art: { s: 'crypt', L: [glow(150, 150, 60, '#9aff5a', 0.6), obj('tome', { y: 140, s: 0.7 })] } });

  /* ======================= SHAMAN ======================= */
  const totemArt = (col, sym) => ({ s: 'steppe', L: [glow(150, 110, 70, col, 0.5), ['obj', { t: 'banner', x: 150, y: 120, s: 0.9, col }], fx(sym, { x: 150, y: 90, c: col })] });
  S('sh_searing', { name: 'Searing Totem', type: 'ally', cost: 1, atk: 0, hp: 2, race: 'Totem', tags: ['dmgRandom'],
    text: 'Totem. Each turn: deal 1 damage to a random enemy.', start: TK.searingtotem.start, art: totemArt('#ff6a3a', 'fireball') });
  S('sh_healstream', { name: 'Healing Stream Totem', type: 'ally', cost: 2, atk: 0, hp: 3, race: 'Totem', tags: ['heal'],
    text: 'Totem. Each turn: heal 2 damage from your party\'s most wounded hero or ally.', start: TK.healingtotem.start, art: totemArt('#5ad8ff', 'heal') });
  S('sh_stoneclaw', { name: 'Stoneclaw Totem', type: 'ally', cost: 2, atk: 0, hp: 4, kw: ['protector'], race: 'Totem',
    text: 'Totem.', art: totemArt('#c8a060', 'barrier') });
  S('sh_windfury', { name: 'Windfury Totem', type: 'ally', cost: 3, atk: 0, hp: 3, race: 'Totem', rarity: 'u', tags: ['buff'],
    text: 'Totem. Each turn: friendly allies get +1 ATK this turn.', start: async (E, p) => partyAllyAtk(E, 1), art: totemArt('#e8f8ff', 'whirl') });
  S('sh_earthelem', { name: 'Earth Elemental', type: 'ally', cost: 5, atk: 4, hp: 7, kw: ['protector', 'thickhide'], race: 'Elemental', rarity: 'u',
    flavor: 'A mountain that decided to help.',
    art: { s: 'peaks', L: [beast('golem', { x: 150, y: 214, s: 0.9, col: '#7a6a4a' })] } });
  S('sh_fireelem', { name: 'Fire Elemental', type: 'ally', cost: 6, atk: 6, hp: 5, race: 'Elemental', rarity: 'r', target: 'enemy', tags: ['dmg'],
    text: 'When this enters play, deal 3 damage to an enemy.', onEnter: async (E, c) => { const t = c.target || strongestFoe(E); if (t) await E.dmg(t, 3, { p: c.p, kind: 'effect' }); },
    art: { s: 'volcano', L: [glow(150, 110, 110, '#ff8a2a', 0.6), beast('golem', { x: 150, y: 214, s: 0.85, col: '#c83a1a', magma: 1 }), fx('fireball', { x: 150, y: 90 })] } });
  S('sh_ragna', { name: 'Ragna Stormheart, Voice of the Elements', type: 'ally', cost: 7, atk: 5, hp: 6, kw: ['unique'], race: 'Orc', fac: 'clans', rarity: 'l', tags: ['summon', 'dmgRandom'],
    text: 'When she enters play, summon a Searing, a Healing Stream and a Stoneclaw Totem. Each turn: deal 1 damage to a random enemy for each Totem you have (up to 4).',
    onEnter: async (E, c) => { for (const id of ['searingtotem', 'healingtotem', 'stonetotem']) await E.summonAlly(c.p, id, 1); },
    start: async (E, p) => { const n = Math.min(4, totems(E, p).length); for (let i = 0; i < n; i++) { const t = E.randomEnemy(); if (t) await E.dmg(t, 1, { p, kind: 'effect' }); } },
    flavor: 'The storm does not obey her. It agrees with her.',
    art: { s: 'storm', L: [fx('bolt', { x: 220, y: 60 }), F('shaman', { race: 'orc', pose: 'cast', w: 'totem', helm: 'mohawk', pauld: 'fur', glowL: '#7ad0ff', glowR: '#7ad0ff', x: 150, y: 214, s: 0.9, hairCol: '#e8e8f0' })] } });
  S('sh_bolt', { name: 'Lightning Bolt', type: 'ability', speed: 'basic', cost: 1, target: 'enemy', tags: ['dmg'], dmg: 3,
    text: 'Deal 3 damage to an enemy.', run: async (E, c) => E.dmg(c.target, 3, { p: c.p, kind: 'spell' }),
    art: { s: 'storm', L: [fx('bolt', { x: 150, y: 110 })] } });
  S('sh_chain', { name: 'Chain Lightning', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'enemy', tags: ['dmg'], dmg: 4,
    text: 'Deal 4 damage to an enemy, then 2 damage to up to two other random enemies.',
    run: async (E, c) => { await E.dmg(c.target, 4, { p: c.p, kind: 'spell' }); const rest = E.enemies().filter(t => !E.same(t, c.target)); for (let i = 0; i < 2 && rest.length; i++) { const t = rest.splice(Math.floor(E.rnd() * rest.length), 1)[0]; await E.dmg(t, 2, { p: c.p, kind: 'spell' }); } },
    art: { s: 'storm', L: [fx('bolt', { x: 90, y: 110 }), fx('bolt', { x: 160, y: 100 }), fx('bolt', { x: 230, y: 120 })] } });
  S('sh_earthshock', { name: 'Earth Shock', type: 'ability', speed: 'basic', cost: 2, target: 'minion', tags: ['stun'],
    text: 'Deal 2 damage to an enemy minion and stun it.', run: async (E, c) => { await E.dmg(c.target, 2, { p: c.p, kind: 'spell' }); if (E.isAlive(c.target)) E.stun(c.target); },
    art: { s: 'peaks', L: [fx('wave', { x: 150, y: 190, c: '#a08050' }), fig({ race: 'goblin', pose: 'hunch', x: 150, y: 214, s: 0.8 })] } });
  S('sh_lavaburst', { name: 'Lava Burst', type: 'ability', speed: 'basic', cost: 4, rarity: 'u', target: 'enemy', tags: ['dmg'], dmg: 6,
    text: 'Deal 6 damage to an enemy.', run: async (E, c) => E.dmg(c.target, 6, { p: c.p, kind: 'spell' }),
    art: { s: 'volcano', L: [fx('fireball', { x: 170, y: 110, c: '#ff5a1a', ang: 25 }), F('shaman', { race: 'dwarf', pose: 'castF', helm: 'horned', glowR: '#ff8a2a', x: 90, y: 214, s: 0.86 })] } });
  S('sh_healwave', { name: 'Healing Wave', type: 'ability', speed: 'instant', react: 'friend', cost: 2, target: 'friendly', tags: ['heal'], heal: 6,
    text: 'Heal 6 damage from a friendly hero or ally.', run: async (E, c) => E.heal(c.target, 6, { p: c.p }),
    art: { s: 'sea', L: [fx('wave', { x: 150, y: 150, c: '#5ad8ff' }), fx('heal', { x: 150, y: 110 })] } });
  S('sh_guidance', { name: 'Ancestral Guidance', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['healAll', 'ready'], heal: 4,
    text: 'Heal 4 damage from each friendly hero. Ready your allies.', run: async (E, c) => { for (const q of party(E)) await E.heal(E.heroT(q), 4, { p: c.p }); E.readyAllies(c.p); },
    art: { s: 'steppe', L: [['ghost', { fig: { race: 'minotaur', pose: 'staff', w: 'totem', robe: 1 }, x: 150, y: 200, op: 0.4 }], F('shaman', { race: 'orc', pose: 'pray', robe: 1, x: 150, y: 214, s: 0.8 })] } });
  S('sh_bloodlust', { name: 'Bloodlust', type: 'ability', speed: 'basic', cost: 4, rarity: 'r', target: 'none', tags: ['buff', 'ready'],
    text: 'Ready all friendly allies. Friendly allies get +2 ATK this turn.', run: async (E, c) => { for (const q of party(E)) { E.readyAllies(q); E.allyTempAtk(q, 2); } },
    aiScore: (E, p) => { const n = party(E).reduce((s, q) => s + q.allies.filter(a => E.allyAtk(q, a) > 0).length, 0); return n >= 2 ? 4 + n * 3 : -1; },
    art: { s: 'steppe', L: [fx('shout', { x: 150, y: 110, c: '#ff4a2a' }), F('shaman', { race: 'orc', pose: 'heroic', w: 'axe', helm: 'mohawk', paint: '#ff4a2a', x: 150, y: 214, s: 0.86 })] } });
  S('sh_feralspirit', { name: 'Feral Spirit', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['summon'],
    text: 'Summon two 2/3 Spirit Wolves with Bulwark.', run: async (E, c) => E.summonAlly(c.p, 'spiritwolf', 2),
    art: { s: 'storm', L: [beast('wolf', { x: 100, y: 212, s: 0.6, spectral: 1, flip: 1 }), beast('wolf', { x: 210, y: 212, s: 0.6, spectral: 1 })] } });
  S('sh_totemcall', { name: 'Totemic Call', type: 'ability', speed: 'basic', cost: 3, target: 'none', tags: ['summon'],
    text: 'Summon two different random basic Totems.', run: async (E, c) => { const pool = basicTotems.slice(); for (let i = 0; i < 2; i++) { const id = pool.splice(Math.floor(E.rnd() * pool.length), 1)[0]; await E.summonAlly(c.p, id, 1); } },
    art: { s: 'steppe', L: [['obj', { t: 'banner', x: 100, y: 120, s: 0.7, col: '#ff6a3a' }], ['obj', { t: 'banner', x: 200, y: 120, s: 0.7, col: '#5ad8ff' }], fx('runes', { x: 150, y: 190 })] } });
  S('sh_stormhammer', { name: 'Stormstrike Hammer', type: 'weapon', wtype: 'hammer', cost: 3, atk: 4, strike: 1, rarity: 'u',
    text: 'When your hero attacks with this, deal 1 damage to a random enemy.', onAttack: async (E, c) => { const t = E.randomEnemy(); if (t) await E.dmg(t, 1, { p: c.p, kind: 'effect' }); },
    art: { s: 'storm', L: [obj('hammer', { y: 100, s: 0.95, runes: '#7ad0ff' }), fx('bolt', { x: 150, y: 60 })] } });
  S('sh_spiritshield', { name: 'Spirit-Carved Shield', type: 'armor', slot: 'shield', atype: 'shield', cost: 2, def: 3, use: 1, flavor: 'Every ancestor carved on it has held the line before.',
    art: { s: 'steppe', L: [obj('kite', { y: 110, emblem: '#7ad0ff' })] } });
  S('sh_thundermail', { name: 'Thunderscale Hauberk', type: 'armor', slot: 'chest', atype: 'mail', cost: 4, def: 4, use: 1, spell: 1, rarity: 'r',
    text: 'Spells and powers deal +1 damage.', art: { s: 'storm', L: [obj('breastplate', { y: 110, emblem: '#7ad0ff' }), fx('bolt', { x: 220, y: 60 })] } });
  S('sh_elements', { name: 'Call of the Elements', type: 'quest', cost: 0, qcost: 0, rarity: 'u', cond: (E, p) => totems(E, p).length >= 3, condText: 'you have 3 or more Totems',
    text: 'Play as a resource. Reward: draw 2 cards and summon a Windfury Totem.', reward: async (E, c) => { await E.draw(c.p, 2); await E.summonAlly(c.p, 'windtotem', 1); },
    art: { s: 'storm', L: [fx('whirl', { x: 150, y: 110 }), obj('scroll', { y: 150, s: 0.6 })] } });

  /* ======================= HUNTER ======================= */
  U('hu_hound', { name: 'Tracking Hound', type: 'ally', cost: 1, atk: 1, hp: 1, kw: ['ferocity'], race: 'Beast', tags: ['draw'],
    text: 'When this enters play, draw a card if you have another Beast.', onEnter: async (E, c) => { if (beasts(E, c.p).length >= 2) await E.draw(c.p, 1); },
    art: { s: 'forest', L: [beast('wolf', { x: 150, y: 212, s: 0.66, col: '#8a6a4a' })] } });
  U('hu_hawk', { name: 'Sky Hawk', type: 'ally', cost: 2, atk: 2, hp: 2, kw: ['ferocity', 'skyward'], race: 'Beast',
    flavor: 'It sees the boss turn its head a whole second before you do.',
    art: { s: 'peaks', L: [beast('bird', { x: 150, y: 110, s: 0.9, eye: '#ffe27a' })] } });
  U('hu_boar', { name: 'Bristleback Bear', type: 'ally', cost: 3, atk: 3, hp: 4, kw: ['frenzy'], race: 'Beast',
    art: { s: 'steppe', L: [beast('bear', { x: 150, y: 210, s: 0.64, col: '#4a3424', eye: '#ff6a3a' })] } });
  U('hu_lion', { name: 'Savanna Lion', type: 'ally', cost: 4, atk: 4, hp: 3, kw: ['ferocity', 'ambush'], race: 'Beast', rarity: 'u',
    art: { s: 'steppe', L: [beast('lynx', { x: 150, y: 210, s: 0.9, col: '#c8902c' })] } });
  U('hu_tamer', { name: 'Beastmaster Tamer', type: 'ally', cost: 3, atk: 2, hp: 3, race: 'Human', rarity: 'u', tags: ['buff'],
    text: 'When this enters play, your Beasts get +1 ATK and +1 health.', onEnter: async (E, c) => buffList(E, c.p, beasts(E, c.p), 1, 1),
    art: { s: 'forest', L: [beast('wolf', { x: 220, y: 214, s: 0.6 }), F('hunter', { race: 'human', pose: 'stand', w: 'polearm', helm: 'hood', x: 120, y: 214, s: 0.86 })] } });
  U('hu_ironbear', { name: 'Great Ironhide Bear', type: 'ally', cost: 5, atk: 4, hp: 6, kw: ['protector', 'thickhide'], race: 'Beast', rarity: 'u',
    art: { s: 'peaks', L: [beast('bear', { x: 150, y: 212, s: 0.9, col: '#6a6a6a' })] } });
  U('hu_krogg', { name: 'Krogg, the Elder Cave Bear', type: 'ally', cost: 8, atk: 7, hp: 9, kw: ['unique', 'crushing', 'thickhide'], race: 'Beast', rarity: 'l', tags: ['buff', 'ready'],
    text: 'When this enters play, ready your other Beasts. They get +2 ATK this turn.', onEnter: async (E, c) => { const l = beasts(E, c.p).filter(a => a.id !== 'hu_krogg'); readyList(l); tempList(l, 2); },
    flavor: 'Every bear in the valley knows his voice. So does every hunter.',
    art: { s: 'frost', L: [beast('bear', { x: 150, y: 214, s: 1.1, col: '#7a5a3a' }), F('hunter', { race: 'orc', pose: 'aim', w: 'bow', helm: 'mohawk', pauld: 'fur', x: 150, y: 120, s: 0.44 })] } });
  U('hu_killcmd', { name: 'Kill Command', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'enemy', tags: ['dmg'], dmg: 5,
    text: 'Deal 3 damage to an enemy, or 5 if you have a Beast.', run: async (E, c) => E.dmg(c.target, beasts(E, c.p).length ? 5 : 3, { p: c.p, kind: 'spell' }),
    art: { s: 'forest', L: [beast('wolf', { x: 170, y: 212, s: 0.8 }), fx('slash', { x: 220, y: 130 }), F('hunter', { race: 'elf', pose: 'heroic', helm: 'hood', x: 70, y: 214, s: 0.6 })] } });
  U('hu_barbed', { name: 'Barbed Shot', type: 'ability', speed: 'basic', cost: 1, target: 'enemy', tags: ['dmg', 'buff'], dmg: 2,
    text: 'Deal 2 damage to an enemy. Your Beasts get +1 ATK this turn.', run: async (E, c) => { await E.dmg(c.target, 2, { p: c.p, kind: 'spell' }); tempList(beasts(E, c.p), 1); },
    art: { s: 'forest', L: [fx('arrows', { x: 150, y: 110 }), F('hunter', { race: 'human', pose: 'aim', w: 'bow', helm: 'hood', x: 120, y: 214, s: 0.84 })] } });
  U('hu_snaptrap', { name: 'Snap Trap', type: 'ability', speed: 'instant', react: 'minion', cost: 1, target: 'none', tags: ['dmg', 'stun'],
    text: 'Play when an enemy minion attacks (or on your turn). Deal 3 damage to that minion (or a random one) and stun it.',
    run: async (E, c) => { const r = E.g.react, t = r && r.attT && r.attT.t === 'minion' ? r.attT : pick(E, E.minions()); if (!t) return; await E.dmg(t, 3, { p: c.p, kind: 'spell' }); if (E.isAlive(t)) E.stun(t); },
    aiScore: (E, p) => E.g.react && E.g.react.attT ? 8 : (E.minions().length ? 3 : -1),
    art: { s: 'forest', L: [obj('daggers', { y: 170, s: 0.7 }), fig({ race: 'goblin', pose: 'hunch', w: 'dagger', x: 150, y: 200, s: 0.8 }), fx('slash', { x: 150, y: 170 })] } });
  U('hu_explosive', { name: 'Explosive Trap', type: 'ability', speed: 'instant', react: 'minion', cost: 3, rarity: 'u', target: 'none', tags: ['aoeMinion'], dmg: 2,
    text: 'Play when an enemy minion attacks (or on your turn). Deal 2 damage to each enemy minion.', run: async (E, c) => { for (const t of E.aoe(E.minions(), 2)) await E.dmg(t, 2, { p: c.p, kind: 'spell' }); },
    art: { s: 'forest', L: [fx('fireball', { x: 150, y: 170, c: '#ffb040' }), obj('bomb', { y: 180, s: 0.5 })] } });
  U('hu_freezetrap', { name: 'Freezing Trap', type: 'ability', speed: 'instant', react: 'friendHero', cost: 2, rarity: 'u', target: 'friendlyHero', tags: ['shield'], shield: 4,
    text: 'Play when a friendly hero is attacked (or on your turn). Prevent the next 4 damage to that hero; if a minion is attacking, stun it.',
    run: async (E, c) => { E.shield(c.target.p, 4); const r = E.g.react; if (r && r.attT && r.attT.t === 'minion' && E.isAlive(r.attT)) E.stun(r.attT); },
    art: { s: 'frost', L: [fx('ice', { x: 150, y: 150 }), fig({ race: 'orc', pose: 'charge', w: 'axe', x: 150, y: 214, s: 0.8, cloth: '#5a3a2a' })] } });
  U('hu_callwild', { name: 'Call of the Wild', type: 'ability', speed: 'basic', cost: 4, rarity: 'r', target: 'none', tags: ['summon'],
    text: 'Summon a 4/3 Hunting Cat with Swift and a 3/3 Brown Bear.', run: async (E, c) => { await E.summonAlly(c.p, 'huntcat', 1); await E.summonAlly(c.p, 'boar', 1); },
    art: { s: 'steppe', L: [beast('lynx', { x: 100, y: 212, s: 0.66, flip: 1 }), beast('bear', { x: 210, y: 212, s: 0.5, col: '#4a3424' }), fx('shout', { x: 150, y: 90 })] } });
  U('hu_mendpet', { name: 'Mend Pet', type: 'ability', speed: 'instant', react: 'friend', cost: 1, target: 'friendly', tags: ['heal'], heal: 6,
    text: 'Heal 6 damage from a friendly hero or ally.', run: async (E, c) => E.heal(c.target, 6, { p: c.p }),
    art: { s: 'forest', L: [beast('wolf', { x: 150, y: 212, s: 0.74 }), fx('heal', { x: 150, y: 150 })] } });
  U('hu_bestialwrath', { name: 'Bestial Wrath', type: 'ability', speed: 'basic', cost: 2, rarity: 'u', target: 'none', tags: ['buff', 'ready'],
    text: 'Ready your Beasts. They get +3 ATK this turn.', run: async (E, c) => { const l = beasts(E, c.p); readyList(l); tempList(l, 3); },
    aiScore: (E, p) => { const n = beasts(E, p).length; return n ? 3 + n * 4 : -1; },
    art: { s: 'volcano', L: [glow(150, 150, 90, '#ff4a2a', 0.5), beast('wolf', { x: 150, y: 212, s: 0.9, eye: '#ff4a2a' })] } });
  U('hu_flare', { name: 'Scout\'s Flare', type: 'ability', speed: 'basic', cost: 1, target: 'none', tags: ['draw'],
    text: 'Look at the top card of the boss deck; you may put it on the bottom. Draw a card.', run: async (E, c) => { if (!E.duel) await E.scoutBoss(c.p); await E.draw(c.p, 1); },
    art: { s: 'peaks', pal: { sky: '#1a1a3a' }, L: [glow(170, 50, 30, '#ffb040', 0.9), F('hunter', { race: 'dwarf', pose: 'aim', w: 'crossbow', helm: 'horned', x: 120, y: 214, s: 0.86 })] } });
  U('hu_recurve', { name: 'Beastbond Recurve', type: 'weapon', wtype: 'bow', cost: 3, atk: 3, strike: 1, kw: ['longrange'], rarity: 'u',
    text: 'When your hero attacks with this, your Beasts get +1 ATK this turn.', onAttack: async (E, c) => tempList(beasts(E, c.p), 1),
    art: { s: 'forest', L: [F('hunter', { race: 'elf', pose: 'aim', w: 'bow', helm: 'hair', x: 130, y: 214, s: 0.86 }), beast('bird', { x: 230, y: 90, s: 0.36 })] } });
  U('hu_boarspear', { name: 'Boar Spear', type: 'weapon', wtype: 'polearm', cost: 2, atk: 3, strike: 1, flavor: 'The crossbar is there for a reason. Ask any hunter missing a finger.',
    art: { s: 'forest', L: [F('hunter', { race: 'human', pose: 'charge', w: 'polearm', helm: 'hood', x: 150, y: 214, s: 0.86 })] } });
  U('hu_trapkit', { name: 'Trapper\'s Kit', type: 'item', cost: 1, rarity: 'r', use: { cost: 1, destroy: true, target: 'none' }, tags: ['draw'],
    text: 'Use (pay 1): destroy this to put a trap from your deck into your hand.', urun: async (E, c) => E.tutor(c.p, d => /trap/i.test(d.name) && d.type === 'ability'),
    art: { s: 'tavern', L: [obj('chest', { y: 140, s: 0.8 }), obj('daggers', { y: 90, s: 0.5 })] } });
  U('hu_greathunt', { name: 'Track the Great Beast', type: 'quest', cost: 0, qcost: 2, rarity: 'u',
    text: 'Play as a resource. Complete (pay 2): summon a 3/3 Brown Bear and draw a card.', reward: async (E, c) => { await E.summonAlly(c.p, 'boar', 1); await E.draw(c.p, 1); },
    art: { s: 'forest', L: [obj('scroll', { y: 140, s: 0.7 }), beast('bear', { x: 220, y: 214, s: 0.4, col: '#4a3424' })] } });

  /* ======================= NECROMANCER ======================= */
  N('ne_acolyte', { name: 'Grave Acolyte', type: 'ally', cost: 2, atk: 2, hp: 2, race: 'Human', tags: ['selfheal'],
    text: 'Whenever another ally or an enemy minion is destroyed, heal 1 damage from your hero.', onDeathNear: async (E, p) => E.heal(E.heroT(p), 1, { p }),
    art: { s: 'crypt', L: [F('necro', { race: 'human', pose: 'pray', helm: 'hood', robe: 1, glowL: '#9affd8', x: 150, y: 214, s: 0.86 })] } });
  N('ne_ghoul', { name: 'Ravenous Ghoul', type: 'ally', cost: 3, atk: 3, hp: 3, kw: ['frenzy'], race: 'Undead',
    art: { s: 'crypthall', L: [fig({ race: 'skeleton', pose: 'hunch', x: 150, y: 214, s: 0.9, skin: '#7a8a6a', eye: '#9affd8' })] } });
  N('ne_skelarcher', { name: 'Skeleton Archer', type: 'ally', cost: 2, atk: 2, hp: 1, kw: ['longrange'], race: 'Undead',
    art: { s: 'crypt', L: [fig({ race: 'skeleton', pose: 'aim', w: 'bow', x: 150, y: 214, s: 0.9, eye: '#9affd8' })] } });
  N('ne_bonegolem', { name: 'Bone Golem', type: 'ally', cost: 5, atk: 4, hp: 6, kw: ['protector', 'thickhide'], race: 'Undead', rarity: 'u',
    art: { s: 'crypthall', L: [beast('golem', { x: 150, y: 214, s: 0.86, col: '#d8d0b8', kind: 'bone' })] } });
  N('ne_abomination', { name: 'Stitched Abomination', type: 'ally', cost: 5, atk: 4, hp: 5, race: 'Undead', rarity: 'u', tags: ['aoe'],
    text: 'When this ally is destroyed, deal 2 damage to each enemy.', onDeath: async (E, c) => { for (const t of E.aoe(E.enemies(), 2)) await E.dmg(t, 2, { p: c.p, kind: 'effect' }); },
    art: { s: 'crypthall', L: [fig({ race: 'giant', pose: 'stand', w: 'hammer', x: 150, y: 216, s: 0.8, skin: '#8a9a7a', eye: '#9affd8' }), glow(150, 160, 70, '#9aff5a', 0.25)] } });
  N('ne_banshee', { name: 'Wailing Banshee', type: 'ally', cost: 4, atk: 3, hp: 3, kw: ['elusive'], race: 'Undead', rarity: 'u', tags: ['aoeMinion'],
    text: 'Each turn: deal 1 damage to each enemy minion.', start: async (E, p) => { for (const t of E.aoe(E.minions(), 1)) await E.dmg(t, 1, { p, kind: 'effect' }); },
    art: { s: 'crypt', L: [['ghost', { fig: { race: 'elf', pose: 'cast', helm: 'flowhair', robe: 1 }, x: 150, y: 210, op: 0.55 }], fx('shout', { x: 150, y: 110, c: '#9affd8' })] } });
  N('ne_ghorvax', { name: 'Ghorvax, the Bone King', type: 'ally', cost: 7, atk: 6, hp: 6, kw: ['unique'], race: 'Undead', rarity: 'l', tags: ['summon'],
    text: 'Whenever another ally or an enemy minion is destroyed, summon a 2/2 Skeleton (up to 3 each round).',
    onDeathNear: async (E, p, a) => { if (a.boneRound !== E.g.round) { a.boneRound = E.g.round; a.bones = 0; } if (a.bones >= 3) return; a.bones++; await E.summonAlly(p, 'skeleton', 1); },
    flavor: 'Every crown he ever took is still on his head. Some of them are still screaming.',
    art: { s: 'crypthall', L: [glow(150, 100, 110, '#9affd8', 0.35), fig({ race: 'skeleton', pose: 'heroic', w: 'greatsword', helm: 'crown', cape: 1, capeCol: '#1a2a2a', x: 150, y: 216, s: 0.94, eye: '#9affd8', wGlow: '#9affd8' })] } });
  N('ne_raisedead', { name: 'Raise Dead', type: 'ability', speed: 'basic', cost: 2, target: 'none', tags: ['summon'],
    text: 'Summon two 2/2 Skeletons.', run: async (E, c) => E.summonAlly(c.p, 'skeleton', 2),
    art: { s: 'crypt', L: [fx('runes', { x: 150, y: 196, c: '#9affd8' }), fig({ race: 'skeleton', pose: 'stand', w: 'sword', x: 110, y: 214, s: 0.66, eye: '#9affd8' }), fig({ race: 'skeleton', pose: 'charge', w: 'axe', x: 196, y: 214, s: 0.66, eye: '#9affd8' })] } });
  N('ne_deathcoil', { name: 'Death Coil', type: 'ability', speed: 'basic', cost: 2, target: 'enemy', tags: ['dmg', 'heal'], dmg: 3,
    text: 'Deal 3 damage to an enemy. Heal 3 damage from your hero.', run: async (E, c) => { await E.dmg(c.target, 3, { p: c.p, kind: 'spell' }); await E.heal(E.heroT(c.p), 3, { p: c.p }); },
    art: { s: 'crypt', L: [fx('skull', { x: 180, y: 110, c: '#9affd8' }), F('necro', { race: 'human', pose: 'castF', helm: 'hood', robe: 1, glowR: '#9affd8', x: 90, y: 214, s: 0.82 })] } });
  N('ne_corpseburst', { name: 'Corpse Explosion', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['aoeMinion'], dmg: 4,
    text: 'Destroy your weakest ally. If you did, deal 4 damage to each enemy minion.',
    run: async (E, c) => { const a = weakestAlly(c.p); if (!a) { E.log('No body to burst.', ''); return; } await E.destroyAlly(E.T.ally(c.p, a)); for (const t of E.aoe(E.minions(), 4)) await E.dmg(t, 4, { p: c.p, kind: 'spell' }); },
    aiScore: (E, p) => p.allies.some(a => a.token) && E.minions().length >= 2 ? 5 + E.minions().length * 2 : -1,
    art: { s: 'crypthall', L: [fx('fireball', { x: 150, y: 150, c: '#9aff5a' }), fx('skull', { x: 150, y: 120 })] } });
  N('ne_bonespear', { name: 'Bone Spear', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'enemy', tags: ['dmg'], dmg: 5,
    text: 'Deal 5 damage to an enemy.', run: async (E, c) => E.dmg(c.target, 5, { p: c.p, kind: 'spell' }),
    art: { s: 'crypt', L: [fx('ice', { x: 170, y: 110, c: '#e8e0c8' }), F('necro', { race: 'elf', pose: 'castF', helm: 'hood', robe: 1, glowR: '#9affd8', x: 90, y: 214, s: 0.82 })] } });
  N('ne_armydead', { name: 'Army of the Dead', type: 'ability', speed: 'basic', cost: 6, rarity: 'r', target: 'none', tags: ['summon'],
    text: 'Summon five 2/2 Skeletons.', run: async (E, c) => E.summonAlly(c.p, 'skeleton', 5),
    art: { s: 'crypthall', L: [fig({ race: 'skeleton', pose: 'charge', w: 'sword', x: 60, y: 210, s: 0.5, eye: '#9affd8' }), fig({ race: 'skeleton', pose: 'charge', w: 'axe', x: 110, y: 214, s: 0.58, eye: '#9affd8' }), fig({ race: 'skeleton', pose: 'heroic', w: 'polearm', x: 160, y: 216, s: 0.66, eye: '#9affd8' }), fig({ race: 'skeleton', pose: 'charge', w: 'sword', x: 210, y: 214, s: 0.58, eye: '#9affd8' }), fig({ race: 'skeleton', pose: 'charge', w: 'mace', x: 254, y: 210, s: 0.5, eye: '#9affd8' })] } });
  N('ne_soulrend', { name: 'Soul Rend', type: 'ability', speed: 'basic', cost: 4, rarity: 'u', target: 'enemy', tags: ['dmg', 'draw'], dmg: 4,
    text: 'Deal 4 damage to an enemy. Put an ally from your discard pile into your hand.', run: async (E, c) => { await E.dmg(c.target, 4, { p: c.p, kind: 'spell' }); await E.recoverAlly(c.p); },
    art: { s: 'crypt', L: [['ghost', { fig: { race: 'human', pose: 'cast', robe: 1 }, x: 190, y: 200, op: 0.45 }], F('necro', { race: 'human', pose: 'castF', helm: 'hood', robe: 1, glowR: '#9affd8', x: 90, y: 214, s: 0.8 })] } });
  N('ne_unholy', { name: 'Unholy Frenzy', type: 'ability', speed: 'basic', cost: 1, target: 'none', tags: ['buff'],
    text: 'Your Undead allies get +2 ATK this turn.', run: async (E, c) => tempList(undead(E, c.p), 2),
    aiScore: (E, p) => { const n = undead(E, p).filter(a => !a.ex && !a.sick).length; return n ? 2 + n * 3 : -1; },
    art: { s: 'crypthall', L: [glow(150, 150, 90, '#ff4a6a', 0.4), fig({ race: 'skeleton', pose: 'dual', w: 'axe', off: 'axe', x: 150, y: 214, s: 0.9, eye: '#ff4a6a' })] } });
  N('ne_bonearmor', { name: 'Bone Armor', type: 'ability', speed: 'instant', react: 'hero', cost: 2, target: 'none', tags: ['shield'], shield: 6,
    text: 'Prevent the next 6 damage to your hero.', run: async (E, c) => E.shield(c.p, 6),
    art: { s: 'crypt', L: [F('necro', { race: 'human', pose: 'stand', helm: 'hood', robe: 1, pauld: 'bone', x: 150, y: 214, s: 0.86 }), fx('barrier', { x: 150, y: 140, c: '#e8e0c8' })] } });
  N('ne_plague', { name: 'Plague of Rot', type: 'ability', speed: 'basic', cost: 4, rarity: 'r', target: 'none', tags: ['aoe'], dmg: 2,
    text: 'Deal 2 damage to each enemy. Summon a 2/2 Skeleton for each enemy minion this destroys.',
    run: async (E, c) => { const ts = E.aoe(E.enemies(), 2); let k = 0; for (const t of ts) { await E.dmg(t, 2, { p: c.p, kind: 'spell' }); if (t.t === 'minion' && !E.isAlive(t)) k++; } if (k) await E.summonAlly(c.p, 'skeleton', Math.min(k, 4)); },
    art: { s: 'marsh', L: [glow(150, 140, 120, '#9aff5a', 0.35), fx('skull', { x: 150, y: 110, c: '#9aff5a' })] } });
  N('ne_scythe', { name: 'Gravewyrm Scythe', type: 'weapon', wtype: 'polearm', cost: 4, atk: 4, strike: 2, rarity: 'r', tags: ['summon'],
    text: 'When your hero attacks with this, summon a 2/2 Skeleton.', onAttack: async (E, c) => E.summonAlly(c.p, 'skeleton', 1),
    art: { s: 'crypt', L: [F('necro', { race: 'human', pose: 'heroic', w: 'scythe', helm: 'hood', robe: 1, x: 150, y: 214, s: 0.88, wGlow: '#9affd8' })] } });
  N('ne_bonestaff', { name: 'Staff of Bleached Bone', type: 'weapon', wtype: 'staff', cost: 2, atk: 2, strike: 1, flavor: 'Whose bone? Don\'t ask. It doesn\'t like the question.',
    art: { s: 'crypt', L: [F('necro', { race: 'elf', pose: 'staff', w: 'staff', helm: 'hood', robe: 1, x: 150, y: 214, s: 0.86 })] } });
  N('ne_bonecharm', { name: 'Bone Charm', type: 'item', cost: 1, use: { cost: 0, destroy: true, target: 'none' }, tags: ['draw'],
    text: 'Use: destroy this to put an ally from your discard pile into your hand.', urun: async (E, c) => E.recoverAlly(c.p),
    art: { s: 'crypt', L: [obj('amulet', { y: 110, gem: '#9affd8' })] } });
  N('ne_barrow', { name: 'Raise the Barrow', type: 'quest', cost: 0, qcost: 0, rarity: 'u', cond: (E, p) => p.grave.filter(x => C[x.id] && C[x.id].type === 'ally').length >= 4, condText: '4 or more allies are in your discard pile',
    text: 'Play as a resource. Reward: summon a 4/6 Bone Golem with Bulwark and draw a card.', reward: async (E, c) => { await E.summonAlly(c.p, 'bonegolemtk', 1); await E.draw(c.p, 1); },
    art: { s: 'crypt', L: [['tomb', {}], obj('scroll', { y: 150, s: 0.6 })] } });

  /* ======================= BARD ======================= */
  B('ba_minstrel', { name: 'Wandering Minstrel', type: 'ally', cost: 2, atk: 2, hp: 2, race: 'Human', tags: ['healAll'],
    text: 'Each turn: heal 1 damage from each friendly hero.', start: async (E, p) => { for (const q of party(E)) await E.heal(E.heroT(q), 1, { p }); },
    art: { s: 'tavern', L: [F('bard', { race: 'human', pose: 'staff', helm: 'hair', x: 150, y: 214, s: 0.88 }), fx('sparkle', { x: 200, y: 100 })] } });
  B('ba_drummer', { name: 'War Drummer', type: 'ally', cost: 3, atk: 2, hp: 3, race: 'Orc', fac: 'clans', rarity: 'u', tags: ['buff'],
    text: 'Each turn: friendly allies get +1 ATK this turn.', start: async (E, p) => partyAllyAtk(E, 1),
    art: { s: 'steppe', L: [F('bard', { race: 'orc', pose: 'dual', w: 'mace', off: 'mace', helm: 'mohawk', x: 150, y: 214, s: 0.86, cloth: '#7a2a1a' }), fx('shout', { x: 150, y: 110 })] } });
  B('ba_bladedancer', { name: 'Blade Dancer', type: 'ally', cost: 3, atk: 3, hp: 2, kw: ['ferocity'], race: 'Elf',
    art: { s: 'castle', L: [F('bard', { race: 'elf', pose: 'dual', w: 'sword', off: 'dagger', helm: 'flowhair', x: 150, y: 214, s: 0.88 }), fx('whirl', { x: 150, y: 150 })] } });
  B('ba_skald', { name: 'Dwarven Skald', type: 'ally', cost: 4, atk: 3, hp: 5, kw: ['protector'], race: 'Dwarf', fac: 'concord', rarity: 'u', tags: ['shield'],
    text: 'When this enters play, prevent the next 2 damage to each friendly hero.', onEnter: async (E, c) => { for (const q of party(E)) E.shield(q, 2); },
    art: { s: 'peaks', L: [F('bard', { race: 'dwarf', pose: 'heroic', w: 'axe', off: 'round', helm: 'horned', x: 150, y: 214, s: 0.96, cloth: '#2c50a6' }), obj('horn', { x: 230, y: 90, s: 0.4 })] } });
  B('ba_jester', { name: 'Court Jester', type: 'ally', cost: 2, atk: 1, hp: 3, race: 'Goblin', tags: ['stun'],
    text: 'When this enters play, stun a random enemy minion.', onEnter: async (E, c) => { const m = pick(E, E.minions()); if (m) E.stun(m); },
    art: { s: 'castle', L: [F('bard', { race: 'goblin', pose: 'castF', helm: 'wizard', x: 150, y: 214, s: 1.0, cloth: '#c8302a', hatCol: '#ffd060' }), fx('sparkle', { x: 200, y: 110 })] } });
  B('ba_choir', { name: 'Choir of the Silver Bell', type: 'ally', cost: 5, atk: 3, hp: 6, kw: ['tend'], race: 'Human', rarity: 'u', tags: ['healAll'],
    text: 'Each turn: heal 2 damage from each friendly hero.', start: async (E, p) => { for (const q of party(E)) await E.heal(E.heroT(q), 2, { p }); },
    art: { s: 'temple', L: [glow(150, 90, 100, '#fff6c0', 0.5), F('bard', { race: 'human', pose: 'pray', helm: 'hair', robe: 1, x: 110, y: 214, s: 0.7, cloth: '#ece4d0' }), F('bard', { race: 'elf', pose: 'pray', helm: 'flowhair', robe: 1, x: 190, y: 214, s: 0.7, cloth: '#ece4d0' })] } });
  B('ba_aurelio', { name: 'Aurelio, the Last Balladeer', type: 'ally', cost: 6, atk: 4, hp: 6, kw: ['unique'], race: 'Human', rarity: 'l', tags: ['buff', 'draw'],
    text: 'Each turn: friendly heroes and allies get +1 ATK this turn, and you draw a card.', start: async (E, p) => { partyHeroAtk(E, 1); partyAllyAtk(E, 1); await E.draw(p, 1); },
    flavor: 'He sang the last king to sleep, and the next one awake.',
    art: { s: 'castle', L: [glow(150, 100, 110, '#ffd060', 0.45), F('bard', { race: 'human', pose: 'heroic', w: 'sword', helm: 'hair', cape: 1, x: 150, y: 214, s: 0.92, hairCol: '#e8e0d0' }), fx('sparkle', { x: 150, y: 80 })] } });
  B('ba_ballad', { name: 'Ballad of Heroes', type: 'ability', speed: 'basic', cost: 2, target: 'none', tags: ['buff'],
    text: 'Each friendly hero gets +2 ATK this turn.', run: async (E, c) => partyHeroAtk(E, 2),
    aiScore: (E, p) => p.hero.ex ? 2 : 6,
    art: { s: 'castle', L: [fx('buff', { x: 150, y: 120 }), F('bard', { race: 'human', pose: 'cast', helm: 'hair', glowL: '#ffd060', glowR: '#ffd060', x: 150, y: 214, s: 0.86 })] } });
  B('ba_anthem', { name: 'Inspiring Anthem', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['buff', 'ready'],
    text: 'Ready all friendly allies. They get +1 ATK this turn.', run: async (E, c) => { for (const q of party(E)) { E.readyAllies(q); E.allyTempAtk(q, 1); } },
    aiScore: (E, p) => { const n = party(E).reduce((s, q) => s + q.allies.filter(a => E.allyAtk(q, a) > 0 && a.ex).length, 0); return n ? 3 + n * 3 : -1; },
    art: { s: 'castle', L: [obj('banner', { y: 100, col: '#8a2a5a' }), fx('shout', { x: 150, y: 120 })] } });
  B('ba_lullaby', { name: 'Lullaby', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['stunAll'],
    text: 'Stun each enemy minion.', run: async (E, c) => { for (const t of E.aoe(E.minions(), 0)) E.stun(t); },
    aiScore: (E, p) => E.minions().length >= 2 ? 5 + E.minions().length * 1.5 : -1,
    art: { s: 'grove', pal: { sky: '#1a1a3a' }, L: [F('bard', { race: 'elf', pose: 'staff', helm: 'flowhair', x: 150, y: 214, s: 0.86 }), ['swirl', { x: 150, y: 110, r: 50 }]] } });
  B('ba_dirge', { name: 'Dirge of Sorrow', type: 'ability', speed: 'basic', cost: 3, rarity: 'u', target: 'none', tags: ['aoe'], dmg: 2,
    text: 'Deal 2 damage to each enemy.', run: async (E, c) => { for (const t of E.aoe(E.enemies(), 2)) await E.dmg(t, 2, { p: c.p, kind: 'spell' }); },
    art: { s: 'crypt', L: [glow(150, 110, 90, '#9aa0ff', 0.4), F('bard', { race: 'human', pose: 'pray', helm: 'hood', x: 150, y: 214, s: 0.86, cloth: '#2a2a3a' }), fx('shout', { x: 150, y: 100, c: '#9aa0ff' })] } });
  B('ba_verse', { name: 'Healing Verse', type: 'ability', speed: 'instant', react: 'friend', cost: 2, target: 'friendly', tags: ['heal'], heal: 4,
    text: 'Heal 4 damage from a friendly hero or ally, then 2 from each other friendly hero.', run: async (E, c) => { await E.heal(c.target, 4, { p: c.p }); for (const q of party(E)) if (!(c.target.t === 'hero' && c.target.p === q)) await E.heal(E.heroT(q), 2, { p: c.p }); },
    art: { s: 'temple', L: [fx('heal', { x: 150, y: 120 }), fx('sparkle', { x: 150, y: 90 })] } });
  B('ba_encore', { name: 'Encore!', type: 'ability', speed: 'basic', cost: 2, rarity: 'u', target: 'none', tags: ['draw'],
    text: 'Put the last ability in your discard pile (other than an Encore) back into your hand.',
    run: async (E, c) => { const p = c.p; for (let i = p.grave.length - 1; i >= 0; i--) { const d = C[p.grave[i].id]; if (d && d.type === 'ability' && d.id !== 'ba_encore') { const x = p.grave.splice(i, 1)[0]; p.hand.push(x); E.log(`Encore! ${d.name} returns to ${E.pdef(p).name}'s hand.`, 'play'); return; } } E.log('There is nothing to play again.', ''); },
    aiScore: (E, p) => p.grave.some(x => C[x.id] && C[x.id].type === 'ability' && x.id !== 'ba_encore' && C[x.id].cost >= 3) ? 6 : -1,
    art: { s: 'castle', L: [glow(150, 90, 90, '#ffd060', 0.5), F('bard', { race: 'human', pose: 'heroic', w: 'sword', helm: 'hair', cape: 1, x: 150, y: 214, s: 0.88 }), ['petals', { n: 30, cols: ['#ff8ab8', '#ffd060', '#ffffff'] }]] } });
  B('ba_cutting', { name: 'Cutting Words', type: 'ability', speed: 'instant', react: 'friendHero', cost: 1, target: 'friendlyHero', tags: ['shield', 'draw'], shield: 3,
    text: 'Prevent the next 3 damage to a friendly hero. Draw a card.', run: async (E, c) => { E.shield(c.target.p, 3); await E.draw(c.p, 1); },
    art: { s: 'castle', L: [F('bard', { race: 'elf', pose: 'castF', helm: 'flowhair', x: 110, y: 214, s: 0.84 }), fx('shout', { x: 200, y: 120, c: '#ffd060' })] } });
  B('ba_warsong', { name: 'Song of War', type: 'ability', speed: 'basic', cost: 4, rarity: 'r', target: 'none', tags: ['buff'],
    text: 'Friendly heroes and allies get +2 ATK this turn.', run: async (E, c) => { partyHeroAtk(E, 2); partyAllyAtk(E, 2); },
    aiScore: (E, p) => 4 + party(E).reduce((s, q) => s + q.allies.filter(a => !a.ex && !a.sick && E.allyAtk(q, a) > 0).length, 0) * 3,
    art: { s: 'steppe', L: [fx('shout', { x: 150, y: 110, c: '#ff6a3a' }), F('bard', { race: 'minotaur', pose: 'heroic', w: 'hammer', x: 150, y: 214, s: 0.84, cloth: '#7a2a1a' })] } });
  B('ba_tale', { name: 'Tavern Tale', type: 'ability', speed: 'basic', cost: 2, target: 'none', tags: ['draw'],
    text: 'Draw 2 cards.', run: async (E, c) => E.draw(c.p, 2),
    art: { s: 'tavern', L: [F('bard', { race: 'dwarf', pose: 'stand', helm: 'hair', x: 150, y: 214, s: 0.96, cloth: '#5a3a1a' }), obj('tome', { x: 220, y: 120, s: 0.5 })] } });
  B('ba_rapier', { name: 'Duelist\'s Rapier', type: 'weapon', wtype: 'sword', cost: 2, atk: 3, strike: 1, flavor: 'For when the song has gone on long enough.',
    art: { s: 'castle', L: [obj('sword', { y: 100, s: 0.9 })] } });
  B('ba_lute', { name: 'Silverstring Lute', type: 'item', cost: 3, rarity: 'r', tags: ['healAll'],
    text: 'Whenever you play an ability, heal 1 damage from each friendly hero.', onAbility: async (E, p) => { for (const q of party(E)) await E.heal(E.heroT(q), 1, { p }); },
    art: { s: 'tavern', L: [glow(150, 110, 70, '#ffd060', 0.5), obj('horn', { y: 110, s: 0.9 }), fx('sparkle', { x: 150, y: 80 })] } });
  B('ba_cloak', { name: 'Performer\'s Cloak', type: 'armor', slot: 'chest', atype: 'leather', cost: 2, def: 2, use: 1, flavor: 'Lined with silk on the inside. Lined with knives on the inside of that.',
    art: { s: 'castle', L: [obj('robe', { y: 110, col: '#8a2a5a' })] } });
  B('ba_performance', { name: 'The Grand Performance', type: 'quest', cost: 0, qcost: 3, rarity: 'u',
    text: 'Play as a resource. Complete (pay 3): each friendly hero draws a card.', reward: async (E, c) => { for (const q of party(E)) await E.draw(q, 1); },
    art: { s: 'castle', L: [obj('banner', { y: 100, col: '#8a2a5a' }), obj('scroll', { y: 160, s: 0.6 })] } });

  /* ---------------- the set's land and its guide (neutral) ---------------- */
  add(null, 'land_crossroads', { name: 'Crossroads of the Six Paths', type: 'land', cost: 0, land: 'heal1', text: 'Land. Play as a resource. When it arrives: draw a card if it is your first land, otherwise your hero heals 1.',
    onLand: async (E, p) => { if (!p.crossDone) { p.crossDone = true; await E.draw(p, 1); } else await E.heal(E.heroT(p), 1, { p }); }, flavor: 'Six roads, one signpost, and every arrow points somewhere you have never been.',
    art: { s: 'steppe', L: [['meadow', {}], obj('banner', { y: 120, s: 0.6 })] } });
  add(null, 'pathguide', { name: 'Pathfinder of the Crossroads', type: 'ally', cost: 3, atk: 2, hp: 4, race: 'Human', rarity: 'u', tags: ['draw'],
    text: 'When this enters play, put a card of your hero\'s class from your deck into your hand.',
    onEnter: async (E, c) => { const cls = (H[c.p.heroId] || {}).cls; await E.tutor(c.p, d => d.cls && d.cls.includes(cls)); },
    art: { s: 'steppe', L: [fig({ race: 'human', pose: 'stand', w: 'staff', helm: 'hood', cape: 1, x: 150, y: 214, s: 0.88, cloth: '#5a4a3a' }), obj('scroll', { x: 230, y: 110, s: 0.4 })] } });

  /* ======================= HEROES ======================= */
  const hero = (id, o) => { o.id = id; H[id] = o; };
  const lvlUnlock = (cls, n) => ({ how: `classlvl:${cls}:${n || 5}`, text: `Reach hero level ${n || 5} with a ${RB.CLASSES[cls].name} hero` });
  const gold = n => ({ how: 'gold:' + n, text: `Buy for ${n.toLocaleString('en-US')} gold in the Market` });
  // Druid
  hero('fenna', { name: 'Fenna Oakenheart', fac: 'concord', race: 'Elf', cls: 'druid', spec: 'Grovekeeper', profs: ['herbalism', 'skinning'], hp: 28, unlock: gold(750),
    flavor: '"Every seed is a promise. I keep a lot of promises."',
    power: { name: 'Wild Growth', text: 'Plant three Wild Seeds. Heal 4 damage from each friendly hero.', target: 'none', tags: ['healAll'], run: async (E, c) => { E.plant(c.p, 'wildseed', 3); for (const q of party(E)) await E.heal(E.heroT(q), 4, { p: c.p }); } },
    art: { s: 'grove', L: [glow(150, 110, 110, '#bfff8a', 0.45), ['petals', { n: 30 }], F('druid', { race: 'elf', pose: 'cast', w: 'staff', helm: 'flowhair', robe: 1, glowL: '#bfff8a', glowR: '#bfff8a', x: 150, y: 214, s: 0.86, hairCol: '#c87a2a' })] } });
  hero('murgo', { name: 'Murgo Thornhide', fac: 'clans', race: 'Orc', cls: 'druid', spec: 'Bearclaw', profs: ['skinning', 'herbalism'], hp: 32, unlock: gold(1250),
    flavor: '"Bear or orc? Depends how rude you are."',
    power: { name: 'Primal Roar', text: 'Your hero gets +4 ATK this turn, prevents the next 6 damage, and taunts the enemy.', target: 'none', tags: ['buff', 'shield', 'taunt'], run: async (E, c) => { E.tempAtk(c.p, 4); E.shield(c.p, 6); E.taunt(c.p); } },
    art: { s: 'forest', L: [beast('bear', { x: 220, y: 212, s: 0.62, col: '#5a3a24', spectral: 1 }), F('druid', { race: 'orc', pose: 'heroic', w: 'mace', helm: 'mohawk', pauld: 'fur', x: 130, y: 214, s: 0.9 })] } });
  hero('briar', { name: 'Old Mother Briar', fac: 'clans', race: 'Minotaur', cls: 'druid', spec: 'Elder of the Grove', profs: ['herbalism', 'alchemy'], hp: 30, unlock: lvlUnlock('druid'),
    flavor: '"Sit. Rest. The forest has been waiting a thousand years; it can wait for you to catch your breath."',
    power: { name: 'Awaken the Wood', text: 'Summon a 3/5 Oakling with Bulwark and Tend. Plant a Vine Seed.', target: 'none', tags: ['summon'], run: async (E, c) => { await E.summonAlly(c.p, 'oakling', 1); E.plant(c.p, 'vineseed', 1); } },
    art: { s: 'grove', L: [beast('treant', { x: 230, y: 214, s: 0.6 }), F('druid', { race: 'minotaur', pose: 'staff', w: 'staff', robe: 1, glowL: '#bfff8a', x: 130, y: 214, s: 0.86, cloth: '#4a5a2a' })] } });
  // Warlock
  hero('morvane', { name: 'Morvane Ashgrave', fac: 'concord', race: 'Human', cls: 'warlock', spec: 'Soulbinder', profs: ['enchanting', 'tailoring'], hp: 32, trait: 'Fel Vigor: at the start of your turn, heal 2 damage from your hero.', heroStart: async (E, p) => E.heal(E.heroT(p), 2, { p }),  unlock: gold(750),
    flavor: '"Everything has a price. I just read the contract more carefully than most."',
    power: { name: 'Dark Bargain', pact: 4, text: 'Pact 4. Draw 3 cards and gain 2 resources this turn.', target: 'none', tags: ['draw', 'ramp'], run: async (E, c) => { await pact(E, c.p, 4); await E.draw(c.p, 3); E.gainRes(c.p, 2); } },
    art: { s: 'void', L: [glow(150, 120, 100, '#9aff5a', 0.4), F('warlock', { race: 'human', pose: 'castF', off: 'tome', helm: 'hood', robe: 1, glowR: '#9aff5a', x: 150, y: 214, s: 0.88 })] } });
  hero('grizzik', { name: 'Grizzik Felspark', fac: 'clans', race: 'Goblin', cls: 'warlock', spec: 'Imp Wrangler', profs: ['engineering', 'alchemy'], hp: 31, trait: 'Fel Vigor: at the start of your turn, heal 2 damage from your hero.', heroStart: async (E, p) => E.heal(E.heroT(p), 2, { p }),  unlock: gold(1250),
    flavor: '"They bite, they burn, they set the tent on fire. Best employees I ever had."',
    power: { name: 'Summon the Swarm', text: 'Summon three 2/1 Imps with Swift.', target: 'none', tags: ['summon'], run: async (E, c) => E.summonAlly(c.p, 'imp', 3) },
    art: { s: 'volcano', L: [F('warlock', { race: 'goblin', pose: 'castF', off: 'wand', helm: 'hood', robe: 1, glowR: '#9aff5a', x: 130, y: 214, s: 1.05 }), fig({ race: 'goblin', pose: 'crouch', x: 220, y: 214, s: 0.5, skin: '#c83a2a', eye: '#ffe27a' }), fig({ race: 'goblin', pose: 'charge', x: 250, y: 200, s: 0.4, skin: '#c83a2a', eye: '#ffe27a' })] } });
  hero('xalthera', { name: 'Xal\'thera the Hollow', fac: 'concord', race: 'Elf', cls: 'warlock', spec: 'Doomcaller', profs: ['enchanting', 'herbalism'], hp: 32, trait: 'Fel Vigor: at the start of your turn, heal 2 damage from your hero.', heroStart: async (E, p) => E.heal(E.heroT(p), 2, { p }),  unlock: lvlUnlock('warlock'),
    flavor: '"I gave the void my heart. It gave me everything else."',
    power: { name: 'Rain of Ruin', pact: 3, text: 'Pact 3. Deal 4 damage to each enemy.', target: 'none', tags: ['aoe'], dmg: 4, run: async (E, c) => { await pact(E, c.p, 3); for (const t of E.aoe(E.enemies(), 4)) await E.dmg(t, 4, { p: c.p, kind: 'power' }); } },
    art: { s: 'void', L: [fx('meteors', { n: 5 }), F('warlock', { race: 'elf', pose: 'cast', helm: 'flowhair', robe: 1, glowL: '#9aff5a', glowR: '#9aff5a', x: 150, y: 214, s: 0.86, hairCol: '#e8e8f0' })] } });
  // Shaman
  hero('torvak', { name: 'Torvak Stormcaller', fac: 'clans', race: 'Orc', cls: 'shaman', spec: 'Thunderborn', profs: ['mining', 'herbalism'], hp: 33, unlock: gold(750),
    flavor: '"The sky speaks. I just translate it into something you can feel."',
    power: { name: 'Chain of Storms', text: 'Deal 5 damage to an enemy, then 3 and 1 damage to two other random enemies.', target: 'enemy', tags: ['dmg'], dmg: 5,
      run: async (E, c) => { await E.dmg(c.target, 5, { p: c.p, kind: 'power' }); const rest = E.enemies().filter(t => !E.same(t, c.target)); for (const n of [3, 1]) { if (!rest.length) break; const t = rest.splice(Math.floor(E.rnd() * rest.length), 1)[0]; await E.dmg(t, n, { p: c.p, kind: 'power' }); } } },
    art: { s: 'storm', L: [fx('bolt', { x: 230, y: 70 }), F('shaman', { race: 'orc', pose: 'cast', w: 'axe', helm: 'mohawk', pauld: 'fur', glowL: '#7ad0ff', glowR: '#7ad0ff', x: 140, y: 214, s: 0.9 })] } });
  hero('bryn', { name: 'Bryn Emberbrow', fac: 'concord', race: 'Dwarf', cls: 'shaman', spec: 'Earthwarden', profs: ['mining', 'blacksmithing'], hp: 35, unlock: gold(1250),
    flavor: '"Stone, fire, water, wind. Pick one. Or don\'t, and I\'ll pick for you."',
    power: { name: 'Totem Circle', text: 'Summon a Searing, a Healing Stream and a Stoneclaw Totem.', target: 'none', tags: ['summon'], run: async (E, c) => { for (const id of ['searingtotem', 'healingtotem', 'stonetotem']) await E.summonAlly(c.p, id, 1); } },
    art: { s: 'peaks', L: [['obj', { t: 'banner', x: 60, y: 130, s: 0.5, col: '#ff6a3a' }], ['obj', { t: 'banner', x: 240, y: 130, s: 0.5, col: '#5ad8ff' }], F('shaman', { race: 'dwarf', pose: 'stand', w: 'hammer', off: 'round', helm: 'horned', x: 150, y: 214, s: 1.0, hairCol: '#c84a1a', beardCol: '#c84a1a' })] } });
  hero('kaelo', { name: 'Kaelo Windwalker', fac: 'clans', race: 'Minotaur', cls: 'shaman', spec: 'Spiritwalker', profs: ['herbalism', 'skinning'], hp: 34, unlock: lvlUnlock('shaman'),
    flavor: '"My grandmothers ride with me. All forty of them."',
    power: { name: 'Call of the Ancestors', text: 'Summon two 3/3 Ancestral Wolves with Swift and Tend.', target: 'none', tags: ['summon'], run: async (E, c) => E.summonAlly(c.p, 'ancestorwolf', 2) },
    art: { s: 'steppe', L: [beast('wolf', { x: 60, y: 214, s: 0.5, spectral: 1, flip: 1 }), beast('wolf', { x: 240, y: 214, s: 0.5, spectral: 1 }), F('shaman', { race: 'minotaur', pose: 'staff', w: 'totem', robe: 1, glowL: '#7ad0ff', x: 150, y: 214, s: 0.86 })] } });
  // Hunter
  hero('kessa', { name: 'Kessa Wildmane', fac: 'concord', race: 'Human', cls: 'hunter', spec: 'Beastcaller', profs: ['skinning', 'engineering'], hp: 32, unlock: gold(750),
    flavor: '"Ash goes where I go. Mostly ahead of me, with teeth."',
    power: { name: 'Call Companion', text: 'Summon a 4/3 Hunting Cat with Swift. Your Beasts get +1 ATK this turn.', target: 'none', tags: ['summon', 'buff'], run: async (E, c) => { await E.summonAlly(c.p, 'huntcat', 1); tempList(beasts(E, c.p), 1); } },
    art: { s: 'forest', L: [beast('lynx', { x: 220, y: 214, s: 0.66 }), F('hunter', { race: 'human', pose: 'aim', w: 'bow', helm: 'hair', x: 120, y: 214, s: 0.88, hairCol: '#c84a1a' })] } });
  hero('drogg', { name: 'Drogg Tuskrider', fac: 'clans', race: 'Orc', cls: 'hunter', spec: 'Bear Rider', profs: ['skinning', 'mining'], hp: 35, unlock: gold(1250),
    flavor: '"The bear picks the fight. I just pick which end of it to stand on."',
    power: { name: 'Stampede', text: 'Summon a 3/3 Brown Bear. Each of your Beasts deals 2 damage to a random enemy.', target: 'none', tags: ['summon', 'dmgRandom'], run: async (E, c) => { await E.summonAlly(c.p, 'boar', 1); for (const a of beasts(E, c.p)) { const t = E.randomEnemy(); if (t) await E.dmg(t, 2, { p: c.p, kind: 'power' }); } } },
    art: { s: 'steppe', L: [beast('bear', { x: 150, y: 214, s: 0.7, col: '#4a3424' }), F('hunter', { race: 'orc', pose: 'heroic', w: 'polearm', helm: 'mohawk', pauld: 'fur', x: 150, y: 150, s: 0.6 })] } });
  hero('sylvi', { name: 'Sylvi Thornshot', fac: 'concord', race: 'Elf', cls: 'hunter', spec: 'Trapmaster', profs: ['engineering', 'skinning'], hp: 30, unlock: lvlUnlock('hunter'),
    flavor: '"Don\'t step there. Or there. Actually, just stand still."',
    power: { name: 'Set the Snares', text: 'Deal 2 damage to each enemy minion and stun them.', target: 'none', tags: ['aoeMinion', 'stunAll'], dmg: 2, run: async (E, c) => { for (const t of E.aoe(E.minions(), 2)) { await E.dmg(t, 2, { p: c.p, kind: 'power' }); if (E.isAlive(t)) E.stun(t); } } },
    art: { s: 'forest', L: [obj('daggers', { x: 230, y: 190, s: 0.4 }), F('hunter', { race: 'elf', pose: 'crouch', w: 'bow', helm: 'hood', x: 140, y: 214, s: 0.96 })] } });
  // Necromancer
  hero('hagra', { name: 'Hagra Bonewhisper', fac: 'clans', race: 'Orc', cls: 'necromancer', spec: 'Bonecaller', profs: ['herbalism', 'alchemy'], hp: 33, unlock: gold(750),
    flavor: '"The ancestors ride with the shamans. Their bones walk with me."',
    power: { name: 'Raise the Fallen', text: 'Summon two 2/2 Skeletons, plus one more for every 3 allies in your discard pile (up to 5 in all).', target: 'none', tags: ['summon'],
      run: async (E, c) => { const k = c.p.grave.filter(x => C[x.id] && C[x.id].type === 'ally').length; await E.summonAlly(c.p, 'skeleton', Math.min(5, 2 + Math.floor(k / 3))); } },
    art: { s: 'crypt', L: [fig({ race: 'skeleton', pose: 'stand', w: 'sword', x: 230, y: 214, s: 0.6, eye: '#9affd8' }), F('necro', { race: 'orc', pose: 'cast', w: 'staff', helm: 'mohawk', robe: 1, glowL: '#9affd8', glowR: '#9affd8', x: 130, y: 214, s: 0.88 })] } });
  hero('gub', { name: 'Rattlebones Gub', fac: 'clans', race: 'Goblin', cls: 'necromancer', spec: 'Plaguewright', profs: ['alchemy', 'engineering'], hp: 31, unlock: gold(1250),
    flavor: '"It\'s not a plague. It\'s a very enthusiastic cold."',
    power: { name: 'Plague Cloud', text: 'Deal 2 damage to each enemy. Summon a 2/2 Skeleton for each enemy minion this destroys.', target: 'none', tags: ['aoe'], dmg: 2,
      run: async (E, c) => { const ts = E.aoe(E.enemies(), 2); let k = 0; for (const t of ts) { await E.dmg(t, 2, { p: c.p, kind: 'power' }); if (t.t === 'minion' && !E.isAlive(t)) k++; } if (k) await E.summonAlly(c.p, 'skeleton', Math.min(k, 4)); } },
    art: { s: 'marsh', L: [glow(150, 140, 110, '#9aff5a', 0.4), F('necro', { race: 'goblin', pose: 'castF', off: 'wand', helm: 'hood', robe: 1, glowR: '#9aff5a', x: 150, y: 214, s: 1.05 })] } });
  hero('morwen', { name: 'Lady Morwen Duskveil', fac: 'concord', race: 'Elf', cls: 'necromancer', spec: 'Lichborn', profs: ['enchanting', 'tailoring'], hp: 35, unlock: lvlUnlock('necromancer'),
    flavor: '"Death is a door. I simply never learned to close it."',
    power: { name: 'Soul Harvest', text: 'Summon a 2/2 Skeleton. Then play the highest-cost ally from your discard pile for free; it then leaves the game.', target: 'none', tags: ['summon'], run: async (E, c) => { await E.summonAlly(c.p, 'skeleton', 1); await E.replayFromGrave(c.p, d => d.type === 'ally'); } },
    art: { s: 'crypthall', L: [glow(150, 100, 110, '#9affd8', 0.4), F('necro', { race: 'elf', pose: 'cast', helm: 'crown', robe: 1, glowL: '#9affd8', glowR: '#9affd8', x: 150, y: 214, s: 0.88, hairCol: '#f0f0ff', skin: '#c8d8e0' })] } });
  // Bard
  hero('pell', { name: 'Pell Merriweather', fac: 'concord', race: 'Human', cls: 'bard', spec: 'Troubadour', profs: ['tailoring', 'enchanting'], hp: 30, unlock: gold(750),
    flavor: '"Every party needs someone who remembers the words. And the way home."',
    power: { name: 'Rousing Ballad', text: 'Each friendly hero draws a card. Friendly allies get +1 ATK this turn.', target: 'none', tags: ['draw', 'buff'], run: async (E, c) => { for (const q of party(E)) await E.draw(q, 1); partyAllyAtk(E, 1); } },
    art: { s: 'tavern', L: [fx('sparkle', { x: 220, y: 90 }), F('bard', { race: 'human', pose: 'stand', w: 'sword', helm: 'hair', cape: 1, x: 150, y: 214, s: 0.9, hairCol: '#e0a040' })] } });
  hero('brokka', { name: 'Brokka Drumhide', fac: 'clans', race: 'Minotaur', cls: 'bard', spec: 'War-Drummer', profs: ['skinning', 'blacksmithing'], hp: 34, unlock: gold(1250),
    flavor: '"You hear that? That\'s your heart, keeping time with mine."',
    power: { name: 'Drums of War', text: 'Friendly heroes and allies get +2 ATK this turn. Ready your allies.', target: 'none', tags: ['buff', 'ready'], run: async (E, c) => { partyHeroAtk(E, 2); partyAllyAtk(E, 2); E.readyAllies(c.p); } },
    art: { s: 'steppe', L: [fx('shout', { x: 150, y: 100, c: '#ff8a3a' }), F('bard', { race: 'minotaur', pose: 'dual', w: 'mace', off: 'mace', x: 150, y: 214, s: 0.86, cloth: '#7a2a1a' })] } });
  hero('lirael', { name: 'Lirael Silvertongue', fac: 'concord', race: 'Elf', cls: 'bard', spec: 'Loresinger', profs: ['enchanting', 'herbalism'], hp: 29, unlock: lvlUnlock('bard'),
    flavor: '"I know a song about you. It hasn\'t ended yet."',
    power: { name: 'Endless Encore', text: 'Put the last two abilities from your discard pile back into your hand.', target: 'none', tags: ['draw'],
      run: async (E, c) => { const p = c.p; let k = 0; for (let i = p.grave.length - 1; i >= 0 && k < 2; i--) { const d = C[p.grave[i].id]; if (d && d.type === 'ability' && p.hand.length < 10) { p.hand.push(p.grave.splice(i, 1)[0]); k++; E.log(`${d.name} returns to ${E.pdef(p).name}'s hand.`, 'play'); } } if (!k) E.log('There is nothing to play again.', ''); } },
    art: { s: 'grove', pal: { sky: '#1a1a3a' }, L: [glow(150, 80, 80, '#e8e0ff', 0.5), F('bard', { race: 'elf', pose: 'staff', helm: 'flowhair', robe: 1, glowL: '#e8e0ff', x: 150, y: 214, s: 0.88, hairCol: '#f0f0ff' }), ['petals', { n: 20, cols: ['#e8e0ff', '#ffffff'] }]] } });

  RB.PATH_HEROES = ['fenna', 'murgo', 'briar', 'morvane', 'grizzik', 'xalthera', 'torvak', 'bryn', 'kaelo', 'kessa', 'drogg', 'sylvi', 'hagra', 'gub', 'morwen', 'pell', 'brokka', 'lirael'];
  RB.UNLOCK_HEROES.push(...RB.PATH_HEROES);

  // "Reach hero level N with a <class> hero" unlocks (hero levels live in save.heroXp; see levels.js)
  const prevUnlocked = RB.heroUnlocked;
  RB.heroUnlocked = (id, save) => {
    const h = H[id];
    if (save && h && h.unlock && h.unlock.how.startsWith('classlvl:') && !(save.heroes || []).includes(id)) {
      const [, cls, n] = h.unlock.how.split(':');
      return Object.keys(H).some(k => H[k].cls === cls && RB.heroLevel && RB.heroLevel(save, k) >= +n);
    }
    return prevUnlocked(id, save);
  };


  /* ---------------- Ascended Masters for the eighteen new heroes ---------------- */
  const asc = (heroId, o) => { const h = H[heroId], id = 'asc_' + heroId; o.id = id; o.type = 'master'; o.cost = o.cost || 7; o.hero = heroId; o.fac = h.fac; o.rarity = 'r'; o.set = 'frontier'; o.pack = 'paths';
    const short = h.name.replace(/^(Old Mother|Lady|Rattlebones) /, '').split(/[ ,]/)[0].replace(/'s$/, ''); o.text = `${short} only. Becomes your hero; damage and gear stay. ` + o.text;
    o.art = { s: h.art.s, L: [glow(150, 110, 130, o.col || '#fff0b0', 0.55), ...h.art.L.filter(L => L[0] === 'fig').map(L => fig(Object.assign({}, L[1], { glowL: o.col, glowR: o.col, wGlow: o.col })))] }; C[id] = o; return id; };
  const minAll = async (E, p, n) => { for (const t of E.aoe(E.minions(), n)) await E.dmg(t, n, { p, kind: 'effect' }); };
  asc('fenna', { name: 'Fenna, Bloom of the First Spring', hp: 37, col: '#bfff8a', text: 'Each turn: plant a Wild Seed and heal 2 damage from each friendly hero.', mstart: async (E, p) => { E.plant(p, 'wildseed', 1); for (const q of party(E)) await E.heal(E.heroT(q), 2, { p }); } });
  asc('murgo', { name: 'Murgo, the Great Bear', hp: 43, heroAtk: 3, col: '#c87a3a', text: 'Your hero has +3 ATK. Each turn: prevent the next 3 damage to your hero.', mstart: async (E, p) => E.shield(p, 3) });
  asc('briar', { name: 'Briar, the Wood Awakened', hp: 40, col: '#9ae05a', text: 'Each turn: summon a 2/4 Grove Warden with Bulwark and Tend.', mstart: async (E, p) => E.summonAlly(p, 'grovewarden', 1) });
  asc('morvane', { name: 'Morvane, Keeper of the Ledger', hp: 35, col: '#9aff5a', text: 'Each turn: draw a card and heal 2 damage from your hero.', mstart: async (E, p) => { await E.draw(p, 1); await E.heal(E.heroT(p), 2, { p }); } });
  asc('grizzik', { name: 'Grizzik, Imp King', hp: 34, allyFerocity: true, col: '#ff8a3a', text: 'Your allies have Swift. Each turn: summon a 2/1 Imp.', mstart: async (E, p) => E.summonAlly(p, 'imp', 1) });
  asc('xalthera', { name: 'Xal\'thera, the Void Unbound', hp: 36, spell: 2, col: '#b8ff5a', text: 'Spells and powers deal +2 damage. Each turn: deal 2 damage to each enemy minion.', mstart: async (E, p) => minAll(E, p, 2) });
  asc('torvak', { name: 'Torvak, Eye of the Storm', hp: 39, spell: 1, col: '#7ad0ff', text: 'Spells and powers deal +1 damage. Each turn: deal 3 damage to a random enemy.', mstart: async (E, p) => { const t = E.randomEnemy(); if (t) await E.dmg(t, 3, { p, kind: 'effect' }); } });
  asc('bryn', { name: 'Bryn, Mountain\'s Voice', hp: 42, col: '#ffb040', text: 'Each turn: summon a random basic Totem.', mstart: async (E, p) => E.summonAlly(p, basicTotems[Math.floor(E.rnd() * basicTotems.length)], 1) });
  asc('kaelo', { name: 'Kaelo, Rider of the Ancestors', hp: 40, allyFerocity: true, col: '#bfe8ff', text: 'Your allies have Swift. Each turn: heal 2 damage from each friendly ally.', mstart: async (E, p) => { for (const t of E.allAllies()) await E.heal(t, 2, { p }); } });
  asc('kessa', { name: 'Kessa, Queen of the Wild', hp: 38, col: '#ffc06a', text: 'Each turn: your Beasts get +1 ATK and +1 health.', mstart: async (E, p) => buffList(E, p, beasts(E, p), 1, 1) });
  asc('drogg', { name: 'Drogg, the Unstoppable Charge', hp: 42, heroAtk: 2, allyFerocity: true, col: '#d8b080', text: 'Your hero has +2 ATK. Your allies have Swift.' });
  asc('sylvi', { name: 'Sylvi, Warden of the Snares', hp: 36, heroAtk: 2, col: '#e8f0b0', text: 'Your hero has +2 ATK. Each turn: stun a random enemy minion.', mstart: async (E, p) => { const m = pick(E, E.minions()); if (m) E.stun(m); } });
  asc('hagra', { name: 'Hagra, Mother of Bones', hp: 38, col: '#9affd8', text: 'Each turn: summon a 2/2 Skeleton. Your Undead allies have +1 ATK.', mstart: async (E, p) => { await E.summonAlly(p, 'skeleton', 1); tempList(undead(E, p), 1); } });
  asc('gub', { name: 'Gub, the Walking Plague', hp: 34, spell: 1, col: '#9aff5a', text: 'Spells and powers deal +1 damage. Each turn: deal 1 damage to each enemy.', mstart: async (E, p) => { for (const t of E.aoe(E.enemies(), 1)) await E.dmg(t, 1, { p, kind: 'effect' }); } });
  asc('morwen', { name: 'Morwen, Queen of the Dusk', hp: 37, col: '#c8e8ff', text: 'Each turn: put an ally from your discard pile into your hand.', mstart: async (E, p) => E.recoverAlly(p) });
  asc('pell', { name: 'Pell, the Song Everlasting', hp: 36, col: '#ffd060', text: 'Each turn: friendly heroes and allies get +1 ATK this turn.', mstart: async (E, p) => { partyHeroAtk(E, 1); partyAllyAtk(E, 1); } });
  asc('brokka', { name: 'Brokka, Thunder of the Plains', hp: 41, heroAtk: 2, col: '#ff8a3a', text: 'Your hero has +2 ATK. Each turn: friendly allies get +1 ATK this turn.', mstart: async (E, p) => partyAllyAtk(E, 1) });
  asc('lirael', { name: 'Lirael, Voice of Legend', hp: 35, col: '#e8e0ff', text: 'Each turn: draw a card and ward each friendly hero for 1.', mstart: async (E, p) => { await E.draw(p, 1); for (const q of party(E)) E.shield(q, 1); } });

  // starter decks: the core set plus two of each of the hero's own class cards (and the hero's Ascended card)
  for (const id of RB.PATH_HEROES) {
    const own = {}; for (const d of Object.values(C)) if (d.set === 'core' || (d.pack === 'paths' && d.cls && d.cls.includes(H[id].cls) && !RB.isResCard(d))) own[d.id] = 2;
    own['asc_' + id] = 1;
    const deck = RB.autoDeck(id, null, own, 1), out = {};
    deck.forEach(x => out[x] = (out[x] || 0) + 1);
    RB.STARTER[id] = out;
  }

  /* ---------------- the booster pack ---------------- */
  RB.PACK_SETS.paths = { name: 'The Six Paths', short: 'Six Paths', theme: 'Six new classes', blurb: 'Druids, warlocks, shamans, hunters, necromancers and bards. Every card for the six new classes, plus their Ascended Masters.', col: '#c8a0ff' };
  RB.BOOSTER_SETS.push('paths');
  RB.FRONTIER = Object.values(C).filter(d => d.set === 'frontier').map(d => d.id); // every booster set's cards (Armory onward were missing)
})(globalThis.RB);
