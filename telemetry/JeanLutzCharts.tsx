import React, { useMemo, useState } from 'react';
import { CompletedWellLog, KellerTracePoint } from '../../types/dsm';
import {
  computeDatStepRows,
  computeDepthBins,
  computePerMeterBars,
  fmtClockMMSS,
} from '../../utils/telemetryMath';

interface DepthTimeVChartProps {
  trace: KellerTracePoint[];
  maxDepthM: number;
  totalDurationSec: number;
  currentDepthM?: number;
  theme?: 'dark' | 'paper';
  heightClass?: string;
}

/**
 * Jean Lutz SMX V-Shaped Depth vs. Measure Time Chart
 * Shows downstroke (penetration), bottom dwell, and upstroke (withdrawal) in one stroke.
 */
export const DepthTimeVChart: React.FC<DepthTimeVChartProps> = ({
  trace,
  maxDepthM,
  totalDurationSec,
  currentDepthM,
  theme = 'dark',
  heightClass = 'h-36',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const depthScale = Math.max(2, Math.ceil(maxDepthM));
  const timeScale = Math.max(
    30,
    totalDurationSec,
    trace.length ? trace[trace.length - 1].elapsedSec : 30
  );

  const W = 600;
  const H = 140;
  const padL = 36;
  const padR = 14;
  const padT = 22;
  const padB = 12;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const isPaper = theme === 'paper';
  const gridStroke = isPaper ? '#CBD5E1' : '#1E293B';
  const borderStroke = isPaper ? '#475569' : '#334155';
  const textFill = isPaper ? '#475569' : '#94A3B8';
  const lineStroke = isPaper ? '#0F172A' : '#38BDF8';

  const polylinePts = useMemo(() => {
    if (!trace.length) return '';
    return trace
      .map((p) => {
        const x = padL + Math.min(1, p.elapsedSec / timeScale) * plotW;
        const y = padT + Math.min(1, p.depth / depthScale) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [trace, timeScale, depthScale, plotW, plotH]);

  const depthStep = depthScale <= 10 ? 2 : depthScale <= 20 ? 4 : 5;
  const depthTicks: number[] = [];
  for (let d = 0; d <= depthScale; d += depthStep) depthTicks.push(d);

  const hoveredPt = hoverIdx !== null && trace[hoverIdx] ? trace[hoverIdx] : null;

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!trace.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (relX - padL) / plotW));
    const targetSec = frac * timeScale;
    let best = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < trace.length; i++) {
      const diff = Math.abs(trace[i].elapsedSec - targetSec);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = i;
      }
    }
    setHoverIdx(best);
  };

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`w-full ${heightClass} cursor-crosshair select-none`}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Background */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill={isPaper ? '#FFFFFF' : '#070B12'}
        />

        {/* Time ticks */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const x = padL + (plotW * i) / 5;
          const sec = (timeScale / 5) * i;
          return (
            <g key={i}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke={gridStroke} strokeWidth="0.8" />
              <text
                x={x}
                y={padT - 6}
                textAnchor="middle"
                fill={textFill}
                fontSize="9"
                fontFamily="monospace"
              >
                {fmtClockMMSS(sec)}
              </text>
            </g>
          );
        })}

        {/* Depth ticks */}
        {depthTicks.map((d) => {
          const y = padT + (d / depthScale) * plotH;
          return (
            <g key={d}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke={gridStroke} strokeWidth="0.8" />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                fill={textFill}
                fontSize="9"
                fontFamily="monospace"
              >
                {d}m
              </text>
            </g>
          );
        })}

        {/* Outer frame */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill="none"
          stroke={borderStroke}
          strokeWidth="1.2"
        />

        {/* V-shaped profile polyline */}
        {polylinePts && (
          <polyline
            points={polylinePts}
            fill="none"
            stroke={lineStroke}
            strokeWidth={isPaper ? '2' : '2.2'}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Live tip indicator */}
        {trace.length > 0 && currentDepthM !== undefined && (
          <circle
            cx={padL + Math.min(1, trace[trace.length - 1].elapsedSec / timeScale) * plotW}
            cy={padT + Math.min(1, currentDepthM / depthScale) * plotH}
            r="3.8"
            fill="#F43F5E"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        )}

        {/* Interactive crosshair */}
        {hoveredPt && (
          <g>
            <line
              x1={padL + Math.min(1, hoveredPt.elapsedSec / timeScale) * plotW}
              y1={padT}
              x2={padL + Math.min(1, hoveredPt.elapsedSec / timeScale) * plotW}
              y2={padT + plotH}
              stroke="#F59E0B"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            <circle
              cx={padL + Math.min(1, hoveredPt.elapsedSec / timeScale) * plotW}
              cy={padT + Math.min(1, hoveredPt.depth / depthScale) * plotH}
              r="3.5"
              fill="#F59E0B"
            />
          </g>
        )}
      </svg>

      {hoveredPt && (
        <div
          className={`absolute top-1 right-2 px-2 py-1 rounded text-[10px] font-mono tabular-nums pointer-events-none border ${
            isPaper
              ? 'bg-white/95 border-slate-300 text-slate-900 shadow-xs'
              : 'bg-slate-900/95 border-slate-700 text-slate-100'
          }`}
        >
          {fmtClockMMSS(hoveredPt.elapsedSec)} · {hoveredPt.depth.toFixed(2).replace('.', ',')} m ·{' '}
          {hoveredPt.phase === 'down' ? 'İniş' : hoveredPt.phase === 'up' ? 'Çıkış' : 'Dip'} ·{' '}
          {hoveredPt.speed.toFixed(2).replace('.', ',')} m/dk · {hoveredPt.rpm} RPM
        </div>
      )}
    </div>
  );
};

