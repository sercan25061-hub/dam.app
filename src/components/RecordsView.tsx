import React, { useMemo, useState } from 'react';
import { FileDown, Pencil, Trash2 } from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { DailyRecord } from '../types/dsm';
import { fmtDate, TURKISH_MONTHS } from '../utils/dsmMath';
import { exportRecordsPDF } from '../utils/pdfExport';

interface RecordsViewProps {
  store: DsmStore;
  onEditRecord: (record: DailyRecord) => void;
}

export const RecordsView: React.FC<RecordsViewProps> = ({ store, onEditRecord }) => {
  const { projects, dailyRecords, isAdmin, deleteDailyRecord, notify } = store;

  const [selectedMonth, setSelectedMonth] = useState<number>(-1);
  const [filterPid, setFilterPid] = useState<string>('');
  const [confirmDelId, setConfirmDelId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return dailyRecords
      .filter((r) => {
        if (filterPid && r.projectId !== parseInt(filterPid, 10)) return false;
        if (selectedMonth === -1) return true;
        const dStr = r.wellsDate || r.siloDate;
        return dStr ? new Date(`${dStr}T00:00:00`).getMonth() === selectedMonth : false;
      })
      .sort((a, b) => {
        const da = a.wellsDate || a.siloDate || '';
        const db = b.wellsDate || b.siloDate || '';
        if (da > db) return -1;
        if (da < db) return 1;
        return b.id - a.id;
      });
  }, [dailyRecords, filterPid, selectedMonth]);

  const totalWells = filtered.reduce((s, r) => s + (Number(r.wells) || 0), 0);
  const totalSilo = filtered.reduce((s, r) => s + (Number(r.siloCement) || 0), 0);

  const handleDelete = (id: number) => {
    if (confirmDelId === id) {
      deleteDailyRecord(id);
      setConfirmDelId(null);
    } else {
      setConfirmDelId(id);
      window.setTimeout(() => {
        setConfirmDelId((cur) => (cur === id ? null : cur));
      }, 3500);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Günlük Kayıtlar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {filtered.length} kayıt · {totalWells.toLocaleString('tr-TR')} kuyu ·{' '}
            {totalSilo.toLocaleString('tr-TR')} kg çimento
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportRecordsPDF(projects, dailyRecords, notify)}
          disabled={!dailyRecords.length}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Kayıtlar PDF</span>
        </button>
      </div>

      {/* Month Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelectedMonth(-1)}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedMonth === -1
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Tümü
        </button>
        {TURKISH_MONTHS.map((m, idx) => (
          <button
            key={m}
            type="button"
            onClick={() => setSelectedMonth(idx)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedMonth === idx
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Project Filter */}
      <div className="max-w-sm">
        <label
          htmlFor="records-filter-proj"
          className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
        >
          Projeye Göre Filtrele
        </label>
        <select
          id="records-filter-proj"
          value={filterPid}
          onChange={(e) => setFilterPid(e.target.value)}
          className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          <option value="">Tüm Projeler</option>
          {projects
            .slice()
            .reverse()
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.company} ({fmtDate(p.date)})
              </option>
            ))}
        </select>
      </div>

      {/* Records List */}
      {!filtered.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Seçili filtreye uygun günlük kayıt bulunmuyor.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">Proje / Firma</th>
                    <th className="py-3.5 px-4">Kuyu Tarihi</th>
                    <th className="py-3.5 px-4 text-right">Yapılan Kuyu</th>
                    <th className="py-3.5 px-4">Çimento Tarihi</th>
                    <th className="py-3.5 px-4 text-right">Silobas (kg)</th>
                    {isAdmin && <th className="py-3.5 px-4 text-right">İşlem</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {filtered.map((r) => {
                    const p = projects.find((pr) => pr.id === r.projectId);
                    return (
                      <tr
                        key={r.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {p ? (
                            p.company
                          ) : (
                            <span className="text-red-600 dark:text-red-400">Silinmiş Proje</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {r.wellsDate ? fmtDate(r.wellsDate) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {r.wells ? `${r.wells} adet` : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {r.siloDate ? fmtDate(r.siloDate) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                          {r.siloCement ? `${r.siloCement.toLocaleString('tr-TR')} kg` : '—'}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onEditRecord(r)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Düzenle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(r.id)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                  confirmDelId === r.id
                                    ? 'bg-red-600 text-white'
                                    : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25'
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{confirmDelId === r.id ? 'Onayla' : 'Sil'}</span>
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filtered.map((r) => {
              const p = projects.find((pr) => pr.id === r.projectId);
              return (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {p ? p.company : 'Silinmiş Proje'}
                    </span>
                    {isAdmin && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditRecord(r)}
                          className="px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer ${
                            confirmDelId === r.id
                              ? 'bg-red-600 text-white'
                              : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {confirmDelId === r.id ? 'Onayla' : 'Sil'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {r.wells ? (
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Yapılan Kuyu</p>
                        <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                          {r.wells} adet · {fmtDate(r.wellsDate)}
                        </p>
                      </div>
                    ) : null}
                    {r.siloCement ? (
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Silobas Çimento</p>
                        <p className="font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
                          {r.siloCement.toLocaleString('tr-TR')} kg · {fmtDate(r.siloDate)}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
