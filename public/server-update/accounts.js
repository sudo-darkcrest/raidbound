// Raidbound accounts + cloud saves. Runs on the DL380 (kilo04) behind Tailscale Funnel.
// No dependencies: Node 18+ built-ins only. Data lives in ./data (or $DATA_DIR) as small JSON files.
//
//   POST /api/register  {user, pass}          -> {user, token}
//   POST /api/login     {user, pass}          -> {user, token}
//   POST /api/logout                          (auth)
//   POST /api/password  {old, pass}           (auth) -> {ok}
//   GET  /api/save                            (auth) -> {rev, updated, save|null}
//   PUT  /api/save      {save, baseRev, force} (auth) -> {rev, updated} or 409 {rev, updated}
//   GET  /api/health                          -> {ok, v}
// Social (all need a log-in unless marked public):
//   POST /api/presence {party}                -> {invites, friendsOnline, deliveries, trades}   (every minute while the game is open)
//   GET  /api/friends                         -> {friends, incoming, outgoing, invites}
//   POST /api/friends/request|accept|decline|remove {user}
//   POST /api/invite {user, code, mode}   POST /api/invite/dismiss {from, code}
//   POST /api/ranked/report {match, players:[{user,team}], winTeam}   GET /api/ranked/me   POST /api/ranked/claim
//   GET  /api/ranked/top (public)
//   POST /api/trade/offer {to, give, want, note}   POST /api/trade/accept|decline|cancel {id}   GET /api/trades   POST /api/trade/ack {ids}
//   POST /api/daily {tz}  -> today's D100 roll (made on first call each day)   POST /api/daily/claim {adj} -> {final}
//   POST /api/board/submit {raid, diff, rounds, dmg, size, heroes, party}   GET /api/boards?raid=&diff=&week= (public)
// The game runs in the players' browsers, so results and collections are taken on trust (this is a game among friends).
// Auth: "Authorization: Bearer <token>". Tokens are random; only their SHA-256 is stored.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 8787;
const HOST = process.env.HOST || '127.0.0.1'; // Funnel forwards to localhost; nothing else needs to reach it
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const ORIGINS = (process.env.ALLOW_ORIGINS || 'https://raidbound.onrender.com').split(',').map(s => s.trim()).filter(Boolean);
const MAX_BODY = 4 * 1024 * 1024;           // a save is well under this
const TOKEN_DAYS = 180, MAX_TOKENS = 10;

for (const d of ['users', 'saves', 'social', 'trades', 'boards']) fs.mkdirSync(path.join(DATA, d), { recursive: true });

/* ---------- storage ---------- */
const keyOf = u => String(u).toLowerCase();
const fileOf = (kind, u) => path.join(DATA, kind, keyOf(u) + '.json');
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
function writeJson(f, obj) { // atomic: write a temp file, then rename over the old one
  const tmp = f + '.' + process.pid + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, f);
}
// one write at a time per user, so two devices saving at once can't interleave
const locks = new Map();
function withLock(u, fn) {
  const k = keyOf(u), prev = locks.get(k) || Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(k, next.catch(() => {}));
  return next;
}

/* ---------- passwords and tokens ---------- */
const scrypt = (pass, salt) => new Promise((res, rej) => crypto.scrypt(pass, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? rej(e) : res(k.toString('hex'))));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const USER_RE = /^[A-Za-z0-9_]{3,20}$/;
function checkPass(p) { return typeof p === 'string' && p.length >= 8 && p.length <= 200; }
function newToken(rec) {
  const t = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  rec.tokens = (rec.tokens || []).filter(x => x.exp > now).slice(-(MAX_TOKENS - 1));
  rec.tokens.push({ h: sha(t), exp: now + TOKEN_DAYS * 864e5 });
  return t;
}
function authUser(req) {
  const m = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '');
  const u = req.headers['x-raidbound-user'];
  if (!m || !u || !USER_RE.test(u)) return null;
  const rec = readJson(fileOf('users', u));
  if (!rec) return null;
  const h = sha(m[1]), now = Date.now();
  return (rec.tokens || []).some(x => x.h === h && x.exp > now) ? { rec, h } : null;
}

