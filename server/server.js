// Raidbound online co-op relay.
// Every browser runs the same game engine with the same seed. This server only
// keeps lobbies, orders the players' commands, and replays them to anyone who
// reconnects. It never runs game rules itself.
const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const rooms = new Map(); // code -> room
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); } while (rooms.has(c)); return c; };
const newId = () => Math.random().toString(36).slice(2, 10);
// #65 dungeon runs: up to 3 heroes; difficulty sets the dungeon's starting level and who goes first
const DMODES = { novice: [1, false], experienced: [1, true], heroic: [2, true], legendary: [3, true] };
// player vs player: duel1 = 1v1, duel2 = 2v2, race = 2v2 against a raid boss (and each other)
const PVP = { duel1: { size: 2, pvp: 'duel' }, duel2: { size: 4, pvp: 'duel' }, race: { size: 4, pvp: 'race' },
  // free-for-all: every hero for themselves (3 or 4 heroes), in the Arena or racing a raid boss
  ffa: { size: 4, min: 3, pvp: 'duel', ffa: true }, ffarace: { size: 4, min: 3, pvp: 'race', ffa: true } };
// bossvs: one player is the raid boss, the others (and AI) are the heroes
const MODES = ['raid', 'dungeon', 'duel1', 'duel2', 'race', 'ffa', 'ffarace', 'bossvs'];
const cap = room => PVP[room.mode] ? PVP[room.mode].size : room.mode === 'dungeon' ? 3 : room.mode === 'bossvs' ? 5 : 4;
const isTeamMode = room => !!(PVP[room.mode] && !PVP[room.mode].ffa);
const teamCount = (room, k) => room.players.filter(p => p.team === k).length;
const smallerTeam = room => teamCount(room, 0) <= teamCount(room, 1) ? 0 : 1;
// keep teams even when a mode starts or players come and go: anyone on an overfull team moves across
function balanceTeams(room) {
  if (room.mode === 'bossvs' && !room.players.some(p => p.boss)) { const h = room.players.find(p => p.id === room.host) || room.players.find(p => !p.bot); if (h) h.boss = true; }
  if (room.mode !== 'bossvs') room.players.forEach(p => { p.boss = false; });
  if (!isTeamMode(room)) return;
  const half = cap(room) / 2;
  room.players.forEach(p => { if (p.team !== 0 && p.team !== 1) p.team = smallerTeam(room); });
  for (const k of [0, 1]) while (teamCount(room, k) > half && teamCount(room, 1 - k) < half) { const mv = room.players.filter(p => p.team === k).pop(); mv.team = 1 - k; }
}

const server = http.createServer((req, res) => {
  if (req.url === '/version') { res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' }); return res.end('pvp4'); }
  // Find a game: parties that are open to anyone (waiting for players), and games in progress anyone may watch
  if (req.url.split('?')[0] === '/rooms') {
    const list = [];
    for (const r of rooms.values()) {
      if (!r.public || !r.players.some(p => !p.bot && p.ws && p.ws.readyState === 1)) continue;
      const host = r.players.find(p => p.id === r.host);
      list.push({ code: r.code, mode: r.mode, raid: r.raid, diff: r.diff, n: r.players.length, max: cap(r), host: host ? host.name : '', started: !!r.start, watchers: (r.watchers || []).length,
        ranked: !!r.ranked, heroes: r.players.map(p => p.hero), age: Math.round((Date.now() - (r.opened || r.touched)) / 1000) });
    }
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ rooms: list.slice(0, 60) }));
  }
  res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
  res.end(`Raidbound lobby server is awake. Rooms open: ${rooms.size}\n`);
});
const wss = new WebSocketServer({ server });

