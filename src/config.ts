/**
 * Indirizzo dell'intermediario (Cloudflare Worker, cartella /proxy) usato per le API
 * che non accettano richieste dirette dal browser. Vuoto = richieste dirette.
 * Può essere sovrascritto in fase di build con la variabile VITE_PROXY_URL.
 */
export const PROXY_URL: string = (import.meta.env.VITE_PROXY_URL as string | undefined) ?? '';
