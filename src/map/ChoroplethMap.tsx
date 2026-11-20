import { geoAzimuthalEqualArea, geoEqualEarth, geoMercator, geoNaturalEarth1, geoPath, geoGraticule10, type GeoProjection } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { classOf } from '../lib/classify';
import { fmtCompact, fmtNumber } from '../lib/format';
import type { MapFeature } from '../geo/levels';
import type { Projection } from '../store/projects';

export const MAP_W = 1200;
export const MAP_H = 780;
const TOP = 96;
const BOTTOM = 640;
const PAD = 24;
const NO_DATA = '#e4e6e9';
const FONT = "'Fira Sans', 'Helvetica Neue', Arial, sans-serif";

export interface ChoroplethProps {
  features: MapFeature[];
  /** Laghi o altri elementi di sfondo da disegnare sopra le aree (carte svizzere). */
  lakes?: Feature<Geometry>[];
  values: Map<string, number>;
  names: Map<string, string>;
  breaks: number[];
  colors: string[];
  /** Dati per categoria (es. regioni linguistiche): colori e legenda fissi al posto delle classi. */
  categories?: { value: number; label: string; color: string }[];
  title: string;
  /** Elemento HTML accanto al titolo (es. il pulsante «?»): non entra nelle esportazioni né nella stampa. */
  titleAction?: ReactNode;
  subtitle: string;
  unitLabel?: string;
  sourceLines: string[];
  /** Proiezione: quelle mondiali, oppure 'laea' (Europa, equivalente) e 'swiss' (Svizzera). */
  projection: Projection | 'laea' | 'swiss';
  /** Estensione da inquadrare [ovest, sud, est, nord]; null = intero globo. */
  bbox: readonly [number, number, number, number] | null;
}

export interface ChoroplethHandle {
  svg: SVGSVGElement | null;
  resetZoom: () => void;
}

function makeProjection(kind: ChoroplethProps['projection']): GeoProjection {
  if (kind === 'laea') return geoAzimuthalEqualArea().rotate([-10, -52]);
  if (kind === 'swiss' || kind === 'mercator') return geoMercator();
  if (kind === 'naturalEarth') return geoNaturalEarth1();
  return geoEqualEarth();
}

/** Campiona il perimetro del riquadro per adattare correttamente anche le proiezioni curve. */
function bboxPoints([w, s, e, n]: readonly number[]): GeoJSON.MultiPoint {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const x = w + ((e - w) * i) / 20;
    const y = s + ((n - s) * i) / 20;
    pts.push([x, s], [x, n], [w, y], [e, y]);
  }
  return { type: 'MultiPoint', coordinates: pts };
}

