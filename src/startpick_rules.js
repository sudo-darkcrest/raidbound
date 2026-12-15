/* RAIDBOUND — #155 pick your starting heroes (Dec 15, 2026): the rules half, loaded before the save.
   A new save (save.startPick = 'pending') chooses 2 of the 6 starting heroes. The other 4 get unlock goals.
   Saves from before this change have no startPick and keep every starting hero. */
(function (RB) {
  const H = RB.HEROES;
  RB.START_HEROES = Object.keys(H).filter(id => !H[id].unlock); // the six starting heroes
  RB.START_PICKS = 2;
  RB.START_GOLD = 150; // a little extra gold for the heroes you didn't pick
  // goals for the unpicked starting heroes, handed out in this order (hero order, not pick order)
  const easiest = () => Object.values(RB.RAIDS)[0];
  RB.START_GOALS = [
    () => ({ how: 'win:' + easiest().id, text: 'Beat ' + easiest().name }),
    () => ({ how: 'dungeon', text: 'Clear any dungeon' }),
    () => ({ how: 'cards:90', text: 'Collect 90 different cards' }),
    () => ({ how: 'gold:200', text: 'Buy for 200 gold in the Market' }),
  ];
  RB.pickMode = save => !!save && (save.startPick === 'pending' || Array.isArray(save.startPick));
  // the goal of an unpicked starting hero for this save (null if the hero is picked or the save is an old one)
  RB.startGoal = (id, save) => {
    if (!Array.isArray(save && save.startPick) || !RB.START_HEROES.includes(id) || save.startPick.includes(id)) return null;
    const left = RB.START_HEROES.filter(h => !save.startPick.includes(h));
    const f = RB.START_GOALS[left.indexOf(id)] || RB.START_GOALS[RB.START_GOALS.length - 1];
    return f();
  };
  const goalMet = (g, save) => {
    if (g.how.startsWith('win:')) return (save.wins[g.how.slice(4)] || 0) > 0;
    if (g.how === 'dungeon') return Object.values(save.dclears || {}).some(n => n > 0);
    if (g.how.startsWith('cards:')) return Object.entries(save.owned || {}).filter(([id, n]) => n > 0 && RB.CARDS[id] && !RB.isResCard(RB.CARDS[id])).length >= +g.how.slice(6);
    return false; // gold: bought in the Market, which adds the hero to save.heroes
  };
  const prev = RB.heroUnlocked;
  RB.heroUnlocked = (id, save) => {
    if (RB.pickMode(save) && RB.START_HEROES.includes(id)) {
      if ((save.heroes || []).includes(id)) return true;
      if (save.startPick === 'pending') return false;
      if (save.startPick.includes(id)) return true;
      return goalMet(RB.startGoal(id, save), save);
    }
    return prev(id, save);
  };
})(globalThis.RB);
