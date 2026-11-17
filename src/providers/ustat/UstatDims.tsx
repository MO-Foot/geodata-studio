import { useAsync } from '../../lib/hooks';
import { dimLabel, loadCube, makeCode, parseCode } from './provider';

/** Scelta delle categorie di una tabella USTAT (sesso, nazionalità, settore…). */
export function UstatDims({ code, onChange }: { code: string; onChange: (code: string) => void }) {
  const { cube, sel } = parseCode(code);
  const shape = useAsync(() => loadCube(cube), [cube]);
  if (shape.loading) return <p className="muted small">Lettura delle categorie della tabella USTAT…</p>;
  if (shape.error || !shape.data) return null;
  const s = shape.data;
  if (!s.free.length) return null;
  const chosen = sel ?? s.defaults;
  return (
    <div className="ustat-dims">
      {s.free.map((d, k) => {
        const dim = s.cube.dims[d];
        return (
          <div className="field" key={dim.name}>
            <label>{dimLabel(dim.name)}</label>
            <select
              value={chosen[k] ?? 0}
              onChange={(e) => {
                const next = [...chosen];
                next[k] = Number(e.target.value);
                onChange(makeCode(cube, next));
              }}
            >
              {dim.values.map((v, i) => <option key={i} value={i}>{v.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
        );
      })}
    </div>
  );
}
