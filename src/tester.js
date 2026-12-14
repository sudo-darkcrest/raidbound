/* RAIDBOUND — tester save. Opening the game with #tester-ironfang-7q3x unlocks everything in this browser
   (every hero at level 10, every card at full copies, every skin and Vault cosmetic, all raid and dungeon
   difficulties, lots of gold). The old save is kept and comes back with #tester-restore. */
(function (RB) {
  const KEY = 'raidbound.save.v1', BAK = 'raidbound.save.backup';
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#tester-')) location.reload(); });
  const h = location.hash;
  const done = msg => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } alert(msg); location.reload(); };
  if (h === '#tester-restore') {
    let b = null; try { b = localStorage.getItem(BAK); } catch (e) { }
    if (!b) return done('There is no saved backup to restore.');
    if (!confirm('Put back the save you had before the tester save?')) return;
    localStorage.setItem(KEY, b); localStorage.removeItem(BAK);
    return done('Your old save is back.');
  }
  if (h !== '#tester-ironfang-7q3x') return;
  if (!confirm('Unlock everything for testing? Your current save is kept as a backup. Open the game with #tester-restore to get it back.')) return;
  const U = RB.UI, s = U.save;
  try { if (!localStorage.getItem(BAK)) localStorage.setItem(BAK, localStorage.getItem(KEY) || JSON.stringify(s)); } catch (e) { }
  const C = RB.CARDS, H = RB.HEROES;
  for (const d of Object.values(C)) s.owned[d.id] = Math.max(s.owned[d.id] || 0, RB.maxCopies(d));
  s.heroes = Object.keys(H);
  s.heroXp = s.heroXp || {}; for (const hid of Object.keys(H)) s.heroXp[hid] = Math.max(s.heroXp[hid] || 0, RB.HERO_XP[RB.HERO_MAX]);
  s.skinsOwned = Object.keys(RB.SKINS || {});
  s.cos = Object.keys(RB.COSMETICS || {});
  s.titles = s.titles || [];
  for (const hid of Object.keys(H)) for (let l = 2; l <= RB.HERO_MAX; l++) { const r = RB.levelReward(hid, l); if (r.title && !s.titles.includes(r.title)) s.titles.push(r.title); }
  for (const id of Object.keys(RB.RAIDS || {})) { s.wins[id] = Math.max(s.wins[id] || 0, 1); s.heroicWins[id] = Math.max(s.heroicWins[id] || 0, 1); }
  s.dxp = Math.max(s.dxp || 0, RB.DXP_LEVELS ? RB.DXP_LEVELS[RB.DXP_LEVELS.length - 1] : 0);
  s.dlegend = Math.max(s.dlegend || 0, 1);
  s.gold = Math.max(s.gold || 0, 100000);
  s.tutorialDone = true; s.seen = true;
  s.starterGot = []; // lets every hero's starter deck build again
  U.persist();
  done('Everything is unlocked. Have fun testing!');
})(globalThis.RB);
