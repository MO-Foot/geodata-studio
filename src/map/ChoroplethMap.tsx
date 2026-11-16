import { geoEqualEarth, geoMercator, geoNaturalEarth1, geoPath, geoGraticule10, type GeoProjection } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { classOf } from '../lib/classify';
import { fmtCompact, fmtNumber } from '../lib/format';
import type { MapRegion, Projection } from '../store/projects';
import { REGIONS, type CountryFeature } from './worldGeo';

export const MAP_W = 1200;
export const MAP_H = 780;
const TOP = 96;
const BOTTOM = 640;
const PAD = 24;
const NO_DATA = '#e4e6e9';
const FONT = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";

export interface ChoroplethProps {
  features: CountryFeature[];
  values: Map<string, number>;
  names: Map<string, string>;
  breaks: number[];
  colors: string[];
  title: string;
  subtitle: string;
  unitLabel?: string;
  sourceLines: string[];
  projection: Projection;
  region: MapRegion;
}

export interface ChoroplethHandle {
  svg: SVGSVGElement | null;
  resetZoom: () => void;
}

function makeProjection(kind: Projection): GeoProjection {
  if (kind === 'mercator') return geoMercator();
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
  const [hover, setHover] = useState<{ x: number; y: number; iso3: string | null; name: string } | null>(null);

  const { path, graticule, outline } = useMemo(() => {
    const proj = makeProjection(p.projection);
    const extent: [[number, number], [number, number]] = [[PAD, TOP], [MAP_W - PAD, BOTTOM]];
    if (p.region === 'mondo' && p.projection !== 'mercator') proj.fitExtent(extent, { type: 'Sphere' });
    else proj.fitExtent(extent, bboxPoints(REGIONS[p.region].bbox));
    const path = geoPath(proj);
    return {
      path,
      graticule: path(geoGraticule10()) ?? '',
      outline: p.projection !== 'mercator' && p.region === 'mondo' ? path({ type: 'Sphere' }) ?? '' : '',
    };
  }, [p.projection, p.region]);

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
  }, [p.projection, p.region]);

  useImperativeHandle(ref, () => ({
    get svg() {
      return svgRef.current;
    },
    resetZoom() {
      if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);
    },
  }));

  const colorFor = (iso3: string | null) => {
    if (!iso3) return NO_DATA;
    const v = p.values.get(iso3);
    if (v == null || p.breaks.length < 2) return NO_DATA;
    return p.colors[Math.min(classOf(v, p.breaks), p.colors.length - 1)];
  };

  const nClasses = Math.max(0, p.breaks.length - 1);
  const legendY = BOTTOM + 34;
  const boxW = Math.min(120, (MAP_W - 2 * PAD - 140) / Math.max(1, nClasses));
  const hoverValue = hover?.iso3 ? p.values.get(hover.iso3) : undefined;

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
                key={(f.properties.iso3 ?? f.properties.name) + i}
                d={d}
                fill={colorFor(f.properties.iso3)}
                stroke="#ffffff"
                strokeWidth={0.5}
                vectorEffect="non-scaling-stroke"
                onMouseMove={(e) => {
                  const box = svgRef.current!.getBoundingClientRect();
                  setHover({ x: e.clientX - box.left, y: e.clientY - box.top, iso3: f.properties.iso3, name: f.properties.name });
                }}
              />
            ))}
          </g>
        </g>

        {/* Titolo */}
        <text x={PAD} y={42} fontSize={26} fontWeight={600} fill="#14212e">{p.title}</text>
        <text x={PAD} y={70} fontSize={15} fill="#4a5866">{p.subtitle}</text>

        {/* Legenda */}
        {p.unitLabel && (
          <text x={PAD} y={legendY - 10} fontSize={12} fill="#4a5866">{p.unitLabel}</text>
        )}
        {Array.from({ length: nClasses }, (_, i) => (
          <g key={i} transform={`translate(${PAD + i * boxW}, ${legendY})`}>
            <rect width={boxW - 2} height={14} fill={p.colors[i]} />
            <text y={30} fontSize={11.5} fill="#22303d">
              {fmtCompact(p.breaks[i])}–{fmtCompact(p.breaks[i + 1])}
            </text>
          </g>
        ))}
        <g transform={`translate(${PAD + nClasses * boxW + 18}, ${legendY})`}>
          <rect width={28} height={14} fill={NO_DATA} />
          <text y={30} fontSize={11.5} fill="#22303d">Dati non disponibili</text>
        </g>

        {/* Fonti */}
        {p.sourceLines.map((line, i) => (
          <text key={i} x={PAD} y={MAP_H - 46 + i * 16} fontSize={11} fill="#5b6876">{line}</text>
        ))}
      </svg>
      {hover && (
        <div className="map-tooltip" style={{ left: hover.x + 14, top: hover.y + 10 }}>
          <strong>{(hover.iso3 && p.names.get(hover.iso3)) || hover.name}</strong>
          <span>{hoverValue != null ? fmtNumber(hoverValue) : 'Dati non disponibili'}</span>
        </div>
      )}
    </div>
  );
});
