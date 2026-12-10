// Raidbound accounts + cloud saves. Runs on the DL380 (kilo04) behind Tailscale Funnel.
// No dependencies: Node 18+ built-ins only. Data lives in ./data (or $DATA_DIR) as small JSON files.
//
//   POST /api/register  {user, pass}          -> {user, token}
//   POST /api/login     {user, pass}          -> {user, token}
//   POST /api/logout                          (auth)
//   POST /api/password  {old, pass}           (auth) -> {ok}
//   GET  /api/save                            (auth) -> {rev, updated, save|null}
//   PUT  /api/save      {save, baseRev, force} (auth) -> {rev, updated} or 409 {rev, updated}
//   GET  /api/health                          -> {ok}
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

for (const d of ['users', 'saves']) fs.mkdirSync(path.join(DATA, d), { recursive: true });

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

const routes = {
  'GET /api/health': async () => [200, { ok: true }],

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
