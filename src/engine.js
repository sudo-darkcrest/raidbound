/* RAIDBOUND — rules engine. Runs in the browser or headless (Node) with pluggable hooks. */
(function (RB) {
  const C = RB.CARDS, TK = RB.TOKENS, BC = RB.BOSSCARDS, HEROES = RB.HEROES;
  const def = id => C[id] || TK[id];
  RB.def = def;
  const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const noop = async () => { };

  RB.ENRAGE_ROUND = 25; // fix-sim: see bossTurn
  RB.AOE_CAP = 5; // #109: players' hit-all effects reach at most this many enemies
  RB.BOSS_MINION_CAP = 7; // #109: the most minions a boss can have on the table at once
  RB.DUNGEON_PARTY_STRIKE = 1; // fix-sim: each extra hero adds 1 more to dungeon strikes (on top of the usual +1)
  RB.HEROIC_EXTRA_CARDS = 1; // fix-sim: Heroic raids reveal one more boss card each turn (smarter decks made Heroic too easy)
  // #117: raid difficulty table (hp multiplier, extra strike, extra boss cards per turn, gauge head start, Enrage round)
  RB.RAID_DIFFS = {
    normal: { name: 'Normal', hp: 1, strike: 0, cards: 0, counter: 0 },
    // partyStrikes: extra boss strikes each boss turn by heroes still standing (0.5 = one every other boss turn)
    heroic: { name: 'Heroic', hp: 1.3, strike: 1, cards: RB.HEROIC_EXTRA_CARDS, counter: 1, partyStrikes: [0, 0.5, 0.5, 1] },
    mythic: { name: 'Mythic', hp: 1.5, strike: 1, cards: RB.HEROIC_EXTRA_CARDS, counter: 1, enrage: 20, partyHp: 1.2, partyStrikes: [0, 0.5, 1, 1] },
  };
  // Player vs player (1v1, 2v2) and the boss race (two teams of two against a raid boss and each other)
  RB.PVP_FATIGUE = 12;
  RB.PVP_FATIGUE_STEP = 2; // fatigue: 2, then 4, then 6… // duels: from this round each hero takes growing damage at the start of their turn, so no duel stalls forever
  RB.TEAM_NAMES = ['Gold', 'Silver'];
  RB.RACE_HP_SEATS = 1; // the race's boss has the health it would have against this many heroes
  RB.RACE_ENRAGE = 18; // the race's boss enrages earlier, so a race can't drag on
  RB.RACE_ATK_SEATS = 2; // ...and strikes and plays cards as if facing this many
  RB.ARENA = { id: 'arena', name: 'the Arena', boss: 'The Arena', short: 'Arena', hp: 1, hpPer: 0, deck: [], strike: 0, retaliation: 0, phases: [], arena: true,
    rules: [{ name: 'Player vs player', text: 'Two teams fight until every hero on one side has fallen. Attacks go at enemy heroes and allies; Bulwark allies can cover their teammates and React cards still answer attacks. Cards that hit minions hit enemy allies instead, and cards that hit the boss hit an enemy hero.' },
      { name: 'Arena fatigue', text: 'From round 12 each hero loses 2 health at the start of their turn, then 4, then 6, and so on. Wards and armor can\'t stop it, so every duel ends.' },
      { name: 'Dampening', text: 'All healing in the Arena is halved (rounded up).' },
      { name: 'Going second', text: 'A coin flip decides which team goes first. Heroes on the team that goes second draw an extra card and get +1 resource on their first turn.' },
      { name: 'Raid-only cards', text: 'Mythic raid cards do nothing in the Arena. They can still be played as resources.' }] };
  RB.BASIC_ATK = { warrior: 2, rogue: 2, ranger: 2, paladin: 2, mage: 1, priest: 1 }; // a hero's basic attack, by class
  RB.newGame = function (cfg, hooks) {
    hooks = hooks || {};
    const rnd = cfg.seed != null ? RB.ART.rng(cfg.seed) : Math.random;
    const PV = cfg.pvp === 'duel' || cfg.pvp === 'race' ? cfg.pvp : null, DUEL = PV === 'duel', RACE = PV === 'race', TEAMS = !!PV;
    const baseRaid = DUEL ? RB.ARENA : RB.RAIDS[cfg.raid] || (RB.DUNGEONS || {})[cfg.raid] || (cfg.raid === 'tutorial' ? RB.TUTORIAL : null);
    // #92: a dungeon with stages is a gauntlet (two under-bosses, then the main boss, in one fight). The game keeps its own
    // copy of the dungeon so the current boss's name, art, strike and retaliation can change mid-fight.
    const raid = baseRaid && baseRaid.stages ? Object.assign({}, baseRaid, {
      phases: [],
      stages: baseRaid.stages.map(st => st.main ? Object.assign({ boss: baseRaid.boss, short: baseRaid.short, art: baseRaid.art, strike: baseRaid.strike, retaliation: baseRaid.retaliation, intro: baseRaid.intro }, st) : st),
    }) : baseRaid;
    const WK = cfg.weekly && RB.WEEKLY_RULES ? RB.WEEKLY_RULES[cfg.weekly] : null; // weekly raid challenge rule twist
    const D = !!raid.dungeon; // #63 Dungeon mode: the boss runs itself, flips cards by level, marks a random hero
    let uidN = 1;
    const uid = () => 'x' + (uidN++);
    const g = {
      raid, cfg, round: 1, partyFury: 0, drawPerTurn: cfg.drawPerTurn || 2, turn: 0, phase: 'setup', over: null, log: [], minionsKilled: 0, window: false,
      settings: Object.assign({ autoDefend: true, pauseForInstants: true }, cfg.settings || {}),
      players: [], boss: null, stats: { cardsPlayed: 0, dmgDealt: 0, dmgTaken: 0, turns: 0, healed: 0 }, pvp: PV, winTeam: null,
    };
    const H = {
      anim: hooks.anim || noop, update: hooks.update || (() => { }), ask: hooks.ask || null,
      log: hooks.log || (() => { }),
    };

    /* ---------- setup ---------- */
    cfg.party.forEach((seat, i) => {
      // #125: every deck carries ten lands on top of its 50 cards (the player's own pick, or the hero's usual ten)
      const idOf = e => typeof e === 'string' ? e : e.id;
      // (Nov 10: the ten are any mix of lands, quests and locations, and the 30 hold none of them)
      const full = cfg.noLands ? seat.deck : seat.deck.filter(e => !RB.isResCard(C[idOf(e)])).concat(RB.landsFor(seat.hero, seat.lands, seat.deck.map(idOf)));
      const deck = shuffle(full.map(e => (typeof e === 'string' ? { uid: uid(), id: e } : { uid: uid(), id: e.id, holo: e.holo })), rnd);
      g.players.push({
        idx: i, name: seat.name || ('Player ' + (i + 1)), heroId: seat.hero, auto: !!seat.auto || (!!cfg.bossPlayer && !cfg.online), /* online boss mode: real players control the heroes */ team: TEAMS ? (cfg.ffa ? i : seat.team != null ? +seat.team : i % 2) : 0,
        hero: { master: null, damage: 0, shield: 0, tempAtk: 0, ex: false, elusive: false, taunt: false, powerUsed: false, dead: false, pet: seat.pet || null, /* free-for-all: earlier seats start a little tougher (later seats otherwise win far more often) */ hpB: cfg.ffa && TEAMS ? (cfg.party.length - 1 - i) * (RB.FFA_SEAT_HP || 0) : 0 },
        deck, hand: [], grave: [], res: [], allies: [], weapon: null, armor: {}, items: [], seeds: [], exile: [], blooms: 0, unearthed: 0,
        resPlayed: false, spareRes: 0, tempRes: 0, threat: 0, stats: { dmg: 0, bossDmg: 0, healed: 0 },
      });
    });
    // #90: companion perks (one tiny bonus per hero; never in boss mode). petUsed marks once-per-fight perks.
    const perk = p => (!cfg.bossPlayer && !TEAMS && p.hero.pet && RB.PET_PERKS && RB.PET_PERKS[p.hero.pet]) || null;
    const perkIs = (p, k) => { const q = perk(p); return q && q.k === k ? q : null; };
    const petName = p => (RB.COSMETICS && RB.COSMETICS[p.hero.pet] ? RB.COSMETICS[p.hero.pet].name : 'Companion');
    g.players.forEach(p => { p.hero.petUsed = false; p.hero.petN = 0; p.hero.petRes = 0; const q = perk(p); if (q && q.k === 'maxhp') p.hero.hpB = q.n; });
    const openHand = p => 7 + ((perkIs(p, 'hand') || {}).n || 0);
    const n = g.players.length;
    g.partyFury = !DUEL && n >= 2 ? 1 : 0;
    const heroic = cfg.difficulty === 'heroic';
    // dungeons keep their old rule (their 'heroic' mode adds 30% health and +1 strike); raids read RB.RAID_DIFFS
    const DF = D ? { hp: heroic ? 1.3 : 1, strike: heroic ? 1 : 0, cards: 0, counter: heroic ? 1 : 0 } : Object.assign({}, RB.RAID_DIFFS[cfg.difficulty] || RB.RAID_DIFFS.normal, (raid.tune && raid.tune[cfg.difficulty]) || {}); // per-raid tuning (RB.RAID_TUNE, from measured win rates)
    // #PvP race: the boss has the health it would have against one team (each team only spends part of its effort on it)
    const nHp = RACE ? Math.min(n, RB.RACE_HP_SEATS || 2) : n;
    const maxHp = Math.round((raid.hp + raid.hpPer * (nHp - 1) * (DF.partyHp || 1)) * DF.hp * (cfg.bossPlayer ? 1.15 : 1));
    const bdeck = [];
    raid.deck.forEach(([id, k]) => { for (let i = 0; i < k; i++) bdeck.push(id); });
    g.boss = {
      maxHp, damage: 0, deck: shuffle(bdeck, rnd), grave: [], minions: [], events: [], counter: raid.counter ? (DF.counter || 0) : 0,
      cardsPerTurn: 1 + Math.floor(DF.cards || 0), cardFrac: (DF.cards || 0) % 1, /* a fraction means an extra card on some turns (0.5 = every other turn) */ strikeBonus: (DF.strike || 0) + ((RACE ? Math.min(n, cfg.ffa ? RB.FFA_RACE_ATK_SEATS || 1 : RB.RACE_ATK_SEATS || 2) : n) - 1), enrageAt: RACE ? Math.min(DF.enrage || RB.ENRAGE_ROUND, RB.RACE_ENRAGE || 18) : DF.enrage || RB.ENRAGE_ROUND, partyStrikes: DF.partyStrikes || null, stunned: false, mark: null, phasesDone: [], lastCard: null,
      level: D ? (cfg.dungeonLevel || 1) : 0, marked: null, turnsTaken: 0, equip: [],
      // #101 Omens: each raid's own deck of signature events, one per boss turn, the next three shown to the party
      omens: raid.omens && !D ? shuffle(raid.omens.slice(), rnd) : [], omenGrave: [], tempStrike: 0,
      flying: false, ground: 0, groundMax: 0, flyTurns: 0,
    };
    if (D) g.boss.strikeBonus += g.boss.level - 1 + (RB.DUNGEON_PARTY_STRIKE || 0) * (n - 1);
    const stageNow = () => raid.stages ? raid.stages[g.boss.stage] : null;
    const enterStage = i => {
      const st = raid.stages[i], B = g.boss;
      B.stage = i; Object.assign(raid, { boss: st.boss, short: st.short, art: st.art, strike: st.strike, retaliation: st.retaliation });
      B.maxHp = Math.max(1, Math.round(B.baseMax * st.frac)); B.damage = 0;
    };
    if (raid.stages) { g.boss.baseMax = maxHp; g.boss.equipStats = []; enterStage(0); } // fix-sim: dungeon attacks were spread over the party but barely grew with it
    // #fix-sim: two heroes flip one card fewer like a solo hero (they were facing a three-hero dungeon)
    const flipCount = () => { const f = raid.flip[Math.min(g.boss.level, raid.flip.length) - 1]; const cut = n === 1 ? 1 : n === 2 ? (RB.DUNGEON_TWO_CUT != null ? RB.DUNGEON_TWO_CUT : 1) : 0; return Math.max(1, f - cut); };

    /* ---------- basic queries ---------- */
    const pdef = p => p.hero.master ? C[p.hero.master] : HEROES[p.heroId];
    const heroMax = p => (p.hero.master ? C[p.hero.master].hp : HEROES[p.heroId].hp) + (p.hero.hpB || 0) + p.items.reduce((s, e) => s + (C[e.c.id].maxHp || 0), 0);
    const heroHp = p => heroMax(p) - p.hero.damage;
    // #PvP: whose eyes an effect sees with. Cards and powers say "each enemy" or "each friendly hero"; with two teams that
    // depends on who played them. Outside team games (and during the boss's own turn) everyone is one party.
    const povStack = [];
    const pov = () => povStack.length ? povStack[povStack.length - 1] : (g.phase === 'boss' || g.phase === 'setup') ? null : g.players[g.turn] || null;
    async function asP(p, fn) { if (!TEAMS || !p) return fn(); povStack.push(p); try { return await fn(); } finally { povStack.pop(); } }
    const allAlive = () => g.players.filter(p => !p.hero.dead);
    const mates = p => allAlive().filter(q => q.team === p.team);
    const foesOf = p => allAlive().filter(q => q.team !== p.team);
    const alive = () => { if (!TEAMS) return allAlive(); const v = pov(); return v ? mates(v) : allAlive(); };
    const ownerOf = a => g.players.find(q => q.allies.includes(a)) || null;
    const gear = p => [p.weapon, ...Object.values(p.armor), ...p.items].filter(Boolean);
    const deep = p => p.grave.length >= 10; // Sunscorch: 10 or more cards in your discard pile
    const spellPower = p => gear(p).reduce((s, e) => s + (C[e.c.id].spell || 0) + (deep(p) ? (C[e.c.id].spellDeep || 0) : 0), 0) + (p.hero.master ? (C[p.hero.master].spell || 0) : 0) + (WK && WK.spell || 0);
    const itemSum = (p, key) => p.items.reduce((s, e) => s + (C[e.c.id][key] || 0), 0);
    // Set 4 (The Armory): Geared = the hero has a weapon and at least 2 pieces of armor
    const geared = p => !!p && !!p.weapon && Object.keys(p.armor).length >= 2;
    const gearSum = (p, key) => gear(p).reduce((s, e) => s + (C[e.c.id][key] || 0), 0);
    const strikeCost = p => p.weapon ? Math.max(0, (C[p.weapon.c.id].strike || 0) - (geared(p) ? gearSum(p, 'gearedStrike') : 0)) : 0;
    const weaponAtk = p => p.weapon ? C[p.weapon.c.id].atk + (p.weapon.atkB || 0) + (geared(p) ? (C[p.weapon.c.id].gearedAtk || 0) : 0) + (deep(p) ? (C[p.weapon.c.id].deepAtk || 0) : 0) + itemSum(p, 'wpnAtk') + (g.boss && g.boss.enrage ? (C[p.weapon.c.id].enrageAtk || 0) : 0) : 0;
    // Basic attack: every hero can attack without a weapon (and without paying anything): fighters for 2, casters for 1
    const basicAtk = p => { const hd = pdef(p), cls = hd.cls || (HEROES[p.heroId] || {}).cls; return hd.basicAtk != null ? hd.basicAtk : (RB.BASIC_ATK[cls] != null ? RB.BASIC_ATK[cls] : 1); };
    const heroAtk = p => p.hero.tempAtk + (p.hero.permAtk || 0) + gear(p).reduce((s, e) => s + (C[e.c.id].heroAtk || 0), 0) + (geared(p) ? gearSum(p, 'gearedHeroAtk') : 0) + (p.hero.master ? (C[p.hero.master].heroAtk || 0) : 0);
    const allyDef = a => def(a.id);
    const allyAtk = (p, a) => { const d = allyDef(a); return Math.max(0, (d.atk || 0) + a.atkB + a.tmp + itemSum(p, 'allyAtk') + (geared(p) ? itemSum(p, 'gearedAllyAtk') + (d.gearedBuff || 0) : 0) + (hasKw(d, 'longrange') ? itemSum(p, 'volleyAllyAtk') : 0) + (d.atkPerArmor ? Math.min(d.atkPerArmor, Object.keys(p.armor).length) : 0) + (hasKw(d, 'frenzy') ? a.damage : 0) + p.allies.reduce((s, x) => s + (x !== a ? (allyDef(x).auraAtk || 0) : 0), 0)); };
    const allyMax = (p, a) => (allyDef(a).hp || 1) + a.hpB + itemSum(p, 'allyHp') + (geared(p) ? (allyDef(a).gearedBuff || 0) : 0)
      + (hasKw(allyDef(a), 'protector') ? gearSum(p, 'bulwarkHp') : 0) + (allyDef(a).race === 'Beast' ? p.res.filter(r => r.loc).reduce((s, r) => s + (C[r.c.id].beastHp || 0), 0) : 0); // #161
    // Sunscorch: a card played again with Unearth (or for free from the discard pile) leaves the game afterwards
    const bury = (p, c) => { if (!c) return; if (c.gone) p.exile.push(c); else p.grave.push(c); };
    const unearthCost = (p, d) => Math.max(0, (d.unearth || 0) - gearSum(p, 'unearthOff'));
    // a card's cost after discounts (Brooch of Quick Casting, Quick Change)
    const costOf = (p, d) => { let c = d.cost || 0; if (d.type === 'ability' && !p.abTurn) c -= gearSum(p, 'firstAbilityOff'); if ((d.type === 'weapon' || d.type === 'armor') && p.quickChange) c -= p.quickChange; return Math.max(0, c); };
    const hasKw = (d, k) => (d.kw || []).includes(k);
    const allyKw = (p, a, k) => hasKw(allyDef(a), k) || (k === 'ferocity' && p.hero.master && C[p.hero.master].allyFerocity) || (k === 'ferocity' && !!(WK && WK.allSwift));
    // (#PvP: in team games a card's "minion" can be an enemy player's ally, so these also accept an ally)
    const isAllyObj = m => TEAMS && !g.boss.minions.includes(m) && !!ownerOf(m);
    const minDef = m => isAllyObj(m) ? def(m.id) : TK[m.id];
    const minAtk = m => { if (isAllyObj(m)) return allyAtk(ownerOf(m), m); return Math.max(0, (minDef(m).atk || 0) + m.atkB + (hasKw(minDef(m), 'frenzy') ? m.damage : 0)); }; // #103 Frenzy
    const minMax = m => { if (isAllyObj(m)) return allyMax(ownerOf(m), m); return minDef(m).hp + m.hpB; };
    const bossHp = () => g.boss.maxHp - g.boss.damage;
    const guardians = () => g.boss.minions.filter(m => hasKw(minDef(m), 'guardian'));
    const available = p => p.res.filter(r => !r.ex).length + p.tempRes;
    const isActive = p => g.phase === 'main' && g.players[g.turn] === p;
    // a Shrouded hero can't be attacked — until the boss is Enraged: then it sees through the shadows (no fight can stall forever)
    const shrouded = p => p.hero.elusive && !(g.boss && g.boss.enrage);
    /* free-for-all: every hero is their own team, named after the hero */
    const FFA = !!cfg.ffa && TEAMS;
    // boss race standings: the killing blow first, then everyone by damage dealt to the boss
    const raceStandings = () => { const by = {}; for (const p of g.players) { const t = by[p.team] = by[p.team] || { team: p.team, dmg: 0, players: [] }; t.dmg += p.stats.bossDmg || 0; t.players.push(p); }
      return Object.values(by).sort((a, b) => (b.team === g.blowTeam) - (a.team === g.blowTeam) || b.dmg - a.dmg); };
    // free-for-all: the first seat moves one place along each round, so nobody always goes first or always goes last
    // PvP turn order: seats in order starting from g.rot (a coin flip at the start; in a free-for-all it moves one seat each round)
    const seatPos = i => TEAMS ? (i - (g.rot || 0) + g.players.length) % g.players.length : i;
    const firstSeat = () => { const live = g.players.filter(p => !p.hero.dead); if (!live.length) return -1; return live.reduce((a, b) => seatPos(b.idx) < seatPos(a.idx) ? b : a).idx; };
    const nextSeat = cur => { const live = g.players.filter(p => !p.hero.dead && seatPos(p.idx) > seatPos(cur)); return live.length ? live.reduce((a, b) => seatPos(b.idx) < seatPos(a.idx) ? b : a).idx : -1; };
    const teamName = k => { if (FFA) { const q = g.players.find(x => x.team === k); return q ? pdef(q).name : 'Hero ' + (k + 1); } return RB.TEAM_NAMES[k] || ('Team ' + (k + 1)); };

    const T = {
      boss: () => ({ t: 'boss' }), minion: m => ({ t: 'minion', m }), hero: p => ({ t: 'hero', p }), ally: (p, a) => ({ t: 'ally', p, a }),
      foeAlly: (p, a) => ({ t: 'ally', p, a, m: a }), // an enemy player's ally, standing in for a card's minion
    };
    const same = (a, b) => a && b && a.t === b.t && (a.t === 'boss' || (a.t === 'minion' && a.m === b.m) || (a.t === 'hero' && a.p === b.p) || (a.t === 'ally' && a.a === b.a));
    const refId = t => t.t === 'boss' ? 'boss' : t.t === 'minion' ? t.m.uid : t.t === 'hero' ? 'hero' + t.p.idx : t.a.uid;
    const nameOf = t => t.t === 'boss' ? raid.short : t.t === 'minion' ? minDef(t.m).name : t.t === 'hero' ? pdef(t.p).name : allyDef(t.a).name;
    const hpOf = t => t.t === 'boss' ? bossHp() : t.t === 'minion' ? minMax(t.m) - t.m.damage : t.t === 'hero' ? heroHp(t.p) : allyMax(t.p, t.a) - t.a.damage;
    const maxHpOf = t => t.t === 'boss' ? g.boss.maxHp : t.t === 'minion' ? minMax(t.m) : t.t === 'hero' ? heroMax(t.p) : allyMax(t.p, t.a);
    const isAlive = t => t.t === 'boss' ? !g.over : t.t === 'minion' ? g.boss.minions.includes(t.m) : t.t === 'hero' ? !t.p.hero.dead : t.p.allies.includes(t.a);

    const bossSide = () => DUEL ? [] : [T.boss(), ...g.boss.minions.map(T.minion)];
    const foeAllies = p => foesOf(p).flatMap(q => q.allies.map(a => T.foeAlly(q, a)));
    const enemies = () => { const v = TEAMS && pov(); return v ? [...bossSide(), ...foesOf(v).map(T.hero), ...foeAllies(v)] : bossSide(); };
    const minions = () => { const v = TEAMS && pov(); return [...(DUEL ? [] : g.boss.minions.map(T.minion)), ...(v ? foeAllies(v) : [])]; };
    const allAllies = () => { const v = TEAMS && pov(); return (v ? mates(v) : g.players).flatMap(p => p.allies.map(a => T.ally(p, a))); };
    // a card that hits "the boss": in a duel it hits the weakest enemy hero instead
    const bossTarget = () => { if (!DUEL) return T.boss(); const v = pov(); const fs = v ? foesOf(v) : allAlive(); if (!fs.length) return T.hero(g.players[0]); return T.hero(fs.reduce((a, b) => heroHp(b) < heroHp(a) ? b : a)); };
    const friendlyChars = () => [...alive().map(T.hero), ...allAllies()];
    const pick = arr => arr.length ? arr[Math.floor(rnd() * arr.length)] : null;

    const log = (msg, cls) => { const e = { msg, cls: cls || '', round: g.round }; g.log.push(e); if (g.log.length > 300) g.log.shift(); H.log(e); };
    // #114: every change to a raid gauge gets a log line, so the player can see what moved it
    const counterLog = d => { const C0 = raid.counter; if (!C0 || !d) return; const v = g.boss.counter, max = C0.max;
      const t = d > 0 ? (C0.riseText || 'The {name} rises to {v} of {max}.') : (C0.fallText || 'The {name} falls to {v} of {max}.');
      log(t.replace(/\{name\}/g, C0.name).replace(/\{v\}/g, v).replace(/\{max\}/g, max).replace(/\{d\}/g, Math.abs(d)), d > 0 ? 'boss' : 'def'); };
    const counterReset = () => { const C0 = raid.counter; if (C0 && C0.resetText) log(C0.resetText, 'def'); };

    /* ---------- target validation ---------- */
    function withP(p, fn) { povStack.push(p); try { return fn(); } finally { povStack.pop(); } }
    function targetsFor(kind, p) {
      switch (kind) {
        case 'enemy': return p && TEAMS ? withP(p, enemies) : enemies();
        case 'minion': return p && TEAMS ? withP(p, minions) : minions();
        case 'friendly': return p && TEAMS ? withP(p, friendlyChars) : friendlyChars();
        case 'friendlyHero': return (p && TEAMS ? mates(p) : alive()).map(T.hero);
        case 'ally': return p && TEAMS ? withP(p, allAllies) : allAllies();
        case 'myAlly': return p ? p.allies.filter(a => !a.ex && !a.frozen).map(a => T.ally(p, a)) : []; // #161 Highmoor Coliseum
        case 'deadHero': { const me = p || (TEAMS ? pov() : null); return g.players.filter(q => q.hero.dead && (!me || q.team === me.team)).map(T.hero); }
        default: return [];
      }
    }
    // #102: while the boss is in the air only Volley attacks reach it (abilities still can)
    function volleyAttack(p, who) {
      if (!p || who == null) return false;
      if (who === 'hero') return !!(p.weapon && !p.weapon.ex && available(p) >= strikeCost(p) && (hasKw(C[p.weapon.c.id], 'longrange') || hasKw(C[p.weapon.c.id], 'skyward')));
      return allyKw(p, who, 'longrange') || allyKw(p, who, 'skyward'); // #112 Skyward reaches a flier too
    }
    function attackTargets(p, who) {
      const ts = DUEL ? [] : g.boss.minions.filter(m => !hasKw(minDef(m), 'elusive')).map(T.minion);
      if (!DUEL && !guardians().length && (!g.boss.flying || who == null || volleyAttack(p, who))) ts.unshift(T.boss());
      // #PvP: enemy heroes and their allies. A Taunting enemy hero must be dealt with first; Shrouded heroes and Elusive allies can't be attacked.
      const me = TEAMS ? (p || pov()) : null;
      if (me) {
        const fs = foesOf(me), taunts = fs.filter(q => q.hero.taunt && !shrouded(q));
        if (taunts.length) ts.push(...taunts.map(T.hero));
        else ts.push(...fs.filter(q => !shrouded(q)).map(T.hero), ...fs.flatMap(q => q.allies.filter(a => !allyKw(q, a, 'elusive')).map(a => T.ally(q, a))));
      }
      return ts;
    }

    /* ---------- damage / healing ---------- */
    async function dmg(target, amount, src) {
      src = src || {};
      if (!target || !isAlive(target) || g.over) return 0;
      let n = amount;
      if ((src.kind === 'spell' || src.kind === 'power') && src.p) n += spellPower(src.p);
      if (target.t === 'boss' && g.boss.mark) n += g.boss.mark.amount;
      if (TEAMS && target.t === 'hero' && g.boss.mark && g.boss.mark.team != null && g.boss.mark.team !== target.p.team) n += g.boss.mark.amount; // #PvP Hunter's Mark
      if (target.t === 'boss' && (src.kind === 'hero' || src.kind === 'ally')) { const st = stageNow(); if (st && st.rule && st.rule.armor && n > 0) n = Math.max(1, n - st.rule.armor); }
      if (src.kind === 'minion' || src.strike) n += g.partyFury;
      if (target.t === 'hero') {
        n += g.boss.events.reduce((s, e) => s + (BC[e.id].dmgTakenMod || 0), 0);
        const p = target.p;
        if (src.kind === 'minion' && n > 0) n = Math.max(0, n - itemSum(p, 'minionDR'));
        if (p.hero.shield > 0 && n > 0) {
          const ab = Math.min(p.hero.shield, n); p.hero.shield -= ab; n -= ab;
          if (ab) { log(`${pdef(p).name}'s ward absorbs ${ab}.`, 'def'); await H.anim('shield', { ref: refId(target), amount: ab }); }
        }
        if (n > 0) n = await useArmor(p, n);
      }
      if (target.t === 'ally' && allyDef(target.a).armorAlly) n = Math.max(0, n - allyDef(target.a).armorAlly);
      if (target.t === 'ally' && target.a.ward > 0 && n > 0) { const ab = Math.min(target.a.ward, n); target.a.ward -= ab; n -= ab; log(`${allyDef(target.a).name}'s ward absorbs ${ab}.`, 'def'); } // #161 Phalanx
      // #103 Thick Hide; #102 the Leviathan Maw shields Nethys (half damage while it lives)
      if (n > 0 && ((target.t === 'minion' && hasKw(minDef(target.m), 'thickhide')) || (target.t === 'ally' && hasKw(allyDef(target.a), 'thickhide')))) n -= 1;
      if (n > 0 && target.t === 'boss' && raid.halvedBy && g.boss.minions.some(m => m.id === raid.halvedBy)) n = Math.ceil(n / 2);
      if (n <= 0) { H.update(); return 0; }
      // apply
      if (target.t === 'boss') g.boss.damage += n;
      else if (target.t === 'minion') target.m.damage += n;
      else if (target.t === 'hero') target.p.hero.damage += n;
      else target.a.damage += n;
      if (src.p && (target.t === 'boss' || target.t === 'minion')) {
        src.p.threat += n; src.p.stats.dmg += n; g.stats.dmgDealt += n;
        if (target.t === 'boss') src.p.stats.bossDmg += n;
      }
      if (TEAMS && src.p && (target.t === 'hero' || target.t === 'ally') && target.p.team !== src.p.team) { src.p.stats.dmg += n; g.stats.dmgDealt += n; }
      if (target.t === 'hero' || target.t === 'ally') g.stats.dmgTaken += n;
      if (target.t === 'hero' || target.t === 'boss') log(`${nameOf(target)} takes ${n} damage${target.t === 'hero' ? ` (${Math.max(0, hpOf(target))} left)` : ''}.`, target.t === 'hero' ? 'hurt' : 'dmg');
      await H.anim('dmg', { ref: refId(target), amount: n, kind: src.kind });
      H.update();
      await checkDeath(target, src);
      if (target.t === 'boss') await checkPhases();
      if (target.t === 'boss' && g.boss.flying && !g.over) { g.boss.ground += n; H.update(); if (g.boss.ground >= g.boss.groundMax) await crashDown(); }
      if (target.t === 'hero' && !g.over) { const p = target.p, q = perkIs(p, 'halfHeal');
        if (q && !p.hero.petUsed && !p.hero.dead && heroHp(p) <= heroMax(p) / 2) { p.hero.petUsed = true; log(`${petName(p)} shimmers and heals the party.`, 'def'); for (const h of alive()) await heal(T.hero(h), q.n); } }
      return n;
    }
    async function useArmor(p, n) {
      const pieces = Object.entries(p.armor).filter(([, e]) => !e.ex && available(p) >= C[e.c.id].use);
      if (!pieces.length) return n;
      let chosen;
      if (g.settings.autoDefend || p.auto || !H.ask) chosen = RB.AI.chooseArmor(api, p, n, pieces.map(x => x[0]));
      else chosen = await H.ask('armor', { p, amount: n, slots: pieces.map(x => x[0]) });
      for (const slot of chosen || []) {
        const e = p.armor[slot]; if (!e || e.ex) continue;
        const d = C[e.c.id];
        if (available(p) < d.use) continue;
        pay(p, d.use); e.ex = true;
        const red = Math.min(n, d.def + (geared(p) ? (d.gearedDef || 0) : 0) + (deep(p) ? (d.deepDef || 0) : 0) + (g.curAtt && g.curAtt.t === 'boss' ? (d.bossDef || 0) : 0)); n -= red;
        log(`${d.name} blocks ${red}.`, 'def');
        await H.anim('armor', { ref: 'hero' + p.idx, amount: red, name: d.name });
        if (d.blockDraw) { log(`${d.name}: ${pdef(p).name} draws a card.`, 'def'); await draw(p, 1); }
        if (d.onBlock && !g.over) await asP(p, () => d.onBlock(api, p, g.curAtt));
        if (n <= 0) break;
      }
      return n;
    }
    async function heal(target, amount, src) {
      if (!target || !isAlive(target) || g.over) return 0;
      { const hp = (src && src.p) || ((g.phase === 'main' || g.phase === 'start') && (target.t === 'hero' || target.t === 'ally') ? g.players[g.turn] : null); if (hp && amount > 0) amount += itemSum(hp, 'healPlus'); }
      // #PvP Dampening (as in arena fights): healing in a duel is halved, rounded up, so fights can't stall on heals
      if (DUEL && amount > 0) amount = Math.ceil(amount * (RB.PVP_DAMPEN != null ? RB.PVP_DAMPEN : 0.5));
      // #164 Disease: healing a diseased hero or ally spends 1 point of the healing to cure a stack first
      { const o = target.t === 'hero' ? target.p.hero : target.t === 'ally' ? target.a : null;
        if (o && o.disease > 0 && amount > 0) { o.disease--; amount--; log(`${nameOf(target)} is cured of 1 Disease${o.disease ? ` (${o.disease} left)` : ''}.`, 'def'); H.update(); if (amount <= 0) return 0; } }
      let cur = target.t === 'boss' ? g.boss.damage : target.t === 'minion' ? target.m.damage : target.t === 'hero' ? target.p.hero.damage : target.a.damage;
      const h = Math.min(cur, amount);
      if (h <= 0) return 0;
      if (target.t === 'boss') g.boss.damage -= h; else if (target.t === 'minion') target.m.damage -= h; else if (target.t === 'hero') target.p.hero.damage -= h; else target.a.damage -= h;
      if (target.t === 'hero' || target.t === 'ally') g.stats.healed += h;
      await H.anim('heal', { ref: refId(target), amount: h });
      H.update();
      // #102 the Crypt: healing a friend sears the undead — a random undead minion takes 1
      if (raid.healSears && (target.t === 'hero' || target.t === 'ally') && !g.over) {
        const key = g.round + ':' + g.turn + ':' + g.phase; if (g.searKey !== key) { g.searKey = key; g.sears = 0; }
        const und = g.sears < 3 ? g.boss.minions.filter(m => minDef(m).race === 'Undead') : [];
        if (und.length) g.sears++;
        if (und.length) { const m = pick(und); log(`Hallowed light sears the ${minDef(m).name}.`, 'def'); await dmg(T.minion(m), 1, { kind: 'effect' }); }
      }
      return h;
    }
        // Mulligan: before the first turn each hero may put any cards from the opening hand back and draw that many again
    async function mulligan(p) {
      if (!p.hand.length || p.hero.dead) return;
      let ids;
      if (p.auto || cfg.allAuto || !H.ask) ids = RB.AI.chooseMulligan ? RB.AI.chooseMulligan(api, p) : [];
      else ids = await H.ask('mulligan', { p });
      const back = p.hand.filter(c => (ids || []).includes(c.uid));
      if (!back.length) return;
      for (const c of back) p.hand.splice(p.hand.indexOf(c), 1);
      p.deck.push(...back); shuffle(p.deck, rnd);
      for (let i = 0; i < back.length && p.deck.length; i++) p.hand.push(p.deck.pop());
      log(`${pdef(p).name} puts ${back.length} card${back.length > 1 ? 's' : ''} back and draws again.`, '');
      H.update();
    }
    // Six Paths: allies that react to any death on the table (Grave Acolyte, Ghorvax)
    async function deathNear(dead) { for (const q of allAlive()) for (const b of [...q.allies]) { if (b === dead) continue; const bd = allyDef(b); if (bd.onDeathNear && q.allies.includes(b) && !g.over) await asP(q, () => bd.onDeathNear(api, q, b)); } }
    async function checkDeath(t, src) {
      if (!isAlive(t)) return;
      if (hpOf(t) > 0) return;
      if (t.t === 'boss') {
        if (raid.stages && g.boss.stage < raid.stages.length - 1) { await nextStage(); return; }
        g.over = 'win';
        if (RACE) { const k = src && src.p ? src.p : pov() || g.players[g.turn]; g.winTeam = k ? k.team : 0; g.blowTeam = g.winTeam; g.raceBy = 'blow'; log(`${raid.boss} has fallen! ${FFA ? teamName(g.winTeam) : 'The ' + teamName(g.winTeam) + ' team'} lands the killing blow and wins the race!`, 'win'); }
        else log(`${raid.boss} has fallen!`, 'win');
        await H.anim('bossDeath', {}); H.update(); return;
      }
      if (t.t === 'minion') {
        const d = minDef(t.m);
        g.boss.minions.splice(g.boss.minions.indexOf(t.m), 1);
        g.minionsKilled++;
        log(`${d.name} is destroyed.`, 'kill');
        await H.anim('death', { ref: t.m.uid });
        H.update();
        if (d.onDeath) await d.onDeath(api, { m: t.m });
        for (const q of allAlive()) for (const e of [...q.items]) { const ed = C[e.c.id]; if (ed.onMinionDeath && !g.over) await asP(q, () => ed.onMinionDeath(api, q)); } // #161 Signet of the Grave Lord
        await deathNear(null);
        return;
      }
      if (t.t === 'ally') {
        const p = t.p, a = t.a, d = allyDef(a);
        p.allies.splice(p.allies.indexOf(a), 1);
        if (!a.token) bury(p, a.c);
        log(`${d.name} falls.`, 'loss');
        await H.anim('death', { ref: a.uid });
        H.update();
        // #PvP: an enemy player's ally counts as a slain minion for the killer's quests and "when a minion dies" gear
        if (TEAMS && src && src.p && src.p.team !== p.team) { g.minionsKilled++; for (const q of foesOf(p)) for (const e of [...q.items]) { const ed = C[e.c.id]; if (ed.onMinionDeath && !g.over) await asP(q, () => ed.onMinionDeath(api, q)); } }
        if (d.onDeath) await asP(p, () => d.onDeath(api, { p, a }));
        if (raid.onAllyDeath) await raid.onAllyDeath(api, p, a);
        await deathNear(a);
        if (perkIs(p, 'allyDraw') && !p.hero.petUsed && !p.hero.dead) { p.hero.petUsed = true; log(`${petName(p)} gathers the fallen soul: ${pdef(p).name} draws a card.`, 'def'); await draw(p, 1); }
        return;
      }
      if (t.t === 'hero') {
        const p = t.p;
        const stand = !p.hero.lastStand && Object.values(p.armor).find(e => C[e.c.id].lastStand);
        if (stand) {
          p.hero.lastStand = true; p.hero.damage = heroMax(p) - 1;
          log(`${C[stand.c.id].name} holds — ${pdef(p).name} stands at 1 health!`, 'def');
          await H.anim('banner', { text: 'Last stand!', kind: 'def' }); H.update();
          return;
        }
        const shard = p.items.find(e => C[e.c.id].cheatDeath);
        if (shard) {
          // a saving item burns away for good (it doesn't go back into the deck), so it can only save you once per fight
          p.items.splice(p.items.indexOf(shard), 1); (p.exile = p.exile || []).push(shard.c);
          p.hero.damage = heroMax(p) - 5;
          log(`${C[shard.c.id].cheatMsg || 'The Phylactery Shard shatters'} — ${pdef(p).name} refuses to die!`, 'def');
          await H.anim('heal', { ref: 'hero' + p.idx, amount: 5 }); H.update();
          return;
        }
        // #161 Phoenix Plume: an item that saves any friendly hero, once
        const plumeP = (TEAMS ? mates(p) : alive()).find(q => q.items.some(e => C[e.c.id].cheatAny));
        if (plumeP) {
          const e = plumeP.items.find(x => C[x.c.id].cheatAny);
          plumeP.items.splice(plumeP.items.indexOf(e), 1); plumeP.exile.push(e.c);
          p.hero.damage = heroMax(p) - 1;
          log(`The ${C[e.c.id].name} bursts into flame — ${pdef(p).name} rises again!`, 'def');
          await H.anim('banner', { text: 'Reborn in flame!', kind: 'def' }); H.update();
          await heal(T.hero(p), 6, { p: plumeP });
          return;
        }
        // #161 Kindred Spirit played as a resource stays face up and saves its hero once, at half starting health
        const kin = p.res.find(r => r.kin && !r.kinUsed);
        if (kin) {
          kin.kinUsed = true;
          const start = p.hero.master ? C[p.hero.master].hp : HEROES[p.heroId].hp;
          p.hero.damage = Math.max(0, heroMax(p) - Math.ceil(start / 2));
          log(`Kindred Spirit stands over ${pdef(p).name} — they rise with ${heroHp(p)} health!`, 'def');
          await H.anim('banner', { text: 'A kindred spirit answers', kind: 'def' });
          await H.anim('heal', { ref: 'hero' + p.idx, amount: heroHp(p) }); H.update();
          return;
        }
        p.hero.dead = true; p.hero.shield = 0;
        for (const a of p.allies) if (!a.token) bury(p, a.c);
        p.allies = []; p.seeds = [];
        log(`${pdef(p).name} has been defeated!`, 'loss');
        await H.anim('heroDeath', { ref: 'hero' + p.idx });
        H.update();
        if (TEAMS) {
          const left = [...new Set(allAlive().map(q => q.team))];
          // a boss race is only won by beating the boss: the last side standing still has to finish it (the user's rule)
          if (RACE && left.length === 1) { if (!g.lastSide) { g.lastSide = left[0]; log(`${FFA ? teamName(left[0]) + ' is the last hero standing' : 'Every ' + teamName(1 - left[0]) + ' hero has fallen'}, but the race isn't over: ${FFA ? 'they' : 'the ' + teamName(left[0]) + ' team'} must still defeat ${raid.short} to win.`, 'turn'); await H.anim('banner', { text: `Now defeat ${raid.short}!`, kind: 'boss' }); H.update(); } }
          else if (RACE && !left.length) { // nobody landed the killing blow: the most damage to the boss wins
            const st = raceStandings(), top = st[0];
            g.over = 'win'; g.raceBy = 'points'; g.winTeam = top && top.dmg > 0 && !(st[1] && st[1].dmg === top.dmg) ? top.team : null;
            log(g.winTeam != null ? `Every hero has fallen. ${teamName(g.winTeam)}${FFA ? '' : ' team'} dealt the most damage to ${raid.short} (${top.dmg}) and wins the race.` : `Every hero has fallen, tied on damage to ${raid.short}. Nobody wins.`, g.winTeam != null ? 'win' : 'loss');
            if (g.winTeam != null) await H.anim('banner', { text: `${teamName(g.winTeam)} wins on damage!`, kind: 'win' }); H.update(); }
          else if (left.length === 1 && FFA) { g.over = 'win'; g.winTeam = left[0]; log(`${teamName(left[0])} is the last hero standing and wins!`, 'win'); await H.anim('banner', { text: `${teamName(left[0])} wins!`, kind: 'win' }); H.update(); }
          else if (left.length === 1) { g.over = 'win'; g.winTeam = left[0]; log(`Every ${teamName(1 - left[0])} hero has fallen. The ${teamName(left[0])} team wins!`, 'win'); await H.anim('banner', { text: `${teamName(left[0])} team wins!`, kind: 'win' }); H.update(); }
          else if (!left.length) { g.over = 'lose'; g.winTeam = null; log('Every hero has fallen. Nobody wins.', 'loss'); H.update(); }
        } else if (!alive().length) { g.over = 'lose'; log('The raid has wiped.', 'loss'); H.update(); }
      }
    }
    // #92: an under-boss falls; its equipment goes with it, the dungeon levels up and the next boss steps in
    async function nextStage() {
      const B = g.boss, old = raid.stages[B.stage];
      if (B.advancing || B.stage >= raid.stages.length - 1) return;
      // the next boss takes over at once, so a death effect set off below can't skip a boss
      B.advancing = true;
      for (const e of B.equipStats || []) { B.strikeBonus -= e.strike; B.retalBonus = (B.retalBonus || 0) - e.retal; }
      B.equip = []; B.equipStats = []; B.stunned = false; B.flying = false; B.ground = 0; B.flyTurns = 0; // #164: a flying under-boss leaves the sky with it
      enterStage(B.stage + 1);
      log(`${old.short} is defeated!`, 'win');
      await H.anim('banner', { text: `${old.short} is defeated!`, kind: 'win' });
      if (old.rule && old.rule.onDefeat) await old.rule.onDefeat(api);
      B.advancing = false;
      if (g.over) return;
      const st = raid.stages[B.stage], last = B.stage === raid.stages.length - 1;
      log(`${st.boss} steps forward${last ? ' — the master of this dungeon!' : '.'}${st.rule ? ` ${st.rule.name}: ${st.rule.text}` : ''}`, 'boss');
      H.update();
      await H.anim('phase', { name: `${st.short} arrives`, text: st.rule ? `${st.rule.name}: ${st.rule.text}` : (st.intro || '') });
      await api.levelUp(1);
      if (st.rule && st.rule.onEnter) await st.rule.onEnter(api);
      H.update();
    }
    async function checkPhases() {
      if (g.over) return;
      for (let i = 0; i < (raid.phases || []).length; i++) {
        const ph = raid.phases[i];
        if (g.boss.phasesDone.includes(i)) continue;
        if (bossHp() <= g.boss.maxHp * ph.at) {
          g.boss.phasesDone.push(i);
          log(`Phase: ${ph.name}. ${ph.text}`, 'boss');
          await H.anim('phase', { name: ph.name, text: ph.text });
          await ph.run(api);
          H.update();
        }
      }
    }

    // #102 the Molten Spire: Vorthrax takes to the air; enough damage while he flies grounds him (he crashes, stunned)
    async function takeOff() {
      const B = g.boss, f = raid.flight; if (!f || B.flying || g.over) return;
      B.flying = true; B.ground = 0; B.flyTurns = 0; B.groundMax = f.ground(g.players.length);
      log(`${raid.short} takes to the air! Only Volley and Skyward attacks, and abilities, can reach him. Deal ${B.groundMax} damage to ground him.`, 'boss');
      await H.anim('phase', { name: `${raid.short} takes flight`, text: `Only Volley and Skyward attacks, and abilities, reach him. Deal ${B.groundMax} damage to bring him down.` });
      H.update();
    }
    async function crashDown() {
      const B = g.boss, f = raid.flight; if (!B.flying) return;
      B.flying = false; B.ground = 0; B.counter = 0; B.stunned = true;
      log(`${raid.short} is brought down! He crashes to the ground, stunned${f.crash ? `, and takes ${f.crash} damage` : ' — he will skip his next strike'}.`, 'win');
      await H.anim('banner', { text: `${raid.short} is grounded!`, kind: 'win' });
      H.update();
      if (f.crash) await dmg(T.boss(), f.crash, { kind: 'effect' });
    }
    async function land() {
      const B = g.boss; if (!B.flying) return;
      B.flying = false; B.ground = 0; B.counter = 0;
      log(`${raid.short} lands again. Every attack can reach him once more.`, 'boss');
      H.update();
    }

    /* ---------- Wildbloom seeds ---------- */
    const seedDef = id => C[id] || TK[id];
    function plantSeed(p, id, inst) {
      const d = seedDef(id); if (!d || p.hero.dead) return;
      p.seeds.push({ uid: inst ? inst.uid : uid(), id, c: inst || null, pips: d.grow || 2 });
      log(`${pdef(p).name} plants ${d.name} (Grow ${d.grow || 2}).`, 'play'); H.update();
    }
    async function bloomSeed(p, s) {
      const i = p.seeds.indexOf(s); if (i < 0 || g.over) return;
      p.seeds.splice(i, 1); p.blooms++;
      const d = seedDef(s.id);
      log(`${d.name} blooms!`, 'win');
      await H.anim('heal', { ref: 'hero' + p.idx, amount: 0 });
      if (d.bloom) await d.bloom(api, p);
      if (s.c) bury(p, s.c);
      H.update();
      for (const a of [...p.allies]) { const ad = allyDef(a); if (ad.onBloom && p.allies.includes(a) && !g.over) await ad.onBloom(api, p); }
      for (const e of [...p.items]) { const ed = C[e.c.id]; if (ed.onBloom && !g.over) await ed.onBloom(api, p); }
    }
    async function growSeeds(p, k, quiet) {
      if (!p.seeds.length || k <= 0) return;
      for (const s of p.seeds) s.pips -= k;
      if (!quiet) log(`${pdef(p).name}'s seeds grow ${k}.`, 'def');
      H.update();
      for (const s of p.seeds.filter(x => x.pips <= 0)) { await bloomSeed(p, s); if (g.over) return; }
    }
    async function bloomAll(p) { for (const s of [...p.seeds]) { await bloomSeed(p, s); if (g.over) return; } }

    /* ---------- resources ---------- */
    function pay(p, nAmt) {
      let k = nAmt;
      const t = Math.min(p.tempRes, k); p.tempRes -= t; k -= t;
      const order = [...p.res.filter(r => !r.ex && !r.quest && !r.loc), ...p.res.filter(r => !r.ex && r.quest), ...p.res.filter(r => !r.ex && r.loc)];
      for (const r of order) { if (k <= 0) break; r.ex = true; k--; }
      return k <= 0;
    }
    async function draw(p, k) {
      for (let i = 0; i < k; i++) {
        if (!p.deck.length) {
          if (!p.grave.length) { log(`${pdef(p).name} has no cards left to draw.`, ''); return; }
          p.deck = shuffle(p.grave.splice(0), rnd);
          log(`${pdef(p).name} shuffles the discard pile into a new deck.`, '');
        }
        const c = p.deck.pop();
        if (p.hand.length >= 10) { p.grave.push(c); log(`${pdef(p).name}'s hand is full — ${C[c.id].name} is discarded.`, ''); continue; }
        p.hand.push(c);
      }
      H.update();
    }

    /* ---------- legality ---------- */
    function canEquip(p, d) {
      if (p.hero.master || d.anyClass) return true;
      const cls = RB.CLASSES[HEROES[p.heroId].cls];
      if (d.type === 'weapon') return cls.weapons.includes(d.wtype);
      if (d.type === 'armor') return cls.armor.includes(d.atype);
      return true;
    }
    function canPlay(p, inst, opts) {
      const d = C[inst.id];
      if (g.over) return { ok: false, why: 'The raid is over.' };
      if (p.hero.dead) return { ok: false, why: 'Your hero has been defeated.' };
      if (d.type === 'quest' || d.type === 'location' || d.type === 'land') return { ok: false, why: 'Play this card as a resource.' };
      if (DUEL && d.mythic) return { ok: false, why: 'Mythic raid cards do nothing in the Arena. You can still play it as a resource.' };
      const myTurn = isActive(p);
      if (!myTurn) {
        const inst = d.type === 'ability' && d.speed === 'instant';
        if (!(inst && (g.window || (g.react && reactMatch(d, p, g.react))))) return { ok: false, why: d.speed === 'instant' && TEAMS && !d.react ? 'Instants can be played on your turn.' : d.speed === 'instant' ? (d.react ? `Instants can be played on your turn or in response to a boss card. This one can also React ${RB.REACT[d.react]}.` : 'Instants can be played on your turn or in response to a boss card.') : 'You can only play this on your turn.' };
      }
      { const k = costOf(p, d); if (available(p) < k) return { ok: false, why: `Needs ${k} resource${k === 1 ? '' : 's'} (you have ${available(p)}).` }; }
      if (hasKw(d, 'unique') && d.type === 'ally' && p.allies.some(a => a.id === d.id)) return { ok: false, why: 'Unique: you already have one in play.' };
      if (d.reactOnly && !(g.react && reactMatch(d, p, g.react))) return { ok: false, why: `Play this ${RB.REACT[d.react]}.` }; // #161
      if ((d.type === 'weapon' || d.type === 'armor') && !canEquip(p, d)) return { ok: false, why: `${RB.CLASSES[HEROES[p.heroId].cls].name}s can't use ${d.type === 'weapon' ? d.wtype + 's' : d.atype + ' armor'}.` };
      if (d.type === 'master' && p.hero.master) return { ok: false, why: 'You are already a Master Hero.' };
      if (d.target && d.target !== 'none') {
        const ts = targetsFor(d.target, p);
        if (!ts.length && d.type === 'ability') return { ok: false, why: 'There is no valid target.' };
      }
      return { ok: true };
    }
    // Sunscorch Unearth N: pay N to play a card from your discard pile again (on your turn; a React Instant also when its trigger happens)
    function canUnearth(p, inst) {
      const d = C[inst.id];
      if (!d || !d.unearth || !p.grave.includes(inst)) return { ok: false, why: 'This card can\'t be Unearthed.' };
      if (g.over || p.hero.dead) return { ok: false, why: 'Not now.' };
      if (!isActive(p) && !(d.type === 'ability' && d.speed === 'instant' && (g.window || (g.react && reactMatch(d, p, g.react))))) return { ok: false, why: 'You can Unearth on your turn (a React Instant also when its trigger happens).' };
      const k = unearthCost(p, d);
      if (available(p) < k) return { ok: false, why: `Unearth needs ${k} resource${k === 1 ? '' : 's'} (you have ${available(p)}).` };
      if (hasKw(d, 'unique') && d.type === 'ally' && p.allies.some(a => a.id === d.id)) return { ok: false, why: 'Unique: you already have one in play.' };
      if ((d.type === 'weapon' || d.type === 'armor') && !canEquip(p, d)) return { ok: false, why: 'Your hero can\'t use this.' };
      if (d.target && d.target !== 'none' && d.type === 'ability' && !targetsFor(d.target, p).length) return { ok: false, why: 'There is no valid target.' };
      return { ok: true };
    }
    const unearthable = p => p.grave.filter((c, i) => C[c.id] && C[c.id].unearth && p.grave.findIndex(x => x.id === c.id) === i && canUnearth(p, c).ok);
    function needsTarget(inst) { const d = C[inst.id]; return d.target && d.target !== 'none' && targetsFor(d.target).length ? d.target : null; }

    /* ---------- actions ---------- */
    async function playResource(p, inst) { return asP(p, () => playResource0(p, inst)); }
    async function playResource0(p, inst) {
      if (!isActive(p) || p.resPlayed) return false;
      const i = p.hand.indexOf(inst); if (i < 0) return false;
      if (!canResource(p, inst)) return false; // #125: only RB.SPARE_RES (4) cards that aren't lands, quests or locations per fight
      p.hand.splice(i, 1);
      const d = C[inst.id];
      if (d.type === 'land') {
        p.res.push({ c: inst, ex: false, land: true });
        log(`${pdef(p).name} settles ${d.name}.`, 'play');
        p.resPlayed = true;
        await H.anim('resource', { p: p.idx, id: inst.id });
        H.update();
        if (d.onLand && !g.over) { await d.onLand(api, p); H.update(); }
        return true;
      }
      if (d.type === 'location') {
        const old = p.res.find(r => r.loc); if (old) old.loc = false;
        p.res.push({ c: inst, ex: false, loc: true, used: false });
        log(`${pdef(p).name} claims ${d.name}.`, 'play');
      } else if (d.type === 'quest') {
        p.res.push({ c: inst, ex: false, quest: true, done: false, mk: g.minionsKilled });
        log(`${pdef(p).name} takes up the quest: ${d.name}.`, 'play');
      } else {
        p.res.push(d.kinRes ? { c: inst, ex: false, kin: true } : { c: inst, ex: false }); // #161 Kindred Spirit stays face up
        p.spareRes++;
        log(`${pdef(p).name} plays a card as a resource (${p.spareRes} of ${RB.SPARE_RES} that aren't lands).`, '');
      }
      p.resPlayed = true;
      await H.anim('resource', { p: p.idx });
      H.update();
      return true;
    }
    // #138: on your turn you may throw a card from your hand onto your discard pile, to make room for next turn's draw
    async function discardCard(p, inst) {
      if (!isActive(p)) return { ok: false, why: 'You can only discard on your own turn.' };
      const i = p.hand.indexOf(inst); if (i < 0) return { ok: false };
      p.hand.splice(i, 1); p.grave.push(inst);
      log(`${pdef(p).name} discards ${C[inst.id].name}.`, 'loss');
      H.update();
      return { ok: true };
    }
    // #125: lands, quests and locations can always become resources; any other card only RB.SPARE_RES times a fight
    function spareLeft(p) { return Math.max(0, RB.SPARE_RES - (p.spareRes || 0)); }
    function canResource(p, inst) { const t = C[inst.id].type; return t === 'land' || t === 'quest' || t === 'location' || cfg.noLands || spareLeft(p) > 0; }
    async function playCard(p, inst, target, opts) { return asP(p, () => playCard0(p, inst, target, opts)); }
    async function playCard0(p, inst, target, opts) {
      opts = opts || {};
      const ok = opts.unearth ? canUnearth(p, inst) : opts.free ? { ok: !g.over && !p.hero.dead } : canPlay(p, inst);
      if (!ok.ok) return ok;
      const d = C[inst.id];
      const tk = needsTarget(inst);
      if (tk && (!target || !targetsFor(tk, p).some(t => same(t, target)))) return { ok: false, why: 'Choose a target.' };
      const zone = opts.unearth || opts.free ? p.grave : p.hand;
      const i = zone.indexOf(inst); if (i < 0) return { ok: false, why: opts.unearth || opts.free ? 'Card not in your discard pile.' : 'Card not in hand.' };
      zone.splice(i, 1);
      if (opts.unearth || opts.free) { inst.gone = true; if (opts.unearth) { pay(p, unearthCost(p, d)); p.unearthed++; } }
      else pay(p, costOf(p, d));
      if (d.type === 'ability') p.abTurn = (p.abTurn || 0) + 1;
      if ((d.type === 'weapon' || d.type === 'armor') && p.quickChange) p.quickChange = 0;
      g.stats.cardsPlayed++;
      const ctx = { p, target, card: inst };
      await H.anim('play', { p: p.idx, id: inst.id, holo: inst.holo, target: target ? refId(target) : null });
      log(`${pdef(p).name} ${opts.unearth ? 'unearths' : opts.free ? 'plays again' : 'plays'} ${d.name}${target ? ' on ' + nameOf(target) : ''}.`, 'play');
      if (opts.unearth) for (const e of gear(p)) { const gd = C[e.c.id]; if (gd.onUnearth && !g.over) await gd.onUnearth(api, p); }
      switch (d.type) {
        case 'ally': {
          const a = { uid: inst.uid, id: inst.id, c: inst, damage: 0, ex: false, sick: true, atkB: 0, hpB: 0, tmp: 0, frozen: false, token: null };
          a.sick = !allyKw(p, a, 'ferocity');
          if ((perkIs(p, 'firstAlly') || perkIs(p, 'firstFero')) && !p.hero.petUsed) {
            p.hero.petUsed = true;
            if (perkIs(p, 'firstAlly')) { a.atkB += 1; a.hpB += 1; log(`${petName(p)} bounds alongside ${d.name}: +1 ATK and +1 health.`, 'def'); }
            else { a.sick = false; log(`${petName(p)} rouses ${d.name}: it can attack right away.`, 'def'); }
          }
          p.stats.allies = (p.stats.allies || 0) + 1;
          p.allies.push(a); H.update();
          await H.anim('summon', { ref: a.uid });
          if (d.onEnter) await d.onEnter(api, ctx);
          break;
        }
        case 'ability':
          await d.run(api, ctx);
          bury(p, inst);
          for (const e of gear(p)) { const gd = C[e.c.id]; if (gd.onAbility && !g.over) await gd.onAbility(api, p); }
          break;
        case 'weapon':
          if (p.weapon) bury(p, p.weapon.c);
          p.weapon = { c: inst, ex: false, atkB: 0 };
          if (d.onEnter) await d.onEnter(api, ctx);
          for (const e of [...p.items]) { const gd = C[e.c.id]; if (gd.onGear && !g.over) await gd.onGear(api, p); }
          break;
        case 'armor':
          if (p.armor[d.slot]) bury(p, p.armor[d.slot].c);
          p.armor[d.slot] = { c: inst, ex: false };
          if (d.onEnter) await d.onEnter(api, ctx);
          for (const e of [...p.items]) { const gd = C[e.c.id]; if (gd.onGear && !g.over) await gd.onGear(api, p); }
          break;
        case 'item':
          if (d.grow) { plantSeed(p, inst.id, inst); break; } // Wildbloom: a seed card is planted, not equipped
          p.items.push({ c: inst, ex: false });
          if (d.onEnter) await d.onEnter(api, ctx);
          break;
        case 'master':
          p.hero.master = inst.id; p.hero.powerUsed = true;
          log(`${HEROES[p.heroId].name} ascends as ${d.name}!`, 'win');
          await H.anim('master', { p: p.idx, id: inst.id });
          break;
      }
      H.update();
      return { ok: true };
    }
    function canAttackWith(p, who) {
      if (!isActive(p) || g.over) return false;
      if (who === 'hero') {
        if (p.hero.ex || p.hero.dead) return false;
        return true; // a basic attack needs no weapon and no resources
      }
      const a = who; return p.allies.includes(a) && !a.ex && !a.sick && !a.frozen && allyAtk(p, a) > 0;
    }
    function heroAttackValue(p, useWeapon) { return heroAtk(p) + (useWeapon && p.weapon ? weaponAtk(p) : basicAtk(p)); }
    async function attack(p, who, target) { return asP(p, () => attack0(p, who, target)); }
    async function attack0(p, who, target) {
      if (!canAttackWith(p, who)) return { ok: false, why: 'That character can\'t attack right now.' };
      if (!attackTargets(p, who).some(t => same(t, target))) return { ok: false, why: guardians().length && target.t === 'boss' ? 'A Guardian protects the boss — defeat it first.' : g.boss.flying && target.t === 'boss' ? `${raid.short} is in the air — only Volley and Skyward attacks can reach him.` : 'Invalid target.' };
      let atk, longrange = false, attackerT, onAttack = null, wname = '', ironHide = 0;
      if (who === 'hero') {
        const useW = p.weapon && !p.weapon.ex && available(p) >= strikeCost(p);
        if (useW) { const wd = C[p.weapon.c.id]; atk = heroAttackValue(p, true); pay(p, strikeCost(p)); p.weapon.ex = true; p.wAttacks = (p.wAttacks || 0) + 1; longrange = hasKw(wd, 'longrange'); onAttack = wd.onAttack; wname = ` with ${wd.name}`; }
        if (!useW) { atk = heroAttackValue(p, false); wname = ' (basic attack)'; }
        const ram = perkIs(p, 'firstAtk'); if (ram && !p.hero.petUsed) { p.hero.petUsed = true; atk += ram.n; log(`${petName(p)} charges in with ${pdef(p).name}: +${ram.n} damage.`, 'def'); }
        p.hero.ex = true;
        ironHide = (HEROES[p.heroId].ironHide && !p.hero.master) ? HEROES[p.heroId].ironHide : 0;
        attackerT = T.hero(p);
      } else {
        atk = allyAtk(p, who); who.ex = true; longrange = allyKw(p, who, 'longrange'); attackerT = T.ally(p, who); if (allyDef(who).onAttack) { const ad = allyDef(who), me = who; onAttack = (E, c) => ad.onAttack(E, Object.assign({ a: me }, c)); }
      }
      if (target.t === 'hero' || target.t === 'ally') { await pvpHit(p, who, attackerT, target, atk, longrange, onAttack, wname, ironHide); H.update(); return { ok: true }; }
      log(`${nameOf(attackerT)} attacks ${nameOf(target)}${wname}.`, 'atk');
      await H.anim('attack', { from: refId(attackerT), to: refId(target) });
      const back = Math.max(0, (longrange ? 0 : target.t === 'boss' ? raid.retaliation + (g.boss.retalBonus || 0) : minAtk(target.m)) - ironHide);
      await dmg(target, atk, { p, kind: who === 'hero' ? 'hero' : 'ally' });
      if (back > 0 && isAlive(attackerT) && !g.over) await dmg(attackerT, back, { kind: target.t === 'boss' ? 'boss' : 'minion' });
      if (onAttack && !g.over) await onAttack(api, { p, defender: target });
      H.update();
      return { ok: true };
    }
    // #PvP: a hero or ally attacks an enemy player's hero or ally. The defenders' Bulwark allies may cover, their React
    // cards may answer, and the defender hits back (an ally with its ATK, a hero with its weapon's strike back).
    async function pvpHit(p, who, attackerT, target, atk, longrange, onAttack, wname, ironHide) {
      let defT = target;
      const attDef = who === 'hero' ? null : allyDef(who), aName = nameOf(attackerT);
      const cv = await chooseCover(target, atk, aName, attDef, false);
      if (cv) {
        cv.a.ex = true; defT = cv;
        log(`${allyDef(cv.a).name} covers ${nameOf(target)}!`, 'def');
        if (allyDef(cv.a).onCover && !g.over) await asP(cv.p, () => allyDef(cv.a).onCover(api, { p: cv.p, a: cv.a, att: attackerT }));
        if (g.over || !isAlive(attackerT)) return;
      }
      log(`${aName} attacks ${nameOf(defT)}${wname}.`, 'atk');
      await H.anim('attack', { from: refId(attackerT), to: refId(defT) });
      const rctx = { attacker: aName, atk, defT, isBoss: who === 'hero', attackerDef: attDef, attT: attackerT, pvp: true };
      await reactWindow(rctx);
      if (g.over || !isAlive(defT)) return;
      if (rctx.cancel || !isAlive(attackerT)) { if (rctx.cancel) await H.anim('banner', { text: 'Attack cancelled', kind: 'def' }); return; }
      if (defT.t === 'hero' && shrouded(defT.p)) { log(`${pdef(defT.p).name} slips into the shadows — the attack misses!`, 'def'); await H.anim('banner', { text: 'Missed!', kind: 'def' }); return; }
      let back = 0;
      if (!longrange) {
        if (defT.t === 'ally') back = allyAtk(defT.p, defT.a) + (allyDef(defT.a).thorns || 0);
        else {
          const q = defT.p;
          if (q.weapon && !q.weapon.ex && available(q) >= strikeCost(q)) {
            let yes;
            if (g.settings.autoDefend || q.auto || cfg.allAuto || !H.ask) yes = RB.AI.chooseStrikeBack(api, q);
            else yes = await H.ask('strikeBack', { p: q, attacker: aName });
            if (yes) { back = heroAttackValue(q, true); pay(q, strikeCost(q)); q.weapon.ex = true; log(`${pdef(q).name} strikes back with ${C[q.weapon.c.id].name}.`, 'def'); }
          } else if (heroAtk(q) > 0) back = heroAtk(q);
        }
        back = Math.max(0, back - ironHide);
      }
      const before = defT.t === 'ally' ? hpOf(defT) : 0;
      const dealt = await dmg(defT, atk, { p, kind: who === 'hero' ? 'hero' : 'ally' });
      if (defT.t === 'ally' && attDef && hasKw(attDef, 'crushing') && dealt > before && !defT.p.hero.dead && !g.over) {
        const over = dealt - before; log(`${aName} crushes through: ${over} damage carries on to ${pdef(defT.p).name}.`, 'atk');
        await dmg(T.hero(defT.p), over, { p, kind: 'effect' });
      }
      if (back > 0 && !g.over && isAlive(attackerT)) await dmg(attackerT, back, { p: defT.p, kind: defT.t === 'hero' ? 'hero' : 'ally' });
      if (onAttack && !g.over) await onAttack(api, { p, defender: defT });
    }
    async function usePower(p, target) { return asP(p, () => usePower0(p, target)); }
    async function usePower0(p, target) {
      const hd = HEROES[p.heroId];
      if (!isActive(p) || p.hero.powerUsed || p.hero.master || p.hero.dead) return { ok: false, why: 'Your hero power has already been used.' };
      const pw = hd.power;
      if (pw.target && pw.target !== 'none' && (!target || !targetsFor(pw.target, p).some(t => same(t, target)))) return { ok: false, why: 'Choose a target.' };
      p.hero.powerUsed = true;
      log(`${hd.name} unleashes ${pw.name}!`, 'win');
      await H.anim('power', { p: p.idx, name: pw.name, target: target ? refId(target) : null });
      await pw.run(api, { p, target });
      H.update();
      return { ok: true };
    }
    function questReady(p, r) { const d = C[r.c.id]; return r.quest && !r.done && (!d.cond || d.cond(api, p, r)) && available(p) >= (d.qcost || 0); }
    async function completeQuest(p, r) { return asP(p, () => completeQuest0(p, r)); }
    async function completeQuest0(p, r) {
      if (!isActive(p) || !questReady(p, r)) return { ok: false, why: 'This quest can\'t be completed yet.' };
      const d = C[r.c.id];
      pay(p, d.qcost || 0);
      // #128: a repeatable quest stays face up and starts counting again from now
      if (d.repeat) { r.base = g.minionsKilled; r.times = (r.times || 0) + 1; } else r.done = true;
      log(`${pdef(p).name} completes ${d.name}${r.times > 1 ? ` again (${r.times} times)` : ''}!`, 'win');
      await H.anim('quest', { p: p.idx, id: d.id });
      await d.reward(api, { p });
      H.update();
      return { ok: true };
    }
    const drawBlocked = p => p.hand.length >= 10 ? 'Your hand is full (10 cards), so the card would be thrown away.' : (!p.deck.length && !p.grave.length) ? 'You have no cards left to draw.' : null;
    function locationReady(p, r) { return r && r.loc && !r.used && available(p) >= C[r.c.id].lcost && !(C[r.c.id].draws && drawBlocked(p)) && (!C[r.c.id].lready || C[r.c.id].lready(api, p)); }
    async function useLocation(p, r, target) { return asP(p, () => useLocation0(p, r, target)); }
    async function useLocation0(p, r, target) {
      if (!isActive(p) || !locationReady(p, r)) return { ok: false, why: 'The location can\'t be used right now.' };
      const d = C[r.c.id];
      if (d.ltarget && (!target || !targetsFor(d.ltarget, p).some(t => same(t, target)))) return { ok: false, why: 'Choose a target.' };
      pay(p, d.lcost); r.used = true;
      log(`${pdef(p).name} uses ${d.name}.`, 'play');
      await d.lrun(api, { p, target });
      H.update();
      return { ok: true };
    }
    function itemReady(p, e) { const d = C[e.c.id]; return d.use && !e.ex && available(p) >= d.use.cost && (!d.use.ready || d.use.ready(api, p)) && (d.use.target === 'none' || !d.use.target || targetsFor(d.use.target, p).length); }
    async function useItem(p, e, target) { return asP(p, () => useItem0(p, e, target)); }
    async function useItem0(p, e, target) {
      const d = C[e.c.id];
      if (!isActive(p) || !itemReady(p, e)) return { ok: false, why: 'This item can\'t be used right now.' };
      if (d.use.target && d.use.target !== 'none' && (!target || !targetsFor(d.use.target, p).some(t => same(t, target)))) return { ok: false, why: 'Choose a target.' };
      pay(p, d.use.cost);
      if (d.use.destroy) p.items.splice(p.items.indexOf(e), 1);
      if (d.use.exhaust) e.ex = true;
      log(`${pdef(p).name} uses ${d.name}.`, 'play');
      await d.urun(api, { p, target });
      // #78: a used-up item reaches the discard only after its effect, so "destroy this to draw" can't reshuffle and redraw itself
      if (d.use.destroy) bury(p, e.c);
      H.update();
      return { ok: true };
    }

    /* ---------- turn flow ---------- */
    async function startHeroTurn() {
      const p = g.players[g.turn];
      g.phase = 'start';
      p.res.forEach(r => { r.ex = false; if (r.loc) r.used = false; });
      p.allies.forEach(a => { if (a.frozen) { a.frozen = false; a.ex = true; } else a.ex = false; a.sick = false; a.tmp = 0; });
      p.hero.ex = false; p.hero.tempAtk = 0; p.hero.elusive = false; p.hero.taunt = false;
      gear(p).forEach(e => e.ex = false);
      p.tempRes = 0; p.resPlayed = false; p.bailed = false; p.abTurn = 0; p.quickChange = 0; p.bloomDrew = false; p.unearthDrew = false;
      if (g.boss.mark && g.boss.mark.by === p.idx) g.boss.mark = null;
      H.update();
      await H.anim('turn', { p: p.idx, name: p.name, hero: pdef(p).name });
      log(`— ${pdef(p).name}'s turn (round ${g.round}) —`, 'turn');
      // #PvP: going second is a disadvantage, so the second team's heroes draw an extra card on their first turn
      if (TEAMS && g.round === 1 && (FFA ? false : p.team !== g.firstTeam) && RB.PVP_SECOND_BONUS !== 0) { log(`${pdef(p).name} goes second: draws an extra card and gets +1 resource this turn.`, 'def'); await draw(p, 1); p.tempRes += 1; }
      if (p.hero.stunNext) { p.hero.stunNext = false; p.hero.ex = true; log(`${pdef(p).name} is stunned and can't attack this turn.`, 'loss'); }
      await draw(p, g.drawPerTurn);
      // Arena fatigue goes straight past wards and armor (otherwise a well-armored hero could hold out forever)
      if (DUEL && !FFA && g.round >= RB.PVP_FATIGUE && !p.hero.dead) { const k = (g.round - RB.PVP_FATIGUE + 1) * (RB.PVP_FATIGUE_STEP || 2); p.hero.damage += k; log(`Arena fatigue: ${pdef(p).name} loses ${k} health (${Math.max(0, heroHp(p))} left).`, 'boss'); await H.anim('dmg', { ref: 'hero' + p.idx, amount: k, kind: 'effect' }); H.update(); await checkDeath(T.hero(p), {}); if (g.over) return; if (p.hero.dead) return endHeroTurn(); }
      // #164 Disease: each stack deals 1 damage at the start of its owner's turn
      if (p.hero.disease > 0 && !p.hero.dead) { log(`Disease: ${pdef(p).name} takes ${p.hero.disease} damage.`, 'boss'); await dmg(T.hero(p), p.hero.disease, { kind: 'effect', disease: true }); if (g.over) return; }
      for (const a of [...p.allies]) if (a.disease > 0 && p.allies.includes(a)) { await dmg(T.ally(p, a), a.disease, { kind: 'effect', disease: true }); if (g.over) return; }
      if (p.hero.petRes) { p.tempRes += p.hero.petRes; log(`${petName(p)} brings a tailwind: +${p.hero.petRes} resource this turn.`, 'def'); p.hero.petRes = 0; H.update(); }
      { const q = perkIs(p, 'trickle'); if (q && p.hero.petN < q.n && p.hero.damage > 0) { p.hero.petN++; await heal(T.hero(p), 1); } }
      if (p.hero.master && C[p.hero.master].mstart) await C[p.hero.master].mstart(api, p);
      { const hd0 = HEROES[p.heroId]; if (hd0 && hd0.heroStart && !p.hero.dead) { await hd0.heroStart(api, p); if (g.over) return; } }
      if (WK && WK.heroStart && !p.hero.dead) { await WK.heroStart(api, p); if (g.over) return; } // Six Paths: class traits (Warlock: Fel Vigor)
      for (const a of [...p.allies]) { const d = allyDef(a); if (d.start && p.allies.includes(a)) await d.start(api, p, a); if (g.over) return; }
      // #103 Tend: each Tend ally heals 1 from its hero's most wounded friend (hero or ally)
      for (const a of [...p.allies]) {
        if (!(hasKw(allyDef(a), 'tend') || a.tend) || !p.allies.includes(a) || p.hero.dead) continue;
        const pool = [T.hero(p), ...p.allies.map(x => T.ally(p, x))].filter(t => maxHpOf(t) - hpOf(t) > 0);
        if (!pool.length) continue;
        const t = pool.reduce((x, y) => (maxHpOf(y) - hpOf(y)) * (y.t === 'hero' ? 1.3 : 1) > (maxHpOf(x) - hpOf(x)) * (x.t === 'hero' ? 1.3 : 1) ? y : x);
        log(`${allyDef(a).name} tends ${nameOf(t)}.`, 'def'); await heal(t, 1 + itemSum(p, 'tendPlus')); if (g.over) return;
      }
      for (const e of [...p.items]) { const d = C[e.c.id]; if (d.start) await d.start(api, p); if (g.over) return; }
      for (const e of [p.weapon, ...Object.values(p.armor)].filter(Boolean)) { const d = C[e.c.id]; if (d.start && !p.hero.dead) await d.start(api, p); if (g.over) return; } // #161
      // Wildbloom: seeds lose a pip each turn (more with Bloomcaller Druids and Oriel), and bloom at zero
      if (p.seeds.length && !p.hero.dead) { await growSeeds(p, 1 + p.allies.reduce((s, a) => s + (allyDef(a).extraGrow || 0), 0), true); if (g.over) return; }
      for (const ev of [...g.boss.events]) { const d = BC[ev.id]; if (d.heroStart) await d.heroStart(api, p); if (g.over) return; }
      if (p.hero.dead) return endHeroTurn();
      g.phase = 'main';
      H.update();
      if (p.auto || cfg.allAuto) { await RB.AI.playTurn(api, p); if (!g.over && g.phase === 'main' && g.players[g.turn] === p) await endHeroTurn(); }
    }
    async function endHeroTurn() {
      if (g.over) return;
      const p = g.players[g.turn];
      p.hero.tempAtk = 0; p.allies.forEach(a => a.tmp = 0); p.tempRes = 0;
      g.phase = 'end';
      g.stats.turns++;
      let nxt = g.turn + 1;
      while (nxt < g.players.length && g.players[nxt].hero.dead) nxt++;
      if (TEAMS) { nxt = nextSeat(g.turn); if (nxt < 0) nxt = g.players.length; }
      if (nxt >= g.players.length) { if (DUEL) await roundEnd(); else await bossTurn(); return; }
      g.turn = nxt;
      await startHeroTurn();
    }
    // #PvP duels have no boss turn: the round simply starts again with the first hero still standing
    async function roundEnd() {
      g.players.forEach(p => p.threat = 0);
      g.round++;
      // free-for-all: everyone tires at the same moment, at the start of the round. Turn-by-turn fatigue made the last seat win
      // most games (the others ran out of health first). The healthiest hero is never finished off by fatigue.
      if (FFA && DUEL && g.round >= RB.PVP_FATIGUE) {
        const k = (g.round - RB.PVP_FATIGUE + 1) * (RB.PVP_FATIGUE_STEP || 2), live = allAlive();
        for (const p of live) { p.hero.damage += k; await H.anim('dmg', { ref: 'hero' + p.idx, amount: k, kind: 'effect' }); }
        log(`Arena fatigue: every hero loses ${k} health.`, 'boss'); H.update();
        const order = live.slice().sort((a, b) => heroHp(a) - heroHp(b) || a.idx - b.idx), top = order[order.length - 1];
        if (top && heroHp(top) <= 0) top.hero.damage = heroMax(top) - 1;
        for (const p of order) { await checkDeath(T.hero(p), {}); if (g.over) return; }
      }
      if (FFA) g.rot = ((g.rot || 0) + 1) % g.players.length;
      g.turn = TEAMS ? firstSeat() : g.players.findIndex(p => !p.hero.dead);
      H.update();
      await startHeroTurn();
    }
    async function reactionWindow(card) {
      if (g.over) return;
      let guard = 0;
      while (guard++ < 6) {
        const responders = allAlive().filter(p => p.hand.some(c => C[c.id].type === 'ability' && C[c.id].speed === 'instant' && !C[c.id].reactOnly && available(p) >= C[c.id].cost));
        if (!responders.length) return;
        g.window = true;
        let choice = null;
        // #129: only pause for a player when one of their Instants actually changes this card; list only those cards
        const helpful = {}; let minionOpt = false;
        const humans = responders.filter(p => !p.auto && !cfg.allAuto).filter(p => {
          let any = false;
          for (const c of p.hand) { const h = RB.AI.instantHelps(api, p, c, card, g.instMinionAsked); if (h) { helpful[c.uid] = h; any = true; if (h === 'minion') minionOpt = true; } }
          return any;
        });
        const bots = responders.filter(p => p.auto || cfg.allAuto);
        for (const p of bots) { choice = RB.AI.chooseInstant(api, p, card); if (choice) break; }
        if (!choice && humans.length && H.ask && g.settings.pauseForInstants) {
          if (minionOpt) g.instMinionAsked = true; // stuns for minions on the table are offered once per boss turn
          choice = await H.ask('instant', { card, players: humans, helpful });
        }
        if (!choice) { g.window = false; return; }
        const r = await playCard(choice.p, choice.inst, choice.target);
        g.window = false;
        if (!r.ok) return;
        if (g.over) return;
      }
      g.window = false;
    }
    // #99 React: an Instant with a printed trigger can answer an attack before it lands
    function reactMatch(d, p, ctx) {
      if (!d.react || !ctx || !ctx.defT) return false;
      if (d.react === 'hero') return ctx.defT.t === 'hero' && ctx.defT.p === p;
      if (d.react === 'friendHero') return ctx.defT.t === 'hero';
      if (d.react === 'friend') return ctx.defT.t === 'hero' || ctx.defT.t === 'ally';
      if (d.react === 'strike') return !!ctx.isBoss;
      if (d.react === 'minion') return !ctx.isBoss && !!ctx.attT; // #161
      return false;
    }
    function reactTarget(d, ctx) {
      if (!d.target || d.target === 'none') return null;
      if (d.target === 'friendlyHero') return ctx.defT.t === 'hero' ? T.hero(ctx.defT.p) : null;
      if (d.target === 'friendly') return ctx.defT;
      return null;
    }
    function reactOptions(ctx, who) {
      const out = [];
      who = who || (TEAMS && ctx.defT && ctx.defT.p ? mates(ctx.defT.p) : alive());
      for (const p of who) for (const c of p.hand) {
        const d = C[c.id];
        if (d.type !== 'ability' || d.speed !== 'instant' || !reactMatch(d, p, ctx) || available(p) < d.cost) continue;
        const target = reactTarget(d, ctx);
        if (d.target && d.target !== 'none' && !target) continue;
        out.push({ p, inst: c, target });
      }
      // Sunscorch: a React Instant in the discard pile can be Unearthed when its trigger happens
      for (const p of who) for (const c of p.grave) {
        const d = C[c.id];
        if (!d.unearth || d.type !== 'ability' || d.speed !== 'instant' || !reactMatch(d, p, ctx) || available(p) < unearthCost(p, d)) continue;
        if (out.some(o => o.p === p && o.inst.id === c.id)) continue;
        const target = reactTarget(d, ctx);
        if (d.target && d.target !== 'none' && !target) continue;
        out.push({ p, inst: c, target, unearth: true });
      }
      return out;
    }
    async function reactWindow(ctx) { if (TEAMS && ctx.defT && ctx.defT.p) return asP(ctx.defT.p, () => reactWindow0(ctx)); return reactWindow0(ctx); }
    async function reactWindow0(ctx) {
      if (g.over || !isAlive(ctx.defT)) return;
      const opts = reactOptions(ctx);
      if (!opts.length) return;
      const bot = o => o.p.auto || cfg.allAuto;
      let choice = RB.AI.chooseReact(api, ctx, opts.filter(bot));
      const humans = opts.filter(o => !bot(o));
      if (!choice && humans.length && H.ask && g.settings.pauseForInstants && RB.AI.chooseReact(api, ctx, humans, true)) choice = await H.ask('react', { ctx, options: humans });
      if (!choice || g.over) return;
      g.react = ctx;
      log(`${pdef(choice.p).name} reacts!`, 'def');
      await playCard(choice.p, choice.inst, choice.target, choice.unearth ? { unearth: true } : undefined);
      g.react = null;
    }
    // #101 Omens
    async function revealOmen() {
      const B = g.boss;
      if (!B.omens.length) B.omens = shuffle(B.omenGrave.splice(0), rnd);
      if (!B.omens.length) return;
      const id = B.omens.pop(), oc = BC[id]; B.omenRound = g.round;
      log(`Omen — ${oc.name}: ${oc.text}`, 'boss');
      await H.anim('omen', { id });
      await oc.run(api);
      B.omenGrave.push(id);
      // keep three omens in view: a fresh shuffle goes underneath what is left
      if (B.omens.length < 3 && B.omenGrave.length) B.omens = shuffle(B.omenGrave.splice(0), rnd).concat(B.omens);
      H.update();
    }
    async function bossTurn() {
      if (g.over) return;
      g.phase = 'boss';
      const B = g.boss;
      H.update();
      await H.anim('bossTurn', { name: raid.short });
      log(`— ${raid.short}'s turn —`, 'turn');
      B.minions.forEach(m => { m.ex = false; m.sick = false; });
      B.struck = false; // the boss's own strike is still to come (the AI keeps a Bulwark ally back for it)
      g.instMinionAsked = false; // #129
      // fix-sim: Enrage. From round ENRAGE the boss hits 1 harder every round, so a fight can never stall forever
      if (g.round >= (B.enrageAt || RB.ENRAGE_ROUND)) {
        B.enrage = (B.enrage || 0) + 1; B.strikeBonus += 1;
        log(B.enrage === 1 ? `${raid.short} becomes ENRAGED! Its strikes grow 1 stronger every round and can no longer be intercepted by Bulwark allies.` : `${raid.short}'s rage grows: strikes +${B.enrage}.`, 'boss');
        if (B.enrage === 1) await H.anim('banner', { text: `${raid.short} is enraged!`, kind: 'boss' });
      }
      B.risen = 0; // #114: how much the gauge has risen this boss turn (raid.riseCap limits it)
      if (raid.counter && !B.flying) {
        const k = raid.counterPerTurn || 1;
        B.counter += k; B.risen += k;
        counterLog(k);
        H.update(); await H.anim('counter', { value: B.counter, max: raid.counter.max, delta: k });
        if (B.counter >= raid.counter.max) { B.counter = 0; await raid.counter.onMax(api); counterReset(); H.update(); if (g.over) return; }
      }
      { const st = stageNow(); if (st && st.rule && st.rule.bossTurn) { await st.rule.bossTurn(api); H.update(); if (g.over) return; } }
      if (raid.bossTurn) { await raid.bossTurn(api); H.update(); if (g.over) return; } // #164: raid- or dungeon-wide effect every boss turn (fire, wind, traps)
      if (B.flying && raid.flight && raid.flight.strafe) {
        log(`${raid.short} strafes the party from the air!`, 'boss'); await H.anim('banner', { text: 'Strafing run', kind: 'boss' });
        for (const h of alive()) await dmg(T.hero(h), raid.flight.strafe, { kind: 'boss' });
        if (g.over) return;
      }
      // #101: omens come every boss turn for 3–4 heroes, every other boss turn for 2, every third for a solo hero
      if (B.omens.length && api.omenDue(g.round)) { await revealOmen(); if (g.over) return; }
      let fracCard = 0; if (!D && B.cardFrac) { B.cardAcc = (B.cardAcc || 0) + B.cardFrac; if (B.cardAcc >= 0.999) { B.cardAcc -= 1; fracCard = 1; } }
      const k = D ? flipCount() : B.cardsPerTurn + fracCard + Math.max(0, (RACE ? Math.min(alive().length, FFA ? RB.FFA_RACE_ATK_SEATS || 1 : RB.RACE_ATK_SEATS || 2) : alive().length) - 1); // (#PvP race: the boss acts as against one team)
      if (D) log(`${raid.short} is level ${B.level}: flips ${k} card${k > 1 ? 's' : ''}.`, 'boss');
      const drawBoss = () => { if (!B.deck.length) { B.deck = shuffle(B.grave.splice(0), rnd); log(`${raid.short}'s deck is reshuffled.`, 'boss'); } return B.deck.pop(); };
      if (cfg.bossPlayer && H.ask) {
        // #25: the player is the boss — keep a hand and choose which cards to play
        B.hand = B.hand || [];
        while (B.hand.length < k + 2 && (B.deck.length || B.grave.length)) B.hand.push(drawBoss());
        H.update();
        for (let i = 0; i < k && !g.over && B.hand.length; i++) {
          let idx = await H.ask('bossPick', { hand: B.hand.slice(), left: k - i });
          if (idx == null || !B.hand[idx]) idx = 0;
          const id = B.hand.splice(idx, 1)[0];
          await playBossCard(id);
          if (g.over) return;
        }
      } else for (let i = 0; i < k && !g.over; i++) {
        await playBossCard(drawBoss());
        if (g.over) return;
      }
      async function playBossCard(id) {
        const bc = BC[id];
        B.lastCard = id;
        log(`${raid.short} plays ${bc.name}: ${bc.text}`, 'boss');
        await H.anim('bossCard', { id });
        await reactionWindow(bc);
        if (g.over) return;
        if (bc.kind === 'event') { B.events.push({ id, turns: bc.turns }); H.update(); }
        else { await bc.run(api); B.grave.push(id); }
        H.update();
      }
      if (g.over) return;
      if (D) markHero();
      // minions attack (the boss holds back on the opening round)
      if (D ? B.turnsTaken === 0 : g.round === 1) { log(`${raid.short} is still taking your measure — no attacks this round.`, 'boss'); }
      else for (const m of [...B.minions]) {
        if (g.over) return;
        if (!B.minions.includes(m) || m.ex || m.sick) continue;
        if (m.stunned) { m.stunned = false; log(`${minDef(m).name} is stunned and can't attack.`, 'def'); continue; }
        if (minAtk(m) <= 0) continue;
        await minionAttack(m);
      }
      if (g.over) return;
      if (D ? B.turnsTaken > 0 : g.round > 1) {
        await bossStrike();
        // #117: on harder raids a big party draws extra strikes (see RB.RAID_DIFFS partyStrikes)
        const pv = B.partyStrikes ? (B.partyStrikes[alive().length - 1] || 0) : 0, fr = pv % 1;
        const xs = Math.floor(pv) + (fr && B.turnsTaken % Math.round(1 / fr) === 1 ? 1 : 0); // 0.5 = an extra strike every other boss turn
        for (let i = 0; i < xs && !g.over; i++) { log(`${raid.short} strikes again!`, 'boss'); await bossStrike(); }
      }
      B.turnsTaken++;
      if (g.over) return;
      // end of boss turn
      B.tempStrike = 0;
      if (B.flying && raid.flight) { B.flyTurns++; if (B.flyTurns >= raid.flight.turns) await land(); }
      if (g.over) return;
      B.events.forEach(e => e.turns--);
      B.events.filter(e => e.turns <= 0).forEach(e => B.grave.push(e.id));
      B.events = B.events.filter(e => e.turns > 0);
      g.players.forEach(p => p.threat = 0);
      g.round++;
      // free-for-all: everyone tires at the same moment, at the start of the round. Turn-by-turn fatigue made the last seat win
      // most games (the others ran out of health first). The healthiest hero is never finished off by fatigue.
      if (FFA && DUEL && g.round >= RB.PVP_FATIGUE) {
        const k = (g.round - RB.PVP_FATIGUE + 1) * (RB.PVP_FATIGUE_STEP || 2), live = allAlive();
        for (const p of live) { p.hero.damage += k; await H.anim('dmg', { ref: 'hero' + p.idx, amount: k, kind: 'effect' }); }
        log(`Arena fatigue: every hero loses ${k} health.`, 'boss'); H.update();
        const order = live.slice().sort((a, b) => heroHp(a) - heroHp(b) || a.idx - b.idx), top = order[order.length - 1];
        if (top && heroHp(top) <= 0) top.hero.damage = heroMax(top) - 1;
        for (const p of order) { await checkDeath(T.hero(p), {}); if (g.over) return; }
      }
      if (FFA) g.rot = ((g.rot || 0) + 1) % g.players.length;
      g.turn = TEAMS ? firstSeat() : g.players.findIndex(p => !p.hero.dead);
      H.update();
      await startHeroTurn();
    }
    // #100 Cover: any ready Bulwark ally in the party can take a hit meant for a friendly hero or ally.
    // Covering a teammate draws the boss's eye: the Bulwark's hero gains threat.
    function coverOptions(targetT, attackerDef, isBoss) {
      if (isBoss && g.boss.enrage) return []; // #78: an Enraged boss's strike goes straight past Bulwark allies
      if (attackerDef && hasKw(attackerDef, 'ambush')) return [];
      const out = [];
      // dungeons: the boss's mark means the marked hero faces it with only their own Bulwark allies
      for (const q of (D ? [targetT.p] : TEAMS ? mates(targetT.p) : alive())) for (const a of q.allies) {
        if (!allyKw(q, a, 'protector') || a.ex || a.frozen) continue;
        if (targetT.t === 'ally' && targetT.a === a) continue;
        out.push(T.ally(q, a));
      }
      return out;
    }
    async function chooseCover(targetT, atkVal, attackerName, attackerDef, isBoss) {
      const opts = coverOptions(targetT, attackerDef, isBoss);
      if (!opts.length) return null;
      // a player only decides for their own Bulwark allies; AI teammates decide for theirs
      const mine = opts.filter(t => !t.p.auto);
      if (!g.settings.autoDefend && H.ask && !cfg.allAuto && mine.length) {
        const v = await H.ask('cover', { attacker: attackerName, atk: atkVal, target: targetT, options: mine, attackerDef, isBoss });
        if (v != null && mine[v]) return mine[v];
        const rest = opts.filter(t => t.p.auto);
        return rest.length ? RB.AI.chooseCover(api, targetT, atkVal, rest, attackerDef, isBoss) : null;
      }
      return RB.AI.chooseCover(api, targetT, atkVal, opts, attackerDef, isBoss);
    }
    async function resolveEnemyAttack(attackerName, atkVal, targetT, attackerRef, isBoss, attackerDef) {
      let defT = targetT;
      if (targetT.t === 'hero' || targetT.t === 'ally') {
        const cv = await chooseCover(targetT, atkVal, attackerName, attackerDef, isBoss);
        if (cv) {
          cv.a.ex = true; defT = cv;
          if (cv.p !== targetT.p) { cv.p.threat += atkVal * 2; log(`${allyDef(cv.a).name} covers ${nameOf(targetT)}! The boss marks ${pdef(cv.p).name} as a threat.`, 'def'); }
          else log(`${allyDef(cv.a).name} covers ${nameOf(targetT)}!`, 'def');
          if (allyDef(cv.a).onCover && !g.over) await asP(cv.p, () => allyDef(cv.a).onCover(api, { p: cv.p, a: cv.a, att: isBoss ? T.boss() : T.minion(attackerRef) })); // #161
          if (g.over || (!isBoss && !g.boss.minions.includes(attackerRef))) return;
        }
      }
      log(`${attackerName} attacks ${nameOf(defT)}.`, 'boss');
      await H.anim('attack', { from: attackerRef === 'boss' ? 'boss' : attackerRef.uid || attackerRef, to: refId(defT), enemy: true });
      // #99 React: answer the attack before it lands
      const rctx = { attacker: attackerName, atk: atkVal, defT, isBoss: !!isBoss, attackerDef, attT: isBoss ? T.boss() : T.minion(attackerRef) };
      await reactWindow(rctx);
      if (g.over || !isAlive(defT)) return;
      if (rctx.cancel || (!isBoss && !g.boss.minions.includes(attackerRef))) { if (rctx.cancel) await H.anim('banner', { text: 'Attack cancelled', kind: 'def' }); return; } // #161 Siren's Lament / a React that kills the attacker
      if (defT.t === 'hero' && shrouded(defT.p)) { log(`${pdef(defT.p).name} slips into the shadows — the attack misses!`, 'def'); await H.anim('banner', { text: 'Missed!', kind: 'def' }); return; }
      // defender's counter-damage
      let back = 0;
      if (defT.t === 'ally') back = allyAtk(defT.p, defT.a) + (allyDef(defT.a).thorns || 0);
      else if (defT.t === 'hero') {
        const p = defT.p;
        if (p.weapon && !p.weapon.ex && available(p) >= strikeCost(p)) {
          let yes;
          if (g.settings.autoDefend || p.auto || cfg.allAuto || !H.ask) yes = RB.AI.chooseStrikeBack(api, p);
          else yes = await H.ask('strikeBack', { p, attacker: attackerName });
          if (yes) { back = heroAttackValue(p, true); pay(p, strikeCost(p)); p.weapon.ex = true; log(`${pdef(p).name} strikes back with ${C[p.weapon.c.id].name}.`, 'def'); }
        } else if (heroAtk(p) > 0) back = heroAtk(p);
      }
      const attackerT = isBoss ? T.boss() : T.minion(attackerRef);
      const before = defT.t === 'ally' ? hpOf(defT) : 0;
      g.curAtt = attackerT;
      const dealt = await dmg(defT, atkVal, { kind: isBoss ? 'boss' : 'minion', strike: isBoss });
      g.curAtt = null;
      // #103 Crushing: damage beyond a defending ally's health carries on to that ally's hero
      if (defT.t === 'ally' && attackerDef && hasKw(attackerDef, 'crushing') && dealt > before && !defT.p.hero.dead && !g.over) {
        const over = dealt - before;
        log(`${attackerName} crushes through: ${over} damage carries on to ${pdef(defT.p).name}.`, 'boss');
        await dmg(T.hero(defT.p), over, { kind: 'effect' });
      }
      if (back > 0 && !g.over && isAlive(attackerT)) {
        await dmg(attackerT, back, { p: defT.p, kind: defT.t === 'hero' ? 'hero' : 'ally' });
      }
    }
    function markedHero() { const m = g.boss.marked != null ? g.players[g.boss.marked] : null; return m && !m.hero.dead && !shrouded(m) ? m : null; }
    function markHero() {
      const cands = alive().filter(p => !shrouded(p)); if (!cands.length) { g.boss.marked = null; return; }
      const p = pick(cands); g.boss.marked = p.idx;
      log(`${raid.short} rolls the die and MARKS ${pdef(p).name}! Every dungeon attack this turn goes at them.`, 'boss');
      H.anim('banner', { text: `${pdef(p).name} is marked!`, kind: 'boss' }); H.update();
    }
    // `peek` is for screens that only describe who is likely to be hit: it must never draw from the shared random
    // sequence (the Instant prompt did, on the asked player's computer only, and online games drifted apart on a tie).
    function threatTarget(peek) {
      const cands = alive().filter(p => !shrouded(p));
      if (!cands.length) return null;
      const taunt = cands.filter(p => p.hero.taunt);
      if (taunt.length) return taunt[0];
      if (D && markedHero()) return markedHero();
      const top = Math.max(...cands.map(p => p.threat));
      const tied = cands.filter(p => p.threat === top);
      return tied.length === 1 ? tied[0] : peek ? null : pick(tied);
    }
    async function minionAttack(m) {
      const d = minDef(m);
      const heroes = alive().filter(p => !shrouded(p));
      const allies = allAllies().filter(t => !allyKw(t.p, t.a, 'elusive'));
      let target = null;
      const taunt = heroes.find(p => p.hero.taunt);
      if (taunt) target = T.hero(taunt);
      else if (D && markedHero()) target = T.hero(markedHero());
      else if (cfg.bossPlayer && H.ask) {
        const pool = [...heroes.map(T.hero), ...allies];
        if (!pool.length) return;
        const v = await H.ask('bossTarget', { from: d.name, ref: m.uid, atk: minAtk(m), options: pool });
        target = v != null && pool[v] ? pool[v] : pick(pool);
      }
      else if (d.ai === 'allies' && allies.length) target = pick(allies);
      else if (d.ai === 'lowest' && heroes.length) target = T.hero(heroes.reduce((a, b) => heroHp(a) <= heroHp(b) ? a : b));
      else { const pool = [...heroes.map(T.hero), ...allies]; target = pick(pool); }
      if (!target) return;
      m.ex = true;
      await resolveEnemyAttack(d.name, minAtk(m), target, m, false, d);
      if (d.onHit && !g.over && isAlive(target)) await d.onHit(api, target); // #164 e.g. a Plague Rat's bite spreads Disease
      H.update();
    }
    async function bossStrike() {
      const B = g.boss;
      B.struck = true;
      if (B.stunned) { B.stunned = false; log(`${raid.short} is stunned and can't strike!`, 'def'); await H.anim('banner', { text: `${raid.short} is stunned`, kind: 'def' }); return; }
      let target = threatTarget();
      if (!target) { log(`${raid.short} finds no one to strike.`, 'def'); return; }
      if (cfg.bossPlayer && H.ask && !target.hero.taunt) {
        const pool = alive().filter(p => !shrouded(p));
        const v = await H.ask('bossTarget', { from: raid.short, ref: 'boss', atk: raid.strike + B.strikeBonus + (B.tempStrike || 0), options: pool.map(T.hero), strike: true });
        if (v != null && pool[v]) target = pool[v];
      }
      await resolveEnemyAttack(raid.short, raid.strike + B.strikeBonus + (B.tempStrike || 0), T.hero(target), 'boss', true, null);
      if (raid.onStrike && !g.over && !target.hero.dead) await raid.onStrike(api, T.hero(target)); // #164
    }

    /* ---------- helpers exposed to card effects ---------- */
    const api = {
      g, raid, T, rnd, log, same, refId, nameOf, hpOf, maxHpOf, isAlive, pdef, heroMax, heroHp, heroAtk, allyAtk, allyMax, allyDef, allyKw, minDef, minAtk, minMax, bossHp, available, spellPower, guardians,
      canPlay, canEquip, needsTarget, geared, strikeCost, weaponAtk, costOf, deep, unearthCost, canUnearth, unearthable, plantSeed, growSeeds, bloomAll, bury, drawBlocked, targetsFor, attackTargets, canAttackWith, heroAttackValue, questReady, locationReady, itemReady, isActive, gear,
      playResource, canResource, spareLeft, discardCard, playCard, unearth: (p, inst, target) => playCard(p, inst, target, { unearth: true }), attack, usePower, completeQuest, useLocation, useItem, endHeroTurn,
      start: async () => { log(FFA ? `Free-for-all${RACE ? ` on ${raid.name}` : ' in the Arena'}: ${g.players.map(pdef).map(d => d.name).join(', ')}. ${RACE ? `Land the killing blow on ${raid.short} to win. Knocking out your rivals isn't enough; if nobody beats the boss, the most damage to it wins.` : 'The last hero standing wins.'}` : DUEL ? `The duel in the Arena begins: ${teamName(0)} against ${teamName(1)}.` : RACE ? `The race on ${raid.name} begins: ${teamName(0)} against ${teamName(1)}, and ${raid.short} against everyone.` : D ? `The party enters ${raid.name}.` : `The raid on ${raid.name} begins.`, 'turn'); for (const p of g.players) await draw(p, openHand(p)); // (heroes no longer start with 2 free resources from the war chest)
        if (raid.setup) await raid.setup(api); H.update(); g.turn = 0;
        if (TEAMS) { // fair start: a coin flip from the game's shared seed decides who goes first (the same on every computer)
          g.rot = FFA ? Math.floor(rnd() * g.players.length) : (rnd() < 0.5 ? 0 : 1);
          g.turn = firstSeat(); g.firstTeam = g.players[g.turn].team;
          const who = FFA ? pdef(g.players[g.turn]).name : `The ${teamName(g.firstTeam)} team`;
          log(`Coin flip: ${who} goes first.${FFA ? ' The first seat moves along one place every round.' : ` The ${teamName(1 - g.firstTeam)} team goes second, so it draws an extra card and gets +1 resource on its first turn.`}`, 'turn');
          await H.anim('banner', { text: `Coin flip: ${who} goes first`, kind: 'turn' });
        }
        { const st = stageNow(); if (st) { log(`${st.boss} blocks the way.${st.rule ? ` ${st.rule.name}: ${st.rule.text}` : ''}`, 'boss'); if (st.rule && st.rule.onEnter) await st.rule.onEnter(api); H.update(); } }
        if (WK) { log(`Weekly challenge: ${WK.name}. ${WK.text}`, 'turn'); if (WK.setup) await WK.setup(api); H.update(); }
        if (!cfg.noMulligan) for (const p of g.players) await mulligan(p);
        for (const p of g.players) { const q = perk(p); if (!q) continue;
          log(`${pdef(p).name}'s companion, ${petName(p)}: ${q.text}`, 'def');
          if (q.k === 'ward') { p.hero.shield += q.n; H.update(); }
          else if (q.k === 'firstRes') p.hero.petRes = q.n;
          else if (q.k === 'bossDmg') await dmg(T.boss(), q.n, { p, kind: 'effect' });
        }
        if (D && cfg.dungeonFirst) { log(`${raid.short} acts first!`, 'boss'); await bossTurn(); } else await startHeroTurn(); },
      basicAtk, flipCount, markedHero, stageNow, attackTargets, volleyAttack, coverOptions, reactOptions, reactMatch,
      // #PvP
      pvp: PV, duel: DUEL, race: RACE, teams: TEAMS, ffa: FFA, teamName, raceStandings, mates, foesOf, allAlive, pov,
      allTargets: () => [...(DUEL ? [] : [T.boss(), ...g.boss.minions.map(T.minion)]), ...g.players.map(T.hero), ...g.players.flatMap(q => q.allies.map(a => T.ally(q, a)))],
      kwOf: t => t.t === 'minion' ? (minDef(t.m).kw || []) : t.t === 'ally' ? (allyDef(t.a).kw || []) : [],
      omenEvery: () => { const k = g.players.length; return k >= 3 ? 1 : k === 2 ? 2 : 3; },
      omenDue: r => r > 1 && (r - 1) % api.omenEvery() === 0,
      // the round whose boss turn brings the next omen (for the battle screen)
      nextOmenRound: () => { if (!g.boss.omens || !g.boss.omens.length) return null; let r = g.round; while (!api.omenDue(r) || g.boss.omenRound === r) r++; return r; },
      strikeNow: () => raid.strike + g.boss.strikeBonus + (g.boss.tempStrike || 0) + g.partyFury,
      // #109: a player's hit-all effect reaches at most 5 enemies. The game keeps the boss, then the minions it hurts most:
      // Guardians (and the Leviathan Maw) first, then the ones this hit would kill, then the hardest hitters. Bosses' own effects are not limited.
      aoe: (list, amount, cap) => {
        const CAP = cap || RB.AOE_CAP; // cap 4 when the same card also hits the boss or a chosen target
        if (!list || list.length <= CAP) return list;
        // (#PvP: enemy heroes are always hit, like the boss; enemy allies are ranked like minions)
        const n = amount || 0, boss = list.filter(t => t.t === 'boss' || t.t === 'hero'), mins = list.filter(t => t.t === 'minion' || t.t === 'ally');
        const score = t => {
          const d = t.t === 'ally' ? allyDef(t.a) : minDef(t.m), hp = hpOf(t), real = n - (hasKw(d, 'thickhide') ? 1 : 0);
          let s = (t.t === 'ally' ? allyAtk(t.p, t.a) : minAtk(t.m)) * 5 - hp * 0.2;
          if (hasKw(d, 'guardian')) s += 1000;
          if (raid.halvedBy && t.m && t.m.id === raid.halvedBy) s += 900;
          if (n && hp <= real) s += 500;
          return s;
        };
        const keep = new Set([...boss, ...mins.slice().sort((a, b) => score(b) - score(a)).slice(0, Math.max(0, CAP - boss.length))]);
        return list.filter(t => keep.has(t));
      },
      takeOff,
      // #164 Disease stacks on heroes and allies
      diseaseOf: t => t ? (t.t === 'hero' ? t.p.hero.disease || 0 : t.t === 'ally' ? t.a.disease || 0 : 0) : 0,
      disease: (t, k) => { if (!t || !isAlive(t) || !(k > 0)) return; const o = t.t === 'hero' ? t.p.hero : t.t === 'ally' ? t.a : null; if (!o) return;
        o.disease = Math.min(RB.DISEASE_CAP || 6, (o.disease || 0) + k); log(`${nameOf(t)} catches Disease: ${o.disease} stack${o.disease > 1 ? 's' : ''}.`, 'boss'); H.update(); },
      cure: (t, k) => { const o = t && (t.t === 'hero' ? t.p.hero : t.t === 'ally' ? t.a : null); if (!o || !(o.disease > 0)) return 0; const n = Math.min(o.disease, k || 1); o.disease -= n; log(`${nameOf(t)} is cured of ${n} Disease${o.disease ? ` (${o.disease} left)` : ''}.`, 'def'); H.update(); return n; },
      canBail: p => !!(raid.bail && isActive(p) && !p.bailed && available(p) >= raid.bail.cost && (raid.bail.can ? raid.bail.can(api, p) : g.boss.counter > 0)),
      bail: async p => {
        if (!api.canBail(p)) return { ok: false, why: raid.bail ? (p.bailed ? `You have already done that this turn.` : !raid.bail.can && g.boss.counter <= 0 ? `The ${raid.counter.name} is already at 0.` : raid.bail.can ? (raid.bail.cant || 'Nothing to do.') : `Bailing costs ${raid.bail.cost} resource.`) : 'Nothing to bail here.' };
        if (raid.bail.run) { pay(p, raid.bail.cost); p.bailed = true; await raid.bail.run(api, p); H.update(); return { ok: true }; }
        pay(p, raid.bail.cost); p.bailed = true; g.boss.counter--;
        log(`${pdef(p).name} ${raid.bail.verb || 'bails water'}: the ${raid.counter.name} falls to ${g.boss.counter}.`, 'def');
        H.update(); await H.anim('counter', { value: g.boss.counter, max: raid.counter.max, delta: -1 }); return { ok: true };
      },
      // #101 Soak: a fixed total split between the heroes who step into the circle; if no one does, it hits everyone in full
      soak: async (total, name) => {
        const hs = alive(); if (!hs.length) return;
        const vol = [];
        for (const p of hs) {
          let yes;
          if (hs.length === 1 || p.auto || cfg.allAuto || !H.ask) yes = RB.AI.chooseSoak(api, p, total, hs);
          else yes = await H.ask('soak', { p, total, name, heroes: hs });
          if (yes) vol.push(p);
        }
        if (!vol.length) { log(`No one steps into the circle — ${name} crashes over the whole party!`, 'boss'); await H.anim('banner', { text: name, kind: 'boss' }); for (const p of hs) await dmg(T.hero(p), total, { kind: 'boss' }); return; }
        const share = Math.ceil(total / vol.length);
        log(`${vol.map(p => pdef(p).name).join(', ')} ${vol.length === 1 ? 'stands' : 'stand'} in the circle: ${share} damage each.`, 'boss');
        await H.anim('banner', { text: `${name}: ${share} each`, kind: 'boss' });
        for (const p of vol) await dmg(T.hero(p), share, { kind: 'boss' });
      },
      strikeUp: k => { g.boss.tempStrike = (g.boss.tempStrike || 0) + k; log(`${raid.short}'s strike this turn is ${k} stronger.`, 'boss'); H.update(); },
      levelUp: async (k) => { const B = g.boss, top = raid.maxLevel || 4; if (B.level >= top) return; B.level = Math.min(top, B.level + (k || 1)); B.strikeBonus += (k || 1); log(`${raid.short} levels up to level ${B.level}! Strikes harder and flips more cards.`, 'boss'); H.update(); },
      equipBoss: (name, strike, retal) => { const B = g.boss; B.strikeBonus += strike || 0; B.retalBonus = (B.retalBonus || 0) + (retal || 0); B.equip.push(name); if (B.equipStats) B.equipStats.push({ strike: strike || 0, retal: retal || 0 }); log(`${raid.short} equips ${name}.`, 'boss'); H.update(); },
      // effect helpers
      dmg, heal, draw,
      enemies, minions, allAllies, friendlyChars, heroes: alive,
      bossT: bossTarget, heroT: T.hero,
      randomEnemy: () => pick(enemies()),
      randomHero: () => pick(alive()),
      randomAlly: () => pick(allAllies()),
      mostHealth: () => { const a = alive(); return a.length ? a.reduce((x, y) => heroHp(x) >= heroHp(y) ? x : y) : null; },
      mostWounded: () => { const a = alive().filter(p => p.hero.damage > 0); return a.length ? a.reduce((x, y) => x.hero.damage >= y.hero.damage ? x : y) : null; },
      threatTarget,
      allyBy: (key, mode) => {
        const all = allAllies(); if (!all.length) return null;
        const v = t => key === 'cost' ? (C[t.a.id] ? C[t.a.id].cost : 0) : key === 'atk' ? allyAtk(t.p, t.a) : allyMax(t.p, t.a) - t.a.damage;
        return all.reduce((a, b) => (mode === 'max' ? v(b) > v(a) : v(b) < v(a)) ? b : a);
      },
      atkOf: t => t.t === 'ally' ? allyAtk(t.p, t.a) : t.t === 'minion' ? minAtk(t.m) : 0,
      shield: (p, k) => { p.hero.shield += k; log(`${pdef(p).name} is warded against ${k} damage.`, 'def'); H.update(); },
      taunt: p => { p.hero.taunt = true; log(`${pdef(p).name} taunts the enemy!`, 'def'); },
      elusive: p => { p.hero.elusive = true; log(`${pdef(p).name} melts into the shadows.`, 'def'); H.update(); },
      tempAtk: (p, k) => { p.hero.tempAtk += k; H.update(); },
      plant: (p, id, k) => { for (let i = 0; i < (k || 1); i++) plantSeed(p, id); },
      mill: (p, k) => { for (let i = 0; i < k && p.deck.length; i++) { const c = p.deck.pop(); p.grave.push(c); log(`${C[c.id].name} goes to ${pdef(p).name}'s discard pile.`, ''); } H.update(); },
      // a sensible target for a card played by an effect (no player choice): strongest threat for damage, most hurt friend for help
      autoTarget: (p, d) => { if (!d.target || d.target === 'none') return null; const ts = targetsFor(d.target, p); if (!ts.length) return null;
        if (d.target === 'enemy' || d.target === 'minion') { const at = t => t.t === 'minion' ? minAtk(t.m) : t.t === 'ally' ? allyAtk(t.p, t.a) : 0; const kill = ts.filter(t => (t.t === 'minion' || t.t === 'ally' || t.t === 'hero') && hpOf(t) <= (d.dmg || 3)); return (kill.length ? kill : ts).reduce((a, b) => at(b) > at(a) ? b : a); }
        if (d.target === 'ally') { const mine = ts.filter(t => t.p === p); return (mine.length ? mine : ts)[0]; }
        if (d.target === 'deadHero') return ts[0];
        return ts.reduce((a, b) => (maxHpOf(b) - hpOf(b)) > (maxHpOf(a) - hpOf(a)) ? b : a); },
      // Queen Asheera / Find the Lost City: play the best card from the discard pile for free; it then leaves the game
      replayFromGrave: async (p, ok) => {
        const pool = p.grave.filter(c => { const d = C[c.id]; if (!d || !['ally', 'ability', 'item', 'weapon', 'armor'].includes(d.type) || (ok && !ok(d))) return false;
          if (d.type === 'ability' && d.speed !== 'instant' && d.target && d.target !== 'none' && !targetsFor(d.target, p).length) return false;
          if (hasKw(d, 'unique') && d.type === 'ally' && p.allies.some(a => a.id === d.id)) return false;
          if ((d.type === 'weapon' || d.type === 'armor') && !canEquip(p, d)) return false;
          return true; });
        if (!pool.length) { log('There is nothing in the discard pile to bring back.', ''); return; }
        const c = pool.reduce((a, b) => (C[b.id].cost || 0) > (C[a.id].cost || 0) ? b : a);
        await playCard(p, c, api.autoTarget(p, C[c.id]), { free: true });
      },
      // put the best card from the discard pile into your hand (Scarab of Return, the Buried Sun Temple)
      recoverBest: (p, ok) => { const pool = p.grave.filter(c => C[c.id] && (!ok || ok(C[c.id]))); if (!pool.length || p.hand.length >= 10) { log('Nothing comes back.', ''); return; }
        const c = pool.reduce((a, b) => (RB.cardScore ? RB.cardScore(C[b.id]) : C[b.id].cost) > (RB.cardScore ? RB.cardScore(C[a.id]) : C[a.id].cost) ? b : a);
        p.grave.splice(p.grave.indexOf(c), 1); p.hand.push(c); log(`${C[c.id].name} returns to ${pdef(p).name}'s hand.`, 'play'); H.update(); },
      // Set 4: a permanent bonus on the equipped weapon (cap: the most a source may add, tracked under its own key)
      sharpen: (p, k, key, cap) => { if (!p.weapon) return 0; if (key) { const had = p.weapon[key] || 0; k = Math.max(0, Math.min(k, cap - had)); p.weapon[key] = had + k; } if (!k) return 0; p.weapon.atkB = (p.weapon.atkB || 0) + k; log(`${C[p.weapon.c.id].name} gains +${k} ATK.`, 'def'); H.update(); return k; },
      allyTempAtk: (p, k) => { p.allies.forEach(a => a.tmp += k); H.update(); },
      readyHero: p => { p.hero.ex = false; if (p.weapon) p.weapon.ex = false; },
      readyAllies: p => { p.allies.forEach(a => { a.ex = false; a.frozen = false; }); H.update(); },
      gainRes: (p, k) => { p.tempRes += k; H.update(); },
      mark: (p, k) => { g.boss.mark = { amount: k, by: p.idx, team: TEAMS ? p.team : null }; log(FFA ? `${pdef(p).name}'s rivals are marked: +${k} damage taken until ${pdef(p).name}'s next turn.` : DUEL ? `The ${teamName(1 - p.team)} heroes are marked: +${k} damage taken until ${pdef(p).name}'s next turn.` : `${raid.short} is marked: +${k} damage taken until ${pdef(p).name}'s next turn.`, 'def'); H.update(); },
      stun: t => { if (t.t === 'boss') g.boss.stunned = true; else if (t.t === 'minion') t.m.stunned = true;
        else if (t.t === 'hero') t.p.hero.stunNext = true; // #PvP: a stunned hero can't attack on their next turn
        else if (t.t === 'ally') { t.a.frozen = true; t.a.ex = true; } // #PvP: a stunned ally sits out its next turn
        log(`${nameOf(t)} is stunned.`, 'def'); H.update(); },
      buffAlly: (t, a, h) => { if (t.t !== 'ally') return; t.a.atkB += a; t.a.hpB += h; H.update(); },
      transform: async (t, id) => { if (t.t !== 'minion') return; const old = minDef(t.m).name; t.m.id = id; t.m.damage = 0; t.m.atkB = 0; t.m.hpB = 0; log(`${old} is transformed into a ${TK[id].name}!`, 'def'); await H.anim('summon', { ref: t.m.uid }); H.update(); },
      revive: async (p, hp) => { if (!p.hero.dead) return; p.hero.dead = false; p.hero.damage = heroMax(p) - hp; log(`${pdef(p).name} returns to the fight!`, 'win'); await H.anim('heal', { ref: 'hero' + p.idx, amount: hp }); H.update(); },
      summonAlly: async (p, id, k) => { for (let i = 0; i < k; i++) { const a = { uid: uid(), id, c: null, damage: 0, ex: false, sick: true, atkB: 0, hpB: 0, tmp: 0, frozen: false, token: id }; a.sick = !allyKw(p, a, 'ferocity'); p.allies.push(a); H.update(); await H.anim('summon', { ref: a.uid }); } log(`${pdef(p).name} summons ${k > 1 ? k + ' ' : 'a '}${TK[id].name}${k > 1 ? 's' : ''}.`, 'play'); },
      summonMinion: async (id, k) => { if (g.players.length === 1 && k > 1) k = Math.ceil(k / 2);
        // #109: the boss's side of the table holds at most 7 minions (players' hit-all cards stop at 5, so endless swarms would be unbeatable)
        const room = RB.BOSS_MINION_CAP - g.boss.minions.length;
        if (room <= 0) { log(`${raid.short}'s side of the table is full: no more minions can join.`, 'boss'); return; }
        k = Math.min(k, room);
        for (let i = 0; i < k; i++) { const m = { uid: uid(), id, damage: 0, ex: false, sick: g.phase === 'boss' && !hasKw(TK[id], 'ferocity'), stunned: false, atkB: 0, hpB: 0 }; g.boss.minions.push(m); H.update(); await H.anim('summon', { ref: m.uid }); for (const p of g.players) { const q = perkIs(p, 'firstMinion'); if (q && !p.hero.petUsed && !p.hero.dead && g.boss.minions.includes(m)) { p.hero.petUsed = true; log(`${petName(p)} dives at the ${TK[id].name}.`, 'def'); await dmg(T.minion(m), q.n, { p, kind: 'effect' }); } } } log(`${raid.short} summons ${k > 1 ? k + ' ' : 'a '}${TK[id].name}${k > 1 ? 's' : ''}.`, 'boss'); },
      buffMinions: (a, h) => { g.boss.minions.forEach(m => { m.atkB += a; m.hpB += h; }); H.update(); },
      bossHeal: async k => heal(T.boss(), k),
      addCounter: async k => {
        if (!raid.counter) return; const B = g.boss;
        // #114 (user's choice): the Tide can rise at most raid.riseCap per boss turn (the +1 tick included), so it never floods from empty in one turn
        if (raid.riseCap && g.phase === 'boss') { const room = Math.max(0, raid.riseCap - (B.risen || 0)); if (k > room) { if (!room) { log(raid.counter.capText || `The ${raid.counter.name} can't rise any more this turn.`, 'def'); return; } k = room; } }
        B.counter += k; if (g.phase === 'boss') B.risen = (B.risen || 0) + k;
        counterLog(k); H.update(); await H.anim('counter', { value: B.counter, max: raid.counter.max, delta: k });
        if (B.counter >= raid.counter.max) { B.counter = 0; await raid.counter.onMax(api); counterReset(); H.update(); } },
      lowerCounter: async k => { if (!raid.counter) return; const B = g.boss, was = B.counter; B.counter = Math.max(0, B.counter - k); if (B.counter === was) return; counterLog(B.counter - was); H.update(); await H.anim('counter', { value: B.counter, max: raid.counter.max, delta: B.counter - was }); },
      discardRandom: p => { if (!p.hand.length) return; const c = p.hand.splice(Math.floor(rnd() * p.hand.length), 1)[0]; p.grave.push(c); log(`${pdef(p).name} discards ${C[c.id].name}.`, 'loss'); H.update(); },
      bounce: async t => { if (t.t !== 'ally') return; const p = t.p, a = t.a; p.allies.splice(p.allies.indexOf(a), 1); if (!a.token) { if (p.hand.length < 10) p.hand.push(a.c); else p.grave.push(a.c); } log(`${allyDef(a).name} is swept back to ${pdef(p).name}'s hand.`, 'loss'); await H.anim('death', { ref: a.uid }); H.update(); },
      destroyAlly: async t => { if (t.t !== 'ally') return; t.a.damage = allyMax(t.p, t.a) + 99; await checkDeath(t, {}); },
      destroyArmor: async p => { const slots = Object.keys(p.armor); if (!slots.length) return; const s = slots[Math.floor(rnd() * slots.length)]; const e = p.armor[s]; delete p.armor[s]; p.grave.push(e.c); log(`${C[e.c.id].name} melts away!`, 'loss'); H.update(); },
      freeze: t => { if (t.t !== 'ally') return; t.a.frozen = true; t.a.ex = true; log(`${allyDef(t.a).name} is frozen solid.`, 'loss'); H.update(); },
      exhaustAllies: () => { g.players.flatMap(p => p.allies).forEach(a => a.ex = true); log('Ink clouds the water — every ally is exhausted.', 'loss'); H.update(); },
      tutor: async (p, f) => { const i = p.deck.findIndex(c => f(C[c.id])); if (i < 0) { log('Nothing suitable was found.', ''); return; } const c = p.deck.splice(i, 1)[0]; p.hand.push(c); shuffle(p.deck, rnd); log(`${pdef(p).name} finds ${C[c.id].name}.`, 'play'); H.update(); },
      recoverAlly: async p => { const i = p.grave.map(c => C[c.id]).findIndex(d => d.type === 'ally'); if (i < 0) { log('No fallen ally to recover.', ''); return; } const c = p.grave.splice(i, 1)[0]; p.hand.push(c); log(`${C[c.id].name} returns to ${pdef(p).name}'s hand.`, 'play'); H.update(); },
      scoutBoss: async p => {
        const B = g.boss; if (!B.deck.length) return;
        const id = B.deck[B.deck.length - 1];
        let choice;
        if (p.auto || cfg.allAuto || !H.ask) choice = 'bottom'; else choice = await H.ask('scout', { p, id });
        if (choice === 'bottom') { B.deck.pop(); B.deck.unshift(id); log(`${pdef(p).name} scouts ahead and sends ${BC[id].name} to the bottom of the boss deck.`, 'def'); }
        else log(`${pdef(p).name} scouts ahead: ${BC[id].name} is coming.`, 'def');
        H.update();
      },
      banner: (text, kind) => H.anim('banner', { text, kind }),
    };
    return api;
  };
})(globalThis.RB);
