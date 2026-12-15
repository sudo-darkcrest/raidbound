/* RAIDBOUND — Fortune's Favor (Dec 15, 2026): six cards found only on the daily D100 roll. Neutral (any hero),
   not in any pack, shop or the Workshop; they can be traded. Dice rolls use the game's shared random (E.rnd),
   so online games stay in step. Placeholder art until the user's paintings arrive (prompts on the Gemini page). */
(function (RB) {
  const C = RB.CARDS, TK = RB.TOKENS;
  const d6 = E => 1 + Math.floor(E.rnd() * 6);
  const say = (E, p, card, n, what) => E.log(`${card} rolls a ${n}: ${what}.`, '');
  const add = (id, o) => { o.id = id; o.fac = 'neutral'; o.set = 'fortune'; o.fortune = true; C[id] = o; };
  RB.FORTUNE = ['fo_coin', 'fo_teller', 'fo_dice', 'fo_twist', 'fo_tymbril', 'fo_seraveth'];

  TK.fo_sprite = { id: 'fo_sprite', name: 'Fortune Sprite', type: 'ally', atk: 2, hp: 2, race: 'Fey', art: { img: 'fo_sprite', alt: 'd_pixie' } };

  add('fo_coin', { name: 'Lucky Coin', type: 'item', cost: 1, rarity: 'u', tags: ['draw'],
    text: 'At the start of your turn, flip it: heads (50%), draw an extra card.',
    flavor: '"Heads, I win. Tails, flip again."',
    start: async (E, p) => { if (E.rnd() < 0.5) { E.log('The Lucky Coin lands heads: an extra card.', ''); await E.draw(p, 1); } },
    art: { img: 'fo_coin', alt: 'my_queenseye' } });

  add('fo_teller', { name: 'Hedge Fortune-Teller', type: 'ally', cost: 3, atk: 2, hp: 3, rarity: 'r', race: 'Human', tags: ['draw'],
    text: 'When she enters play, look at the top 3 cards of your deck. Put the costliest into your hand and the others on the bottom.',
    flavor: '"I see a long road, a tall stranger, and you owing me two silver."',
    onEnter: async (E, c) => {
      const p = c.p, top = p.deck.splice(-3, 3); if (!top.length) return;
      top.sort((a, b) => (C[a.id].cost || 0) - (C[b.id].cost || 0));
      const best = top.pop();
      p.deck.unshift(...top);
      if (p.hand.length < 10) p.hand.push(best); else p.grave.push(best);
      E.log(`The Fortune-Teller turns up ${C[best.id].name}.`, '');
    },
    art: { img: 'fo_teller', alt: 'my_queenseye' } });

  add('fo_dice', { name: 'Gambler\'s Dice', type: 'item', cost: 2, rarity: 'r', use: { cost: 1, exhaust: true, target: 'enemy' }, tags: ['dmg'], dmg: 3,
    text: 'Use: pay 1 and exhaust this, then roll a D6. 1-2: 2 damage to your own hero. 3-6: 4 damage to the chosen enemy.',
    flavor: 'Loaded? Only with hope.',
    urun: async (E, c) => { const n = d6(E); if (n <= 2) { say(E, c.p, 'Gambler\'s Dice', n, 'bad luck'); await E.dmg(E.heroT(c.p), 2, { kind: 'effect' }); } else { say(E, c.p, 'Gambler\'s Dice', n, 'a hit'); await E.dmg(c.target, 4, { p: c.p, kind: 'effect' }); } },
    art: { img: 'fo_dice', alt: 'hourglass' } });

  add('fo_twist', { name: 'Twist of Fate', type: 'ability', speed: 'instant', react: 'hero', cost: 2, rarity: 'e', target: 'none', tags: ['elusive', 'shield'], shield: 2,
    text: 'Roll a D6. 4-6: your hero is Shrouded until your next turn. 1-3: prevent the next 2 damage to your hero.',
    flavor: 'The arrow was true. The wind had other plans.',
    run: async (E, c) => { const n = d6(E); if (n >= 4) { say(E, c.p, 'Twist of Fate', n, 'fate turns aside'); E.elusive(c.p); } else { say(E, c.p, 'Twist of Fate', n, 'a small mercy'); E.shield(c.p, 2); } },
    art: { img: 'fo_twist', alt: 'hourglass' } });

  add('fo_tymbril', { name: 'Tymbril, Goblin Bookmaker', type: 'ally', cost: 4, atk: 3, hp: 4, rarity: 'e', race: 'Goblin', kw: ['unique'], tags: ['ramp'],
    text: 'At the start of your turn, roll a D6. 5-6: gain 1 extra resource this turn.',
    flavor: '"Odds on the dragon are terrible. I\'ll take your bet anyway."',
    start: async (E, p) => { const n = d6(E); if (n >= 5) { say(E, p, 'Tymbril', n, 'pays out'); E.gainRes(p, 1); } },
    art: { img: 'fo_tymbril', alt: 'tinkerer' } });

  const SER = [
    ['the party is healed', async (E, p) => { for (const t of E.friendlyChars()) await E.heal(t, 3); }],
    ['two cards', async (E, p) => E.draw(p, 2)],
    ['3 damage to each enemy', async (E, p) => { for (const t of E.aoe(E.enemies(), 3)) await E.dmg(t, 3, { p, kind: 'effect' }); }],
    ['two Fortune Sprites', async (E, p) => E.summonAlly(p, 'fo_sprite', 2)],
    ['allies +2 ATK', async (E, p) => E.allyTempAtk(p, 2)],
  ];
  const seraveth = async (E, p) => { const n = d6(E); if (n === 6) { say(E, p, 'Seraveth', n, 'ALL OF IT'); for (const [, f] of SER) await f(E, p); } else { say(E, p, 'Seraveth', n, SER[n - 1][0]); await SER[n - 1][1](E, p); } };
  add('fo_seraveth', { name: 'Seraveth, Queen of Fortune', type: 'ally', cost: 7, atk: 5, hp: 7, rarity: 'l', race: 'Fey', kw: ['unique'], tags: ['summon', 'heal', 'aoe', 'draw', 'buff'],
    text: 'When she enters play, and at the start of each of your turns, roll a D6. 1: heal 3 damage from each friendly hero and ally. 2: draw 2 cards. 3: deal 3 damage to each enemy. 4: summon two 2/2 Fortune Sprites. 5: your allies get +2 ATK this turn. 6: all of them.',
    flavor: 'She never cheats. She simply never loses.',
    onEnter: async (E, c) => seraveth(E, c.p), start: seraveth,
    art: { img: 'fo_seraveth', alt: 'starseer' } });
})(globalThis.RB);
