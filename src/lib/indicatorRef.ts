import type { ProviderId } from '../providers/types';

/** Indicatore nell'URL: "SP.POP.TOTL" (World Bank) oppure "rsf:RSF.SCORE". */
export function indParam(provider: ProviderId, code: string): string {
  return provider === 'worldbank' ? code : `${provider}:${code}`;
}

export function parseIndParam(v: string | null): { provider: ProviderId; code: string } | null {
  if (!v) return null;
  const m = v.match(/^(rsf|epi|eurostat|bfs|sdg|ustat|fao|wpp|undata|oecd|ustlingue):(.+)$/);
  return m ? { provider: m[1] as ProviderId, code: m[2] } : { provider: 'worldbank', code: v };
}
