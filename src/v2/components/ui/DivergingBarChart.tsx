import React, { useState, useEffect } from 'react';
import type { SeriesPoint } from '../../utils/dsmCalc';

interface Props {
  points: SeriesPoint[];
  avg: number;
  unit?: string;
}

export const DivergingBarChart: React.FC<Props> = ({ points, avg, unit = 'kuyu' }) => {
  const [activeIdx, setActiveIdx] = useState(Math.max(0, points.length - 1));

  useEffect(() => {
    setActiveIdx(Math.max(0, points.length - 1));
  }, [points.length]);

  if (!points.length) {
    return (
      <div className="py-10 text-center text-xs text-[var(--dsm-muted)]">
        Bu dönem için kuyu üretim kaydı bulunmuyor.
      </div>
    );
  }

  const W = 400;
  const H = 160;
  const midY = 88;
  const maxUp = 58;
  const maxDn = 44;
  const pL = 10;
  const pR = 10;
  const slot = (W - pL - pR) / points.length;
  const bw = Math.min(10, Math.max(3.8, slot * 0.42));

  const maxPos = Math.max(4, ...points.map((p) => p.value - avg));
  const maxNeg = Math.max(4, ...points.map((p) => avg - p.value));

  const idx = Math.min(activeIdx, points.length - 1);
  const active = points[idx];
  const acx = pL + slot * idx + slot / 2;
  const tipX = Math.max(62, Math.min(W - 62, acx));
  const diff = Math.round((active.value - avg) * 10) / 10;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none">
      <defs>
        <linearGradient id="dsmUpGlow" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#1BF294" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#1BF294" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="dsmDnGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF3366" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FF3366" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="0" y="24" width={W} height={midY - 24} fill="url(#dsmUpGlow)" />
      <rect x="0" y={midY} width={W} height={46} fill="url(#dsmDnGlow)" />
      <line x1="0" y1={midY} x2={W} y2={midY} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />

      {points.map((pt, i) => {
        const cx = pL + slot * i + slot / 2;
        const d = pt.value - avg;
        const isPos = d >= 0;
        const h = isPos
          ? Math.max(6, (d / maxPos) * maxUp)
          : Math.max(6, (Math.abs(d) / maxNeg) * maxDn);
        const y = isPos ? midY - h : midY;
        const col = isPos ? '#1BF294' : '#FF3366';
        const on = i === idx;
        return (
          <g
            key={pt.key}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setActiveIdx(i)}
            onClick={() => setActiveIdx(i)}
          >
            <rect x={cx - slot / 2} y="0" width={slot} height={H} fill="transparent" />
            {on && (
              <line
                x1={cx}
                y1="24"
                x2={cx}
                y2={H - 22}
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="2 3"
              />
            )}
            <rect
              x={cx - bw / 2}
              y={y}
              width={bw}
              height={h}
              rx={bw / 2}
              fill={col}
              opacity={on ? 1 : 0.72}
            />
          </g>
        );
      })}

      {/* Floating Glass Tooltip Pill */}
      <g transform={`translate(${tipX}, 15)`}>
        <rect
          x="-58"
          y="-13"
          width="116"
          height="24"
          rx="12"
          fill="#22263D"
          stroke="rgba(255,255,255,0.22)"
        />
        <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
          {active.value} {unit} · {active.label}
        </text>
      </g>

      <text x={pL} y={H - 6} fontSize="10.5" fill="#8E96B3">
        {points[0].label}
      </text>
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill="#8E96B3">
        Ort: {String(avg).replace('.', ',')} {unit} ({diff >= 0 ? '+' : ''}
        {String(diff).replace('.', ',')})
      </text>
      <text x={W - pR} y={H - 6} textAnchor="end" fontSize="10.5" fill="#8E96B3">
        {points[points.length - 1].label}
      </text>
    </svg>
  );
};
