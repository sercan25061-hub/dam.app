import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowUpRight,
  FileDown,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { Project } from '../types/dsm';
import {
  calcElapsedDays,
  fmtDate,
  getCompletedWells,
  getMinutesPerWell,
  getProjectSiloIn,
  round1,
  TURKISH_MONTHS,
} from '../utils/dsmMath';
import { exportAllPDF, exportProjectPDF } from '../utils/pdfExport';
import { ProgressRing } from './ProgressRing';

interface ProjectsViewProps {
  store: DsmStore;
  onOpenDetail: (pid: number) => void;
  onEditProject: (project: Project) => void;
  onNewProject: () => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  store,
  onOpenDetail,
  onEditProject,
  onNewProject,
}) => {
  const { projects, dailyRecords, maintSettings, photos, isAdmin, deleteProject, notify } = store;

  // -1 means "All months"
  const [selectedMonth, setSelectedMonth] = useState<number>(-1);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .slice()
      .sort((a, b) => {
        const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        return sortAsc ? diff : -diff;
      })
      .filter((p) => {
        if (q) return p.company.toLowerCase().includes(q);
        if (selectedMonth === -1) return true;
        return p.date ? new Date(`${p.date}T00:00:00`).getMonth() === selectedMonth : false;
      });
  }, [projects, searchQuery, selectedMonth, sortAsc]);

  const handleDeleteClick = (id: number) => {
    if (confirmDeleteId === id) {
      deleteProject(id);
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(id);
      window.setTimeout(() => {
        setConfirmDeleteId((cur) => (cur === id ? null : cur));
      }, 3500);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Projeler
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Toplam {projects.length} proje · Görüntülenen {filteredProjects.length}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportAllPDF(projects, dailyRecords, notify)}
            disabled={!projects.length}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Tüm PDF</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Yeni Proje</span>
            </button>
          )}
        </div>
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

      {/* Search & Sort Toolbar */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Firma adına göre ara..."
            className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>
        <button
          type="button"
          onClick={() => setSortAsc((s) => !s)}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowDownUp className="w-4 h-4 text-slate-400" />
          <span>{sortAsc ? 'Eskiden Yeniye' : 'Yeniden Eskiye'}</span>
        </button>
      </div>

      {/* Project Grid */}
      {!filteredProjects.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-12 text-center">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {searchQuery
              ? 'Arama kriterine uygun proje bulunamadı.'
              : 'Seçili dönemde proje bulunmuyor.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredProjects.map((p) => {
            const comp = getCompletedWells(p.id, dailyRecords);
            const rem = Math.max(0, p.wellCount - comp);
            const pct = p.wellCount > 0 ? Math.min(100, Math.round((comp / p.wellCount) * 100)) : 0;
            const elapsed = calcElapsedDays(p.date);
            const usedSilo = getProjectSiloIn(p.id, dailyRecords);
            const totalCement = p.totalCement || (p.cementPerWell || 0) * (p.wellCount || 0);
            const isOver = usedSilo > totalCement;
            const siloCount = dailyRecords.filter(
              (r) => r.projectId === p.id && (Number(r.siloCement) || 0) > 0
            ).length;
            const wellMins = round1(getMinutesPerWell(p.id, projects, maintSettings));
            const ringColor =
              pct >= 100
                ? 'stroke-emerald-600 dark:stroke-emerald-400'
                : pct >= 60
                  ? 'stroke-blue-600 dark:stroke-blue-400'
                  : 'stroke-amber-500 dark:stroke-amber-400';

            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 truncate">
                        {p.company}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                        <span>{fmtDate(p.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{elapsed} gün</span>
                        <span aria-hidden="true">·</span>
                        <span>~{wellMins} dk/kuyu</span>
                      </div>
                      {isOver && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 mt-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Çimento limiti aşıldı</span>
                        </div>
                      )}
                    </div>

                    <ProgressRing
                      value={pct}
                      max={100}
                      size={56}
                      strokeWidth={5}
                      displayValue={`%${pct}`}
                      colorClass={ringColor}
                    />
                  </div>

                  {/* Structured Metrics */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 my-2 text-sm">
                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">
                        Hedef / Yapılan / Kalan
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {p.wellCount} ·{' '}
                        <span className="text-emerald-700 dark:text-emerald-400">{comp}</span> ·{' '}
                        <span className="text-amber-700 dark:text-amber-400">{rem}</span>
                      </span>
                    </div>
                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Proje Çimentosu</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {totalCement.toLocaleString('tr-TR')} kg
                      </span>
                    </div>
                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Gelen Çimento</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          isOver
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {usedSilo.toLocaleString('tr-TR')} kg ({siloCount} silobas)
                      </span>
                    </div>
                    {(p.scRatio || p.diameter || p.depth) && (
                      <div className="py-2 flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Teknik Özellikler</span>
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                          {[
                            p.scRatio ? `S/Ç ${p.scRatio}` : null,
                            p.diameter ? `Ø${p.diameter} cm` : null,
                            p.depth ? `${p.depth} m` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(p.id)}
                    className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition-colors cursor-pointer"
                  >
                    <span>Detay</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => exportProjectPDF(p, dailyRecords, photos, notify)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditProject(p)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Düzenle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClick(p.id)}
                        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          confirmDeleteId === p.id
                            ? 'bg-red-600 text-white'
                            : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirmDeleteId === p.id ? 'Onayla' : 'Sil'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