function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function lobbyState(room) {
  return { t: 'lobby', code: room.code, host: room.host, started: !!room.start, mode: room.mode, ranked: !!room.ranked, raid: room.raid, diff: room.diff, max: cap(room), public: !!room.public, watchers: (room.watchers || []).map(w => w.name),
    players: room.players.map(p => ({ id: p.id, name: p.name, hero: p.hero, deckMode: p.deckMode, ready: !!p.deck, online: !!p.bot || !!(p.ws && p.ws.readyState === 1), ai: !!p.ai, bot: !!p.bot, team: p.team === 1 ? 1 : 0, boss: !!p.boss, acct: p.acct || null, title: p.title || '' })) };
}
function broadcast(room, msg) { for (const p of room.players) send(p.ws, msg); for (const w of room.watchers || []) send(w.ws, msg); }
// Chat: plain text only, kept apart from the game's command list so it can never knock players out of step.
// The last 50 lines are kept so someone who drops and rejoins sees what they missed.
const CHAT_KEEP = 50, CHAT_LEN = 200, CHAT_BURST = 6, CHAT_WINDOW = 8000;
const cleanChat = t => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_LEN);
const chatLog = room => ({ t: 'chatlog', log: room.chat });
function pushCmd(room, c, from) {
  const m = { t: 'cmd', seq: room.cmds.length, c, from };
  room.cmds.push(m);
  broadcast(room, m);
}

