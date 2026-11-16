/**
 * GeoData Studio — intermediario (proxy) per le API statistiche pubbliche.
 *
 * Perché serve: alcune API (es. World Bank) non consentono richieste dirette dal browser (CORS).
 * Il Worker inoltra solo richieste GET verso un elenco chiuso di fonti e aggiunge le intestazioni CORS.
 * Non contiene chiavi, non salva dati personali.
 *
 * Uso: https://<worker>.workers.dev/wb/v2/indicator/SP.POP.TOTL?format=json
 *      → https://api.worldbank.org/v2/indicator/SP.POP.TOTL?format=json
 */

// Fonti consentite: prefisso → host ufficiale. Per aggiungere Eurostat, UST ecc. basta una riga.
const UPSTREAMS = {
  wb: 'https://api.worldbank.org',
  sdg: 'https://unstats.un.org',
};

// Feed RSS/Atom delle pubblicazioni consigliate: /feed?u=<indirizzo completo>, solo da questi siti.
const FEED_HOSTS = [
  'ec.europa.eu',
  'www.swissinfo.ch',
  'www.news.admin.ch',
  'www.newsd.admin.ch',
  'www.uvek.admin.ch',
  'www4.ti.ch',
  'www.ti.ch',
  'unric.org',
  'www.unric.org',
];

// Siti autorizzati a usare il proxy dal browser.
const ALLOWED_ORIGINS = [
  'https://mo-foot.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
];

const CACHE_SECONDS = 6 * 60 * 60; // 6 ore

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response('Metodo non consentito', { status: 405, headers: cors });

    const url = new URL(request.url);
    const [, key, ...rest] = url.pathname.split('/');
    if (!key) return new Response('GeoData Studio proxy: attivo.', { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });

    let target;
    if (key === 'feed') {
      let feedUrl;
      try {
        feedUrl = new URL(url.searchParams.get('u') || '');
      } catch {
        return new Response('Indirizzo del feed non valido', { status: 400, headers: cors });
      }
      if (feedUrl.protocol !== 'https:' || !FEED_HOSTS.includes(feedUrl.hostname)) {
        return new Response('Sito non autorizzato', { status: 403, headers: cors });
      }
      target = feedUrl.toString();
    } else {
      const upstream = UPSTREAMS[key];
      if (!upstream) return new Response('Fonte non riconosciuta', { status: 404, headers: cors });
      target = `${upstream}/${rest.join('/')}${url.search}`;
    }
    let upstreamRes;
    try {
      upstreamRes = await fetch(target, {
        headers: { Accept: key === 'feed' ? 'application/rss+xml, application/atom+xml, application/xml, text/xml' : 'application/json' },
        cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
      });
    } catch {
      return new Response('Fonte non raggiungibile', { status: 502, headers: cors });
    }

    const res = new Response(upstreamRes.body, upstreamRes);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    if (upstreamRes.ok) res.headers.set('Cache-Control', `public, max-age=${CACHE_SECONDS}`);
    return res;
  },
};