export const ChoroplethMap = forwardRef<ChoroplethHandle, ChoroplethProps>(function ChoroplethMap(p, ref) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; key: string; name: string } | null>(null);

  const { path, graticule, outline } = useMemo(() => {
    const proj = makeProjection(p.projection);
    const extent: [[number, number], [number, number]] = [[PAD, TOP], [MAP_W - PAD, BOTTOM]];
    const globe = p.bbox == null && p.projection !== 'mercator';
    if (globe) proj.fitExtent(extent, { type: 'Sphere' });
    else proj.fitExtent(extent, bboxPoints(p.bbox ?? [-180, -58, 180, 84]));
    const path = geoPath(proj);
    const worldMap = p.projection !== 'laea' && p.projection !== 'swiss';
    return {
      path,
      graticule: worldMap ? path(geoGraticule10()) ?? '' : '',
      outline: globe ? path({ type: 'Sphere' }) ?? '' : '',
    };
  }, [p.projection, p.bbox?.join(',')]);

  const lakePaths = useMemo(() => (p.lakes ?? []).map((f) => path(f) ?? '').filter(Boolean), [p.lakes, path]);

  const shapes = useMemo(
    () => p.features.map((f) => ({ f, d: path(f) ?? '' })).filter((s) => s.d),
    [p.features, path],
  );

  // Zoom e spostamento con mouse / trackpad
  useEffect(() => {
    if (!svgRef.current || !gRef.current) return;
    const svg = select(svgRef.current);
    const g = select(gRef.current);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 12])
      .translateExtent([[0, 0], [MAP_W, MAP_H]])
      // rotella: zoom solo con Ctrl/Cmd (così la pagina continua a scorrere normalmente)
      .filter((ev: Event) =>
        ev.type === 'wheel' ? (ev as WheelEvent).ctrlKey || (ev as WheelEvent).metaKey : !(ev as MouseEvent).button,
      )
      .on('zoom', (ev) => g.attr('transform', ev.transform.toString()));
    zoomRef.current = z;
    svg.call(z);
    return () => {
      svg.on('.zoom', null);
    };
  }, []);

  useEffect(() => {
    if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);
  }, [p.projection, p.bbox?.join(',')]);

  useImperativeHandle(ref, () => ({
    get svg() {
      return svgRef.current;
    },
    resetZoom() {
      if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);
    },
  }));

  const colorFor = (key: string) => {
    const v = p.values.get(key);
    if (v != null && p.categories) return p.categories.find((c) => c.value === v)?.color ?? NO_DATA;
    if (v == null || p.breaks.length < 2) return NO_DATA;
    return p.colors[Math.min(classOf(v, p.breaks), p.colors.length - 1)];
  };

  const titleRef = useRef<SVGTextElement>(null);
  const [titlePos, setTitlePos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const svg = svgRef.current, t = titleRef.current;
      if (!svg || !t) return;
      const k = svg.clientWidth / MAP_W;
      setTitlePos({ left: (PAD + t.getBBox().width + 10) * k, top: 18 * k });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [p.title]);

  const nClasses = p.categories ? p.categories.length : Math.max(0, p.breaks.length - 1);
  const legendY = BOTTOM + 30;
  const boxW = Math.min(150, (MAP_W - 2 * PAD - 190) / Math.max(1, nClasses));
  const hoverValue = hover ? p.values.get(hover.key) : undefined;

  return (
    <div className="map-wrap">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="map-svg"
        role="img"
        aria-label={p.title}
        fontFamily={FONT}
        onMouseLeave={() => setHover(null)}
      >
        <rect width={MAP_W} height={MAP_H} fill="#ffffff" />
        <defs>
          <clipPath id="map-clip">
            <rect x={PAD} y={TOP - 6} width={MAP_W - 2 * PAD} height={BOTTOM - TOP + 12} />
          </clipPath>
        </defs>
        <g clipPath="url(#map-clip)">
          <g ref={gRef}>
            {outline && <path d={outline} fill="#f4f7fa" stroke="#c9d1da" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
            <path d={graticule} fill="none" stroke="#dde3ea" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            {shapes.map(({ f, d }, i) => (
              <path
                key={f.properties.key + i}
                d={d}
                fill={colorFor(f.properties.key)}
                stroke="#ffffff"
                strokeWidth={0.5}
                vectorEffect="non-scaling-stroke"
                onMouseMove={(e) => {
                  const box = svgRef.current!.getBoundingClientRect();
                  setHover({ x: e.clientX - box.left, y: e.clientY - box.top, key: f.properties.key, name: f.properties.name });
                }}
              />
            ))}
            {lakePaths.map((d, i) => (
              <path key={'lake' + i} d={d} fill="#cfe2ea" stroke="#9fbfcc" strokeWidth={0.4} vectorEffect="non-scaling-stroke" pointerEvents="none" />
            ))}
          </g>
        </g>

        {/* Titolo */}
        <text ref={titleRef} x={PAD} y={42} fontSize={27} fontWeight={600} fill="#1d2a30">{p.title}</text>
        <text x={PAD} y={72} fontSize={17} fill="#3f4e56">{p.subtitle}</text>

        {/* Legenda */}
        {p.unitLabel && (
          <text x={PAD} y={legendY - 10} fontSize={14} fill="#3f4e56">{p.unitLabel}</text>
        )}
        {Array.from({ length: nClasses }, (_, i) => (
          <g key={i} transform={`translate(${PAD + i * boxW}, ${legendY})`}>
            <rect width={boxW - 2} height={14} fill={p.categories ? p.categories[i].color : p.colors[i]} />
            <text y={32} fontSize={14} fill="#1d2a30">
              {p.categories ? p.categories[i].label : `${fmtCompact(p.breaks[i])}–${fmtCompact(p.breaks[i + 1])}`}
            </text>
          </g>
        ))}
        <g transform={`translate(${PAD + nClasses * boxW + 24}, ${legendY})`}>
          <rect width={28} height={14} fill={NO_DATA} />
          <text y={32} fontSize={14} fill="#1d2a30">Dati non disponibili</text>
        </g>

        {/* Fonti */}
        {p.sourceLines.map((line, i) => (
          <text key={i} x={PAD} y={MAP_H - 50 + i * 18} fontSize={13} fill="#56656e">{line}</text>
        ))}
      </svg>
      {p.titleAction && titlePos && (
        <div className="title-action no-print" style={{ left: titlePos.left, top: titlePos.top }}>{p.titleAction}</div>
      )}
      {hover && (
        <div className="map-tooltip" style={{ left: hover.x + 14, top: hover.y + 10 }}>
          <strong>{p.names.get(hover.key) || hover.name}</strong>
          <span>{hoverValue != null ? (p.categories?.find((c) => c.value === hoverValue)?.label ?? fmtNumber(hoverValue)) : 'Dati non disponibili'}</span>
        </div>
      )}
    </div>
  );
});
