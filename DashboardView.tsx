import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  FileDown,
  FolderCheck,
  Gauge,
  Image as ImageIcon,
  MapPin,
  Moon,
  Radio,
  Share2,
  Zap,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { TabId } from '../types/dsm';
import {
  calcCementVariance,
  calcProjectElapsedDays,
  calcProjectETA,
  calcSiloOrderForecast,
  fmtDate,
  formatProjectLocation,
  formatProjectOptionLabel,
  getCompletedWells,
  getLocalTodayStr,
  getMinutesPerWell,
  getProjectSiloIn,
  round1,
  roundHours,
} from '../utils/dsmMath';
import { exportProjectPDF } from '../utils/pdfExport';
import { ReportModalMode } from './Modals';
import { ProductionChart } from './ProductionChart';
import { ProgressRing } from './ProgressRing';
import { SiloVisualizer } from './SiloVisualizer';
import { WeatherWidget } from './WeatherWidget';

interface DashboardViewProps {
  store: DsmStore;
  onNavigate: (tab: TabId) => void;
  onOpenDetail: (pid: number) => void;
  onOpenQuickEntry: () => void;
  onOpenReport: (pid?: number, mode?: ReportModalMode) => void;
  onOpenTimer?: (pid?: number, downPct?: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  store,
  onNavigate,
  onOpenDetail,
  onOpenQuickEntry,
  onOpenReport,
  onOpenTimer,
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
  const completedProjectCount = projects.filter(
    (p) => p.wellCount > 0 && getCompletedWells(p.id, dailyRecords) >= p.wellCount
  ).length;
  const totalCompletedMeters = round1(
    projects.reduce((sum, p) => {
      const depthM = parseFloat(String(p.depth || '').replace(',', '.')) || 0;
      if (depthM <= 0) return sum;
      return sum + getCompletedWells(p.id, dailyRecords) * depthM;
    }, 0)
  );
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
        const elapsed = calcProjectElapsedDays(activeProject, dailyRecords);
        const totalCement =
          activeProject.totalCement ||
          (activeProject.cementPerWell || 0) * (activeProject.wellCount || 0);
        const usedCement = comp * (Number(activeProject.cementPerWell) || 0);
        const projRecs = dailyRecords.filter((r) => r.projectId === activeProject.id);
        const siloGiren = getProjectSiloIn(activeProject.id, dailyRecords);
        const siloRecs = projRecs
          .filter((r) => (Number(r.siloCement) || 0) > 0)
          .slice()
          .sort((a, b) => (b.siloDate || '').localeCompare(a.siloDate || '') || b.id - a.id);
        const lastSiloEntry = siloRecs.length ? Number(siloRecs[0].siloCement) || 0 : 0;
        const remCement = totalCement - siloGiren;
        const siloKalan = siloGiren - usedCement;
        const wellMins = round1(getMinutesPerWell(activeProject.id, projects, maintSettings));
        const eta = calcProjectETA(activeProject.id, projects, dailyRecords, maintSettings);
        const siloForecast = calcSiloOrderForecast(
          activeProject.id,
          projects,
          dailyRecords,
          maintSettings
        );
        const cementVariance = calcCementVariance(activeProject.id, projects, dailyRecords);
        const recentRecs = projRecs
          .slice()
          .sort((a, b) => {
            const da = a.wellsDate || a.siloDate || '';
            const db = b.wellsDate || b.siloDate || '';
            return db.localeCompare(da) || b.id - a.id;
          })
          .slice(0, 6);

        const depthM = parseFloat(String(activeProject.depth || '').replace(',', '.')) || 0;
        const doneMeters = round1(comp * depthM);
        const targetMeters = round1((activeProject.wellCount || 0) * depthM);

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
          siloForecast,
          cementVariance,
          recentRecs,
          depthM,
          doneMeters,
          targetMeters,
        };
      })()
    : null;

  return (
    <div className="space-y-5">
      {/* Centered Hero Counter */}
      <section className="text-center pt-1 pb-2 space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/70 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.09] text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          <FolderCheck className="w-3.5 h-3.5 text-[#10D98B]" />
          <span>
            {completedProjectCount}/{projects.length} proje tamamlandı
            {totalCompletedMeters > 0
              ? ` · ${totalCompletedMeters.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} m`
              : ''}
          </span>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Tamamlanan Toplam Kuyu
          </p>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="mt-1 inline-flex items-baseline gap-2 cursor-pointer group focus-visible:outline-none"
          >
            <span className="font-mono text-5xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums group-hover:text-[#3B82F6] transition-colors">
              {totalCompleted.toLocaleString('tr-TR')}
            </span>
            {todayWells > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-[#10D98B] tabular-nums">
                +{todayWells} bugün
              </span>
            )}
          </button>
        </div>

        {/* Quick Action Row */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenQuickEntry}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs font-extrabold bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-[#070812] transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400 dark:text-amber-500" />
              <span>Hızlı Giriş</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenReport(undefined, 'daily')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold bg-white/90 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Moon className="w-3.5 h-3.5 text-[#C8A45D]" />
            <span>Akşam Raporu</span>
          </button>

          {activeProject && onOpenTimer && (
            (() => {
              const lv =
                store.liveTimer &&
                store.liveTimer.active &&
                Date.now() - (store.liveTimer.updatedAt || 0) < 7200000;
              return (
                <button
                  type="button"
                  onClick={() =>
                    onOpenTimer(
                      lv && store.liveTimer?.projectId
                        ? store.liveTimer.projectId
                        : activeProject.id
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    lv
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-[#10D98B]'
                      : 'bg-[#3B82F6]/12 border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#3B82F6]/20'
                  }`}
                >
                  {lv ? (
                    <span className="w-2 h-2 rounded-full bg-[#10D98B] animate-pulse inline-block" />
                  ) : (
                    <span>⏱</span>
                  )}
                  <span>
                    {lv
                      ? `CANLI · ${store.liveTimer?.wellIndex || 1}. Kuyu (${store.liveTimer?.completedCount || 0} yapıldı)`
                      : 'Canlı Kronometre'}
                  </span>
                </button>
              );
            })()
          )}

          <button
            type="button"
            onClick={() => onNavigate('live')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-slate-900 dark:border-sky-400/35 text-white dark:text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Canlı Monitör (MX4)</span>
          </button>

          {activeProject && projects.length > 1 && (
            <select
              value={activeProject.id}
              onChange={(e) => setSelectedActiveProjectId(Number(e.target.value) || null)}
              aria-label="Aktif projeyi değiştir"
              className="rounded-full border border-slate-200 dark:border-white/[0.12] bg-white/95 dark:bg-[#101322]/90 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-slate-900 dark:text-white max-w-[200px] sm:max-w-[240px] truncate focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/60 cursor-pointer"
            >
              {projects
                .slice()
                .reverse()
                .map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900 bg-white">
                    {formatProjectOptionLabel(p)}
                  </option>
                ))}
            </select>
          )}
        </div>
      </section>

      {/* Maintenance Alerts (Tinted Glass Cards with Pill CTA) */}
      {(jenAlert || sanAlert) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-5xl mx-auto">
          {jenAlert && (
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-[22px] border backdrop-blur-md ${
                jenAlert === 'overdue'
                  ? 'bg-rose-500/[0.08] dark:bg-rose-500/[0.11] border-rose-500/25'
                  : 'bg-amber-500/[0.08] dark:bg-amber-500/[0.11] border-amber-500/25'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    jenAlert === 'overdue'
                      ? 'bg-rose-500/20 text-rose-500 dark:text-rose-400'
                      : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-xs sm:text-[13px] font-bold leading-snug ${
                      jenAlert === 'overdue'
                        ? 'text-rose-700 dark:text-[#FF5C77]'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {jenAlert === 'overdue'
                      ? `Jeneratör Bakımı Geçti! (${Math.abs(jenRem)} saat gecikme)`
                      : `Jeneratör Bakımına ${jenRem} saat kaldı`}
                  </p>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                    Mevcut: {maintSettings.current}h — Son bakım: {maintSettings.last}h
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('degisim')}
                className={`inline-flex items-center gap-1 px-4 py-2 min-h-[36px] rounded-full text-xs font-bold text-white shrink-0 transition-colors cursor-pointer ${
                  jenAlert === 'overdue'
                    ? 'bg-[#F43F5E] hover:bg-[#E11D48]'
                    : 'bg-amber-500 hover:bg-amber-600'
                }`}
              >
                <span>Git</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {sanAlert && (
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-[22px] border backdrop-blur-md ${
                sanAlert === 'overdue'
                  ? 'bg-rose-500/[0.08] dark:bg-rose-500/[0.11] border-rose-500/25'
                  : 'bg-amber-500/[0.08] dark:bg-amber-500/[0.11] border-amber-500/25'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    sanAlert === 'overdue'
                      ? 'bg-rose-500/20 text-rose-500 dark:text-rose-400'
                      : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-xs sm:text-[13px] font-bold leading-snug ${
                      sanAlert === 'overdue'
                        ? 'text-rose-700 dark:text-[#FF5C77]'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {sanAlert === 'overdue'
                      ? `Santral Bakımı Geçti! (${Math.abs(sanRem)} saat gecikme)`
                      : `Santral Bakımına ${sanRem} saat kaldı`}
                  </p>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                    Mevcut: {santralSettings.current}h — Son bakım: {santralSettings.last}h
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('degisim')}
                className={`inline-flex items-center gap-1 px-4 py-2 min-h-[36px] rounded-full text-xs font-bold text-white shrink-0 transition-colors cursor-pointer ${
                  sanAlert === 'overdue'
                    ? 'bg-[#F43F5E] hover:bg-[#E11D48]'
                    : 'bg-amber-500 hover:bg-amber-600'
                }`}
              >
                <span>Git</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Live Site Date/Clock + 3-Day Open-Meteo Weather */}
      {activeProject && <WeatherWidget project={activeProject} theme={theme} />}

      {/* Main 2-Column Workspace */}
      {activeProject && activeStats ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Column: Active Project Card + Silo Visualizer */}
          <div className="xl:col-span-7 space-y-5">
            {/* Framed Active Project Overview Card */}
            <div className="rounded-[26px] border border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#101322]/85 backdrop-blur-xl shadow-sm dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)] overflow-hidden">
              <div className="px-5 pt-4 pb-3.5 border-b border-slate-100 dark:border-white/[0.07]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                    Aktif Proje
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        exportProjectPDF(
                          activeProject,
                          dailyRecords,
                          store.photos,
                          store.notify,
                          maintSettings
                        )
                      }
                      title="Proje PDF İndir"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold border border-slate-200 dark:border-white/[0.1] bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(activeProject.id)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-[#070812] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Detay</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-2 min-w-0">
                  <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug break-words">
                    {activeProject.company}
                  </h1>
                  {formatProjectLocation(activeProject) && (
                    <p className="flex items-start gap-1.5 text-xs font-medium text-[#9B7732] dark:text-[#E2C37B] mt-1 leading-snug">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="break-words">
                        {formatProjectLocation(activeProject, { includeCityDistrict: true })}
                      </span>
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-1.5">
                    <span>{activeProject.cementPerWell.toLocaleString('tr-TR')} kg/kuyu</span>
                    <span aria-hidden="true">·</span>
                    <span>~{activeStats.wellMins} dk/kuyu</span>
                    {activeStats.depthM > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {activeStats.doneMeters.toLocaleString('tr-TR', {
                            maximumFractionDigits: 1,
                          })}{' '}
                          m
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Sleek Completion Progress Bar */}
                <div className="mt-3 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        activeStats.pct >= 100
                          ? 'bg-emerald-500'
                          : 'bg-gradient-to-r from-[#2563EB] to-[#10D98B]'
                      }`}
                      style={{ width: `${activeStats.pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                    %{activeStats.pct}
                  </span>
                </div>
              </div>

              {/* 4 Circular Progress Rings */}
              <div className="grid grid-cols-4 gap-2 sm:gap-4 px-3 sm:px-5 py-4">
                <ProgressRing
                  value={activeProject.wellCount}
                  max={activeProject.wellCount || 1}
                  size={74}
                  strokeWidth={7.5}
                  colorClass="stroke-[#3B82F6]"
                  label="Proje Kuyu Sayısı"
                />
                <ProgressRing
                  value={activeStats.comp}
                  max={activeProject.wellCount || 1}
                  size={74}
                  strokeWidth={7.5}
                  colorClass="stroke-[#10D98B]"
                  label="Yapılan Kuyu"
                />
                <ProgressRing
                  value={activeStats.rem}
                  max={activeProject.wellCount || 1}
                  size={74}
                  strokeWidth={7.5}
                  colorClass="stroke-[#F59E0B]"
                  label="Kalan Kuyu"
                />
                <ProgressRing
                  value={activeStats.elapsed}
                  max={Math.max(activeStats.elapsed, 1)}
                  size={74}
                  strokeWidth={7.5}
                  colorClass="stroke-slate-400 dark:stroke-[#94A3B8]"
                  label="Geçen Süre (Gün)"
                />
              </div>

              {activeStats.eta && (
                <div className="flex items-start sm:items-center justify-between gap-3 px-5 py-3 bg-slate-50/70 dark:bg-white/[0.025] border-t border-slate-100 dark:border-white/[0.07]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CalendarClock className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      {activeStats.eta.done ? (
                        <p className="text-xs font-bold text-emerald-600 dark:text-[#10D98B]">
                          Tüm hedef kuyular tamamlandı
                        </p>
                      ) : (
                        <>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                            Tahmini Bitiş: {activeStats.eta.dateText}
                            <span className="font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400 ml-1.5 tabular-nums">
                              ({String(activeStats.eta.avgPerDay).replace('.', ',')} kuyu/gün · Pompa)
                            </span>
                          </p>
                          {activeStats.eta.fieldDaysLeft !== undefined &&
                            activeStats.eta.fieldDateText &&
                            activeStats.eta.fieldAvgPerDay !== undefined && (
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                Saha temposuyla ({String(activeStats.eta.fieldAvgPerDay).replace('.', ',')} kuyu/gün):{' '}
                                <strong className="text-slate-700 dark:text-slate-200">
                                  ~{activeStats.eta.fieldDaysLeft} iş günü · {activeStats.eta.fieldDateText}
                                </strong>
                              </p>
                            )}
                        </>
                      )}
                    </div>
                  </div>
                  {!activeStats.eta.done && (
                    <span className="font-mono text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] shrink-0 tabular-nums">
                      ~{activeStats.eta.daysLeft} iş günü
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Glassmorphic Cement Silo Card */}
            <SiloVisualizer
              project={activeProject}
              company={activeProject.company}
              siloGiren={activeStats.siloGiren}
              usedCement={activeStats.usedCement}
              siloKalan={activeStats.siloKalan}
              totalCement={activeStats.totalCement}
              remCement={activeStats.remCement}
              lastSiloEntry={activeStats.lastSiloEntry}
              siloCount={activeStats.siloCount}
              forecast={activeStats.siloForecast}
              variance={activeStats.cementVariance}
              theme={theme}
            />

            <div className="flex flex-wrap items-center gap-2 px-1">
              <button
                type="button"
                onClick={() => onOpenReport(activeProject.id, 'daily')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold bg-white/90 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-slate-200 dark:border-white/[0.1] text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Moon className="w-3.5 h-3.5 text-[#C8A45D]" />
                <span>Akşam Raporu (PNG)</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenReport(activeProject.id, 'operator')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold bg-white/90 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-slate-200 dark:border-white/[0.1] text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Gauge className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Operatör Kartı (PNG)</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenReport(activeProject.id, 'project')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold bg-white/90 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#10D98B]" />
                <span>Proje Kartı</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenReport(activeProject.id, 'text')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold bg-white/90 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Metin</span>
              </button>
            </div>
          </div>

          {/* Right Column: Production Chart + Recent Records */}
          <div className="xl:col-span-5 space-y-5">
            <ProductionChart records={dailyRecords} />

            <div className="rounded-[26px] border border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#101322]/85 backdrop-blur-xl overflow-hidden shadow-sm dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.07] flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Son Hareketler</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('records')}
                  className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Tümünü gör
                </button>
              </div>

              {!activeStats.recentRecs.length ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  Bu proje için henüz günlük kayıt girilmedi.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {activeStats.recentRecs.map((rec) => {
                    const hasSilo = Boolean(rec.siloCement);
                    const hasWells = Boolean(rec.wells);
                    return (
                      <div
                        key={rec.id}
                        className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {hasWells && hasSilo
                              ? 'Kuyu & Silobas Girişi'
                              : hasSilo
                                ? 'Silobas Çimento'
                                : 'Günlük Kuyu Üretimi'}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {fmtDate(rec.wellsDate || rec.siloDate)}
                          </p>
                        </div>

                        <div className="text-right font-mono text-xs font-bold tabular-nums shrink-0 space-y-0.5">
                          {rec.wells ? (
                            <div className="text-emerald-600 dark:text-[#10D98B]">
                              +{rec.wells} kuyu
                            </div>
                          ) : null}
                          {rec.siloCement ? (
                            <div className="text-[#2563EB] dark:text-[#60A5FA]">
                              +{rec.siloCement.toLocaleString('tr-TR')} kg
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-[26px] border border-dashed border-slate-300 dark:border-white/[0.12] bg-white/80 dark:bg-[#101322]/70 p-12 text-center">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Henüz kayıtlı proje bulunmuyor
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            İlk DSM saha projenizi ekleyerek kuyu üretimini, çimento silosunu ve makine çalışma saatlerini takip etmeye başlayın.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-[#070812] transition-colors cursor-pointer"
            >
              Yeni Proje Oluştur
            </button>
          )}
        </div>
      )}
    </div>
  );
};
