import React, { useMemo, useState } from 'react';
import { BarMode, DailyRecord } from '../types/dsm';
import { fmtDateShort, TURKISH_DAYS_SHORT, TURKISH_MONTHS_SHORT } from '../utils/dsmMath';

interface ProductionChartProps {
  records: DailyRecord[];
}

interface BarPoint {
  shortLabel: string;
  fullLabel: string;
  value: number;
}

const MODES: { id: BarMode; label: string; title: string; range: string }[] = [
  { id: 'daily', label: 'Günlük', title: 'Günlük Ortalama', range: 'Bu Ay' },
  { id: 'weekly', label: 'Haftalık', title: 'Haftalık Ortalama', range: 'Bu Yıl' },
  { id: 'monthly', label: 'Aylık', title: 'Aylık Ortalama', range: 'Bu Yıl' },
  { id: 'yearly', label: 'Yıllık', title: 'Yıllık Ortalama', range: 'Tüm Zamanlar' },
];

export const ProductionChart: React.FC<ProductionChartProps> = ({ records }) => {
  const [mode, setMode] = useState<BarMode>('daily');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const { points, average, total } = useMemo(() => {
    const worked = records.filter((r) => r.wellsDate && (Number(r.wells) || 0) > 0);
    const dateMap: Record<string, number> = {};
    worked.forEach((r) => {
      if (r.wellsDate) {
        dateMap[r.wellsDate] = (dateMap[r.wellsDate] || 0) + (Number(r.wells) || 0);
      }
    });

    const now = new Date();
    const thisYear = now.getFullYear();
    const monthPrefix = `${thisYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let pts: BarPoint[] = [];

    if (mode === 'daily') {
      let days = Object.keys(dateMap)
        .filter((d) => d.substring(0, 7) === monthPrefix)
        .sort();
      // If current month has no entries yet, show the latest 14 recorded days so chart stays informative
      if (!days.length) {
        days = Object.keys(dateMap).sort().slice(-14);
      }
      pts = days.map((d) => {
        const dt = new Date(`${d}T00:00:00`);
        return {
          shortLabel: `${dt.getDate()} ${TURKISH_DAYS_SHORT[dt.getDay()]}`,
          fullLabel: fmtDateShort(d),
          value: dateMap[d],
        };
      });
    } else if (mode === 'weekly') {
      const weekMap: Record<string, number> = {};
      Object.keys(dateMap)
        .filter((d) => d.startsWith(String(thisYear)))
        .forEach((d) => {
          const dt = new Date(`${d}T00:00:00`);
          const jan1 = new Date(thisYear, 0, 1);
          const wk = Math.ceil(((dt.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7);
          const key = `H${wk}`;
          weekMap[key] = (weekMap[key] || 0) + dateMap[d];
        });
      pts = Object.keys(weekMap)
        .sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))
        .map((k) => ({
          shortLabel: k,
          fullLabel: `${k.slice(1)}. Hafta`,
          value: weekMap[k],
        }));
    } else if (mode === 'monthly') {
      const monthMap: Record<string, number> = {};
      Object.keys(dateMap)
        .filter((d) => d.startsWith(String(thisYear)))
        .forEach((d) => {
          const key = d.substring(0, 7);
          monthMap[key] = (monthMap[key] || 0) + dateMap[d];
        });
      pts = Object.keys(monthMap)
        .sort()
        .map((k) => {
          const mIdx = parseInt(k.split('-')[1], 10) - 1;
          const lbl = TURKISH_MONTHS_SHORT[mIdx] || k;
          return { shortLabel: lbl, fullLabel: `${lbl} ${thisYear}`, value: monthMap[k] };
        });
    } else {
      const yearMap: Record<string, number> = {};
      Object.keys(dateMap).forEach((d) => {
        const k = d.substring(0, 4);
        yearMap[k] = (yearMap[k] || 0) + dateMap[d];
      });
      pts = Object.keys(yearMap)
        .sort()
        .map((k) => ({ shortLabel: k, fullLabel: `${k} Yılı`, value: yearMap[k] }));
    }

    const sum = pts.reduce((s, p) => s + p.value, 0);
    const avg = pts.length ? Math.round(sum / pts.length) : 0;
    return { points: pts, average: avg, total: sum };
  }, [records, mode]);

  const activeMeta = MODES.find((m) => m.id === mode)!;
  const maxVal = Math.max(...points.map((p) => p.value), 1);
  const selectedPoint = selectedIdx !== null && points[selectedIdx] ? points[selectedIdx] : null;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {activeMeta.title} · {activeMeta.range}
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
              {average.toLocaleString('tr-TR')}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              kuyu / dönem · Toplam{' '}
              <strong className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {total.toLocaleString('tr-TR')}
              </strong>
            </span>
          </div>
          {selectedPoint && (
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mt-1.5 font-mono tabular-nums">
              Seçili: {selectedPoint.fullLabel} — {selectedPoint.value.toLocaleString('tr-TR')} kuyu
            </p>
          )}
        </div>

        {/* Segmented control */}
        <div
          className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70 self-start"
          role="tablist"
          aria-label="Grafik periyodu"
        >
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => {
                setMode(m.id);
                setSelectedIdx(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === m.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {!points.length ? (
        <div className="h-48 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          Bu dönem için kuyu üretim kaydı bulunmuyor.
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div
            className="relative h-52 flex items-end gap-2 sm:gap-3 pt-7 pb-7 px-2"
            style={{ minWidth: `${Math.max(points.length * 46, 300)}px` }}
          >
            {/* Reference grid lines */}
            {[1, 0.5, 0].map((level) => (
              <div
                key={level}
                className="absolute left-0 right-0 flex items-center pointer-events-none"
                style={{ bottom: `${28 + level * 150}px` }}
              >
                <div className="flex-1 border-t border-slate-100 dark:border-slate-800/90" />
                <span className="pl-2 font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums w-9 text-right">
                  {Math.round(maxVal * level)}
                </span>
              </div>
            ))}

            {/* Average dashed line */}
            {average > 0 && (
              <div
                className="absolute left-0 right-10 border-t border-dashed border-blue-500/45 dark:border-blue-400/40 pointer-events-none"
                style={{ bottom: `${28 + (average / maxVal) * 150}px` }}
              />
            )}

            {/* Bars */}
            <div className="relative z-10 flex items-end justify-around flex-1 h-[150px] pr-9 gap-1.5 sm:gap-2.5">
              {points.map((pt, idx) => {
                const heightPx = Math.max(8, Math.round((pt.value / maxVal) * 144));
                const isSelected = selectedIdx === idx;
                return (
                  <button
                    key={`${pt.fullLabel}-${idx}`}
                    type="button"
                    onClick={() => setSelectedIdx(isSelected ? null : idx)}
                    className="group relative flex flex-col items-center justify-end flex-1 max-w-[44px] h-full focus:outline-none cursor-pointer"
                    title={`${pt.fullLabel}: ${pt.value} kuyu`}
                  >
                    <span
                      className={`font-mono text-[11px] font-semibold mb-1.5 tabular-nums transition-colors ${
                        isSelected
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                      }`}
                    >
                      {pt.value}
                    </span>
                    <div
                      className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 ${
                        isSelected
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-blue-600 dark:bg-blue-500 group-hover:bg-blue-500 dark:group-hover:bg-blue-400'
                      }`}
                      style={{ height: `${heightPx}px` }}
                    />
                    <span
                      className={`absolute -bottom-6 text-[11px] font-medium whitespace-nowrap transition-colors ${
                        isSelected
                          ? 'text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {pt.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