wss.on('connection', ws => {
  let room = null, me = null;
  ws.isAlive = true; // #145 heartbeat
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', raw => {
    ws.isAlive = true;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'ping') return send(ws, { t: 'pong' });
    // Quick Match: join the fullest open party of that kind, or open a new one that others can find
    if (m.t === 'quick') {
      const rankedQ = m.mode === 'ranked';
      if (rankedQ && !m.acct) return send(ws, { t: 'error', why: 'Log in to play ranked.' });
      const mode = rankedQ ? 'duel1' : MODES.includes(m.mode) ? m.mode : 'raid';
      const open = [...rooms.values()].filter(r => r.public && !r.start && r.mode === mode && !!r.ranked === rankedQ && !(rankedQ && r.players.some(p => p.acct && String(p.acct).toLowerCase() === String(m.acct).toLowerCase())) && r.players.length < cap(r) && r.players.some(p => !p.bot && p.ws && p.ws.readyState === 1))
        .sort((a, b) => b.players.filter(p => !p.bot).length - a.players.filter(p => !p.bot).length);
      if (open.length) m = { t: 'join', code: open[0].code, name: m.name, hero: m.hero };
      else m = { t: 'create', name: m.name, hero: m.hero, mode, public: true, raid: m.raid, ranked: rankedQ };
    }
    // spectators: watch a game (by its code) without playing. They get everything the players get but can't send moves.
    if (m.t === 'watch') {
      const r = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!r) return send(ws, { t: 'error', why: 'No game with that code. Check the letters and try again.' });
      room = r; r.watchers = r.watchers || [];
      const w = { id: 'w-' + newId(), name: (m.name || 'Watcher').slice(0, 24), ws };
      r.watchers.push(w); me = null; ws.watcher = w; ws.watchRoom = r;
      send(ws, { t: 'welcome', id: w.id, code: r.code, watch: true });
      send(ws, chatLog(r));
      broadcast(r, lobbyState(r));
      if (r.start) { send(ws, Object.assign({}, r.start, { replay: true })); for (const c of r.cmds) send(ws, c); send(ws, { t: 'caughtup', seq: r.cmds.length }); }
      return;
    }
    if (ws.watcher && m.t === 'chat') { // watchers may chat (marked as watching)
      const r = ws.watchRoom, w = ws.watcher, text = cleanChat(m.text); if (!text || !r) return;
      const now = Date.now(); w.chatT = (w.chatT || []).filter(x => now - x < CHAT_WINDOW); if (w.chatT.length >= CHAT_BURST) return send(ws, { t: 'chatslow' }); w.chatT.push(now);
      const line = { t: 'chat', n: ++r.chatN, id: w.id, from: w.name + ' (watching)', text, q: !!m.q, watch: true };
      r.chat.push(line); if (r.chat.length > CHAT_KEEP) r.chat.shift(); return broadcast(r, line);
    }
    if (ws.watcher) return;
    if (m.t === 'create') {
      const code = newCode();
      room = { code, host: null, players: [], mode: MODES.includes(m.mode) ? m.mode : 'raid', raid: m.raid ? String(m.raid) : m.mode === 'dungeon' ? 'thornwood' : 'crypt', diff: m.mode === 'dungeon' ? 'novice' : 'normal', start: null, cmds: [], chat: [], chatN: 0, touched: Date.now(), opened: Date.now(), public: !!m.public, watchers: [], ranked: !!m.ranked };
      rooms.set(code, room);
      me = { id: newId(), name: (m.name || 'Hero').slice(0, 24), hero: m.hero || 'aldric', deckMode: 'starter', deck: null, ws, team: 0 };
      room.host = me.id; room.players.push(me); balanceTeams(room);
      send(ws, { t: 'welcome', id: me.id, code, quick: !!m.public });
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'join') {
      const r = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!r) return send(ws, { t: 'error', why: 'No raid with that code. Check the letters and try again.' });
      // rejoin with a known id
      const known = m.id && r.players.find(p => p.id === m.id);
      if (known) {
        const wasAi = known.ai;
        room = r; me = known; me.ws = ws; me.ai = false;
        send(ws, { t: 'welcome', id: me.id, code: r.code, rejoin: true });
        send(ws, chatLog(r));
        broadcast(r, lobbyState(r));
        if (r.start) {
          // #145: say that this start is a replay, so the client only waits for a catch-up when one is really coming
          send(ws, Object.assign({}, r.start, { replay: true })); for (const c of r.cmds) send(ws, c); send(ws, { t: 'caughtup', seq: r.cmds.length });
          if (wasAi) pushCmd(r, { t: 'human', seat: (r.order || r.players).indexOf(me) }, 'server');
        }
        return;
      }
      if (r.start) return send(ws, { t: 'error', why: 'That raid has already started.' });
      if (r.players.length >= cap(r)) return send(ws, { t: 'error', why: `That ${r.mode === 'dungeon' ? 'dungeon run' : 'raid'} is full (${cap(r)} heroes).` });
      room = r;
      me = { id: newId(), name: (m.name || 'Hero').slice(0, 24), hero: m.hero || 'aldric', deckMode: 'starter', deck: null, ws, team: smallerTeam(r) };
      r.players.push(me);
      send(ws, { t: 'welcome', id: me.id, code: r.code });
      send(ws, chatLog(r));
      return broadcast(r, lobbyState(r));
    }
    if (!room || !me) return;
    room.touched = Date.now();
    if (m.t === 'seat') { // hero / deck choice in the lobby
      if (room.start) return;
      if (m.hero) me.hero = String(m.hero);
      if (m.deckMode) me.deckMode = String(m.deckMode);
      me.deck = Array.isArray(m.deck) ? m.deck.slice(0, 90) : null; // decks are 50 cards (plus 10 resources); room to spare
      me.lands = Array.isArray(m.lands) ? m.lands.slice(0, 10).map(String) : null; // #125: the hero's ten lands (the game checks them)
      me.pet = m.pet || null;
      me.acct = typeof m.acct === 'string' && /^[A-Za-z0-9_]{3,20}$/.test(m.acct) ? m.acct : null; // logged-in account name (ranked matches)
      if (m.name) me.name = String(m.name).slice(0, 24);
      me.title = typeof m.title === 'string' ? m.title.slice(0, 32) : ''; // a title earned in the game (shown next to the name)
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'settings' && me.id === room.host && !room.start) {
      if (room.ranked && m.mode && m.mode !== 'duel1') return send(ws, { t: 'error', why: 'This is a ranked 1v1 lobby. Leave it to play something else.' });
      if (MODES.includes(m.mode)) {
        const want = PVP[m.mode] ? PVP[m.mode].size : m.mode === 'dungeon' ? 3 : 4;
        if (room.players.length > want) return send(ws, { t: 'error', why: `${m.mode === 'dungeon' ? 'Dungeons take' : m.mode === 'duel1' ? 'A 1v1 duel takes' : 'That mode takes'} up to ${want} heroes. Remove a hero first.` });
        room.mode = m.mode; balanceTeams(room);
      }
      if (m.raid) room.raid = String(m.raid);
      if (m.diff) room.diff = String(m.diff);
      if (typeof m.public === 'boolean') room.public = m.public;
      return broadcast(room, lobbyState(room));
    }
    // #PvP: pick a side (yourself; the host also moves AI heroes)
    if (m.t === 'team' && !room.start && isTeamMode(room)) {
      const who = m.id && me.id === room.host ? room.players.find(x => x.id === m.id) : me; if (!who) return;
      const k = m.team === 1 ? 1 : 0; if (who.team === k) return;
      if (teamCount(room, k) >= cap(room) / 2) return send(ws, { t: 'error', why: 'That team is full. Someone has to switch first.' });
      who.team = k;
      return broadcast(room, lobbyState(room));
    }
    // bossvs: a player takes the boss's seat (the one who had it becomes a hero again)
    if (m.t === 'role' && !room.start && room.mode === 'bossvs') {
      const who = m.id && me.id === room.host ? room.players.find(x => x.id === m.id && !x.bot) : me; if (!who) return;
      room.players.forEach(p => { p.boss = false; }); who.boss = true;
      return broadcast(room, lobbyState(room));
    }
    // #35: the host can fill empty seats with AI heroes
    if (m.t === 'addbot' && me.id === room.host && !room.start) {
      if (room.ranked) return send(ws, { t: 'error', why: 'Ranked matches are between two players. No AI heroes.' });
      if (room.players.length >= cap(room)) return send(ws, { t: 'error', why: `The party is full (${cap(room)} heroes).` });
      room.players.push({ id: 'bot-' + newId(), bot: true, ai: true, ws: null, name: String(m.name || 'AI hero').slice(0, 24), hero: String(m.hero || 'aldric'), deckMode: 'starter', deck: Array.isArray(m.deck) ? m.deck.slice(0, 60) : null, team: m.team === 0 || m.team === 1 ? (teamCount(room, m.team) < cap(room) / 2 ? m.team : 1 - m.team) : smallerTeam(room) });
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'botset' && me.id === room.host && !room.start) {
      const b = room.players.find(x => x.id === m.id && x.bot); if (!b) return;
      if (m.hero) b.hero = String(m.hero); if (m.name) b.name = String(m.name).slice(0, 24);
      if (Array.isArray(m.deck)) b.deck = m.deck.slice(0, 60);
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'kick' && me.id === room.host && !room.start) {
      const p = room.players.find(x => x.id === m.id); if (!p || p.id === room.host) return;
      send(p.ws, { t: 'error', why: 'The host removed you from the lobby.' });
      room.players = room.players.filter(x => x !== p);
      balanceTeams(room);
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'start' && me.id === room.host && !room.start) {
      if (room.players.some(p => !p.deck && !p.boss)) return send(ws, { t: 'error', why: 'Someone is still choosing a deck.' });
      if (room.players.length > cap(room)) return send(ws, { t: 'error', why: `Too many heroes (up to ${cap(room)}).` });
      const pv = PVP[room.mode];
      if (room.mode === 'bossvs') {
        balanceTeams(room);
        const boss = room.players.find(p => p.boss && !p.bot);
        if (!boss) return send(ws, { t: 'error', why: 'Someone has to play the raid boss.' });
        if (room.players.length < 2) return send(ws, { t: 'error', why: 'The boss needs at least one hero to fight. Add an AI hero or wait for a friend.' });
      }
      if (room.ranked) {
        const hum = room.players.filter(p => !p.bot);
        if (hum.length !== 2 || room.players.length !== 2) return send(ws, { t: 'error', why: 'A ranked match needs two players.' });
        if (hum.some(p => !p.acct) || hum[0].acct.toLowerCase() === hum[1].acct.toLowerCase()) return send(ws, { t: 'error', why: 'Both players must be logged in to different accounts.' });
      }
      if (pv && pv.ffa && room.players.length < pv.min) return send(ws, { t: 'error', why: `A free-for-all needs ${pv.min} or 4 heroes. Add an AI hero to fill a seat.` });
      if (pv && !pv.ffa) {
        balanceTeams(room);
        const half = pv.size / 2;
        if (teamCount(room, 0) !== half || teamCount(room, 1) !== half) return send(ws, { t: 'error', why: `Each team needs ${half} hero${half > 1 ? 'es' : ''}. Add an AI hero to fill the empty seat${half > 1 ? 's' : ''}.` });
      }
      const seed = Math.floor(Math.random() * 1e9);
      const sp = +m.speed;
      // team games: seats alternate between the teams (Gold, Silver, Gold, Silver), which is also the turn order
      const bossP = room.mode === 'bossvs' ? room.players.find(p => p.boss) : null;
      let order = bossP ? room.players.filter(p => p !== bossP) : room.players;
      if (pv && !pv.ffa) { const t0 = room.players.filter(p => p.team === 0), t1 = room.players.filter(p => p.team === 1); order = []; t0.forEach((p, i) => { order.push(p); if (t1[i]) order.push(t1[i]); }); }
      const cfg = { raid: room.raid, difficulty: pv && pv.pvp === 'duel' ? 'normal' : room.diff, seed, online: true, speed: sp > 0 && sp <= 1 ? sp : 0.55, pvp: pv ? pv.pvp : undefined,
        party: order.map((p, i) => ({ hero: p.hero, deck: p.deck, lands: p.bot ? null : p.lands || null, name: p.name, pet: p.bot ? null : p.pet || null, owner: p.bot ? null : p.id, auto: !!p.bot, team: pv ? (pv.ffa ? i : p.team) : undefined, acct: p.bot ? null : p.acct || null })) };
      if (room.ranked) cfg.ranked = true;
      if (pv && pv.ffa) cfg.ffa = true;
      if (bossP) Object.assign(cfg, { bossPlayer: true, bossOwner: bossP.id, bossName: bossP.name });
      room.order = pv || bossP ? order : null;
      if (room.mode === 'dungeon') { const dm = DMODES[room.diff] || DMODES.novice; Object.assign(cfg, { dungeon: true, dungeonLevel: dm[0], dungeonFirst: dm[1] }); }
      room.start = { t: 'start', cfg };
      broadcast(room, room.start);
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'cmd' && room.start) return pushCmd(room, m.c, me.id);
    // after a run ends the host opens the same lobby again for the next one
    if (m.t === 'reopen' && me.id === room.host && room.start) {
      room.start = null; room.cmds = []; room.order = null;
      room.players = room.players.filter(p => p.bot || (p.ws && p.ws.readyState === 1));
      room.players.forEach(p => { if (!p.bot) p.ai = false; });
      return broadcast(room, lobbyState(room));
    }
    if (m.t === 'chat') {
      const text = cleanChat(m.text); if (!text) return;
      const now = Date.now();
      me.chatT = (me.chatT || []).filter(x => now - x < CHAT_WINDOW);
      if (me.chatT.length >= CHAT_BURST) return send(ws, { t: 'chatslow' }); // spam guard: 6 lines in 8 seconds
      me.chatT.push(now);
      const line = { t: 'chat', n: ++room.chatN, id: me.id, from: me.name, text, q: !!m.q };
      room.chat.push(line); if (room.chat.length > CHAT_KEEP) room.chat.shift();
      return broadcast(room, line);
    }
  });
  ws.on('close', () => {
    if (ws.watcher && ws.watchRoom) { const r = ws.watchRoom; r.watchers = (r.watchers || []).filter(w => w !== ws.watcher); return broadcast(r, lobbyState(r)); }
    if (!room || !me) return;
    if (me.ws !== ws) return; // replaced by a newer connection
    me.ws = null;
    if (!room.start) {
      room.players = room.players.filter(p => p !== me);
      if (!room.players.some(p => !p.bot)) return rooms.delete(room.code);
      balanceTeams(room);
      if (room.host === me.id) room.host = room.players.find(p => !p.bot).id;
      return broadcast(room, lobbyState(room));
    }
    // mid-raid: give the hero to the AI after a short grace period
    setTimeout(() => {
      if (me.ws || me.ai) return;
      me.ai = true;
      const seat = (room.order || room.players).indexOf(me);
      pushCmd(room, { t: 'ai', seat }, 'server');
      broadcast(room, lobbyState(room));
    }, +process.env.GRACE_MS || 20000);
  });
});

// #145: a phone that falls asleep can lose its connection without the server hearing about it. Ping every socket and
// drop the ones that don't answer, so a sleeping player isn't mistaken for one who is still here.
setInterval(() => { for (const ws of wss.clients) { if (ws.isAlive === false) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch (e) { /* closing */ } } }, +process.env.HEARTBEAT_MS || 30000);
// tidy up rooms nobody has touched for 3 hours
setInterval(() => { const now = Date.now(); for (const [k, r] of rooms) if (now - r.touched > 3 * 3600e3 && !r.players.some(p => p.ws && p.ws.readyState === 1)) rooms.delete(k); }, 600e3);
server.listen(PORT, () => console.log('Raidbound lobby listening on ' + PORT));
