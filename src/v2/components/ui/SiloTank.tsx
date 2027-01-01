import React from 'react';

interface Props {
  pct: number;
  size?: 'sm' | 'md';
}

export const SiloTank: React.FC<Props> = ({ pct, size = 'md' }) => {
  const safe = Math.max(0, Math.min(100, Math.round(pct)));
  const topCol = safe <= 15 ? '#FF3366' : safe <= 30 ? '#FBBF24' : '#38BDF8';
  const botCol = safe <= 15 ? '#BE123C' : safe <= 30 ? '#D97706' : '#2563EB';
  const tankTop = 22;
  const tankH = 72;
  const fillH = Math.round((tankH * safe) / 100);
  const fillY = tankTop + (tankH - fillH);
  const cls = size === 'sm' ? 'w-14 h-20 shrink-0' : 'w-20 h-28 shrink-0';

  return (
    <svg viewBox="0 0 80 124" className={cls} aria-label={`Silo doluluk %${safe}`}>
      <defs>
        <linearGradient id={`siloGrad-${size}-${safe}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={topCol} />
          <stop offset="100%" stopColor={botCol} />
        </linearGradient>
        <clipPath id={`siloClip-${size}-${safe}`}>
          <rect x="16" y={tankTop} width="48" height={tankH} rx="5" />
        </clipPath>
      </defs>
      <rect x="28" y="6" width="24" height="5" rx="2.5" fill="rgba(255,255,255,0.22)" />
      <path
        d={`M16 ${tankTop} Q40 8 64 ${tankTop}`}
        fill="#171A2B"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.8"
      />
      <rect
        x="16"
        y={tankTop}
        width="48"
        height={tankH}
        rx="5"
        fill="#171A2B"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.8"
      />
      <g clipPath={`url(#siloClip-${size}-${safe})`}>
        {safe > 0 && (
          <>
            <rect
              x="16"
              y={fillY}
              width="48"
              height={fillH + 6}
              fill={`url(#siloGrad-${size}-${safe})`}
            />
            <line
              x1="16"
              y1={fillY}
              x2="64"
              y2={fillY}
              stroke="#FFFFFF"
              strokeWidth="2"
              opacity="0.65"
            />
          </>
        )}
      </g>
      <polygon
        points="16,94 64,94 46,112 34,112"
        fill="#171A2B"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.8"
      />
      <line x1="21" y1="94" x2="17" y2="120" stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="59" y1="94" x2="63" y2="120" stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" strokeLinecap="round" />
      <text
        x="40"
        y="64"
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        fill="#FFFFFF"
        stroke="#05060C"
        strokeWidth="3.2"
        paintOrder="stroke"
      >
        %{safe}
      </text>
    </svg>
  );
};
