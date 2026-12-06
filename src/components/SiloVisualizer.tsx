import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { ThemeMode } from '../types/dsm';

interface SiloVisualizerProps {
  company: string;
  siloGiren: number;
  usedCement: number;
  siloKalan: number;
  totalCement: number;
  remCement: number;
  lastSiloEntry: number;
  siloCount: number;
  theme: ThemeMode;
}

export const SiloVisualizer: React.FC<SiloVisualizerProps> = ({
  company,
  siloGiren,
  usedCement,
  siloKalan,
  totalCement,
  remCement,
  lastSiloEntry,
  siloCount,
  theme,
}) => {
  const isDark = theme === 'dark';
  const fillRatio = siloGiren > 0 ? Math.max(0, Math.min(1, siloKalan / siloGiren)) : 0;
  const pct = siloGiren > 0 ? Math.round(fillRatio * 100) : 0;
  const isCritical = fillRatio < 0.15 && siloGiren > 0;

  const fillColor =
    fillRatio > 0.55
      ? isDark
        ? '#3898FF'
        : '#0B63CE'
      : fillRatio > 0.3
        ? isDark
          ? '#34D399'
          : '#15803D'
        : fillRatio > 0.15
          ? isDark
            ? '#FBBF24'
            : '#D97706'
          : isDark
            ? '#F87171'
            : '#DC2626';

  const fillLight =
    fillRatio > 0.55
      ? '#7DD3FC'
      : fillRatio > 0.3
        ? '#6EE7B7'
        : fillRatio > 0.15
          ? '#FDE68A'
          : '#FCA5A5';

  // SVG Geometry
  const W = 210;
  const H = 290;
  const cx = 88;
  const bodyW = 112;
  const bx = cx - bodyW / 2;
  const domeH = 22;
  const domeY = 18;
  const bodyTop = domeY + domeH;
  const bodyH = 158;
  const coneH = 44;
  const pipeW = 20;
  const pipeH = 18;
  const pipeX = cx - pipeW / 2;
  const pipeY = bodyTop + bodyH + coneH;
  const fillH = Math.round(fillRatio * bodyH);
  const fillY = bodyTop + bodyH - fillH;

  const tankBg0 = isDark ? '#0F172A' : '#E2E8F0';
  const tankBg1 = isDark ? '#162238' : '#F1F5F9';
  const tankBg2 = isDark ? '#1E2D4A' : '#FFFFFF';
  const tankStroke = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(71, 85, 105, 0.32)';
  const tickColor = isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(71, 85, 105, 0.65)';

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800/80">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Çimento Silosu · {siloCount} Silobas
          </p>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate mt-0.5">
            {company}
          </h3>
        </div>
        <div className="text-right shrink-0">
          <div
            className="font-mono text-2xl font-bold leading-none tabular-nums"
            style={{ color: fillColor }}
          >
            %{pct}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Doluluk</p>
        </div>
      </div>

      {/* Body: Schematic + Structured Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4 p-5">
        {/* Engineering Silo SVG */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center">
          <svg
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            className="max-w-full h-auto"
            role="img"
            aria-label={`Çimento silosu doluluk oranı yüzde ${pct}`}
          >
            <defs>
              <linearGradient id="dsmSiloFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={fillLight} stopOpacity="0.92" />
                <stop offset="100%" stopColor={fillColor} stopOpacity="1" />
              </linearGradient>
              <linearGradient id="dsmSiloShell" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={tankBg0} />
                <stop offset="28%" stopColor={tankBg1} />
                <stop offset="52%" stopColor={tankBg2} />
                <stop offset="76%" stopColor={tankBg1} />
                <stop offset="100%" stopColor={tankBg0} />
              </linearGradient>
              <clipPath id="dsmSiloClip">
                <polygon
                  points={`${bx},${bodyTop} ${bx + bodyW},${bodyTop} ${bx + bodyW},${bodyTop + bodyH} ${cx + pipeW / 2},${pipeY + pipeH} ${cx - pipeW / 2},${pipeY + pipeH} ${bx},${bodyTop + bodyH}`}
                />
              </clipPath>
            </defs>

            {/* Top vent & dome */}
            <rect
              x={cx - 7}
              y={domeY - 9}
              width="14"
              height="10"
              rx="2"
              fill={tankBg0}
              stroke={tankStroke}
              strokeWidth="1.2"
            />
            <ellipse
              cx={cx}
              cy={bodyTop}
              rx={bodyW / 2}
              ry={domeH}
              fill="url(#dsmSiloShell)"
              stroke={tankStroke}
              strokeWidth="1.4"
            />

            {/* Main cylinder shell */}
            <rect
              x={bx}
              y={bodyTop}
              width={bodyW}
              height={bodyH}
              fill="url(#dsmSiloShell)"
              stroke={tankStroke}
              strokeWidth="1.4"
            />

            {/* Cement fill inside clip */}
            {fillH > 0 && (
              <g clipPath="url(#dsmSiloClip)">
                <rect
                  x={bx}
                  y={fillY}
                  width={bodyW}
                  height={bodyH + coneH + pipeH + 24}
                  fill="url(#dsmSiloFill)"
                />
                <path
                  d={`M${bx},${fillY + 4} c${bodyW * 0.28},-9 ${bodyW * 0.72},-9 ${bodyW},0 L${bx + bodyW},${fillY} L${bx},${fillY} Z`}
                  fill={fillLight}
                  opacity="0.45"
                />
              </g>
            )}

            {/* Cylinder outline & horizontal seam lines */}
            <rect
              x={bx}
              y={bodyTop}
              width={bodyW}
              height={bodyH}
              fill="none"
              stroke={tankStroke}
              strokeWidth="1.4"
            />
            <line
              x1={bx}
              y1={bodyTop + bodyH * 0.33}
              x2={bx + bodyW}
              y2={bodyTop + bodyH * 0.33}
              stroke={tankStroke}
              strokeWidth="0.7"
              strokeDasharray="3 3"
              opacity="0.5"
            />
            <line
              x1={bx}
              y1={bodyTop + bodyH * 0.66}
              x2={bx + bodyW}
              y2={bodyTop + bodyH * 0.66}
              stroke={tankStroke}
              strokeWidth="0.7"
              strokeDasharray="3 3"
              opacity="0.5"
            />

            {/* Discharge cone & pipe */}
            <polygon
              points={`${bx},${bodyTop + bodyH} ${bx + bodyW},${bodyTop + bodyH} ${cx + pipeW / 2},${pipeY} ${cx - pipeW / 2},${pipeY}`}
              fill="url(#dsmSiloShell)"
              stroke={tankStroke}
              strokeWidth="1.4"
            />
            {fillH > 0 && (
              <polygon
                points={`${bx},${bodyTop + bodyH} ${bx + bodyW},${bodyTop + bodyH} ${cx + pipeW / 2},${pipeY} ${cx - pipeW / 2},${pipeY}`}
                fill="url(#dsmSiloFill)"
                opacity="0.75"
              />
            )}
            <rect
              x={pipeX}
              y={pipeY}
              width={pipeW}
              height={pipeH}
              fill="url(#dsmSiloShell)"
              stroke={tankStroke}
              strokeWidth="1.2"
            />
            {fillH > 0 && (
              <rect
                x={pipeX}
                y={pipeY}
                width={pipeW}
                height={pipeH}
                fill="url(#dsmSiloFill)"
                opacity="0.65"
              />
            )}

            {/* Support legs */}
            <line
              x1={bx + 8}
              y1={bodyTop + bodyH * 0.85}
              x2={bx - 12}
              y2={pipeY + pipeH + 14}
              stroke={tankStroke}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1={bx + bodyW - 8}
              y1={bodyTop + bodyH * 0.85}
              x2={bx + bodyW + 12}
              y2={pipeY + pipeH + 14}
              stroke={tankStroke}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1={bx - 16}
              y1={pipeY + pipeH + 14}
              x2={bx + bodyW + 16}
              y2={pipeY + pipeH + 14}
              stroke={tankStroke}
              strokeWidth="1.4"
              strokeLinecap="round"
            />

            {/* Scale ticks on right */}
            {[0, 0.25, 0.5, 0.75, 1].map((mark) => {
              const ly = bodyTop + bodyH - Math.round(mark * bodyH);
              const active = Math.abs(mark - fillRatio) < 0.08;
              return (
                <g key={mark}>
                  <line
                    x1={bx + bodyW + 4}
                    y1={ly}
                    x2={bx + bodyW + 12}
                    y2={ly}
                    stroke={active ? fillColor : tankStroke}
                    strokeWidth={active ? 2 : 1}
                  />
                  <text
                    x={bx + bodyW + 16}
                    y={ly + 3.5}
                    fontSize="10"
                    fontWeight={active ? '700' : '500'}
                    fill={active ? fillColor : tickColor}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {Math.round(mark * 100)}%
                  </text>
                </g>
              );
            })}

            {/* Current fill pointer */}
            {fillRatio > 0 && (
              <polygon
                points={`${bx + bodyW + 1},${fillY} ${bx + bodyW + 8},${fillY - 4} ${bx + bodyW + 8},${fillY + 4}`}
                fill={fillColor}
              />
            )}
          </svg>

          {isCritical && (
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Kritik silo seviyesi</span>
            </div>
          )}
        </div>

        {/* Clean Tabular Telemetry Breakdown */}
        <div className="sm:col-span-7 divide-y divide-slate-100 dark:divide-slate-800/80">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">Siloda Kalan</span>
            <span
              className={`font-mono text-base font-bold tabular-nums ${
                siloKalan < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {Math.abs(siloKalan).toLocaleString('tr-TR')} kg{siloKalan < 0 ? ' eksik' : ''}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">Harcanan Çimento</span>
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {usedCement.toLocaleString('tr-TR')} kg
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">Son Silobas Girişi</span>
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {lastSiloEntry.toLocaleString('tr-TR')} kg
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">Proje Çimentosu</span>
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {totalCement.toLocaleString('tr-TR')} kg
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">Gelecek Silobas</span>
            <span
              className={`font-mono text-sm font-semibold tabular-nums ${
                remCement < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-blue-700 dark:text-blue-400'
              }`}
            >
              {Math.abs(remCement).toLocaleString('tr-TR')} kg{remCement < 0 ? ' fazla' : ''}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