interface DialogMx4ColumnsProps {
  trace: KellerTracePoint[];
  maxDepthM: number;
  currentDepthM?: number;
  diameterCm: number;
  scRatio: number;
  bladeCount: number;
  totalSlurryL?: number;
  flowSensorActive?: boolean;
  theme?: 'dark' | 'paper';
  heightClass?: string;
}

/**
 * Jean Lutz DIALOG MX4 / SMX 5-Column Filled-Area Vertical Depth Tracks
 * Columns: Speed (m/dk), Rotation (RPM), Flow (L/dk), BRN (/m), Cumulated Volume/m (L/m)
 */
export const DialogMx4DepthColumns: React.FC<DialogMx4ColumnsProps> = ({
  trace,
  maxDepthM,
  currentDepthM,
  diameterCm,
  scRatio,
  bladeCount,
  totalSlurryL,
  flowSensorActive = false,
  theme = 'dark',
  heightClass = 'h-[360px]',
}) => {
  const [hoverBinIdx, setHoverBinIdx] = useState<number | null>(null);
  const depthScale = Math.max(2, Math.ceil(maxDepthM));
  const bins = useMemo(
    () => computeDepthBins(trace, maxDepthM, diameterCm, scRatio, bladeCount, 0.25),
    [trace, maxDepthM, diameterCm, scRatio, bladeCount]
  );
  const meterBars = useMemo(
    () => computePerMeterBars(bins, maxDepthM, totalSlurryL),
    [bins, maxDepthM, totalSlurryL]
  );

  const isPaper = theme === 'paper';
  const W = 720;
  const H = 370;
  const padL = 36;
  const padR = 10;
  const padT = 36;
  const padB = 14;
  const plotH = H - padT - padB;
  const colGap = 10;
  const numCols = 5;
  const colW = (W - padL - padR - colGap * (numCols - 1)) / numCols;

  const maxSpeed = Math.max(2, Math.ceil(Math.max(...bins.map((b) => b.avgSpeed), 1.6) * 1.25));
  const maxRpm = Math.max(60, Math.ceil((Math.max(...bins.map((b) => b.rpm), 45) * 1.25) / 10) * 10);
  const maxFlow = Math.max(120, Math.ceil((Math.max(...bins.map((b) => b.flowLpm), 90) * 1.25) / 20) * 20);
  const maxBrn = Math.max(600, Math.ceil((Math.max(...bins.map((b) => b.brnTotal), 460) * 1.2) / 100) * 100);
  const maxVolM = Math.max(300, Math.ceil((Math.max(...meterBars.map((b) => b.volumeLPerM), 220) * 1.3) / 50) * 50);

  const columns = [
    {
      key: 'speed',
      title: 'İlerleme Hızı',
      unit: 'm/dk',
      max: maxSpeed,
      fill: isPaper ? '#94A3B8' : '#38BDF8',
      fillOpacity: isPaper ? 0.65 : 0.72,
      stroke: isPaper ? '#334155' : '#7DD3FC',
      getValue: (b: (typeof bins)[0]) => b.avgSpeed,
    },
    {
      key: 'rpm',
      title: 'Burgu Devri',
      unit: 'RPM',
      max: maxRpm,
      fill: isPaper ? '#4ADE80' : '#F59E0B',
      fillOpacity: isPaper ? 0.65 : 0.78,
      stroke: isPaper ? '#15803D' : '#FCD34D',
      getValue: (b: (typeof bins)[0]) => b.rpm,
    },
    {
      key: 'flow',
      title: flowSensorActive ? 'Şerbet Debisi' : 'Debi (Hesap)',
      unit: 'L/dk',
      max: maxFlow,
      fill: isPaper ? '#FDE047' : '#22C55E',
      fillOpacity: isPaper ? 0.75 : 0.68,
      stroke: isPaper ? '#A16207' : '#86EFAC',
      getValue: (b: (typeof bins)[0]) => b.flowLpm,
    },
    {
      key: 'brn',
      title: 'BRN',
      unit: 'bıçak/m',
      max: maxBrn,
      fill: isPaper ? '#D6C7A5' : '#C8A45D',
      fillOpacity: isPaper ? 0.85 : 0.78,
      stroke: isPaper ? '#785C2A' : '#FDE68A',
      getValue: (b: (typeof bins)[0]) => b.brnTotal,
      targetLine: 360,
    },
    {
      key: 'vol',
      title: 'Hacim / Metre',
      unit: 'L/m',
      max: maxVolM,
      fill: isPaper ? '#64748B' : '#94A3B8',
      fillOpacity: 0.85,
      stroke: isPaper ? '#1E293B' : '#CBD5E1',
      getValue: () => 0,
      isMeterBars: true,
    },
  ];

  const depthTickStep = depthScale <= 10 ? 1 : depthScale <= 20 ? 2 : 5;
  const depthTicks: number[] = [];
  for (let d = 0; d <= depthScale; d += depthTickStep) depthTicks.push(d);

  const gridStroke = isPaper ? '#CBD5E1' : '#1E293B';
  const frameStroke = isPaper ? '#475569' : '#334155';
  const labelFill = isPaper ? '#0F172A' : '#E2E8F0';
  const mutedFill = isPaper ? '#64748B' : '#94A3B8';

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = ((e.clientY - rect.top) / rect.height) * H;
    const frac = Math.max(0, Math.min(1, (relY - padT) / plotH));
    const depthAtCursor = frac * depthScale;
    const idx = bins.findIndex((b) => depthAtCursor >= b.depthStart && depthAtCursor <= b.depthEnd + 0.05);
    setHoverBinIdx(idx >= 0 ? idx : null);
  };

  const hoveredBin = hoverBinIdx !== null && bins[hoverBinIdx] ? bins[hoverBinIdx] : null;
  const cursorY =
    currentDepthM !== undefined && currentDepthM > 0
      ? padT + Math.min(1, currentDepthM / depthScale) * plotH
      : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`w-full ${heightClass} cursor-crosshair select-none`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverBinIdx(null)}
      >
        {columns.map((col, cIdx) => {
          const cx = padL + cIdx * (colW + colGap);

          // Filled polygon path for non-bar tracks
          let areaPath = '';
          let edgePoints = '';
          if (!col.isMeterBars && trace.length > 0) {
            const activeBins = bins.filter((b) => col.getValue(b) > 0);
            if (activeBins.length > 0) {
              const firstY = padT + Math.min(1, activeBins[0].depthStart / depthScale) * plotH;
              const lastY = padT + Math.min(1, activeBins[activeBins.length - 1].depthEnd / depthScale) * plotH;
              const pts = activeBins.map((b) => {
                const vx = cx + Math.min(1, col.getValue(b) / col.max) * colW;
                const vy = padT + Math.min(1, b.depthMid / depthScale) * plotH;
                return { x: vx, y: vy };
              });
              edgePoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
              areaPath =
                `M ${cx.toFixed(1)},${firstY.toFixed(1)} ` +
                pts.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
                ` L ${cx.toFixed(1)},${lastY.toFixed(1)} Z`;
            }
          }

          return (
            <g key={col.key}>
              {/* Track background */}
              <rect
                x={cx}
                y={padT}
                width={colW}
                height={plotH}
                fill={isPaper ? '#FFFFFF' : '#070B12'}
              />

              {/* Column title & unit */}
              <text
                x={cx + colW / 2}
                y={13}
                textAnchor="middle"
                fill={labelFill}
                fontSize="10"
                fontWeight="700"
              >
                {col.title}
              </text>
              <text
                x={cx + colW / 2}
                y={23}
                textAnchor="middle"
                fill={mutedFill}
                fontSize="8.5"
                fontFamily="monospace"
              >
                0 — {col.max} {col.unit}
              </text>

              {/* Vertical mid gridline */}
              <line
                x1={cx + colW / 2}
                y1={padT}
                x2={cx + colW / 2}
                y2={padT + plotH}
                stroke={gridStroke}
                strokeWidth="0.7"
                strokeDasharray="2 2"
              />

              {/* Horizontal depth gridlines */}
              {depthTicks.map((d) => {
                const y = padT + (d / depthScale) * plotH;
                return (
                  <g key={d}>
                    <line x1={cx} y1={y} x2={cx + colW} y2={y} stroke={gridStroke} strokeWidth="0.7" />
                    {cIdx === 0 && (
                      <text
                        x={cx - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill={mutedFill}
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        {d}m
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Filled area profile */}
              {areaPath && (
                <>
                  <path d={areaPath} fill={col.fill} fillOpacity={col.fillOpacity} />
                  <polyline
                    points={edgePoints}
                    fill="none"
                    stroke={col.stroke}
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </>
              )}

              {/* Target BRN vertical dashed line */}
              {col.targetLine && (
                <line
                  x1={cx + Math.min(1, col.targetLine / col.max) * colW}
                  y1={padT}
                  x2={cx + Math.min(1, col.targetLine / col.max) * colW}
                  y2={padT + plotH}
                  stroke="#EF4444"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
              )}

              {/* 1-meter horizontal bars (Jean Lutz right-most column) */}
              {col.isMeterBars &&
                meterBars.map((mb) => {
                  const y0 = padT + (mb.depthFrom / depthScale) * plotH;
                  const y1 = padT + (mb.depthTo / depthScale) * plotH;
                  const bh = Math.max(4, y1 - y0 - 3);
                  const bw = Math.min(colW - 30, (mb.volumeLPerM / col.max) * (colW - 26));
                  if (mb.volumeLPerM <= 0) return null;
                  return (
                    <g key={mb.meterIndex}>
                      <rect
                        x={cx + 1}
                        y={y0 + 1.5}
                        width={Math.max(2, bw)}
                        height={bh}
                        fill={col.fill}
                        fillOpacity={col.fillOpacity}
                        rx="1"
                      />
                      <text
                        x={cx + Math.max(2, bw) + 4}
                        y={y0 + 1.5 + bh / 2 + 3}
                        fill={labelFill}
                        fontSize="9"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {mb.volumeLPerM}
                      </text>
                    </g>
                  );
                })}

              {/* Outer column border */}
              <rect
                x={cx}
                y={padT}
                width={colW}
                height={plotH}
                fill="none"
                stroke={frameStroke}
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Signature Jean Lutz DIALOG MX4 live horizontal red depth laser line */}
        {cursorY !== null && (
          <g>
            <line
              x1={padL}
              y1={cursorY}
              x2={W - padR}
              y2={cursorY}
              stroke="#EF4444"
              strokeWidth="1.5"
            />
            <polygon
              points={`${padL - 2},${cursorY} ${padL - 9},${cursorY - 4} ${padL - 9},${cursorY + 4}`}
              fill="#EF4444"
            />
          </g>
        )}

        {/* Interactive hover guide line */}
        {hoveredBin && (
          <line
            x1={padL}
            y1={padT + Math.min(1, hoveredBin.depthMid / depthScale) * plotH}
            x2={W - padR}
            y2={padT + Math.min(1, hoveredBin.depthMid / depthScale) * plotH}
            stroke="#F59E0B"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
        )}
      </svg>

      {/* Hover readout HUD */}
      {hoveredBin && (
        <div
          className={`mt-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono tabular-nums flex flex-wrap items-center justify-between gap-2 border ${
            isPaper
              ? 'bg-slate-50 border-slate-300 text-slate-800'
              : 'bg-[#0E1525] border-slate-700/80 text-slate-200'
          }`}
        >
          <span className="font-bold">
            Derinlik: {hoveredBin.depthStart.toFixed(2).replace('.', ',')}–
            {hoveredBin.depthEnd.toFixed(2).replace('.', ',')} m
          </span>
          <span>Hız: {hoveredBin.avgSpeed.toFixed(2).replace('.', ',')} m/dk</span>
          <span>RPM: {hoveredBin.rpm}</span>
          <span>BRN: {hoveredBin.brnTotal} /m</span>
          <span>Debi: {hoveredBin.flowLpm.toFixed(1).replace('.', ',')} L/dk</span>
          <span>Hacim: {hoveredBin.volumeLPerM} L/m</span>
        </div>
      )}
    </div>
  );
};

interface KellerQuickChartProps {
  trace: KellerTracePoint[];
  maxDepthM: number;
  targetDosageKgM3: number;
}

/**
 * Optional Keller-style live toggle inside the monitor (Binder + BRN & Drilling Index)
 */
export const KellerOverlayChart: React.FC<KellerQuickChartProps> = ({
  trace,
  maxDepthM,
  targetDosageKgM3,
}) => {
  const depthScale = Math.max(2, Math.ceil(maxDepthM));
  const W = 720;
  const H = 370;
  const padL = 38;
  const padT = 30;
  const padB = 16;
  const plotH = H - padT - padB;
  const leftW = 460;
  const gap = 28;
  const rightX = padL + leftW + gap;
  const rightW = W - rightX - 16;

  const maxVal = Math.max(1000, Math.ceil((targetDosageKgM3 * 2.2) / 100) * 100);
  const downPts = trace.filter((p) => p.phase === 'down');
  const upPts = trace.filter((p) => p.phase === 'up');

  const toLine = (pts: KellerTracePoint[], getX: (p: KellerTracePoint) => number) =>
    pts
      .map((p) => `${getX(p).toFixed(1)},${(padT + Math.min(1, p.depth / depthScale) * plotH).toFixed(1)}`)
      .join(' ');

  const depthTickStep = depthScale <= 10 ? 1 : depthScale <= 20 ? 2 : 5;
  const depthTicks: number[] = [];
  for (let d = 0; d <= depthScale; d += depthTickStep) depthTicks.push(d);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[360px] select-none">
      <rect x={padL} y={padT} width={leftW} height={plotH} fill="#070B12" stroke="#334155" />
      <rect x={rightX} y={padT} width={rightW} height={plotH} fill="#070B12" stroke="#334155" />

      <text x={padL + leftW / 2} y={16} textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="700">
        Bağlayıcı Dozajı (kg/m³) & BRN (Keller Görünümü)
      </text>
      <text x={rightX + rightW / 2} y={16} textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="700">
        Delgi İndeksi (0–100)
      </text>

      {depthTicks.map((d) => {
        const y = padT + (d / depthScale) * plotH;
        return (
          <g key={d}>
            <line x1={padL} y1={y} x2={padL + leftW} y2={y} stroke="#1E293B" strokeWidth="0.8" />
            <line x1={rightX} y1={y} x2={rightX + rightW} y2={y} stroke="#1E293B" strokeWidth="0.8" />
            <text x={padL - 6} y={y + 3} textAnchor="end" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              {d}m
            </text>
          </g>
        );
      })}

      {/* Target dosage dashed line */}
      <line
        x1={padL + Math.min(1, targetDosageKgM3 / maxVal) * leftW}
        y1={padT}
        x2={padL + Math.min(1, targetDosageKgM3 / maxVal) * leftW}
        y2={padT + plotH}
        stroke="#F8FAFC"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />

      {/* Curves */}
      {downPts.length > 1 && (
        <>
          <polyline
            points={toLine(downPts, (p) => padL + Math.min(1, p.dosage / maxVal) * leftW)}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2"
          />
          <polyline
            points={toLine(downPts, (p) => padL + Math.min(1, p.brn / maxVal) * leftW)}
            fill="none"
            stroke="#F43F5E"
            strokeWidth="2"
          />
          <polyline
            points={toLine(downPts, (p) => rightX + Math.min(1, p.di / 100) * rightW)}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
        </>
      )}
      {upPts.length > 1 && (
        <>
          <polyline
            points={toLine(upPts, (p) => padL + Math.min(1, p.dosage / maxVal) * leftW)}
            fill="none"
            stroke="#34D399"
            strokeWidth="1.8"
            strokeDasharray="4 2"
          />
          <polyline
            points={toLine(upPts, (p) => padL + Math.min(1, p.brn / maxVal) * leftW)}
            fill="none"
            stroke="#FB923C"
            strokeWidth="1.8"
            strokeDasharray="4 2"
          />
        </>
      )}
    </svg>
  );
};

interface DatStepTableViewProps {
  log: CompletedWellLog;
}

/**
 * Optional DAT Instruments live/archived step table (Penetration vs Ascension toggle)
 */
export const DatStepTableView: React.FC<DatStepTableViewProps> = ({ log }) => {
  const [phase, setPhase] = useState<'down' | 'up'>('down');
  const rows = useMemo(() => computeDatStepRows(log, phase, 0.25), [log, phase]);
  const maxStep = Math.max(12, ...rows.map((r) => r.stepSec));
  const maxVol = Math.max(20, ...rows.map((r) => r.volumeL));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex p-0.5 rounded-lg bg-[#0E1525] border border-slate-800">
          <button
            type="button"
            onClick={() => setPhase('down')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              phase === 'down' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            İniş (Delme)
          </button>
          <button
            type="button"
            onClick={() => setPhase('up')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              phase === 'up' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Çıkış (Geri Çekme)
          </button>
        </div>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
          0,25 m kademe · {rows.length} satır
        </span>
      </div>

      <div className="max-h-[320px] overflow-y-auto rounded-lg border border-slate-800 bg-[#070B12]">
        <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
          <thead className="sticky top-0 bg-[#0F172A] text-slate-300 border-b border-slate-800">
            <tr>
              <th className="py-1.5 px-2 text-right">Derinlik</th>
              <th className="py-1.5 px-2 text-center">Saat</th>
              <th className="py-1.5 px-2 text-left">Adım (sn)</th>
              <th className="py-1.5 px-2 text-right">Hız</th>
              <th className="py-1.5 px-2 text-right">RPM</th>
              <th className="py-1.5 px-2 text-right">Debi</th>
              <th className="py-1.5 px-2 text-left">Hacim (L)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-slate-200">
            {rows.map((r, i) => (
              <tr key={`${r.depthM}_${i}`} className="hover:bg-slate-800/40">
                <td className="py-1 px-2 text-right font-semibold">{r.depthM.toFixed(2).replace('.', ',')} m</td>
                <td className="py-1 px-2 text-center text-slate-400">{r.timeStr}</td>
                <td className="py-1 px-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-8">{r.stepSec.toFixed(1).replace('.', ',')}</span>
                    <div className="flex-1 h-2 bg-slate-900 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-indigo-500"
                        style={{ width: `${Math.min(100, (r.stepSec / maxStep) * 100)}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="py-1 px-2 text-right">{r.speedMMin.toFixed(2).replace('.', ',')}</td>
                <td className="py-1 px-2 text-right text-amber-300">{r.rpm}</td>
                <td className="py-1 px-2 text-right text-emerald-300">{r.flowLpm.toFixed(0)}</td>
                <td className="py-1 px-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-8">{r.volumeL.toFixed(1).replace('.', ',')}</span>
                    <div className="flex-1 h-2 bg-slate-900 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-rose-500"
                        style={{ width: `${Math.min(100, (r.volumeL / maxVol) * 100)}%` }}
                      />
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500 font-sans">
                  Bu faz için henüz kademe verisi kaydedilmedi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