/* ---------- rate limits (per IP): failed logins and new accounts ---------- */
const hits = new Map();
function limited(ip, kind, max, windowMs) {
  const k = kind + ip, now = Date.now(), list = (hits.get(k) || []).filter(t => now - t < windowMs);
  hits.set(k, list);
  return list.length >= max;
}
function hit(ip, kind) { const k = kind + ip; (hits.get(k) || hits.set(k, []).get(k)).push(Date.now()); }
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 36e5)) hits.delete(k); }, 6e5).unref();
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

/* ---------- http ---------- */
function cors(req, res) {
  const o = req.headers.origin;
  if (o && (ORIGINS.includes(o) || ORIGINS.includes('*') || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o))) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization, x-raidbound-user');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}
function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }
function body(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > MAX_BODY) { reject(Object.assign(new Error('too big'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(Object.assign(new Error('bad json'), { code: 400 })); } });
    req.on('error', reject);
  });
}

/* ---------- social: friends, presence, invites ---------- */
const socialOf = u => readJson(fileOf('social', u)) || { friends: [], incoming: [], outgoing: [], deliveries: [] };
const putSocial = (u, o) => writeJson(fileOf('social', u), o);
const realName = u => { const r = USER_RE.test(u || '') ? readJson(fileOf('users', u)) : null; return r ? r.name : null; };
const same = (a, b) => keyOf(a) === keyOf(b);
const has = (list, u) => (list || []).some(x => same(x, u));
const drop = (list, u) => (list || []).filter(x => !same(x, u));
const presence = new Map(); // user key -> { at, party: {code, mode, open} }
const invites = new Map();  // user key -> [{from, code, mode, at}]
const ONLINE_MS = 150e3, INVITE_MS = 15 * 60e3;
const isOnline = u => { const p = presence.get(keyOf(u)); return !!p && Date.now() - p.at < ONLINE_MS; };
const liveInvites = u => (invites.get(keyOf(u)) || []).filter(i => Date.now() - i.at < INVITE_MS);
const SOCIAL = '_social'; // one lock for anything that touches two players' files
const cleanParty = p => p && /^[A-Z0-9]{5}$/.test(String(p.code || '')) ? { code: String(p.code), mode: String(p.mode || '').slice(0, 12), open: !!p.open, started: !!p.started } : null;

/* ---------- ranked 1v1 ---------- */
const RANKS = [[1550, 'Diamond'], [1400, 'Platinum'], [1250, 'Gold'], [1100, 'Silver'], [0, 'Bronze']];
const rankOf = r => RANKS.find(([m]) => r >= m)[1];
const REWARDS = { Bronze: { gold: 100, cos: [] }, Silver: { gold: 200, cos: [] }, Gold: { gold: 350, cos: ['back_laurel'] }, Platinum: { gold: 500, cos: ['back_laurel', 'board_arena'] }, Diamond: { gold: 800, cos: ['back_laurel', 'board_arena'] } };
const CHAMP_COS = 'back_diamond'; // the season's #1 player (Diamond Crest)
const MIN_GAMES = 5, PENDING_MS = 10 * 60e3;
const seasonNow = () => new Date().toISOString().slice(0, 7); // a season is a calendar month
const RFILE = () => path.join(DATA, 'ranked.json');
function ranked() {
  const R = readJson(RFILE()) || { season: seasonNow(), players: {}, matches: {}, past: {} };
  if (R.season !== seasonNow()) { // new month: last season's standings are kept for rewards, ratings move halfway back to 1000
    const fin = Object.entries(R.players).filter(([, p]) => p.g >= MIN_GAMES).sort((a, b) => b[1].r - a[1].r);
    R.past[R.season] = Object.fromEntries(fin.map(([k, p], i) => [k, { r: p.r, rank: rankOf(p.r), name: p.name, g: p.g, champ: i === 0 }]));
    const keep = Object.keys(R.past).sort().slice(-6); R.past = Object.fromEntries(keep.map(k => [k, R.past[k]]));
    for (const p of Object.values(R.players)) { p.r = Math.round(1000 + (p.r - 1000) / 2); p.w = 0; p.l = 0; p.g = 0; }
    R.season = seasonNow();
    writeJson(RFILE(), R);
  }
  return R;
}
const rp = (R, u) => R.players[keyOf(u)] || (R.players[keyOf(u)] = { name: realName(u) || u, r: 1000, w: 0, l: 0, g: 0 });
function applyMatch(R, m) {
  if (m.applied) return;
  const A = m.players.filter(p => p.team === m.winTeam), B = m.players.filter(p => p.team !== m.winTeam);
  const avg = l => l.reduce((t, p) => t + rp(R, p.user).r, 0) / l.length;
  const ea = 1 / (1 + Math.pow(10, (avg(B) - avg(A)) / 400));
  m.delta = {};
  for (const p of A) { const q = rp(R, p.user), k = q.g < 10 ? 40 : 32, d = Math.max(1, Math.round(k * (1 - ea))); q.r += d; q.w++; q.g++; m.delta[keyOf(p.user)] = d; }
  for (const p of B) { const q = rp(R, p.user), k = q.g < 10 ? 40 : 32, d = Math.max(1, Math.round(k * (1 - ea))); q.r = Math.max(0, q.r - d); q.l++; q.g++; m.delta[keyOf(p.user)] = -d; }
  m.applied = Date.now();
}
// a match counts when someone on the losing side reports it, when both sides agree, or 10 minutes after only the winners reported
function settle(R) {
  const now = Date.now();
  for (const [id, m] of Object.entries(R.matches)) {
    if (!m.applied && m.winTeam != null && now - m.created > PENDING_MS) applyMatch(R, m);
    if (now - m.created > 7 * 864e5) delete R.matches[id];
  }
}

