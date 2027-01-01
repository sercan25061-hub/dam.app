import React, { useMemo } from 'react';
import type { DsmStoreData, Project } from '../types';
import { buildOperatorStats, fmtNum, summarizeProject } from '../utils/dsmCalc';

interface Props {
  data: DsmStoreData;
  onOpenDetail: (p: Project) => void;
}

export const CompareScreen: React.FC<Props> = ({ data, onOpenDetail }) => {
  const ops = useMemo(() => buildOperatorStats(data.dailyRecords), [data.dailyRecords]);
  const rows = useMemo(
    () =>
      data.projects
        .slice()
        .reverse()
        .map((p) => ({ p, s: summarizeProject(p, data.dailyRecords) })),
    [data.projects, data.dailyRecords]
  );

  const totalWells = rows.reduce((a, r) => a + r.s.comp, 0);
  const totalCement = rows.reduce((a, r) => a + r.s.siloGiren, 0);
  const avgSpeed = ops.length
    ? Math.round((ops.reduce((a, o) => a + o.avg, 0) / ops.length) * 10) / 10
    : 0;

  return (
    <div className="space-y-4 dsm-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">Karşılaştırma &amp; Operatör</h1>
        <p className="text-xs text-[var(--dsm-muted)] mt-0.5">Tüm projelerin performans tablosu ve operatör payları</p>
      </div>

      {/* Üst Özet Kartlar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabnum">
        <div className="dsm-glass-card p-4">
          <div className="text-xs text-[var(--dsm-muted)]">Toplam Proje</div>
          <div className="text-2xl font-black mt-1">{data.projects.length}</div>
        </div>
        <div className="dsm-glass-card p-4">
          <div className="text-xs text-[var(--dsm-muted)]">Toplam Kuyu</div>
          <div className="text-2xl font-black text-[var(--dsm-emerald)] mt-1">{fmtNum(totalWells)}</div>
        </div>
        <div className="dsm-glass-card p-4">
          <div className="text-xs text-[var(--dsm-muted)]">Toplam Çimento</div>
          <div className="text-2xl font-black text-[var(--dsm-sky)] mt-1">{fmtNum(Math.round(totalCement / 1000))} t</div>
        </div>
        <div className="dsm-glass-card p-4">
          <div className="text-xs text-[var(--dsm-muted)]">Ort. Kuyu / Gün</div>
          <div className="text-2xl font-black text-[var(--dsm-amber)] mt-1">{String(avgSpeed).replace('.', ',')}</div>
        </div>
      </div>

      {/* Operatör Performans Özeti */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-extrabold">Operatör Performans Özeti</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {ops.slice(0, 6).map((o, i) => (
            <div key={o.name} className="dsm-glass-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-extrabold text-sm truncate">
                  {i + 1}. {o.name}
                </div>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-extrabold tabnum"
                  style={{
                    background: i === 0 ? 'rgba(27,242,148,0.16)' : 'rgba(56,189,248,0.16)',
                    color: i === 0 ? '#1BF294' : '#38BDF8',
                  }}
                >
                  %{o.share} pay
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${o.share}%`,
                    background: i === 0 ? '#1BF294' : 'linear-gradient(90deg,#2563EB,#38BDF8)',
                  }}
                />
              </div>
              <div className="flex justify-between text-xs tabnum text-[var(--dsm-muted)]">
                <span>
                  <strong className="text-white">{fmtNum(o.wells)}</strong> kuyu · {o.days} gün
                </span>
                <strong className="text-[var(--dsm-emerald)]">{String(o.avg).replace('.', ',')} /gün</strong>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Proje Tablosu */}
      <section className="dsm-glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-white/10 text-[var(--dsm-muted)]">
              <tr>
                <th className="px-4 py-3 font-bold">Proje</th>
                <th className="px-3 py-3 font-bold text-right">Yapılan/Hedef</th>
                <th className="px-3 py-3 font-bold text-right">İlerleme</th>
                <th className="px-3 py-3 font-bold text-right">Ort./Gün</th>
                <th className="px-3 py-3 font-bold text-right">Sapma</th>
                <th className="px-4 py-3 font-bold text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] tabnum">
              {rows.map(({ p, s }) => (
                <tr key={p.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-bold truncate max-w-[200px]">{p.company}</td>
                  <td className="px-3 py-3 text-right">
                    {s.comp}/{p.wellCount}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span style={{ color: s.pct >= 100 ? '#1BF294' : '#38BDF8' }} className="font-extrabold">
                      %{s.pct}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">{String(s.avgPerDay).replace('.', ',')}</td>
                  <td className="px-3 py-3 text-right">
                    <span style={{ color: s.variancePct > 0 ? '#FF3366' : s.variancePct < 0 ? '#1BF294' : '#8E96B3' }}>
                      {s.variancePct !== 0 ? `${s.variancePct > 0 ? '+' : ''}%${String(s.variancePct).replace('.', ',')}` : '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(p)}
                      className="px-3 py-1 rounded-full border border-white/20 hover:bg-white/10 font-bold cursor-pointer"
                    >
                      Detay
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
