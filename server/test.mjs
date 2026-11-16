// Prova dell'API: avviare il server con DATA_DIR temporaneo, PORT=18080, ADMIN_EMAIL=admin@x.ch, ADMIN_PASSWORD=segreta123, poi: node server/test.mjs
// test dell'API con un database temporaneo
const base = 'http://localhost:18080';
let cookie = '';
const call = async (method, path, body) => {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  let j; try { j = await r.json(); } catch { j = null; }
  return [r.status, j];
};
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
let [s, j] = await call('GET', '/api/me'); ok(s === 401, 'me senza accesso');
[s] = await call('POST', '/api/login', { email: 'admin@x.ch', password: 'sbagliata' }); ok(s === 401, 'password errata');
[s, j] = await call('POST', '/api/login', { email: 'Admin@x.ch', password: 'segreta123' }); ok(s === 200 && j.isAdmin, 'login admin');
[s, j] = await call('POST', '/api/users', { name: 'Collega', email: 'c@x.ch', password: 'collega123' }); ok(s === 201, 'crea utente');
const cid = j.uid;
[s, j] = await call('POST', '/api/projects', { type: 'carta', title: 'Mia carta', visibility: 'gruppo', config: { a: 1 } }); ok(s === 201 && j.ownerName === 'Amministratore', 'crea progetto');
const pid = j.id;
[s, j] = await call('POST', '/api/projects', { id: pid, type: 'carta', title: 'Mia carta 2', config: { a: 2 } }); ok(s === 200 && j.id === pid && j.visibility === 'gruppo', 'aggiorna progetto');
[s] = await call('PUT', '/api/prefs/dashboard', { value: [{ id: 'x', type: 'cerca' }] }); ok(s === 200, 'salva preferenza');
[s, j] = await call('GET', '/api/prefs'); ok(j.dashboard[0].type === 'cerca', 'legge preferenza');
[s] = await call('POST', '/api/stats/view', { kind: 'indicatore', ref: 'worldbank:SP.POP.TOTL', title: 'Pop' });
await call('POST', '/api/stats/view', { kind: 'indicatore', ref: 'worldbank:SP.POP.TOTL', title: 'Pop' });
[s, j] = await call('GET', '/api/stats/top'); ok(j[0].count === 2, 'contatore');
[s] = await call('GET', '/proxy/evil/x'); ok(s === 404, 'proxy fonte sconosciuta');
[s] = await call('GET', '/proxy/feed?u=' + encodeURIComponent('https://evil.example/x')); ok(s === 403, 'proxy feed non autorizzato');
await call('POST', '/api/logout');
[s] = await call('GET', '/proxy/wb/v2/x'); ok(s === 401, 'proxy senza accesso');
[s, j] = await call('POST', '/api/login', { email: 'c@x.ch', password: 'collega123' }); ok(s === 200 && !j.isAdmin, 'login collega');
[s, j] = await call('GET', '/api/projects'); ok(j.length === 1 && j[0].ownerUid !== j.uid, 'vede progetto condiviso');
[s, j] = await call('POST', '/api/projects', { id: pid, type: 'carta', title: 'Copia', config: { a: 3 } }); ok(s === 201 && j.id !== pid, 'salva copia del progetto altrui');
[s] = await call('DELETE', '/api/projects/' + pid); ok(s === 403, 'non elimina progetto altrui');
[s] = await call('GET', '/api/users'); ok(s === 403, 'utenti solo admin');
[s] = await call('POST', '/api/me/password', { current: 'collega123', next: 'nuova12345' }); ok(s === 200, 'cambia password');
[s, j] = await call('GET', '/'); ok(s === 200, 'index');
