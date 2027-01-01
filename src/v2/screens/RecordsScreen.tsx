import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DailyRecord, DsmStoreData } from '../types';
import { fmtDateTr, fmtNum } from '../utils/dsmCalc';

const REASON_LABELS: Record<string, string> = {
  cement: 'Çimento Bekleme',
  machine: 'Makine Arıza',
  breakdown: 'Makine Arıza',
  pump: 'Pompa Arızası',
  pump_fault: 'Pompa Arızası',
  welding: 'Matkap Kaynak',
  drill_weld: 'Matkap Kaynak',
  weather: 'Hava / Yağmur',
  maint: 'Jeneratör Bakımı',
  gen_maint: 'Jeneratör Bakımı',
  other: 'Diğer',
};

export const RecordsScreen: React.FC<{
  data: DsmStoreData;
  onDeleteRecord?: (rec: DailyRecord) => void;
}> = ({ data, onDeleteRecord }) => {
  const [mode, setMode] = useState<'list' | 'cal'>('cal');
  const [projFilter, setProjFilter] = useState<number | 'all'>('all');

  const pMap = useMemo(() => new Map(data.projects.map((p) => [p.id, p])), [data.projects]);

  const latestMonth = useMemo(() => {
    const dates = data.dailyRecords
      .map((r) => (r.wellsDate || r.siloDate || '').slice(0, 7))
      .filter(Boolean)
      .sort();
    return dates[dates.length - 1] || new Date().toISOString().slice(0, 7);
  }, [data.dailyRecords]);

  const [month, setMonth] = useState(latestMonth);

  React.useEffect(() => {
    if (latestMonth && !data.dailyRecords.some((r) => (r.wellsDate || r.siloDate || '').startsWith(month))) {
      setMonth(latestMonth);
    }
  }, [latestMonth, data.dailyRecords, month]);

  const monthTitle = useMemo(() => {
    const [yy, mm] = month.split('-').map(Number);
    const names = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    return `${names[(mm || 1) - 1]} ${yy || 2027}`;
  }, [month]);

  const filtered = useMemo(
    () =>
      data.dailyRecords
        .filter((r) => projFilter === 'all' || r.projectId === projFilter)
        .sort((a, b) => (b.wellsDate || b.siloDate || '').localeCompare(a.wellsDate || a.siloDate || '') || b.id - a.id),
    [data.dailyRecords, projFilter]
  );

  const calData = useMemo(() => {
    const [yy, mm] = month.split('-').map(Number);
    const daysInMonth = new Date(yy, mm, 0).getDate();
    const firstDay = (new Date(yy, mm - 1, 1).getDay() + 6) % 7; // Pzt=0
    const byDay: Record<number, { wells: number; silo: number }> = {};
    for (const r of filtered) {
      if (r.wellsDate?.startsWith(month)) {
        const d = Number(r.wellsDate.slice(8, 10));
        byDay[d] = byDay[d] || { wells: 0, silo: 0 };
        byDay[d].wells += Number(r.wells) || 0;
      }
      if (r.siloDate?.startsWith(month)) {
        const d = Number(r.siloDate.slice(8, 10));
        byDay[d] = byDay[d] || { wells: 0, silo: 0 };
        byDay[d].silo += Number(r.siloCement) || 0;
      }
    }
    return { daysInMonth, firstDay, byDay };
  }, [filtered, month]);

  const totalDowntimeCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const d of data.downtimeLogs) m[d.reason] = (m[d.reason] || 0) + 1;
    return Object.entries(m);
  }, [data.downtimeLogs]);

  const availMonths = useMemo(
    () =>
      Array.from(
        new Set(data.dailyRecords.map((r) => (r.wellsDate || r.siloDate || '').slice(0, 7)).filter(Boolean))
      )
        .sort()
        .reverse(),
    [data.dailyRecords]
  );

  return (
    <div className="space-y-4 dsm-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">Kayıtlar &amp; Takvim</h1>
          <p className="text-xs text-[var(--dsm-muted)] mt-0.5 tabnum">
            {filtered.length} kayıt · {data.downtimeLogs.length} duruş notu
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {(['cal', 'list'] as const).map((m) => {
            const on = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className="px-4 py-2 rounded-full text-xs font-extrabold border cursor-pointer"
                style={{
                  background: on ? '#FFFFFF' : 'transparent',
                  color: on ? '#05060C' : '#CBD2E6',
                  borderColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.25)',
                }}
              >
                {m === 'cal' ? 'Aylık Takvim' : 'Kayıt Listesi'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Duruş Özet Rozetleri */}
      {totalDowntimeCounts.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {totalDowntimeCounts.map(([k, cnt]) => (
            <span
              key={k}
              className="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 border border-white/15 bg-white/[0.04] tabnum"
            >
              {REASON_LABELS[k] || k}: <strong className="text-[var(--dsm-crimson)]">{cnt}</strong>
            </span>
          ))}
        </div>
      )}

      {/* Proje Filtre */}
      <div className="flex flex-wrap gap-2">
        <select
          value={projFilter}
          onChange={(e) => setProjFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="dsm-input max-w-xs rounded-full cursor-pointer"
        >
          <option value="all" className="bg-[#131522]">
            Tüm Projeler ({data.projects.length})
          </option>
          {data.projects
            .slice()
            .reverse()
            .map((p) => (
              <option key={p.id} value={p.id} className="bg-[#131522]">
                {p.company}
              </option>
            ))}
        </select>
        {mode === 'cal' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {availMonths.slice(0, 8).map((m) => {
              const on = month === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonth(m)}
                  className={`px-3 py-2 rounded-full text-xs font-extrabold shrink-0 cursor-pointer tabnum ${
                    on ? 'dsm-pill-hot' : 'border border-white/15 text-[var(--dsm-text-soft)]'
                  }`}
                >
                  {m.slice(5)}/{m.slice(2, 4)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {mode === 'cal' ? (
        <section className="dsm-glass-card p-3 sm:p-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-extrabold">{monthTitle}</h2>
            <span className="text-xs text-[var(--dsm-muted)] tabnum">
              {Object.values(calData.byDay).reduce((s, x) => s + x.wells, 0)} kuyu ·{' '}
              {Math.round(Object.values(calData.byDay).reduce((s, x) => s + x.silo, 0) / 1000)} t
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
            {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => (
              <div key={d} className="pb-2 font-bold text-[var(--dsm-muted)]">
                {d}
              </div>
            ))}
            {Array.from({ length: calData.firstDay }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {Array.from({ length: calData.daysInMonth }, (_, i) => i + 1).map((day) => {
              const info = calData.byDay[day];
              const hasW = info && info.wells > 0;
              const hasS = info && info.silo > 0;
              return (
                <div
                  key={day}
                  className="min-h-[56px] sm:min-h-[68px] rounded-2xl p-1.5 flex flex-col justify-between border tabnum"
                  style={{
                    background: hasW ? 'rgba(27,242,148,0.12)' : hasS ? 'rgba(56,189,248,0.12)' : 'rgba(255,255,255,0.03)',
                    borderColor: hasW ? 'rgba(27,242,148,0.35)' : hasS ? 'rgba(56,189,248,0.35)' : 'rgba(255,255,255,0.06)',
                  }}
                >
                  <span className="text-[11px] font-bold text-[var(--dsm-muted)] self-start">{day}</span>
                  <div className="space-y-0.5 text-right leading-none">
                    {hasW && <div className="text-xs font-black text-[var(--dsm-emerald)]">+{info.wells}</div>}
                    {hasS && (
                      <div className="text-[10px] font-bold text-[var(--dsm-sky)] truncate">
                        {Math.round(info.silo / 1000)}t
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="space-y-2">
          {filtered.slice(0, 60).map((r) => {
            const p = pMap.get(r.projectId);
            return (
              <div
                key={r.id}
                className="dsm-glass-card px-4 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-extrabold truncate">{p?.company || 'Silinmiş Proje'}</div>
                  <div className="text-[var(--dsm-muted)] tabnum mt-0.5">
                    {fmtDateTr(r.wellsDate || r.siloDate)} {r.operator ? `· ${r.operator}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right font-extrabold tabnum">
                    {Number(r.wells) > 0 && <div className="text-[var(--dsm-emerald)]">+{r.wells} kuyu</div>}
                    {Number(r.siloCement) > 0 && (
                      <div className="text-[var(--dsm-sky)]">+{fmtNum(Number(r.siloCement))} kg</div>
                    )}
                  </div>
                  {onDeleteRecord && (
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(r)}
                      title="Çöpe taşı"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--dsm-muted)] hover:text-[#FF3366] hover:bg-[#FF3366]/12 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {!filtered.length && (
            <div className="dsm-glass-card p-8 text-center text-xs text-[var(--dsm-muted)]">
              Henüz kayıt bulunmuyor.
            </div>
          )}
        </section>
      )}
    </div>
  );
};
