import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Camera,
  FileDown,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import {
  calcElapsedDays,
  calcProjectETA,
  fmtDate,
  getCompletedWells,
  getMinutesPerWell,
  getProjectSiloIn,
  round1,
} from '../utils/dsmMath';
import { exportProjectPDF } from '../utils/pdfExport';

interface ProjectDetailModalProps {
  projectId: number | null;
  store: DsmStore;
  onClose: () => void;
  onOpenReport: (pid: number) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  projectId,
  store,
  onClose,
  onOpenReport,
}) => {
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  if (!projectId) return null;

  const project = store.projects.find((p) => p.id === projectId);
  if (!project) return null;

  const comp = getCompletedWells(project.id, store.dailyRecords);
  const rem = Math.max(0, project.wellCount - comp);
  const elapsed = calcElapsedDays(project.date);
  const recs = store.dailyRecords
    .filter((r) => r.projectId === project.id)
    .slice()
    .reverse();
  const usedCement = getProjectSiloIn(project.id, store.dailyRecords);
  const totalCement =
    project.totalCement || (project.cementPerWell || 0) * (project.wellCount || 0);
  const remCement = Math.max(0, totalCement - usedCement);
  const overflow = usedCement > totalCement;
  const overflowAmt = overflow ? usedCement - totalCement : 0;
  const cementPct = Math.min(100, Math.round((usedCement / Math.max(1, totalCement)) * 100));
  const eta = calcProjectETA(project.id, store.projects, store.dailyRecords);
  const wellMins = round1(getMinutesPerWell(project.id, store.projects, store.maintSettings));

  const wellRecs = recs.filter((r) => r.wells && r.wellsDate);
  const cementRecs = recs.filter((r) => r.siloCement && r.siloDate);
  const projPhotos = store.photos[project.id] || [];

  return (
    <div className="fixed inset-0 z-50 bg-[#F4F6F9] dark:bg-[#090D16] overflow-y-auto">
      {/* Sticky Top Header */}
      <div className="sticky top-0 z-20 bg-white/90 dark:bg-[#0E1422]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Geri</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenReport(project.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Paylaş</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportProjectPDF(project, store.dailyRecords, store.photos, store.notify)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>PDF İndir</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-20 space-y-6">
        {/* Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50">
            {project.company}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            Başlangıç: {fmtDate(project.date)} · {project.cementPerWell.toLocaleString('tr-TR')}{' '}
            kg/kuyu · ~{wellMins} dk/kuyu
          </p>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-4">
            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
              Yapılan Kuyu
            </p>
            <p className="font-mono text-3xl font-bold text-emerald-700 dark:text-emerald-400 mt-1.5 tabular-nums">
              {comp}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4">
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Kalan Kuyu</p>
            <p className="font-mono text-3xl font-bold text-amber-700 dark:text-amber-400 mt-1.5 tabular-nums">
              {rem}
            </p>
          </div>
          <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 p-4">
            <p className="text-xs font-medium text-blue-800 dark:text-blue-300">Toplam Hedef</p>
            <p className="font-mono text-3xl font-bold text-blue-700 dark:text-blue-400 mt-1.5 tabular-nums">
              {project.wellCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Geçen Süre</p>
            <p className="font-mono text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1.5 tabular-nums">
              {elapsed}
              <span className="text-sm font-medium text-slate-400 ml-1">gün</span>
            </p>
          </div>
        </div>

        {/* ETA + Technical Specs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {eta && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CalendarClock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {eta.done ? 'Tüm kuyular tamamlandı' : `Tahmini Bitiş: ${eta.dateText}`}
                  </p>
                  {!eta.done && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      Ortalama hız: {eta.avgPerDay} kuyu/gün
                    </p>
                  )}
                </div>
              </div>
              {!eta.done && (
                <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                  ~{eta.daysLeft} gün
                </span>
              )}
            </div>
          )}

          {(project.scRatio || project.diameter || project.depth) && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800">
              <div className="pr-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">S/Ç Oranı</p>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {project.scRatio || '—'}
                </p>
              </div>
              <div className="px-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">Kolon Çapı</p>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {project.diameter ? `${project.diameter} cm` : '—'}
                </p>
              </div>
              <div className="pl-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">Derinlik</p>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {project.depth ? `${project.depth} m` : '—'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Cement Summary */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          {overflow && (
            <div className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400 mb-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Proje çimento limiti {overflowAmt.toLocaleString('tr-TR')} kg aşıldı.
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {overflow ? 'Limit Fazlası Çimento' : 'Kalan Proje Çimentosu'}
              </p>
              <p
                className={`font-mono text-2xl sm:text-3xl font-bold mt-1 tabular-nums ${
                  overflow
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {(overflow ? overflowAmt : remCement).toLocaleString('tr-TR')}{' '}
                <span className="text-sm font-semibold">kg</span>
              </p>
            </div>
            <div className="text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <div>Gelen: {usedCement.toLocaleString('tr-TR')} kg</div>
              <div>Hedef: {totalCement.toLocaleString('tr-TR')} kg</div>
            </div>
          </div>
          <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                overflow ? 'bg-red-500' : 'bg-amber-500'
              }`}
              style={{ width: `${cementPct}%` }}
            />
          </div>
        </div>

        {/* Well & Cement Tables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Kuyu Kayıtları
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {wellRecs.length} kayıt
              </span>
            </div>
            {!wellRecs.length ? (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Henüz kuyu kaydı yok.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-80 overflow-y-auto">
                {wellRecs.map((r) => (
                  <div
                    key={r.id}
                    className="px-5 py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {fmtDate(r.wellsDate)}
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {r.wells} adet
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Silobas / Çimento Kayıtları
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {cementRecs.length} kayıt
              </span>
            </div>
            {!cementRecs.length ? (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Henüz çimento kaydı yok.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-80 overflow-y-auto">
                {cementRecs.map((r) => (
                  <div
                    key={r.id}
                    className="px-5 py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {fmtDate(r.siloDate)}
                    </span>
                    <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                      {(r.siloCement || 0).toLocaleString('tr-TR')} kg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Field Photos */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Saha Fotoğrafları ({projPhotos.length})
            </h2>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition-colors cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              <span>Fotoğraf Ekle</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length) {
                    store.addProjectPhotos(project.id, e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>

          {!projPhotos.length ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Bu projeye henüz saha fotoğrafı eklenmedi.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {projPhotos.map((photo, idx) => (
                <div
                  key={`${photo.date}-${idx}`}
                  className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 group"
                >
                  <img
                    src={photo.data}
                    alt={photo.name || `Saha fotoğrafı ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    onClick={() => setLightboxSrc(photo.data)}
                    className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => store.deleteProjectPhoto(project.id, idx)}
                    aria-label="Fotoğrafı sil"
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <img
            src={lightboxSrc}
            alt="Büyütülmüş saha fotoğrafı"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Kapat"
            className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
