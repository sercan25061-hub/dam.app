import React from 'react';

export const MiniSparkline: React.FC<{ values: number[] }> = ({ values }) => {
  const data = values.length ? values : [0, 0, 0, 0, 0];
  const avg = data.reduce((s, v) => s + v, 0) / data.length || 1;
  const W = 72;
  const H = 26;
  const mid = 13;
  const bw = 3.2;
  const slot = W / data.length;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-[72px] h-[26px] shrink-0" aria-hidden="true">
      <line x1="0" y1={mid} x2={W} y2={mid} stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />
      {data.map((v, i) => {
        const diff = v - avg;
        const pos = diff >= 0;
        const maxD = Math.max(2, ...data.map((x) => Math.abs(x - avg)));
        const h = v === 0 ? 2 : Math.max(2.5, (Math.abs(diff) / maxD) * 10.5);
        return (
          <rect
            key={i}
            x={i * slot + slot / 2 - bw / 2}
            y={pos ? mid - h : mid}
            width={bw}
            height={h}
            rx={1.6}
            fill={pos ? '#1BF294' : '#FF3366'}
          />
        );
      })}
    </svg>
  );
};
