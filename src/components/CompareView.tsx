import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { calcElapsedDays, getCompletedWells, getProjectSiloIn } from '../utils/dsmMath';

interface CompareViewProps {
  store: DsmStore;
  onOpenDetail: (pid: number) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({ store, onOpenDetail }) => {
  const { projects, dailyRecords } = store;

  const rows = useMemo(() => {
    return projects
      .map((p) => {
        const comp = getCompletedWells(p.id, dailyRecords);
        const pct = p.wellCount > 0 ? Math.min(100, Math.round((comp / p.wellCount) * 100)) : 0;
        const elapsed = calcElapsedDays(p.date);
        const rate = elapsed > 0 ? +(comp / elapsed).toFixed(1) : 0;
        const siloIn = getProjectSiloIn(p.id, dailyRecords);
        const totalCement = p.totalCement || p.cementPerWell * p.wellCount;
        const cementPct =
          totalCement > 0 ? Math.min(130, Math.round((siloIn / totalCement) * 100)) : 0;
        return { p, comp, pct, elapsed, rate, siloIn, totalCement, cementPct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [projects, dailyRecords]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Proje Karşılaştırma
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Tamamlanma yüzdesi, günlük kuyu hızı ve çimento tüketim performansı
        </p>
      </div>

      {!rows.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Karşılaştırmak için en az bir proje eklenmelidir.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Proje / Firma</th>
                  <th className="py-3.5 px-4 text-right">Yapılan / Hedef</th>
                  <th className="py-3.5 px-4 w-48">İlerleme</th>
                  <th className="py-3.5 px-4 text-right">Gün</th>
                  <th className="py-3.5 px-4 text-right">Ort. / Gün</th>
                  <th className="py-3.5 px-4 text-right">Çimento</th>
                  <th className="py-3.5 px-4 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {rows.map((r) => (
                  <tr
                    key={r.p.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                      {r.p.company}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {r.comp}
                      </span>
                      <span className="text-slate-400"> / {r.p.wellCount}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              r.pct >= 100
                                ? 'bg-emerald-500'
                                : r.pct >= 60
                                  ? 'bg-blue-600 dark:bg-blue-500'
                                  : 'bg-amber-500'
                            }`}
                            style={{ width: `${r.pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums w-10 text-right">
                          %{r.pct}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {r.elapsed}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                      {r.rate}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                      <span
                        className={
                          r.siloIn > r.totalCement
                            ? 'text-red-600 dark:text-red-400 font-bold'
                            : 'text-slate-600 dark:text-slate-300'
                        }
                      >
                        {(r.siloIn / 1000).toFixed(1)}t / {(r.totalCement / 1000).toFixed(1)}t
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(r.p.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <span>Detay</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
