import React from 'react';
import { Instrument } from '../engine/instruments';
import { SeriesPoint } from '../engine/records';

const W = 640;
const H = 260;
const PAD = { l: 36, r: 150, t: 14, b: 44 };

const BAND_FILL = ['#e7f3ec', '#f1f5df', '#fbf0d6', '#fbe3cf', '#f6d6d6'];

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(iso + 'T00:00:00Z') / 86_400_000);
}

export function EvolutionChart({ instrument, points }: { instrument: Instrument; points: SeriesPoint[] }) {
  if (points.length === 0) return null;
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + innerH - (v / instrument.maxScore) * innerH;

  const days = points.map((p) => dayNumber(p.evaluation.date));
  const d0 = Math.min(...days);
  const span = Math.max(...days) - d0;
  const x = (d: number) => PAD.l + (span === 0 ? innerW / 2 : ((d - d0) / span) * innerW);

  const fills = instrument.bands.length === 5 ? BAND_FILL : [BAND_FILL[0], BAND_FILL[1], BAND_FILL[2], BAND_FILL[4]];
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(days[i]).toFixed(1)},${y(p.result.total).toFixed(1)}`).join(' ');
  const label = `${instrument.name}: ${points.map((p) => `${p.evaluation.date} ${p.result.total}`).join(', ')}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
      {instrument.bands.map((b, i) => (
        <g key={b.label}>
          <rect x={PAD.l} width={innerW} y={y(b.max + 1 > instrument.maxScore ? instrument.maxScore : b.max + 1)} height={y(b.min) - y(b.max + 1 > instrument.maxScore ? instrument.maxScore : b.max + 1)} fill={fills[i]} />
          <text x={PAD.l + innerW + 6} y={(y(b.min) + y(Math.min(b.max + 1, instrument.maxScore))) / 2 + 3} fontSize="10" fill="#555">
            {b.label} ({b.min}–{b.max})
          </text>
        </g>
      ))}
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={PAD.t + innerH} stroke="#999" />
      <line x1={PAD.l} x2={PAD.l + innerW} y1={PAD.t + innerH} y2={PAD.t + innerH} stroke="#999" />
      {[...new Set([...instrument.bands.map((b) => b.min), instrument.maxScore])].map((v) => (
        <text key={v} x={PAD.l - 6} y={y(v) + 3} fontSize="10" textAnchor="end" fill="#555">{v}</text>
      ))}
      <path d={line} fill="none" stroke="#8c1c1c" strokeWidth="2" />
      {points.map((p, i) => (
        <g key={p.evaluation.id}>
          <circle cx={x(days[i])} cy={y(p.result.total)} r="4" fill="#0e0c0c" stroke="#fff" strokeWidth="1.5" />
          <text x={x(days[i])} y={y(p.result.total) - 9} fontSize="11" fontWeight="600" textAnchor="middle" fill="#0e0c0c">
            {p.result.total}
          </text>
          <text x={x(days[i])} y={PAD.t + innerH + 16} fontSize="10" textAnchor="middle" fill="#555">
            {p.evaluation.date.slice(2)}
          </text>
        </g>
      ))}
    </svg>
  );
}
