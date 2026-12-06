import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  FolderKanban,
  Gauge,
  Share2,
  Wrench,
  Zap,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { TabId } from '../types/dsm';
import {
  calcElapsedDays,
  calcProjectETA,
  fmtDate,
  getCompletedWells,
  getLocalTodayStr,
  getMinutesPerWell,
  getProjectSiloIn,
  round1,
  roundHours,
} from '../utils/dsmMath';
import { ProductionChart } from './ProductionChart';
import { ProgressRing } from './ProgressRing';
import { SiloVisualizer } from './SiloVisualizer';

interface DashboardViewProps {
  store: DsmStore;
  onNavigate: (tab: TabId) => void;
  onOpenDetail: (pid: number) => void;
  onOpenQuickEntry: () => void;
  onOpenReport: (pid?: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  store,
  onNavigate,
  onOpenDetail,
  onOpenQuickEntry,
  onOpenReport,
}) => {
  const {
    projects,
    dailyRecords,
    activeProject,
    setSelectedActiveProjectId,
    maintSettings,
    santralSettings,
    isAdmin,
    theme,
  } = store;

  const totalCompleted = projects.reduce((s, p) => s + getCompletedWells(p.id, dailyRecords), 0);
  const todayStr = getLocalTodayStr();
  const todayWells = dailyRecords
    .filter((r) => r.wellsDate === todayStr)
    .reduce((s, r) => s + (Number(r.wells) || 0), 0);

  // Maintenance calculations
  const jenNext = roundHours((maintSettings.last || 0) + (maintSettings.interval || 200));
  const jenRem = round1(jenNext - (maintSettings.current || 0));
  const jenAlert =
    (maintSettings.current || 0) > 0 && (maintSettings.interval || 0) > 0
      ? jenRem <= 0
        ? 'overdue'
        : jenRem <= 50
          ? 'soon'
          : null
      : null;

  const sanNext = roundHours((santralSettings.last || 0) + (santralSettings.interval || 200));
  const sanRem = round1(sanNext - (santralSettings.current || 0));
  const sanAlert =
    (santralSettings.current || 0) > 0 && (santralSettings.interval || 0) > 0
      ? sanRem <= 0
        ? 'overdue'
        : sanRem <= 10
          ? 'soon'
          : null
      : null;

  // Active project telemetry
  const activeStats = activeProject
    ? (() => {
        const comp = getCompletedWells(activeProject.id, dailyRecords);
        const rem = Math.max(0, activeProject.wellCount - comp);
        const pct =
          activeProject.wellCount > 0
            ? Math.min(100, Math.round((comp / activeProject.wellCount) * 100))
            : 0;
        const elapsed = calcElapsedDays(activeProject.date);
        const totalCement =
          activeProject.totalCement ||
          (activeProject.cementPerWell || 0) * (activeProject.wellCount || 0);
        const usedCement = comp * (Number(activeProject.cementPerWell) || 0);
        const projRecs = dailyRecords.filter((r) => r.projectId === activeProject.id);
        const siloGiren = getProjectSiloIn(activeProject.id, dailyRecords);
        const siloRecs = projRecs.filter((r) => (Number(r.siloCement) || 0) > 0);
        const lastSiloEntry = siloRecs.length
          ? Number(siloRecs[siloRecs.length - 1].siloCement) || 0
          : 0;
        const remCement = totalCement - siloGiren;
        const siloKalan = siloGiren - usedCement;
        const wellMins = round1(getMinutesPerWell(activeProject.id, projects, maintSettings));
        const eta = calcProjectETA(activeProject.id, projects, dailyRecords);
        const recentRecs = projRecs
          .slice()
          .sort((a, b) => {
            const da = a.wellsDate || a.siloDate || '';
            const db = b.wellsDate || b.siloDate || '';
            return db.localeCompare(da) || b.id - a.id;
          })
          .slice(0, 5);

        return {
          comp,
          rem,
          pct,
          elapsed,
          totalCement,
          usedCement,
          siloGiren,
          siloCount: siloRecs.length,
          lastSiloEntry,
          remCement,
          siloKalan,
          wellMins,
          eta,
          recentRecs,
        };
      })()
    : null;

  return (
    <div className="space-y-6">
      {/* Page Title Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Saha Özeti
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Aydın Jeoteknik · Deep Soil Mixing operasyon ve silo durumu
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenReport()}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Günlük Rapor</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenQuickEntry}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="w-4 h-4" />
              <span>Hızlı Giriş</span>
            </button>
          )}
        </div>
      </div>

      {/* Maintenance Alerts (if active) */}
      {(jenAlert || sanAlert) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {jenAlert && (
            <div
              className={`flex items-center justify-between gap-4 p-4 rounded-2xl border ${
                jenAlert === 'overdue'
                  ? 'bg-red-50/90 dark:bg-red-950/35 border-red-200 dark:border-red-900/70'
                  : 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/70'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    jenAlert === 'overdue'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${
                      jenAlert === 'overdue'
                        ? 'text-red-800 dark:text-red-300'
                        : 'text-amber-900 dark:text-amber-300'
                    }`}
                  >
                    {jenAlert === 'overdue'
                      ? `Jeneratör bakımı ${Math.abs(jenRem)} saat gecikti`
                      : `Jeneratör bakımına ${jenRem} saat kaldı`}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    Mevcut: {maintSettings.current}h · Son bakım: {maintSettings.last}h · Hedef: {jenNext}h
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('degisim')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-white shrink-0 cursor-pointer ${
                  jenAlert === 'overdue'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                Bakım
              </button>
            </div>
          )}

          {sanAlert && (
            <div
              className={`flex items-center justify-between gap-4 p-4 rounded-2xl border ${
                sanAlert === 'overdue'
                  ? 'bg-red-50/90 dark:bg-red-950/35 border-red-200 dark:border-red-900/70'
                  : 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/70'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    sanAlert === 'overdue'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${
                      sanAlert === 'overdue'
                        ? 'text-red-800 dark:text-red-300'
                        : 'text-amber-900 dark:text-amber-300'
                    }`}
                  >
                    {sanAlert === 'overdue'
                      ? `Santral bakımı ${Math.abs(sanRem)} saat gecikti`
                      : `Santral bakımına ${sanRem} saat kaldı`}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    Mevcut: {santralSettings.current}h · Son bakım: {santralSettings.last}h · Hedef: {sanNext}h
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('degisim')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-white shrink-0 cursor-pointer ${
                  sanAlert === 'overdue'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                Bakım
              </button>
            </div>
          )}
        </div>
      )}

      {/* Top KPI Strip (4-column balanced) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tamamlanan Toplam Kuyu
          </p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
              {totalCompleted.toLocaleString('tr-TR')}
            </span>
          </div>
          <p className="text-xs mt-2 font-medium text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
            {todayWells > 0 ? `+${todayWells} bugün eklendi` : 'Bugün henüz giriş yok'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-300 dark:hover:border-blue-700/70 p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Kayıtlı Projeler</p>
            <FolderKanban className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
          </div>
          <div className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-2 tabular-nums">
            {projects.length}
          </div>
          <p className="text-xs mt-2 text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <span>Projeleri görüntüle</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('degisim')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-300 dark:hover:border-blue-700/70 p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Jeneratör Saati</p>
            <Gauge className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
          </div>
          <div className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-2 tabular-nums">
            {maintSettings.current || 0}
            <span className="text-base font-medium text-slate-400 ml-1">h</span>
          </div>
          <p
            className={`text-xs mt-2 font-medium font-mono tabular-nums ${
              jenRem <= 0
                ? 'text-red-600 dark:text-red-400'
                : jenRem <= 50
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {jenRem <= 0
              ? `${Math.abs(jenRem)}h bakım gecikmesi`
              : `Sonraki bakıma ${jenRem}h`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('degisim')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-300 dark:hover:border-blue-700/70 p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Santral Saati</p>
            <Wrench className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
          </div>
          <div className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-2 tabular-nums">
            {santralSettings.current || 0}
            <span className="text-base font-medium text-slate-400 ml-1">h</span>
          </div>
          <p
            className={`text-xs mt-2 font-medium font-mono tabular-nums ${
              sanRem <= 0
                ? 'text-red-600 dark:text-red-400'
                : sanRem <= 10
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {sanRem <= 0
              ? `${Math.abs(sanRem)}h bakım gecikmesi`
              : `Sonraki bakıma ${sanRem}h`}
          </p>
        </button>
      </div>

      {/* Active Project Workspace Grid */}
      {activeProject && activeStats ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Column: Active Project + Production Chart */}
          <div className="xl:col-span-7 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
              {/* Project Header & Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100 dark:border-slate-800/80">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Aktif Proje</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeProject.cementPerWell.toLocaleString('tr-TR')} kg/kuyu
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">~{activeStats.wellMins} dk/kuyu</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 mt-1 truncate">
                    {activeProject.company}
                  </h2>
                </div>

                {projects.length > 1 && (
                  <select
                    value={activeProject.id}
                    onChange={(e) => setSelectedActiveProjectId(Number(e.target.value) || null)}
                    aria-label="Aktif projeyi değiştir"
                    className="sm:max-w-[210px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    {projects
                      .slice()
                      .reverse()
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.company}
                        </option>
                      ))}
                  </select>
                )}
              </div>

              {/* 4 Progress Rings */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6">
                <ProgressRing
                  value={activeProject.wellCount}
                  max={activeProject.wellCount || 1}
                  colorClass="stroke-blue-600 dark:stroke-blue-500"
                  label="Hedef Kuyu"
                />
                <ProgressRing
                  value={activeStats.comp}
                  max={activeProject.wellCount || 1}
                  colorClass="stroke-emerald-600 dark:stroke-emerald-400"
                  label="Yapılan Kuyu"
                />
                <ProgressRing
                  value={activeStats.rem}
                  max={activeProject.wellCount || 1}
                  colorClass="stroke-amber-500 dark:stroke-amber-400"
                  label="Kalan Kuyu"
                />
                <ProgressRing
                  value={activeStats.pct}
                  max={100}
                  displayValue={`%${activeStats.pct}`}
                  colorClass="stroke-slate-700 dark:stroke-slate-300"
                  label={`${activeStats.elapsed} gün geçti`}
                />
              </div>

              {/* ETA Row */}
              {activeStats.eta && (
                <div className="flex items-center justify-between gap-3 py-3.5 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 mb-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <CalendarClock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      {activeStats.eta.done ? (
                        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                          Tüm hedef kuyular tamamlandı
                        </p>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Tahmini Bitiş: {activeStats.eta.dateText}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            Son 7 gün ortalaması: {activeStats.eta.avgPerDay} kuyu/gün
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  {!activeStats.eta.done && (
                    <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400 shrink-0 tabular-nums">
                      ~{activeStats.eta.daysLeft} gün
                    </span>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenDetail(activeProject.id)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 transition-colors cursor-pointer"
                >
                  <span>Proje Detayı</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReport(activeProject.id)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>WhatsApp Rapor</span>
                </button>
              </div>
            </div>

            {/* Interactive Production Chart */}
            <ProductionChart records={dailyRecords} />
          </div>

          {/* Right Column: Cement Silo + Recent Project Logs */}
          <div className="xl:col-span-5 space-y-5">
            <SiloVisualizer
              company={activeProject.company}
              siloGiren={activeStats.siloGiren}
              usedCement={activeStats.usedCement}
              siloKalan={activeStats.siloKalan}
              totalCement={activeStats.totalCement}
              remCement={activeStats.remCement}
              lastSiloEntry={activeStats.lastSiloEntry}
              siloCount={activeStats.siloCount}
              theme={theme}
            />

            {/* Recent Activity for Active Project */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Son Proje Hareketleri
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('records')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Tüm Kayıtlar
                </button>
              </div>

              {!activeStats.recentRecs.length ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                  Bu proje için henüz günlük kayıt girilmedi.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {activeStats.recentRecs.map((rec) => (
                    <div
                      key={rec.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {fmtDate(rec.wellsDate || rec.siloDate)}
                      </span>
                      <div className="flex items-center gap-3 font-mono text-xs font-semibold tabular-nums">
                        {rec.wells ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            +{rec.wells} kuyu
                          </span>
                        ) : null}
                        {rec.siloCement ? (
                          <span className="text-amber-700 dark:text-amber-400">
                            {rec.siloCement.toLocaleString('tr-TR')} kg
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-12 text-center">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Henüz kayıtlı proje bulunmuyor
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            İlk DSM saha projenizi ekleyerek kuyu üretimini, çimento silosunu ve makine çalışma saatlerini takip etmeye başlayın.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
            >
              Yeni Proje Oluştur
            </button>
          )}
        </div>
      )}
    </div>
  );
};