/* ---------- trades ---------- */
const ID_RE = /^[a-z0-9_]{1,48}$/;
function cleanCards(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {}; let n = 0;
  for (const [id, k] of Object.entries(o)) { if (!ID_RE.test(id)) return null; const c = k | 0; if (c < 1 || c > 9) return null; out[id] = c; if (++n > 12) return null; }
  return out;
}
const tradeFile = id => path.join(DATA, 'trades', String(id).replace(/[^a-z0-9]/g, '') + '.json');
const deliver = (soc, add, why, trade) => { soc.deliveries = soc.deliveries || []; soc.deliveries.push({ id: crypto.randomBytes(6).toString('hex'), add, why, trade, at: Date.now() }); };
function tradesOf(u) {
  const out = [];
  for (const f of fs.readdirSync(path.join(DATA, 'trades'))) { const t = readJson(path.join(DATA, 'trades', f)); if (t && t.status === 'open' && (same(t.from, u) || same(t.to, u))) out.push(t); }
  return out;
}

/* ---------- weekly raid leaderboards ---------- */
const weekOf = d => { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y) / 864e5 + 1) / 7)).padStart(2, '0'); };
const boardFile = w => path.join(DATA, 'boards', w.replace(/[^0-9W-]/g, '') + '.json');

const routes = {
  'GET /api/health': async () => [200, { ok: true, v: 2 }],

  'POST /api/register': async (req, b) => {
    const ip = ipOf(req);
    if (limited(ip, 'reg', 5, 36e5)) return [429, { error: 'Too many new accounts from here. Try again later.' }];
    const { user, pass } = b;
    if (!USER_RE.test(user || '')) return [400, { error: 'Names are 3 to 20 letters, numbers or _.' }];
    if (!checkPass(pass)) return [400, { error: 'Passwords need at least 8 characters.' }];
    return withLock(user, async () => {
      if (fs.existsSync(fileOf('users', user))) return [409, { error: 'That name is taken.' }];
      const salt = crypto.randomBytes(16).toString('hex');
      const rec = { name: user, salt, hash: await scrypt(pass, salt), created: Date.now(), tokens: [] };
      const token = newToken(rec);
      writeJson(fileOf('users', user), rec);
      hit(ip, 'reg');
      return [200, { user: rec.name, token }];
    });
  },

  'POST /api/login': async (req, b) => {
    const ip = ipOf(req);
    if (limited(ip, 'fail', 10, 6e5)) return [429, { error: 'Too many tries. Wait 10 minutes.' }];
    const { user, pass } = b;
    const rec = USER_RE.test(user || '') ? readJson(fileOf('users', user)) : null;
    const ok = rec && typeof pass === 'string' && crypto.timingSafeEqual(Buffer.from(await scrypt(pass, rec.salt), 'hex'), Buffer.from(rec.hash, 'hex'));
    if (!ok) { hit(ip, 'fail'); return [401, { error: 'Wrong name or password.' }]; }
    return withLock(user, async () => {
      const fresh = readJson(fileOf('users', user)) || rec;
      const token = newToken(fresh);
      writeJson(fileOf('users', user), fresh);
      return [200, { user: fresh.name, token }];
    });
  },

  'POST /api/logout': async (req) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    return withLock(a.rec.name, async () => {
      const rec = readJson(fileOf('users', a.rec.name)); rec.tokens = (rec.tokens || []).filter(x => x.h !== a.h);
      writeJson(fileOf('users', a.rec.name), rec); return [200, { ok: true }];
    });
  },

  'POST /api/password': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    if (!checkPass(b.pass)) return [400, { error: 'Passwords need at least 8 characters.' }];
    const rec = a.rec;
    if (typeof b.old !== 'string' || !crypto.timingSafeEqual(Buffer.from(await scrypt(b.old, rec.salt), 'hex'), Buffer.from(rec.hash, 'hex'))) return [401, { error: 'Your current password is wrong.' }];
    return withLock(rec.name, async () => {
      const r = readJson(fileOf('users', rec.name));
      r.salt = crypto.randomBytes(16).toString('hex'); r.hash = await scrypt(b.pass, r.salt);
      r.tokens = (r.tokens || []).filter(x => x.h === a.h); // sign out everywhere else
      writeJson(fileOf('users', rec.name), r); return [200, { ok: true }];
    });
  },

  'GET /api/save': async (req) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const s = readJson(fileOf('saves', a.rec.name));
    return [200, s ? { rev: s.rev, updated: s.updated, save: s.save } : { rev: 0, updated: 0, save: null }];
  },

  'PUT /api/save': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    if (!b.save || typeof b.save !== 'object' || Array.isArray(b.save)) return [400, { error: 'No save sent.' }];
    return withLock(a.rec.name, async () => {
      const cur = readJson(fileOf('saves', a.rec.name)) || { rev: 0, updated: 0 };
      if (!b.force && (b.baseRev | 0) !== cur.rev) return [409, { error: 'Changed on another device.', rev: cur.rev, updated: cur.updated }];
      const next = { rev: cur.rev + 1, updated: Date.now(), save: b.save };
      // keep the previous save as a backup, in case a bad sync ever overwrites a good one
      if (cur.save) writeJson(fileOf('saves', a.rec.name).replace(/\.json$/, '.prev.json'), cur);
      writeJson(fileOf('saves', a.rec.name), next);
      return [200, { rev: next.rev, updated: next.updated }];
    });
  },

  /* ---------- friends and presence ---------- */
  'POST /api/presence': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const k = keyOf(a.rec.name); presence.set(k, { at: Date.now(), party: cleanParty(b.party) });
    const soc = socialOf(a.rec.name);
    return [200, { invites: liveInvites(a.rec.name), friendsOnline: (soc.friends || []).filter(isOnline).length, incoming: (soc.incoming || []).length, deliveries: (soc.deliveries || []).length, trades: tradesOf(a.rec.name).filter(t => same(t.to, a.rec.name)).length }];
  },
  'GET /api/friends': async (req) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const soc = socialOf(a.rec.name), R = ranked();
    const info = u => { const p = presence.get(keyOf(u)), on = isOnline(u), q = R.players[keyOf(u)]; return { user: u, online: on, party: on && p ? p.party : null, rating: q && q.g ? q.r : null, rank: q && q.g ? rankOf(q.r) : null }; };
    return [200, { friends: (soc.friends || []).map(info), incoming: soc.incoming || [], outgoing: soc.outgoing || [], invites: liveInvites(a.rec.name) }];
  },
  'POST /api/friends/request': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const other = realName(b.user); if (!other) return [404, { error: 'No player with that name.' }];
    if (same(other, a.rec.name)) return [400, { error: 'That\'s you!' }];
    return withLock(SOCIAL, async () => {
      const me = socialOf(a.rec.name), them = socialOf(other);
      if (has(me.friends, other)) return [200, { ok: true, already: true }];
      if (has(me.incoming, other)) { // they already asked: become friends
        me.incoming = drop(me.incoming, other); them.outgoing = drop(them.outgoing, a.rec.name);
        me.friends = [...drop(me.friends, other), other]; them.friends = [...drop(them.friends, a.rec.name), a.rec.name];
        putSocial(a.rec.name, me); putSocial(other, them); return [200, { ok: true, friends: true }];
      }
      if ((me.outgoing || []).length >= 50) return [400, { error: 'Too many requests waiting.' }];
      me.outgoing = [...drop(me.outgoing, other), other]; them.incoming = [...drop(them.incoming, a.rec.name), a.rec.name];
      putSocial(a.rec.name, me); putSocial(other, them); return [200, { ok: true }];
    });
  },
  'POST /api/friends/accept': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const other = realName(b.user); if (!other) return [404, { error: 'No player with that name.' }];
    return withLock(SOCIAL, async () => {
      const me = socialOf(a.rec.name), them = socialOf(other);
      if (!has(me.incoming, other)) return [400, { error: 'No request from that player.' }];
      me.incoming = drop(me.incoming, other); them.outgoing = drop(them.outgoing, a.rec.name);
      me.friends = [...drop(me.friends, other), other]; them.friends = [...drop(them.friends, a.rec.name), a.rec.name];
      putSocial(a.rec.name, me); putSocial(other, them); return [200, { ok: true }];
    });
  },
  'POST /api/friends/decline': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const other = realName(b.user) || String(b.user || '');
    return withLock(SOCIAL, async () => {
      const me = socialOf(a.rec.name), them = realName(other) ? socialOf(other) : null;
      me.incoming = drop(me.incoming, other); me.outgoing = drop(me.outgoing, other); putSocial(a.rec.name, me);
      if (them) { them.outgoing = drop(them.outgoing, a.rec.name); them.incoming = drop(them.incoming, a.rec.name); putSocial(other, them); }
      return [200, { ok: true }];
    });
  },
  'POST /api/friends/remove': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const other = realName(b.user) || String(b.user || '');
    return withLock(SOCIAL, async () => {
      const me = socialOf(a.rec.name); me.friends = drop(me.friends, other); putSocial(a.rec.name, me);
      if (realName(other)) { const them = socialOf(other); them.friends = drop(them.friends, a.rec.name); putSocial(other, them); }
      return [200, { ok: true }];
    });
  },
  'POST /api/invite': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const other = realName(b.user); if (!other) return [404, { error: 'No player with that name.' }];
    if (!has(socialOf(a.rec.name).friends, other)) return [403, { error: 'You can only invite friends.' }];
    const party = cleanParty({ code: b.code, mode: b.mode }); if (!party) return [400, { error: 'No party to invite to.' }];
    const k = keyOf(other), list = liveInvites(other).filter(i => !(same(i.from, a.rec.name) && i.code === party.code));
    list.push({ from: a.rec.name, code: party.code, mode: party.mode, at: Date.now() }); invites.set(k, list.slice(-10));
    return [200, { ok: true, online: isOnline(other) }];
  },
  'POST /api/invite/dismiss': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    invites.set(keyOf(a.rec.name), liveInvites(a.rec.name).filter(i => !(same(i.from, b.from || '') && i.code === b.code)));
    return [200, { ok: true }];
  },

  /* ---------- ranked ---------- */
  'POST /api/ranked/report': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const id = String(b.match || '').replace(/[^A-Za-z0-9:-]/g, '').slice(0, 40); if (!id) return [400, { error: 'No match.' }];
    const players = Array.isArray(b.players) ? b.players.slice(0, 4).map(p => ({ user: realName(p && p.user), team: (p && p.team) === 1 ? 1 : 0 })) : [];
    if (players.length < 2 || players.some(p => !p.user) || new Set(players.map(p => keyOf(p.user))).size !== players.length || new Set(players.map(p => p.team)).size !== 2) return [400, { error: 'A ranked match needs two sides of logged-in players.' }];
    const mine = players.find(p => same(p.user, a.rec.name)); if (!mine) return [403, { error: 'You weren\'t in that match.' }];
    const winTeam = b.winTeam === 0 || b.winTeam === 1 ? b.winTeam : null;
    return withLock('_ranked', async () => {
      const R = ranked(); settle(R);
      let m = R.matches[id];
      if (!m) m = R.matches[id] = { players, created: Date.now(), reports: {}, season: R.season };
      else if (JSON.stringify(m.players.map(p => keyOf(p.user) + p.team).sort()) !== JSON.stringify(players.map(p => keyOf(p.user) + p.team).sort())) return [409, { error: 'That match was reported with other players.' }];
      m.reports[keyOf(a.rec.name)] = winTeam;
      const vals = Object.entries(m.reports);
      const loserSays = vals.some(([u, w]) => w != null && m.players.find(p => same(p.user, u)).team !== w);
      const sides = new Set(vals.map(([u]) => m.players.find(p => same(p.user, u)).team));
      const agree = sides.size === 2 && new Set(vals.map(([, w]) => w)).size === 1;
      if (m.winTeam == null && winTeam != null) m.winTeam = winTeam;
      if (!m.applied && winTeam != null && (loserSays || agree)) { m.winTeam = winTeam; applyMatch(R, m); }
      writeJson(RFILE(), R);
      const me = rp(R, a.rec.name);
      return [200, { applied: !!m.applied, delta: m.delta ? m.delta[keyOf(a.rec.name)] || 0 : null, rating: me.r, rank: rankOf(me.r), w: me.w, l: me.l }];
    });
  },
  'GET /api/ranked/me': async (req) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    return withLock('_ranked', async () => {
      const R = ranked(); settle(R); writeJson(RFILE(), R);
      const k = keyOf(a.rec.name), me = R.players[k] || { r: 1000, w: 0, l: 0, g: 0 };
      const soc = socialOf(a.rec.name), claimed = soc.claimed || {};
      const owed = Object.entries(R.past).filter(([s, t]) => t[k] && !claimed[s]).map(([s, t]) => { const w = REWARDS[t[k].rank]; return { season: s, rank: t[k].rank, rating: t[k].r, champ: !!t[k].champ, gold: w.gold, cos: t[k].champ ? [...w.cos, CHAMP_COS] : w.cos }; });
      const pos = Object.values(R.players).filter(p => p.g > 0).sort((x, y) => y.r - x.r).findIndex(p => p === me) + 1;
      return [200, { season: R.season, rating: me.r, w: me.w, l: me.l, g: me.g, rank: rankOf(me.r), place: pos || null, minGames: MIN_GAMES, rewards: owed, ranks: RANKS.map(([m, n]) => ({ min: m, name: n, reward: REWARDS[n] })) }];
    });
  },
  'POST /api/ranked/claim': async (req) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    return withLock(SOCIAL, async () => {
      const R = ranked(), k = keyOf(a.rec.name), soc = socialOf(a.rec.name); soc.claimed = soc.claimed || {};
      const owed = Object.entries(R.past).filter(([s, t]) => t[k] && !soc.claimed[s]);
      const out = owed.map(([s, t]) => { soc.claimed[s] = Date.now(); const w = REWARDS[t[k].rank]; return { season: s, rank: t[k].rank, champ: !!t[k].champ, gold: w.gold, cos: t[k].champ ? [...w.cos, CHAMP_COS] : w.cos }; });
      putSocial(a.rec.name, soc);
      return [200, { rewards: out }];
    });
  },
  // Daily login prize (Dec 15, 2026): one D100 roll per signed-in player per day, rolled here so a changed clock can't
  // re-roll. tz = the player's UTC offset in minutes (their calendar day). A streak of days in a row lets the player
  // nudge the roll by up to the streak - 1 (max 5) either way before claiming.
  'POST /api/daily': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const tz = Math.max(-840, Math.min(840, Math.round(+b.tz) || 0)), now = Date.now(), day = Math.floor((now + tz * 60000) / 86400000);
    return withLock(SOCIAL, async () => { // the social file is shared with friend requests, so the same lock
      const soc = socialOf(a.rec.name), last = soc.daily || null;
      let d = last;
      if (!last || (day > last.day && now - last.at >= 12 * 3600000)) {
        const streak = last && last.claimed && day === last.day + 1 ? Math.min((last.streak || 1) + 1, 99) : 1;
        d = { day, at: now, roll: crypto.randomInt(1, 101), streak, nudge: Math.min(streak - 1, 5), claimed: false, final: null };
        soc.daily = d; putSocial(a.rec.name, soc);
      }
      const nextAt = Math.max((d.day + 1) * 86400000 - tz * 60000, d.at + 12 * 3600000);
      return [200, { roll: d.roll, streak: d.streak, nudge: d.nudge, claimed: d.claimed, final: d.final, nextAt }];
    });
  },
  'POST /api/daily/claim': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    return withLock(SOCIAL, async () => { // the social file is shared with friend requests, so the same lock
      const soc = socialOf(a.rec.name), d = soc.daily;
      if (!d) return [400, { error: 'No roll today.' }];
      if (d.claimed) return [409, { error: 'Already claimed.', final: d.final }];
      const adj = Math.round(+b.adj) || 0;
      if (Math.abs(adj) > d.nudge) return [400, { error: 'That nudge is bigger than your streak allows.' }];
      d.final = Math.max(1, Math.min(100, d.roll + adj)); d.claimed = true; d.claimedAt = Date.now();
      putSocial(a.rec.name, soc);
      return [200, { final: d.final, streak: d.streak }];
    });
  },
  'GET /api/ranked/top': async () => {
    const R = ranked();
    const top = Object.values(R.players).filter(p => p.g > 0).sort((x, y) => y.r - x.r).slice(0, 50).map(p => ({ user: p.name, rating: p.r, rank: rankOf(p.r), w: p.w, l: p.l }));
    return [200, { season: R.season, top }];
  },

  /* ---------- trades (cards are held by the game while a trade is open; the server records and delivers) ---------- */
  'POST /api/trade/offer': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const other = realName(b.to); if (!other) return [404, { error: 'No player with that name.' }];
    if (!has(socialOf(a.rec.name).friends, other)) return [403, { error: 'You can only trade with friends.' }];
    const give = cleanCards(b.give), want = cleanCards(b.want || {});
    if (!give || !Object.keys(give).length || !want) return [400, { error: 'A trade needs at least one card to give (up to 12 kinds, 9 of each).' }];
    if (tradesOf(a.rec.name).filter(t => same(t.from, a.rec.name)).length >= 10) return [400, { error: 'You have 10 trades waiting already.' }];
    const t = { id: crypto.randomBytes(8).toString('hex'), from: a.rec.name, to: other, give, want, note: String(b.note || '').slice(0, 140), status: 'open', created: Date.now() };
    writeJson(tradeFile(t.id), t);
    return [200, { trade: t }];
  },
  'GET /api/trades': async (req) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const all = tradesOf(a.rec.name), soc = socialOf(a.rec.name);
    return [200, { incoming: all.filter(t => same(t.to, a.rec.name)), outgoing: all.filter(t => same(t.from, a.rec.name)), deliveries: soc.deliveries || [] }];
  },
  'POST /api/trade/accept': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    return withLock(SOCIAL, async () => {
      const t = readJson(tradeFile(b.id)); if (!t || t.status !== 'open') return [404, { error: 'That trade is gone.' }];
      if (!same(t.to, a.rec.name)) return [403, { error: 'That trade isn\'t for you.' }];
      t.status = 'done'; t.done = Date.now(); writeJson(tradeFile(t.id), t);
      const them = socialOf(t.from), me = socialOf(t.to);
      if (Object.keys(t.want).length) deliver(them, t.want, `${t.to} accepted your trade`, t.id);
      deliver(me, t.give, `Trade with ${t.from}`, t.id);
      putSocial(t.from, them); putSocial(t.to, me);
      return [200, { ok: true }];
    });
  },
  'POST /api/trade/decline': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    return withLock(SOCIAL, async () => {
      const t = readJson(tradeFile(b.id)); if (!t || t.status !== 'open') return [404, { error: 'That trade is gone.' }];
      if (!same(t.to, a.rec.name) && !same(t.from, a.rec.name)) return [403, { error: 'That trade isn\'t yours.' }];
      const cancelled = same(t.from, a.rec.name);
      t.status = cancelled ? 'cancelled' : 'declined'; t.done = Date.now(); writeJson(tradeFile(t.id), t);
      const them = socialOf(t.from); deliver(them, t.give, cancelled ? 'Trade cancelled: your cards are back' : `${t.to} declined your trade: your cards are back`, t.id); putSocial(t.from, them);
      return [200, { ok: true }];
    });
  },
  'POST /api/trade/ack': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const ids = new Set(Array.isArray(b.ids) ? b.ids.map(String) : []);
    return withLock(SOCIAL, async () => { const soc = socialOf(a.rec.name); soc.deliveries = (soc.deliveries || []).filter(d => !ids.has(d.id)); putSocial(a.rec.name, soc); return [200, { ok: true }]; });
  },

  /* ---------- weekly raid leaderboards ---------- */
  'POST /api/board/submit': async (req, b) => {
    const a = authUser(req); if (!a) return [401, { error: 'Not logged in.' }];
    const raid = String(b.raid || ''), diff = String(b.diff || '');
    if (!/^[a-z0-9_]{2,24}$/.test(raid) || !/^[a-z]{3,12}$/.test(diff)) return [400, { error: 'Bad board.' }];
    const rounds = b.rounds | 0, dmg = b.dmg | 0, size = Math.min(5, Math.max(1, b.size | 0));
    if (rounds < 1 || rounds > 200 || dmg < 0 || dmg > 100000) return [400, { error: 'Bad result.' }];
    const entry = { user: a.rec.name, rounds, dmg, size, heroes: (Array.isArray(b.heroes) ? b.heroes : []).slice(0, 5).map(x => String(x).slice(0, 24)), party: (Array.isArray(b.party) ? b.party : []).slice(0, 5).map(x => String(x).slice(0, 24)), at: Date.now() };
    const w = weekOf(new Date()), key = raid + '|' + diff;
    return withLock('_boards', async () => {
      const B = readJson(boardFile(w)) || {}; const bd = B[key] = B[key] || { fast: {}, dmg: {} }, u = keyOf(a.rec.name);
      const f0 = bd.fast[u], d0 = bd.dmg[u];
      if (!f0 || rounds < f0.rounds || (rounds === f0.rounds && dmg > f0.dmg)) bd.fast[u] = entry;
      if (!d0 || dmg > d0.dmg) bd.dmg[u] = entry;
      writeJson(boardFile(w), B);
      const fastL = Object.values(bd.fast).sort((x, y) => x.rounds - y.rounds || y.dmg - x.dmg), dmgL = Object.values(bd.dmg).sort((x, y) => y.dmg - x.dmg);
      return [200, { week: w, fastPlace: fastL.findIndex(e => same(e.user, a.rec.name)) + 1, dmgPlace: dmgL.findIndex(e => same(e.user, a.rec.name)) + 1 }];
    });
  },
  'GET /api/boards': async (req) => {
    const q = new URL(req.url, 'http://x').searchParams, raid = q.get('raid') || '', diff = q.get('diff') || 'normal';
    let w = weekOf(new Date()); if (q.get('week') === 'last') w = weekOf(new Date(Date.now() - 7 * 864e5));
    const bd = (readJson(boardFile(w)) || {})[raid + '|' + diff] || { fast: {}, dmg: {} };
    return [200, { week: w, fast: Object.values(bd.fast).sort((x, y) => x.rounds - y.rounds || y.dmg - x.dmg).slice(0, 25), dmg: Object.values(bd.dmg).sort((x, y) => y.dmg - x.dmg).slice(0, 25) }];
  },
};

http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const route = routes[req.method + ' ' + (req.url || '').split('?')[0]];
  if (!route) return send(res, 404, { error: 'Not found.' });
  try {
    const b = req.method === 'POST' || req.method === 'PUT' ? await body(req) : {};
    const [code, obj] = await route(req, b);
    send(res, code, obj);
  } catch (e) {
    if (!e.code || typeof e.code !== 'number') console.error(new Date().toISOString(), req.method, req.url, e);
    send(res, typeof e.code === 'number' ? e.code : 500, { error: e.code === 413 ? 'Save too big.' : e.code === 400 ? 'Bad request.' : 'Server error.' });
  }
}).listen(PORT, HOST, () => console.log(`Raidbound accounts on http://${HOST}:${PORT}, data in ${DATA}, origins ${ORIGINS.join(' ')}`));
