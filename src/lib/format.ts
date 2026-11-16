/** Formattazione numerica svizzera italiana (separatore delle migliaia: ’). */
const LOCALE = 'it-CH';

export function fmtNumber(v: number | null | undefined, maxDigits = 2): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 0 : abs >= 100 ? Math.min(1, maxDigits) : maxDigits;
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits }).format(v);
}

/** Forma compatta per legende e assi: 1,2 mio, 3,4 mrd. */
export function fmtCompact(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const f = (n: number, s: string) => `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: n >= 100 ? 0 : 1 }).format(n)} ${s}`;
  if (abs >= 1e12) return f(v / 1e12, 'bio');
  if (abs >= 1e9) return f(v / 1e9, 'mrd');
  if (abs >= 1e6) return f(v / 1e6, 'mio');
  if (abs >= 1e4) return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 }).format(v);
  return fmtNumber(v);
}

export function fmtDate(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function fmtDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
