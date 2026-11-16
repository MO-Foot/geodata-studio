/**
 * GeoData Studio — server per l'installazione su un server proprio.
 *
 * Un solo processo Node, senza dipendenze esterne:
 *   - pubblica il sito (cartella PUBLIC_DIR, prodotta da `npm run build`);
 *   - API /api/…: accesso, utenti, progetti, preferenze, contatore delle visite (database SQLite in DATA_DIR);
 *   - proxy /proxy/…: inoltra le richieste alle fonti che non accettano chiamate dal browser
 *     (World Bank, ONU-SDG, feed dei siti consigliati), solo per utenti collegati.
 *
 * Variabili d'ambiente: PORT (8080), DATA_DIR (/data), PUBLIC_DIR (./public),
 * ADMIN_EMAIL e ADMIN_PASSWORD (creano l'amministratore al primo avvio, se il database è vuoto),
 * COOKIE_SECURE (auto | true | false), TRUST_PROXY (true se dietro nginx).
 */
import { createServer } from 'node:http';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = resolve(process.env.DATA_DIR || '/data');
const PUBLIC_DIR = resolve(process.env.PUBLIC_DIR || new URL('./public', import.meta.url).pathname);
const COOKIE_SECURE = (process.env.COOKIE_SECURE || 'auto').toLowerCase();
const TRUST_PROXY = (process.env.TRUST_PROXY || 'true').toLowerCase() === 'true';
const SESSION_DAYS = 30;
const COOKIE = 'gd_session';

/* ------------------------------------------------------------------ database */

mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(join(DATA_DIR, 'geodata.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pw_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'membro', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, owner_name TEXT NOT NULL,
    type TEXT NOT NULL, title TEXT NOT NULL, visibility TEXT NOT NULL DEFAULT 'privato', config TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS projects_owner ON projects(owner_id);
  CREATE TABLE IF NOT EXISTS prefs (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL,
    PRIMARY KEY (user_id, key)
  );
  CREATE TABLE IF NOT EXISTS stats (
    key TEXT PRIMARY KEY, kind TEXT NOT NULL, ref TEXT NOT NULL, title TEXT NOT NULL, type TEXT,
    count INTEGER NOT NULL DEFAULT 0, last_at TEXT NOT NULL
  );
`);

const now = () => new Date().toISOString();

/* ------------------------------------------------------------------ password */

const scryptAsync = (pw, salt) =>
  new Promise((ok, ko) => scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? ko(e) : ok(k))));

async function hashPassword(pw) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await scryptAsync(pw, salt)).toString('base64')}`;
}
async function checkPassword(pw, stored) {
  const [alg, salt, hash] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const k = await scryptAsync(pw, Buffer.from(salt, 'base64'));
  const h = Buffer.from(hash, 'base64');
  return h.length === k.length && timingSafeEqual(h, k);
}

/* ------------------------------------------------------------------ amministratore iniziale */

{
  const n = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (n === 0) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const pw = process.env.ADMIN_PASSWORD || '';
    if (email && pw.length >= 8) {
      db.prepare('INSERT INTO users (id, email, name, pw_hash, role, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
        .run(randomUUID(), email, 'Amministratore', await hashPassword(pw), 'admin', now());
      console.log(`Amministratore creato: ${email}`);
    } else {
      console.warn('Database vuoto: imposta ADMIN_EMAIL e ADMIN_PASSWORD (almeno 8 caratteri) e riavvia per creare l\'amministratore.');
    }
  }
}

/* ------------------------------------------------------------------ utilità HTTP */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': isJson ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
}

async function readJson(req, limit = 2_000_000) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new HttpError(413, 'Richiesta troppo grande.');
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpError(400, 'JSON non valido.'); }
}

function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

