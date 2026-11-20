// Sonda: download UNdata POP (lingue) con cookie di sessione e referer.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('pagine', { recursive: true });
const log = [];
const page = 'https://data.un.org/Data.aspx?d=POP&f=tableCode%3a27';
const r0 = await fetch(page);
const html = await r0.text();
const cookies = (r0.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
const inputs = [...html.matchAll(/<input[^>]*id="(box[^"]*)"[^>]*>/gi)].map((m) => m[0]);
log.push({ cookies, inputs });
const filt = html.match(/id="boxDataFilter"[^>]*value="([^"]*)"/i)?.[1] ?? 'tableCode:27';
const cols = html.match(/id="boxColumns?"[^>]*value="([^"]*)"/i)?.[1];
for (const u of [
  `https://data.un.org/Handlers/DownloadHandler.ashx?DataFilter=${filt}&DataMartId=POP&Format=csv`,
  `https://data.un.org/Handlers/DownloadHandler.ashx?DataFilter=tableCode:27&DataMartId=POP&Format=csv`,
  `https://data.un.org/Handlers/DownloadHandler.ashx?DataFilter=tableCode:27&DataMartId=POP&Format=xml`,
]) {
  try {
    const r = await fetch(u, { headers: { Cookie: cookies, Referer: page, 'User-Agent': 'Mozilla/5.0' } });
    const b = Buffer.from(await r.arrayBuffer());
    log.push({ u, status: r.status, type: r.headers.get('content-type'), disp: r.headers.get('content-disposition'), bytes: b.length, head: b.subarray(0, 300).toString('latin1') });
    if (r.ok && b.length > 10000) { writeFileSync('/tmp/unpop.zip', b); break; }
  } catch (e) { log.push({ u, error: String(e) }); }
}
writeFileSync('sonda.json', JSON.stringify(log, null, 1));
