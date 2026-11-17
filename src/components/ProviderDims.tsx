import { useAsync } from '../lib/hooks';
import { providers } from '../providers/registry';
import type { ProviderId } from '../providers/types';

/** Scelta delle categorie di una tabella multidimensionale (USTAT, FAO, OCSE…). */
export function ProviderDims({ provider, code, onChange }: { provider: ProviderId; code: string; onChange: (code: string) => void }) {
  const dims = providers[provider].dims;
  const spec = useAsync(() => (dims ? dims.load(code) : Promise.resolve([])), [provider, code]);
  if (!dims) return null;
  if (spec.loading && !spec.data) return <p className="muted small">Lettura delle categorie…</p>;
  if (spec.error || !spec.data?.length) return null;
  return (
    <div className="ustat-dims">
      {spec.data.map((d, i) => (
        <div className="field" key={d.label + i}>
          <label>{d.label}</label>
          <select value={d.value} onChange={(e) => onChange(dims.set(code, i, e.target.value))}>
            {d.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}

export const hasDims = (p: ProviderId) => !!providers[p]?.dims;