function isHttps(req) {
  if (COOKIE_SECURE === 'true') return true;
  if (COOKIE_SECURE === 'false') return false;
  return TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

function clientIp(req) {
  if (TRUST_PROXY && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  return req.socket.remoteAddress || '?';
}

function sessionCookie(req, token, maxAge) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
}

/* ------------------------------------------------------------------ sessioni */

function currentUser(req) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const row = db.prepare(`SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(token);
  if (!row || row.expires_at < now() || !row.active) return null;
  return row;
}
function requireUser(req) {
  const u = currentUser(req);
  if (!u) throw new HttpError(401, 'Accesso richiesto.');
  return u;
}
function requireAdmin(req) {
  const u = requireUser(req);
  if (u.role !== 'admin') throw new HttpError(403, 'Operazione riservata all\'amministratore.');
  return u;
}
const memberOf = (u) => ({ uid: u.id, email: u.email, name: u.name, isAdmin: u.role === 'admin' });

// limite ai tentativi di accesso: 10 ogni 15 minuti per indirizzo IP
const attempts = new Map();
function checkRate(ip) {
  const t = Date.now();
  const list = (attempts.get(ip) || []).filter((x) => x > t - 15 * 60_000);
  attempts.set(ip, list);
  if (list.length >= 10) throw new HttpError(429, 'Troppi tentativi. Attendi qualche minuto e riprova.');
  list.push(t);
}

/* ------------------------------------------------------------------ progetti */

function projectOut(r) {
  return {
    id: r.id, type: r.type, title: r.title, visibility: r.visibility, ownerUid: r.owner_id, ownerName: r.owner_name,
    config: JSON.parse(r.config), createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function validProject(p) {
  if (!p || (p.type !== 'carta' && p.type !== 'grafico')) throw new HttpError(400, 'Tipo di progetto non valido.');
  if (typeof p.title !== 'string' || !p.title.trim() || p.title.length > 300) throw new HttpError(400, 'Titolo non valido.');
  if (!p.config || typeof p.config !== 'object') throw new HttpError(400, 'Configurazione mancante.');
  if (p.visibility && !['privato', 'gruppo'].includes(p.visibility)) throw new HttpError(400, 'Visibilità non valida.');
}

/* ------------------------------------------------------------------ proxy delle fonti */

const UPSTREAMS = { wb: 'https://api.worldbank.org', sdg: 'https://unstats.un.org' };
const FEED_HOSTS = new Set([
  'ec.europa.eu', 'www.swissinfo.ch', 'www.news.admin.ch', 'www.newsd.admin.ch', 'www.uvek.admin.ch',
  'www4.ti.ch', 'www.ti.ch', 'unric.org', 'www.unric.org',
]);
const CACHE_MS = 6 * 60 * 60 * 1000;
const cache = new Map(); // url → { at, status, type, body }
const MAX_CACHE = 400;

async function proxy(req, res, url) {
  requireUser(req);
  const [, , key, ...rest] = url.pathname.split('/'); // /proxy/<key>/...
  let target;
  if (key === 'feed') {
    let u;
    try { u = new URL(url.searchParams.get('u') || ''); } catch { throw new HttpError(400, 'Indirizzo del feed non valido.'); }
    if (u.protocol !== 'https:' || !FEED_HOSTS.has(u.hostname)) throw new HttpError(403, 'Sito non autorizzato.');
    target = u.toString();
  } else {
    const up = UPSTREAMS[key];
    if (!up) throw new HttpError(404, 'Fonte non riconosciuta.');
    target = `${up}/${rest.join('/')}${url.search}`;
  }
  const hit = cache.get(target);
  if (hit && hit.at > Date.now() - CACHE_MS) {
    res.writeHead(hit.status, { 'Content-Type': hit.type, 'Cache-Control': 'private, max-age=3600', 'X-Cache': 'HIT' });
    return res.end(hit.body);
  }
  let r;
  try {
    r = await fetch(target, {
      headers: { Accept: key === 'feed' ? 'application/rss+xml, application/atom+xml, application/xml, text/xml' : 'application/json', 'User-Agent': 'GeoData-Studio/1.0' },
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new HttpError(502, 'Fonte non raggiungibile.');
  }
  const body = Buffer.from(await r.arrayBuffer());
  const type = r.headers.get('content-type') || 'application/octet-stream';
  if (r.ok && body.length < 30_000_000) {
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(target, { at: Date.now(), status: r.status, type, body });
  }
  res.writeHead(r.status, { 'Content-Type': type, 'Cache-Control': r.ok ? 'private, max-age=3600' : 'no-store' });
  res.end(body);
}

/* ------------------------------------------------------------------ API */

async function api(req, res, url) {
  const m = req.method;
  const p = url.pathname.replace(/^\/api/, '');
  const seg = p.split('/').filter(Boolean);

  if (p === '/health') return send(res, 200, { ok: true });

  // accesso
  if (p === '/login' && m === 'POST') {
    checkRate(clientIp(req));
    const { email, password } = await readJson(req);
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
    if (!u || !(await checkPassword(String(password || ''), u.pw_hash))) throw new HttpError(401, 'Email o password non corrette.');
    if (!u.active) throw new HttpError(403, 'Questo account è stato disattivato.');
    const token = randomBytes(32).toString('base64url');
    const exp = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, u.id, exp);
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
    return send(res, 200, memberOf(u), { 'Set-Cookie': sessionCookie(req, token, SESSION_DAYS * 86400) });
  }
  if (p === '/logout' && m === 'POST') {
    const token = cookies(req)[COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }
  if (p === '/me' && m === 'GET') {
    const u = currentUser(req);
    return u ? send(res, 200, memberOf(u)) : send(res, 401, { error: 'Accesso richiesto.' });
  }
  if (p === '/me' && m === 'PUT') {
    const u = requireUser(req);
    const { name } = await readJson(req);
    const n = String(name || '').trim();
    if (!n || n.length > 120) throw new HttpError(400, 'Nome non valido.');
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(n, u.id);
    db.prepare('UPDATE projects SET owner_name = ? WHERE owner_id = ?').run(n, u.id);
    return send(res, 200, { ok: true });
  }
  if (p === '/me/password' && m === 'POST') {
    const u = requireUser(req);
    checkRate(clientIp(req));
    const { current, next } = await readJson(req);
    if (!(await checkPassword(String(current || ''), u.pw_hash))) throw new HttpError(400, 'La password attuale non è corretta.');
    if (String(next || '').length < 8) throw new HttpError(400, 'Usa almeno 8 caratteri.');
    db.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').run(await hashPassword(String(next)), u.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token <> ?').run(u.id, cookies(req)[COOKIE]);
    return send(res, 200, { ok: true });
  }

  // utenti (amministratore)
  if (seg[0] === 'users') {
    requireAdmin(req);
    if (seg.length === 1 && m === 'GET') {
      const rows = db.prepare('SELECT id, email, name, role, active, created_at FROM users ORDER BY name COLLATE NOCASE').all();
      return send(res, 200, rows.map((r) => ({ uid: r.id, email: r.email, name: r.name, role: r.role, active: !!r.active, createdAt: r.created_at })));
    }
    if (seg.length === 1 && m === 'POST') {
      const { name, email, password } = await readJson(req);
      const mail = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) throw new HttpError(400, 'L\'indirizzo email non è valido.');
      if (String(password || '').length < 8) throw new HttpError(400, 'La password deve avere almeno 8 caratteri.');
      if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(mail)) throw new HttpError(409, 'Esiste già un utente con questo indirizzo email.');
      const id = randomUUID();
      db.prepare('INSERT INTO users (id, email, name, pw_hash, role, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
        .run(id, mail, String(name || '').trim() || mail, await hashPassword(String(password)), 'membro', now());
      return send(res, 201, { uid: id });
    }
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(seg[1] || '');
    if (!target) throw new HttpError(404, 'Utente non trovato.');
    if (target.role === 'admin') throw new HttpError(400, 'L\'account dell\'amministratore non si modifica da qui.');
    if (seg.length === 2 && m === 'PATCH') {
      const { active } = await readJson(req);
      db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, target.id);
      if (!active) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
      return send(res, 200, { ok: true });
    }
    if (seg.length === 3 && seg[2] === 'password' && m === 'POST') {
      const { password } = await readJson(req);
      if (String(password || '').length < 8) throw new HttpError(400, 'La password deve avere almeno 8 caratteri.');
      db.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').run(await hashPassword(String(password)), target.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
      return send(res, 200, { ok: true });
    }
  }

  // progetti
  if (seg[0] === 'projects') {
    const u = requireUser(req);
    if (seg.length === 1 && m === 'GET') {
      const rows = db.prepare(`SELECT * FROM projects WHERE owner_id = ? OR visibility = 'gruppo' ORDER BY updated_at DESC`).all(u.id);
      return send(res, 200, rows.map(projectOut));
    }
    if (seg.length === 1 && m === 'POST') {
      const body = await readJson(req);
      validProject(body);
      const existing = body.id ? db.prepare('SELECT * FROM projects WHERE id = ?').get(String(body.id)) : null;
      const t = now();
      if (existing && existing.owner_id === u.id) {
        db.prepare('UPDATE projects SET type = ?, title = ?, visibility = ?, config = ?, owner_name = ?, updated_at = ? WHERE id = ?')
          .run(body.type, body.title.trim(), body.visibility || existing.visibility, JSON.stringify(body.config), u.name, t, existing.id);
        return send(res, 200, projectOut(db.prepare('SELECT * FROM projects WHERE id = ?').get(existing.id)));
      }
      // progetto nuovo, oppure copia di un progetto di un collega
      const id = randomUUID();
      db.prepare('INSERT INTO projects (id, owner_id, owner_name, type, title, visibility, config, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(id, u.id, u.name, body.type, body.title.trim(), body.visibility || 'privato', JSON.stringify(body.config), t, t);
      return send(res, 201, projectOut(db.prepare('SELECT * FROM projects WHERE id = ?').get(id)));
    }
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(seg[1] || '');
    if (!row || (row.owner_id !== u.id && row.visibility !== 'gruppo')) throw new HttpError(404, 'Progetto non trovato.');
    if (seg.length === 2 && m === 'GET') return send(res, 200, projectOut(row));
    if (seg.length === 2 && m === 'DELETE') {
      if (row.owner_id !== u.id) throw new HttpError(403, 'Puoi eliminare solo i tuoi progetti.');
      db.prepare('DELETE FROM projects WHERE id = ?').run(row.id);
      return send(res, 200, { ok: true });
    }
  }

  // preferenze personali
  if (seg[0] === 'prefs') {
    const u = requireUser(req);
    if (seg.length === 1 && m === 'GET') {
      const rows = db.prepare('SELECT key, value FROM prefs WHERE user_id = ?').all(u.id);
      return send(res, 200, Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)])));
    }
    if (seg.length === 2 && m === 'PUT') {
      if (!/^[a-z0-9_-]{1,40}$/i.test(seg[1])) throw new HttpError(400, 'Chiave non valida.');
      const { value } = await readJson(req, 300_000);
      db.prepare('INSERT INTO prefs (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value')
        .run(u.id, seg[1], JSON.stringify(value ?? null));
      return send(res, 200, { ok: true });
    }
  }

  // contatore delle visite
  if (seg[0] === 'stats') {
    requireUser(req);
    if (seg[1] === 'view' && m === 'POST') {
      const { kind, ref, title, type } = await readJson(req);
      if (!['indicatore', 'progetto'].includes(kind) || typeof ref !== 'string' || !ref || ref.length > 200) throw new HttpError(400, 'Dati non validi.');
      const key = `${kind}_${ref}`;
      db.prepare(`INSERT INTO stats (key, kind, ref, title, type, count, last_at) VALUES (?, ?, ?, ?, ?, 1, ?)
                  ON CONFLICT(key) DO UPDATE SET count = count + 1, title = excluded.title, last_at = excluded.last_at`)
        .run(key, kind, ref, String(title || ref).slice(0, 300), type === 'carta' || type === 'grafico' ? type : null, now());
      return send(res, 200, { ok: true });
    }
    if (seg[1] === 'top' && m === 'GET') {
      const n = Math.min(50, Math.max(1, Number(url.searchParams.get('n')) || 10));
      const rows = db.prepare('SELECT key, kind, ref, title, type, count FROM stats ORDER BY count DESC, last_at DESC LIMIT ?').all(n);
      return send(res, 200, rows.map((r) => ({ ...r, type: r.type ?? undefined })));
    }
  }

  throw new HttpError(404, 'Indirizzo API sconosciuto.');
}

/* ------------------------------------------------------------------ file statici */

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, 'Vietato');
  let target = file;
  if (!existsSync(target) || !statSync(target).isFile()) target = join(PUBLIC_DIR, 'index.html');
  if (!existsSync(target)) return send(res, 404, 'Sito non trovato: manca la cartella public.');
  const ext = extname(target).toLowerCase();
  const immutable = rel.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(target).pipe(res);
}

/* ------------------------------------------------------------------ avvio */

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/proxy/')) {
      if (req.method !== 'GET') throw new HttpError(405, 'Metodo non consentito.');
      return await proxy(req, res, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Metodo non consentito.');
    return serveStatic(req, res, url);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) send(res, status, { error: e instanceof HttpError ? e.message : 'Errore interno del server.' });
    else res.end();
  }
});

server.listen(PORT, () => console.log(`GeoData Studio in ascolto sulla porta ${PORT} (dati: ${DATA_DIR})`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(); db.close(); process.exit(0); });
