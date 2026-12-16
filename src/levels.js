/* RAIDBOUND — Heroes page (Dec 12, 2026): hero levels with gold, titles and skins; achievements; the weekly raid challenge.
   Hero XP comes from every fight a hero you play finishes (more for wins and harder fights). Levels 1-10.
   Achievements pay gold and titles. The weekly challenge picks one raid and one rule twist from the week number. */
(function (RB) {
  const U = RB.UI, H = RB.HEROES, C = RB.CARDS, R = RB.RAIDS, A = RB.ART;
  const { $, esc } = U;
  const save = U.save;
  const first = h => h.name.replace(/^(Ser|Old Mother|Lady|Rattlebones|Sister|Brother) /, '').split(/[ ,]/)[0].replace(/'s$/, '');

  if (RB.PACK_STYLES) RB.PACK_STYLES.paths = { name: 'The Six Paths', art: 'pack_paths' };

  /* ======================= hero levels ======================= */
  RB.HERO_XP = [0, 0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200]; // total XP needed for level 1..10
  RB.HERO_MAX = 10;
  RB.heroLevel = (sv, hid) => { const xp = ((sv && sv.heroXp) || {})[hid] || 0; let l = 1; while (l < RB.HERO_MAX && xp >= RB.HERO_XP[l + 1]) l++; return l; };
  const isNew = hid => (RB.PATH_HEROES || []).includes(hid);

  // level skins: the six new classes get a Veteran look at level 5 (drawn from the hero's own picture in new colours);
  // every hero gets an Exalted look at level 10 (radiant white and gold)
  const VET = {
    druid: { tag: 'Autumn', desc: 'Russet and gold, like the grove in its last warm week.', look: { cloth: '#8a3a12', trim: '#ffcf5a', hoodCol: '#6a2a0e', glowL: '#ffb040', glowR: '#ffb040', wGlow: '#ffb040' }, pal: { sky: '#3a1a0a' }, glow: '#ffb040' },
    warlock: { tag: 'Soulflame', desc: 'Robes of deep teal and a cold soul-blue flame.', look: { cloth: '#0a4a4a', trim: '#5affe8', hoodCol: '#063a3a', glowL: '#3affe0', glowR: '#3affe0', wGlow: '#3affe0', eye: '#ff5a3a' }, glow: '#ff3a2a' },
    shaman: { tag: 'Earthcaller', desc: 'Deep ochre and stone, with magma in the runes.', look: { cloth: '#7a4a1a', trim: '#ffb040', paint: '#ff8a2a', glowL: '#ff8a2a', glowR: '#ff8a2a', wGlow: '#ff8a2a' }, glow: '#ff8a2a' },
    hunter: { tag: 'Moonhunt', desc: 'Night-blue leathers for hunting under the moon.', look: { cloth: '#14285a', trim: '#8ab8ff', hoodCol: '#0e1e44', wGlow: '#bfe0ff' }, pal: { sky: '#1a2a40' }, glow: '#bfe8ff' },
    necromancer: { tag: 'Bonewhite', desc: 'Bleached bone robes and a sickly violet light.', look: { cloth: '#d8d0b8', trim: '#b88aff', hoodCol: '#c8c0a8', glowL: '#b88aff', glowR: '#b88aff', wGlow: '#b88aff', eye: '#b88aff' }, glow: '#b88aff' },
    bard: { tag: 'Midnight', desc: 'Midnight-blue silks with silver stars stitched in.', look: { cloth: '#1a2a6a', trim: '#e8e8ff', capeCol: '#0a1030', hatCol: '#14204a' }, pal: { sky: '#0a0a24' }, glow: '#c8d0ff' },
  };
  // Dec 13, 2026: the older classes get Veteran looks too (recoloured paintings, gen/skin_<id>_veteran.webp, made by skins/make_exalted.py oldvet)
  Object.assign(VET, {
    paladin: { tag: 'Crusader', desc: 'Crimson tabard and crimson-enamelled plate.' },
    warrior: { tag: 'Ironclad', desc: 'Blued steel and sea-blue cloth from a hundred campaigns.' },
    ranger: { tag: 'Wildwood', desc: 'Forest-green leathers for the deep woods.' },
    mage: { tag: 'Spellweaver', desc: 'Robes of deep arcane teal.' },
    priest: { tag: 'Dawnlight', desc: 'Robes the pale gold and blue of first light.' },
    rogue: { tag: 'Venomblade', desc: 'Leathers dyed deep venom green.' },
  });
  // Dec 16: each class's Exalted look fits the class (no more holy necromancers)
  const EXA_DESC = {
    paladin: 'Radiant white and gold, crowned with a halo.', priest: 'Radiant white and gold, crowned with a halo.',
    warrior: 'War-gold plate and a crimson cloak.', ranger: 'Moonsilver leathers; a spirit-light on the companion.', hunter: 'Moonsilver leathers; a spirit-light on the companion.',
    mage: 'Starlit midnight robes with orbiting runes.', rogue: 'Black and silver, trailing shadow.', druid: 'Living bark and blossoms, softly glowing.',
    shaman: 'Storm-blue, crackling with lightning.', warlock: 'Black and fel-green, under a crown of fel fire.', necromancer: 'A lich-lord in bone and black, crowned with soulfire.',
    bard: 'Red velvet finery threaded with gold.',
  };
  // heroes whose own colours already match their class's look get their own (Dec 16)
  const VET_HERO = { briar: { tag: 'Summerbloom', desc: 'Deep summer green, tucked with wildflowers.' }, snix: { tag: 'Nightshade', desc: 'Deep violet leathers with poison-green trim.' },
    kaelo: { tag: 'Earthcaller', desc: 'Bright ochre robes with black ancestral markings.' } };
  const EXA_HERO = { drogg: 'Sun-gold armour; a spirit-glow on the bear.', kaelo: 'Storm-white and silver, crackling with lightning.' };
  const EXALT = { look: { cloth: '#f0e6c8', trim: '#ffe27a', hoodCol: '#e8dcb8', capeCol: '#fff0c0', metal: '#f0d890', glowL: '#fff6c0', glowR: '#fff6c0', wGlow: '#fff6c0', plumeCol: '#fff6e0' }, glow: '#fff0b0' };
  const reskin = (art, sk) => ({ s: art.s, pal: Object.assign({}, art.pal || {}, sk.pal || {}), img: false, L: [['glow', { x: 150, y: 110, r: 120, c: sk.glow, op: 0.4 }], ...art.L.map(L => L[0] === 'fig' ? ['fig', Object.assign({}, L[1], sk.look)] : L)] });
  RB.LEVEL_SKINS = {};
  for (const hid of Object.keys(H)) {
    const h = H[hid];
    { const v = VET_HERO[hid] ? Object.assign({}, VET[h.cls], VET_HERO[hid]) : VET[h.cls]; if (v) RB.LEVEL_SKINS[hid + '_veteran'] = { hero: hid, level: 5, name: `${v.tag} ${first(h)}`, desc: v.desc + ' Earned at hero level 5.', art: isNew(hid) ? reskin(h.art, v) : null }; }
    RB.LEVEL_SKINS[hid + '_exalted'] = { hero: hid, level: 10, name: `Exalted ${first(h)}`, desc: (EXA_HERO[hid] || EXA_DESC[h.cls] || EXA_DESC.paladin) + ' Earned at hero level 10.', art: isNew(hid) ? reskin(h.art, EXALT) : null };
  }
  // the older heroes' Exalted looks are recoloured paintings (gen/skin_<id>_exalted.webp, made by skins/make_skins.py)
  Object.assign(RB.SKINS, RB.LEVEL_SKINS);

  // what each level gives
  RB.levelReward = (hid, lvl) => {
    const h = H[hid]; if (!h) return {};
    switch (lvl) {
      case 2: return { gold: 50 };
      case 3: return { title: h.spec };
      case 4: return { gold: 75 };
      case 5: return RB.LEVEL_SKINS[hid + '_veteran'] ? { skin: hid + '_veteran' } : { gold: 150 };
      case 6: return { gold: 100 };
      case 7: return { title: `Veteran ${RB.CLASSES[h.cls].name}` };
      case 8: return { gold: 150 };
      case 9: return { gold: 200 };
      case 10: return { skin: hid + '_exalted', title: `Exalted ${h.spec}` };
    }
    return {};
  };
  const rewardText = r => [r.gold ? `${r.gold} gold` : '', r.title ? `the title “${r.title}”` : '', r.skin && RB.SKINS[r.skin] ? `the ${RB.SKINS[r.skin].name} skin` : ''].filter(Boolean).join(' and ');
  const grant = (r, notes) => {
    if (r.gold) save.gold = (save.gold || 0) + r.gold;
    if (r.title) { save.titles = save.titles || []; if (!save.titles.includes(r.title)) save.titles.push(r.title); if (!save.title) save.title = r.title; }
    if (r.skin) { save.skinsOwned = save.skinsOwned || []; if (!save.skinsOwned.includes(r.skin)) save.skinsOwned.push(r.skin); }
  };
  // players who reached a level before its skin existed still get it (Dec 13: Veteran skins for the older heroes)
  U.syncLevelSkins = () => {
    if (!save || !save.heroXp) return;
    save.skinsOwned = save.skinsOwned || [];
    for (const [sid, sk] of Object.entries(RB.LEVEL_SKINS)) if (RB.heroLevel(save, sk.hero) >= sk.level && !save.skinsOwned.includes(sid)) save.skinsOwned.push(sid);
  };
  U.addHeroXp = (hid, xp) => {
    save.heroXp = save.heroXp || {};
    const before = RB.heroLevel(save, hid); save.heroXp[hid] = (save.heroXp[hid] || 0) + xp; const after = RB.heroLevel(save, hid);
    const ups = []; for (let l = before + 1; l <= after; l++) { const r = RB.levelReward(hid, l); grant(r); ups.push({ lvl: l, r }); }
    return { before, after, ups };
  };

  /* ======================= weekly raid challenge ======================= */
  RB.WEEKLY_RULES = {
    swift: { name: 'Swift Week', text: 'Every ally has Swift.', allSwift: true },
    arcane: { name: 'Arcane Tides', text: 'Spells and hero powers deal +1 damage.', spell: 1 },
    bounty: { name: 'Bountiful Start', text: 'Every hero starts with 2 extra cards.', setup: async E => { for (const p of E.g.players) await E.draw(p, 2); } },
    warded: { name: 'Warded Week', text: 'At the start of each hero\'s turn, that hero is warded against 2 damage.', heroStart: async (E, p) => E.shield(p, 2) },
    hymns: { name: 'Battle Hymns', text: 'At the start of each hero\'s turn, that hero\'s allies get +1 ATK this turn.', heroStart: async (E, p) => E.allyTempAtk(p, 1) },
    giants: { name: 'Giant Bosses', text: 'The boss has 30% more health, but every hero has +2 ATK.', setup: async E => { const B = E.g.boss; B.maxHp = Math.round(B.maxHp * 1.3); for (const p of E.g.players) p.hero.permAtk = (p.hero.permAtk || 0) + 2; } },
    headstart: { name: 'Head Start', text: 'Every hero gets +2 resources on their first turn.', setup: async E => { for (const p of E.g.players) p.hero.petRes = (p.hero.petRes || 0) + 2; } },
    frenzy: { name: 'Boss Frenzy', text: 'The boss strikes 1 harder, but each hero heals 2 at the start of their turn.', setup: async E => { E.g.boss.strikeBonus += 1; }, heroStart: async (E, p) => E.heal(E.heroT(p), 2, { p }) },
  };
  // ISO week, worked out in UTC so every player sees the same challenge
  RB.isoWeek = (d) => { d = d || new Date(); const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7); return { y, w, key: `${y}-W${String(w).padStart(2, '0')}`, n: y * 53 + w }; };
  RB.weeklyNow = () => {
    const wk = RB.isoWeek(), rules = Object.keys(RB.WEEKLY_RULES), raids = Object.keys(R);
    const rule = rules[(wk.n * 5 + 3) % rules.length], raid = raids[(wk.n * 7 + 1) % raids.length];
    // days left until Monday 00:00 UTC
    const now = new Date(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + (8 - (now.getUTCDay() || 7))));
    return { key: wk.key, rule, raid, ruleDef: RB.WEEKLY_RULES[rule], daysLeft: Math.max(1, Math.ceil((next - now) / 86400000)) };
  };
  RB.WEEKLY_GOLD = { normal: 150, heroic: 250, mythic: 400 };
  RB.WEEKLY_XP = 100;
  const weeklyDone = () => { const w = RB.weeklyNow(); return save.weekly && save.weekly.key === w.key && save.weekly.won; };
  U.weeklyCardHTML = (cls) => {
    const w = RB.weeklyNow(), r = R[w.raid], done = weeklyDone();
    return `<div class="weeklycard ${cls || ''} ${done ? 'done' : ''}"><img alt="" src="${U.art(r.art, 'raid:' + r.id)}"><div class="wbody"><div class="wtag">Weekly challenge · ${w.daysLeft} day${w.daysLeft > 1 ? 's' : ''} left</div><h4>${esc(r.name)}: ${esc(w.ruleDef.name)}</h4><p>${esc(w.ruleDef.text)}</p>
      <p class="wreward">${done ? '<b>Done this week!</b> A new challenge starts on Monday.' : `First win this week: <b>+${RB.WEEKLY_GOLD.normal} gold</b> (${RB.WEEKLY_GOLD.heroic} on Heroic, ${RB.WEEKLY_GOLD.mythic} on Mythic) and <b>+${RB.WEEKLY_XP} hero XP</b>.`}</p>
      <button class="btn small ${done ? 'ghost' : 'primary'}" data-weekly="go">${done ? 'Play it again' : 'Take the challenge'}</button></div></div>`;
  };
  U.weeklySetupHTML = setup => {
    const w = RB.weeklyNow(); if (setup.raid !== w.raid || setup.asBoss) return '';
    return `<label class="toggle weeklytoggle"><input type="checkbox" data-act="weekly" ${setup.weekly ? 'checked' : ''}> <b>Weekly challenge:</b> ${esc(w.ruleDef.name)}. ${esc(w.ruleDef.text)}</label>`;
  };
  U.weeklyFor = setup => { const w = RB.weeklyNow(); return setup.weekly && setup.raid === w.raid && !setup.asBoss ? w.rule : null; };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-weekly]'); if (!b) return; const w = RB.weeklyNow(); U.setupState.raid = w.raid; U.setupState.weekly = true; U.setupState.asBoss = false; U.setup(); });

  /* ======================= achievements ======================= */
  const cnt = o => Object.values(o || {}).filter(n => n > 0).length;
  const allRaids = k => Object.keys(R).every(r => ((save[k] || {})[r] || 0) > 0);
  const owned = () => Object.keys(save.owned || {}).filter(k => save.owned[k] > 0).length;
  const maxLvl = () => Math.max(1, ...Object.keys(H).map(h => RB.heroLevel(save, h)));
  const wonCls = () => (save.wonClasses || []).length;
  RB.ACHIEVEMENTS = [
    { id: 'firstwin', name: 'First Blood', text: 'Win your first raid.', gold: 50, ok: () => cnt(save.wins) > 0 },
    { id: 'allraids', name: 'Raidbreaker', text: 'Defeat every raid boss.', gold: 300, title: 'Raidbreaker', ok: () => allRaids('wins'), prog: () => `${cnt(save.wins)}/${Object.keys(R).length}` },
    { id: 'heroic1', name: 'Steel Nerves', text: 'Win a raid on Heroic.', gold: 150, ok: () => cnt(save.heroicWins) > 0 },
    { id: 'heroicall', name: 'Heroic Through and Through', text: 'Win every raid on Heroic.', gold: 500, title: 'the Heroic', ok: () => allRaids('heroicWins'), prog: () => `${cnt(save.heroicWins)}/${Object.keys(R).length}` },
    { id: 'mythic1', name: 'Into Legend', text: 'Win a raid on Mythic.', gold: 300, title: 'Mythbound', ok: () => cnt(save.mythicWins) > 0 },
    { id: 'dungeon1', name: 'Delve', text: 'Clear a dungeon.', gold: 50, ok: () => cnt(save.dclears) > 0 },
    { id: 'dungeonall', name: 'Deep Delver', text: 'Clear every dungeon.', gold: 300, title: 'Delver', ok: () => RB.DUNGEONS && Object.keys(RB.DUNGEONS).every(d => ((save.dclears || {})[d] || 0) > 0), prog: () => `${cnt(save.dclears)}/${Object.keys(RB.DUNGEONS || {}).length}` },
    { id: 'dlevel5', name: 'Seasoned Explorer', text: 'Reach Dungeon level 5.', gold: 150, ok: () => RB.dungeonLevel && RB.dungeonLevel(save.dxp || 0) >= 5 },
    { id: 'pvp1', name: 'Blooded', text: 'Win a PvP match.', gold: 50, ok: () => (save.pvpWins || 0) > 0 },
    { id: 'pvp10', name: 'Duelist', text: 'Win 10 PvP matches.', gold: 250, title: 'Duelist', ok: () => (save.pvpWins || 0) >= 10, prog: () => `${Math.min(10, save.pvpWins || 0)}/10` },
    { id: 'cards100', name: 'Card Hoarder', text: 'Collect 100 different cards.', gold: 100, ok: () => owned() >= 100, prog: () => `${Math.min(100, owned())}/100` },
    { id: 'cards300', name: 'The Great Collector', text: 'Collect 300 different cards.', gold: 250, title: 'Collector', ok: () => owned() >= 300, prog: () => `${Math.min(300, owned())}/300` },
    { id: 'gold2000', name: 'Deep Pockets', text: 'Have 2,000 gold at once.', gold: 100, ok: () => (save.gold || 0) >= 2000 },
    { id: 'heroes10', name: 'Gathering Legends', text: 'Unlock 10 heroes.', gold: 150, ok: () => Object.keys(H).filter(h => U.heroOpen(h)).length >= 10, prog: () => `${Math.min(10, Object.keys(H).filter(h => U.heroOpen(h)).length)}/10` },
    { id: 'lvl5', name: 'Seasoned', text: 'Reach level 5 with any hero.', gold: 100, ok: () => maxLvl() >= 5 },
    { id: 'lvl10', name: 'Living Legend', text: 'Reach level 10 with any hero.', gold: 300, title: 'Legend', ok: () => maxLvl() >= 10 },
    { id: 'cls6', name: 'Wanderer', text: 'Win fights with six different classes.', gold: 200, title: 'Wanderer', ok: () => wonCls() >= 6, prog: () => `${Math.min(6, wonCls())}/6` },
    { id: 'cls12', name: 'Master of the Paths', text: 'Win fights with all twelve classes.', gold: 500, title: 'Master of the Paths', ok: () => wonCls() >= 12, prog: () => `${Math.min(12, wonCls())}/12` },
    { id: 'solo', name: 'Lone Wolf', text: 'Win a raid with a single hero.', gold: 150, title: 'Lone Wolf', fight: f => f.kind === 'raid' && f.win && f.party === 1 },
    { id: 'four', name: 'Full Party', text: 'Win a raid with a party of four.', gold: 100, fight: f => f.kind === 'raid' && f.win && f.party === 4 },
    { id: 'standing', name: 'Nobody Left Behind', text: 'Win a raid with every hero still standing.', gold: 100, fight: f => f.kind === 'raid' && f.win && f.standing },
    { id: 'fast', name: 'Swift Blade', text: 'Win a raid in 10 rounds or fewer.', gold: 200, title: 'Swift Blade', fight: f => f.kind === 'raid' && f.win && f.rounds <= 10 },
    { id: 'priestcrypt', name: 'Rest in Peace', text: 'Defeat the Crypt of the Hollow King with a priest.', gold: 100, fight: f => f.kind === 'raid' && f.win && f.raid === 'crypt' && f.classes.includes('priest') },
    { id: 'noallies', name: 'Unaccompanied', text: 'Win a duel without playing an ally.', gold: 150, title: 'the Unaccompanied', fight: f => f.kind === 'pvp' && f.duel && f.win && f.allies === 0 },
    { id: 'pact', name: 'Pactbound', text: 'Win a fight after paying 20 health in Pacts.', gold: 150, title: 'Pactbound', fight: f => f.win && f.pact >= 20 },
    { id: 'blow', name: 'The Last Blow', text: 'Land the killing blow in a boss race.', gold: 150, fight: f => f.kind === 'pvp' && f.race && f.blow },
    { id: 'weekly1', name: 'Challenger', text: 'Win a weekly challenge.', gold: 100, ok: () => (save.weeklyWins || 0) >= 1 },
    { id: 'weekly3', name: 'Champion of the Week', text: 'Win 3 weekly challenges.', gold: 300, title: 'Champion of the Week', ok: () => (save.weeklyWins || 0) >= 3, prog: () => `${Math.min(3, save.weeklyWins || 0)}/3` },
  ];
  // check progress achievements (and fight achievements when a fight summary is passed); returns the newly earned ones
  U.checkAchievements = fight => {
    save.ach = save.ach || {}; const got = [];
    for (const a of RB.ACHIEVEMENTS) {
      if (save.ach[a.id]) continue;
      let done = false; try { done = a.fight ? !!(fight && a.fight(fight)) : !!a.ok(); } catch (e) { done = false; }
      if (!done) continue;
      save.ach[a.id] = Date.now(); grant({ gold: a.gold, title: a.title }); got.push(a);
    }
    if (got.length) U.persist();
    return got;
  };

  /* ======================= after every fight ======================= */
  // called by the battle screen with the heroes this player controlled
  U.afterFight = (E, mine, win, extra) => { U.syncLevelSkins();
    const g = E.g, raid = g.raid; if (!mine || !mine.length) return '';
    const kind = g.pvp ? 'pvp' : raid.dungeon ? 'dungeon' : 'raid', diff = g.cfg.difficulty || 'normal';
    const dm = { normal: 1, heroic: 1.5, mythic: 2 }[diff] || 1;
    let xp = kind === 'pvp' ? (win ? 80 : 30) * (extra && extra.vsHumans ? 1 : 0.5) : kind === 'dungeon' ? (win ? 80 : 30) * (1 + (g.cfg.dlevel || 0) * 0.05) : (win ? 100 : 35) * dm;
    let weekly = null;
    if (kind === 'raid' && win && g.cfg.weekly) {
      const w = RB.weeklyNow();
      if (g.cfg.weekly === w.rule && raid.id === w.raid && !weeklyDone()) {
        const gold = RB.WEEKLY_GOLD[diff] || RB.WEEKLY_GOLD.normal;
        save.weekly = { key: w.key, won: true }; save.weeklyWins = (save.weeklyWins || 0) + 1; save.gold = (save.gold || 0) + gold; xp += RB.WEEKLY_XP;
        weekly = { gold };
      }
    }
    xp = Math.round(xp);
    const lines = [];
    for (const p of mine) {
      const hid = p.heroId, h = H[hid]; if (!h) continue;
      const r = U.addHeroXp(hid, xp), lvl = r.after, nextXp = RB.HERO_XP[Math.min(RB.HERO_MAX, lvl + 1)], have = save.heroXp[hid];
      const pct = lvl >= RB.HERO_MAX ? 100 : Math.round(100 * (have - RB.HERO_XP[lvl]) / (nextXp - RB.HERO_XP[lvl]));
      lines.push(`<div class="xpline"><img alt="" src="${U.cardArt(hid)}"><div><b>${esc(h.name)}</b> +${xp} XP · Level ${lvl}${lvl >= RB.HERO_MAX ? ' (max)' : ''}<div class="xpbar"><i style="width:${pct}%"></i></div>${r.ups.map(u => `<div class="lvlup">Level ${u.lvl}! ${rewardText(u.r) ? 'You get ' + esc(rewardText(u.r)) + '.' : ''}</div>`).join('')}</div></div>`);
      if (win) { save.wonClasses = save.wonClasses || []; if (!save.wonClasses.includes(h.cls)) save.wonClasses.push(h.cls); }
    }
    const fight = { kind, win, raid: raid.id, diff, party: g.players.length, standing: g.players.every(q => !q.hero.dead), rounds: g.round, classes: mine.map(p => H[p.heroId].cls),
      allies: mine.reduce((s, p) => s + ((p.stats && p.stats.allies) || 0), 0), pact: mine.reduce((s, p) => s + ((p.stats && p.stats.pact) || 0), 0), duel: !!E.duel, race: !!E.race, blow: !!(extra && extra.blow) };
    const ach = U.checkAchievements(fight);
    U.persist();
    return `<div class="fightxp">${weekly ? `<div class="weeklywin">Weekly challenge complete! <b>+${weekly.gold} gold</b> and +${RB.WEEKLY_XP} bonus XP.</div>` : ''}${lines.join('')}${ach.map(a => `<div class="achgot"><b>Achievement: ${esc(a.name)}</b> — ${esc(a.text)} <span>+${a.gold} gold${a.title ? ` · title “${esc(a.title)}”` : ''}</span></div>`).join('')}</div>`;
  };

  /* ======================= the Heroes page ======================= */
  const S = { tab: 'heroes', hero: null };
  const lvlOf = hid => RB.heroLevel(save, hid);
  U.heroes = function (tab, keep) {
    U.syncLevelSkins(); 
    if (tab) S.tab = tab;
    U.checkAchievements();
    const open = Object.keys(H).filter(h => U.heroOpen(h));
    if (!S.hero || !H[S.hero]) S.hero = open[0] || 'aldric';
    const tabs = `<div class="tabs seg">${[['heroes', 'Hero levels'], ['ach', 'Achievements'], ['titles', 'Titles'], ['weekly', 'Weekly challenge']].map(([k, v]) => `<button class="${S.tab === k ? 'on' : ''}" data-htab="${k}">${v}</button>`).join('')}</div>`;
    let body = '';
    if (S.tab === 'heroes') {
      const grid = Object.keys(H).map(hid => { const h = H[hid], o = U.heroOpen(hid), l = lvlOf(hid); return `<button class="hlvl ${hid === S.hero ? 'on' : ''} ${o ? '' : 'locked'}" data-hsel="${hid}"><img alt="" src="${U.cardArt(hid)}"><span class="ln">${esc(first(h))}</span><span class="lv">${o ? 'Lv ' + l : '🔒'}</span></button>`; }).join('');
      const h = H[S.hero], l = lvlOf(S.hero), xp = (save.heroXp || {})[S.hero] || 0, nx = RB.HERO_XP[Math.min(RB.HERO_MAX, l + 1)];
      const pct = l >= RB.HERO_MAX ? 100 : Math.round(100 * (xp - RB.HERO_XP[l]) / (nx - RB.HERO_XP[l]));
      const track = Array.from({ length: RB.HERO_MAX - 1 }, (_, i) => i + 2).map(n => { const r = RB.levelReward(S.hero, n), got = l >= n; return `<li class="${got ? 'got' : ''}"><b>${n}</b><span>${esc(rewardText(r) || '—')}</span>${got ? '<i>✓</i>' : ''}</li>`; }).join('');
      const skins = Object.entries(RB.SKINS).filter(([, s]) => s.hero === S.hero).map(([sid, s]) => { const own = U.ownsSkin(sid), on = (save.skins || {})[S.hero] === sid, src = (A.GEN || {})['skin_' + sid] || (s.art ? A.uri(s.art, 'skin:' + sid) : U.cardArt(S.hero));
        return `<div class="skinopt ${own ? '' : 'locked'} ${on ? 'on' : ''}"><img alt="" title="Show the card in this skin" data-zoomskin="${sid}" data-zoomhero="${S.hero}" src="${src}"><div><b>${esc(s.name)}</b><small>${esc(s.desc)}</small>${own ? (on ? '<span class="chip ok">In use</span>' : `<button class="btn small" data-skinset="${sid}">Use</button>`) : `<span class="chip">${s.level ? 'Hero level ' + s.level : 'Market, ' + RB.SKIN_PRICE + ' gold'}</span>`}</div></div>`; }).join('');
      const base = `<div class="skinopt ${!(save.skins || {})[S.hero] ? 'on' : ''}"><img alt="" title="Show the card in this skin" data-zoomskin="classic" data-zoomhero="${S.hero}" src="${A.uri(h.art, 'c:' + S.hero)}"><div><b>Classic</b><small>The hero as first painted.</small>${(save.skins || {})[S.hero] ? `<button class="btn small" data-skinset="">Use</button>` : '<span class="chip ok">In use</span>'}</div></div>`;
      body = `<div class="hlvlgrid">${grid}</div>
        <div class="hdetail"><div class="hcard">${U.heroCardHTML ? U.heroCardHTML(S.hero) : ''}</div><div class="hinfo"><h3>${esc(h.name)} <small>${RB.FACTIONS[h.fac].short} ${esc(h.race)} ${RB.CLASSES[h.cls].name}</small></h3>
          ${U.heroOpen(S.hero) ? '' : `<p class="chip">Locked: ${esc(h.unlock.text)}</p>`}
          <p class="lvlbig">Level <b>${l}</b>${l >= RB.HERO_MAX ? ' (max)' : ` · ${xp - RB.HERO_XP[l]} / ${nx - RB.HERO_XP[l]} XP to level ${l + 1}`}</p><div class="xpbar big"><i style="width:${pct}%"></i></div>
          <p class="sub">Heroes earn XP from every fight you play with them: 100 for a raid win (35 for a loss), more on Heroic and Mythic, 80 for a dungeon or PvP win.</p>
          <h4>Level rewards</h4><ol class="lvltrack">${track}</ol>
          <h4>Skins</h4><div class="skinopts">${base}${skins}</div></div></div>`;
    } else if (S.tab === 'ach') {
      const n = RB.ACHIEVEMENTS.filter(a => (save.ach || {})[a.id]).length;
      body = `<p class="lede">${n} of ${RB.ACHIEVEMENTS.length} achievements earned. Each pays gold, and some give a title to show next to your name.</p><div class="achgrid">${RB.ACHIEVEMENTS.map(a => { const got = (save.ach || {})[a.id]; return `<div class="ach ${got ? 'got' : ''}"><i class="am">${got ? '★' : '☆'}</i><div><b>${esc(a.name)}</b><span>${esc(a.text)}</span><small>+${a.gold} gold${a.title ? ` · title “${esc(a.title)}”` : ''}${!got && a.prog ? ` · ${a.prog()}` : ''}</small></div></div>`; }).join('')}</div>`;
    } else if (S.tab === 'titles') {
      const ts = save.titles || [];
      body = `<p class="lede">Titles come from hero levels and achievements. The one you pick is shown with your name on the title screen and in online lobbies.</p>
        ${ts.length ? `<div class="titlelist"><button class="btn small ${!save.title ? 'primary' : 'ghost'}" data-title="">No title</button>${ts.map(t => `<button class="btn small ${save.title === t ? 'primary' : 'ghost'}" data-title="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : '<p class="sub">No titles yet. Reach hero level 3 with any hero for your first.</p>'}`;
    } else {
      const w = RB.weeklyNow();
      body = `${U.weeklyCardHTML('big')}<h4>How it works</h4><ul class="sub"><li>Each week (Monday to Sunday, UTC) one raid gets one rule twist.</li><li>Turn on the challenge in raid setup (it is on when you come from here). The rule applies to the whole fight.</li><li>Your first win of the week pays bonus gold and XP. You can play it again as often as you like.</li><li>Weekly challenges won: <b>${save.weeklyWins || 0}</b>.</li></ul>
        <h4>All the rule twists</h4><div class="achgrid">${Object.entries(RB.WEEKLY_RULES).map(([k, r]) => `<div class="ach ${k === w.rule ? 'got' : ''}"><i class="am">${k === w.rule ? '◆' : '◇'}</i><div><b>${esc(r.name)}</b><span>${esc(r.text)}</span></div></div>`).join('')}</div>`;
    }
    const el = U.show('heroes', `<div class="page"><div class="pagehead"><h2>Heroes</h2><span class="sp"></span>${save.title ? `<span class="chip">Your title: ${esc(save.title)}</span>` : ''}</div>${tabs}${body}</div>`, keep === true);
    el.onclick = e => {
      const t = e.target;
      const tb = t.closest('[data-htab]'); if (tb) return U.heroes(tb.dataset.htab);
      const hs = t.closest('[data-hsel]'); if (hs) { S.hero = hs.dataset.hsel; return U.heroes(null, true); }
      const sk = t.closest('[data-skinset]'); if (sk) { save.skins = save.skins || {}; if (sk.dataset.skinset) save.skins[S.hero] = sk.dataset.skinset; else delete save.skins[S.hero]; U.persist(); U.sfx && U.sfx.flip && U.sfx.flip(); return U.heroes(null, true); }
      const ti = t.closest('[data-title]'); if (ti) { save.title = ti.dataset.title || ''; U.persist(); return U.heroes(null, true); }
    };
  };
})(globalThis.RB);
