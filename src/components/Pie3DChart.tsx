import React, { useState } from 'react';

export interface Pie3DSlice {
  label: string;
  value: number;
  color: string;
  sideColor: string;
  displayLabel: string;
}

interface Pie3DChartProps {
  slices: Pie3DSlice[];
  height?: number;
  showLegend?: boolean;
  insideBottom?: boolean;
}

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#444444';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function Pie3DChart({ slices, height = 190, showLegend = false }: Pie3DChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  if (total <= 0) {
    return (
      <div className="flex items-center justify-center text-xs text-slate-400" style={{ height }}>
        No data
      </div>
    );
  }

  const cx = 180;
  const cy = 92;
  const rx = 86;
  const ry = 46;
  const depth = 17;

  let startAngle = -Math.PI / 2;
  const computed = slices.map((s) => {
    const angle = (Math.max(0, s.value) / total) * Math.PI * 2;
    const endAngle = startAngle + angle;
    const midAngle = startAngle + angle / 2;
    const out = { ...s, startAngle, endAngle, midAngle, angle };
    startAngle = endAngle;
    return out;
  });

  const point = (a: number, rX = rx, rY = ry, yOff = 0) => ({
    x: cx + Math.cos(a) * rX,
    y: cy + Math.sin(a) * rY + yOff,
  });

  const topPath = (a1: number, a2: number) => {
    const p1 = point(a1);
    const p2 = point(a2);
    const large = a2 - a1 > Math.PI ? 1 : 0;
    return `M ${cx} ${cy} L ${p1.x} ${p1.y} A ${rx} ${ry} 0 ${large} 1 ${p2.x} ${p2.y} Z`;
  };

  // Front extruded wall for segments intersecting [0, PI]
  const wallPath = (a1: number, a2: number) => {
    const s = Math.max(0, a1);
    const e = Math.min(Math.PI, a2);
    if (e <= s) return null;
    const p1 = point(s);
    const p2 = point(e);
    const large = e - s > Math.PI ? 1 : 0;
    return `M ${p1.x} ${p1.y} A ${rx} ${ry} 0 ${large} 1 ${p2.x} ${p2.y} L ${p2.x} ${p2.y + depth} A ${rx} ${ry} 0 ${large} 0 ${p1.x} ${p1.y + depth} Z`;
  };

  return (
    <div className="w-full flex flex-col items-center justify-center relative" style={{ height }}>
      <svg viewBox="-28 0 416 198" className="w-full h-full max-w-[400px] overflow-visible" role="img">
        {/* Drop shadow */}
        <ellipse cx={cx} cy={cy + depth + 4} rx={rx + 2} ry={ry + 2} fill="rgba(15,40,60,0.12)" />

        {/* Extruded 3D side walls */}
        {computed.map((s, idx) => {
          const segments: Array<[number, number]> = [
            [s.startAngle, s.endAngle],
            [s.startAngle - Math.PI * 2, s.endAngle - Math.PI * 2],
            [s.startAngle + Math.PI * 2, s.endAngle + Math.PI * 2],
          ];
          return segments.map(([sa, ea], k) => {
            const d = wallPath(sa, ea);
            if (!d) return null;
            return (
              <path
                key={`wall-${idx}-${k}`}
                d={d}
                fill={s.sideColor || darkenHex(s.color, 0.72)}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="0.6"
              />
            );
          });
        })}

        {/* Top pie faces */}
        {computed.map((s, idx) => {
          const hovered = hoveredIdx === idx;
          const shiftX = hovered ? Math.cos(s.midAngle) * 4 : 0;
          const shiftY = hovered ? Math.sin(s.midAngle) * 3 : 0;
          return (
            <path
              key={`top-${idx}`}
              d={topPath(s.startAngle, s.endAngle)}
              fill={s.color}
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="0.8"
              transform={`translate(${shiftX}, ${shiftY})`}
              className="transition-transform duration-150 cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          );
        })}

        {/* Leader lines & crisp outer labels */}
        {computed.map((s, idx) => {
          const anchor = point(s.midAngle, rx * 0.92, ry * 0.92);
          const isBottom = Math.sin(s.midAngle) > 0.25;
          const elbow = point(s.midAngle, rx + 20, ry + 18, isBottom ? depth * 0.7 : 0);
          const isRight = Math.cos(s.midAngle) >= 0;
          const labelX = isRight ? Math.min(350, elbow.x + 12) : Math.max(10, elbow.x - 12);
          const lines = s.displayLabel.split('\n');

          return (
            <g key={`lbl-${idx}`} className="pointer-events-none">
              <polyline
                points={`${anchor.x},${anchor.y} ${elbow.x},${elbow.y} ${labelX},${elbow.y}`}
                fill="none"
                stroke="#64748b"
                strokeWidth="0.8"
              />
              <text
                x={labelX + (isRight ? 3 : -3)}
                y={elbow.y - (lines.length - 1) * 5 + 3}
                textAnchor={isRight ? 'start' : 'end'}
                fontSize="10"
                fontWeight="700"
                fill="#1e293b"
              >
                {lines.map((line, li) => (
                  <tspan key={li} x={labelX + (isRight ? 3 : -3)} dy={li === 0 ? 0 : 12}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && computed[hoveredIdx] && (
        <div className="absolute top-1 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-[11px] font-semibold px-2.5 py-1 rounded shadow pointer-events-none whitespace-nowrap tabular-nums">
          {computed[hoveredIdx].label}: {computed[hoveredIdx].displayLabel.replace('\n', ' ')}
        </div>
      )}

      {showLegend && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mt-0.5 text-[11px] font-semibold text-slate-700">
          {slices.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
