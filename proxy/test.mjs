// Test locale del Worker con fetch simulato
import worker from './worker.js';
const calls = [];
globalThis.fetch = async (u) => { calls.push(u); return new Response('[{"page":1}]', { status: 200, headers: { 'content-type': 'application/json' } }); };
const req = (p, o = {}) => new Request('https://x.workers.dev' + p, o);
const r1 = await worker.fetch(req('/wb/v2/indicator/SP.POP.TOTL?format=json', { headers: { Origin: 'https://mo-foot.github.io' } }));
console.assert(r1.status === 200 && calls[0] === 'https://api.worldbank.org/v2/indicator/SP.POP.TOTL?format=json', 'inoltro');
console.assert(r1.headers.get('access-control-allow-origin') === 'https://mo-foot.github.io', 'cors');
const r2 = await worker.fetch(req('/evil/x'));
console.assert(r2.status === 404, 'fonte sconosciuta');
const r3 = await worker.fetch(req('/wb/v2', { method: 'POST' }));
console.assert(r3.status === 405, 'solo GET');
const r4 = await worker.fetch(req('/wb/v2/x', { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } }));
console.assert(r4.status === 204 && r4.headers.get('access-control-allow-origin') === 'http://localhost:5173', 'preflight');
console.log('ok', calls.length, 'chiamate');
