import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AJ_LOGO_DATA_URI } from '../../assets/ajLogoData';
import { CompletedWellLog } from '../../types/dsm';
import { fmtDate } from '../../utils/dsmMath';
import {
  exportDatStepLogPDF,
  exportJeanLutzSmxPDF,
  exportKellerWellLogPDF,
} from '../../utils/pdfExport';
import { computeWellPhaseSummary, fmtClockMMSS } from '../../utils/telemetryMath';
import { DepthTimeVChart, DialogMx4DepthColumns } from './JeanLutzCharts';

interface ColumnMapAndReportProps {
  logs: CompletedWellLog[];
  selectedLogId: string | null;
  onSelectLog: (id: string) => void;
  onDeleteLog?: (id: string) => void;
  onSaveToDailyRecord?: (log: CompletedWellLog) => void;
  liveRigGps?: { lat: number; lng: number } | null;
  canEdit: boolean;
  notify: (msg: string) => void;
}

/**
 * Jean Lutz Office Split Screen (IMG_7432 + IMG_7430):
 * Left: Interactive GPS Site Column Map + Completed Column List
 * Right: Live Paper-Style SMX Report Preview + SMX / Keller / DAT PDF Exports
 */
export const ColumnMapAndReport: React.FC<ColumnMapAndReportProps> = ({
  logs,
  selectedLogId,
  onSelectLog,
  onDeleteLog,
  onSaveToDailyRecord,
  liveRigGps,
  canEdit,
  notify,
}) => {
  const [zoom, setZoom] = useState(1);

  const selectedLog = useMemo(() => {
    if (!logs.length) return null;
    return logs.find((l) => l.id === selectedLogId) || logs[0];
  }, [logs, selectedLogId]);

  const mapPoints = useMemo(() => {
    const withCoords = logs.map((l, idx) => ({
      log: l,
      lat: l.lat ?? 38.79825 + (idx % 5) * 0.000018,
      lng: l.lng ?? 26.97142 + Math.floor(idx / 5) * 0.000024 + (idx % 2) * 0.00001,
    }));

    const lats = withCoords.map((p) => p.lat);
    const lngs = withCoords.map((p) => p.lng);
    if (liveRigGps) {
      lats.push(liveRigGps.lat);
      lngs.push(liveRigGps.lng);
    }

    const minLat = lats.length ? Math.min(...lats) : 38.798;
    const maxLat = lats.length ? Math.max(...lats) : 38.799;
    const minLng = lngs.length ? Math.min(...lngs) : 26.971;
    const maxLng = lngs.length ? Math.max(...lngs) : 26.972;

    const spanLat = Math.max(0.00009, (maxLat - minLat) * 1.45);
    const spanLng = Math.max(0.00012, (maxLng - minLng) * 1.45);
    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;

    const project = (lat: number, lng: number) => {
      const nx = 0.5 + ((lng - centerLng) / (spanLng / zoom));
      const ny = 0.5 - ((lat - centerLat) / (spanLat / zoom));
      return {
        x: Math.max(8, Math.min(92, nx * 100)),
        y: Math.max(10, Math.min(90, ny * 100)),
      };
    };

    return {
      items: withCoords.map((p) => ({
        ...p,
        pos: project(p.lat, p.lng),
      })),
      rigPos: liveRigGps ? project(liveRigGps.lat, liveRigGps.lng) : null,
      centerLat,
      centerLng,
    };
  }, [logs, liveRigGps, zoom]);

  const summary = useMemo(
    () => (selectedLog ? computeWellPhaseSummary(selectedLog) : null),
    [selectedLog]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Column: GPS Column Map + Column Archive List */}
      <div className="xl:col-span-5 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Şantiye Kolon Haritası (GNSS)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                {mapPoints.centerLat.toFixed(5)}°N · {mapPoints.centerLng.toFixed(5)}°E · {logs.length} kolon
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.3).toFixed(1))))}
                aria-label="Haritayı yakınlaştır"
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.3).toFixed(1))))}
                aria-label="Haritayı uzaklaştır"
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Haritayı sıfırla"
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive Tactical Site Coordinate Grid Canvas */}
          <div className="relative h-72 sm:h-80 bg-[#0A111D] overflow-hidden select-none">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
              {/* Topographic / Parcel Grid */}
              {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((v) => (
                <g key={v}>
                  <line x1={v} y1={0} x2={v} y2={100} stroke="#17253D" strokeWidth="0.25" />
                  <line x1={0} y1={v} x2={100} y2={v} stroke="#17253D" strokeWidth="0.25" />
                </g>
              ))}
              {/* Site parcel boundary guide */}
              <polygon
                points="14,16 86,12 90,84 10,88"
                fill="#0F1D33"
                fillOpacity="0.45"
                stroke="#2563EB"
                strokeOpacity="0.45"
                strokeWidth="0.35"
                strokeDasharray="1.6 1.2"
              />
              {/* Sequence path between columns */}
              {mapPoints.items.length > 1 && (
                <polyline
                  points={mapPoints.items.map((p) => `${p.pos.x},${p.pos.y}`).join(' ')}
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.35"
                  strokeWidth="0.45"
                  strokeDasharray="1.5 1.2"
                />
              )}
            </svg>

            {/* North compass indicator */}
            <div className="absolute top-3 left-3 px-2 py-1 rounded bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300">
              K ↑ · Ölçek {zoom.toFixed(1)}×
            </div>

            {/* Legend */}
            <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-400">
              <div className="flex items-center gap-3">
                <span className="text-emerald-400">● Uygun</span>
                <span className="text-rose-400">▲ Eğim Uyarısı</span>
                <span className="text-sky-400">◆ Makine</span>
              </div>
              {selectedLog?.lat && selectedLog?.lng && (
                <span className="text-slate-300 tabular-nums">
                  K-{selectedLog.wellNumber}: {selectedLog.lat.toFixed(5)}, {selectedLog.lng.toFixed(5)}
                </span>
              )}
            </div>

            {/* Live rig marker */}
            {mapPoints.rigPos && (
              <div
                style={{ left: `${mapPoints.rigPos.x}%`, top: `${mapPoints.rigPos.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10"
              >
                <div className="w-5 h-5 rounded-full bg-sky-500/25 border border-sky-400 flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-sky-400" />
                </div>
              </div>
            )}

            {/* Interactive column pins */}
            {mapPoints.items.map(({ log, pos }) => {
              const isSelected = selectedLog?.id === log.id;
              const isTiltAlert = log.maxInclinationDeg > 1.2;
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => onSelectLog(log.id)}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus-visible:outline-none z-20 transition-transform ${
                    isSelected ? 'scale-115 z-30' : 'hover:scale-110'
                  }`}
                  title={`Kolon K-${log.wellNumber} · ${log.maxDepthM.toFixed(2)} m · BRN ${log.avgBrn}`}
                >
                  <div
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border shadow-md whitespace-nowrap ${
                      isSelected
                        ? 'bg-white text-slate-950 border-sky-400 ring-2 ring-sky-400/60'
                        : isTiltAlert
                          ? 'bg-rose-950/90 text-rose-200 border-rose-500/70'
                          : 'bg-emerald-950/90 text-emerald-200 border-emerald-500/70'
                    }`}
                  >
                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                    <span>K-{log.wellNumber}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Completed Columns List */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tamamlanan Kolon Kayıtları
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {logs.length} kayıt
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
            {logs.map((log) => {
              const active = selectedLog?.id === log.id;
              return (
                <div
                  key={log.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-blue-50/80 dark:bg-blue-500/10'
                      : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectLog(log.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        K-{log.wellNumber}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300 truncate font-medium">
                        {log.projectName}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>{log.maxDepthM.toFixed(2).replace('.', ',')} m</span>
                      <span>·</span>
                      <span>BRN {log.avgBrn}</span>
                      <span>·</span>
                      <span>{fmtClockMMSS(log.durationSec)}</span>
                      <span>·</span>
                      <span>{log.mode === 'live' ? '4G Canlı' : 'Test'}</span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {log.savedToRecord && (
                      <span
                        title="Günlük kayda işlendi"
                        className="text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => exportJeanLutzSmxPDF(log, notify)}
                      title="Jean Lutz SMX PDF İndir"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      SMX PDF
                    </button>
                    {canEdit && onDeleteLog && !log.id.startsWith('demo_') && (
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log.id)}
                        title="Kaydı Sil"
                        aria-label={`K-${log.wellNumber} kaydını sil`}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Live Paper-Style Jean Lutz SMX Report Sheet + 3 Export Buttons */}
      <div className="xl:col-span-7">
        {selectedLog && summary ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] overflow-hidden">
            {/* Action Toolbar */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kolon K-{selectedLog.wellNumber} — SMX Rapor Önizleme
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {fmtDate(selectedLog.dateStr)} · {selectedLog.startedAt}–{selectedLog.finishedAt} ·{' '}
                  {selectedLog.rigName || 'Hitachi Zaxis 280 LCC'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => exportJeanLutzSmxPDF(selectedLog, notify)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Jean Lutz SMX PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportKellerWellLogPDF(selectedLog, notify)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-sky-500" />
                  <span>Keller 1-Sayfa</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportDatStepLogPDF(selectedLog, notify)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500" />
                  <span>DAT 2-Sayfa</span>
                </button>
                {canEdit && onSaveToDailyRecord && !selectedLog.savedToRecord && (
                  <button
                    type="button"
                    onClick={() => onSaveToDailyRecord(selectedLog)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+1 Kuyu İşle</span>
                  </button>
                )}
              </div>
            </div>

            {/* Crisp White Paper SMX Document Preview (Always paper white like an A4 log!) */}
            <div className="p-4 sm:p-5 bg-slate-100 dark:bg-[#080B14]">
              <div className="bg-white text-slate-900 rounded-lg border border-slate-300 shadow-sm p-4 sm:p-5 space-y-4">
                {/* Paper Header Grid */}
                <div className="border border-slate-400 grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-4 p-3 flex items-center gap-2.5 border-b md:border-b-0 md:border-r border-slate-400">
                    <img
                      src={AJ_LOGO_DATA_URI}
                      alt="Aydın Jeoteknik"
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded object-cover bg-[#141519] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold tracking-tight text-slate-900 leading-tight">
                        AYDIN JEOTEKNİK
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium">
                        MÜHENDİSLİK · TS EN 14679
                      </div>
                      <div className="text-[10px] font-mono text-slate-600 mt-0.5 truncate">
                        {selectedLog.rigName || 'Hitachi Zaxis 280 LCC'}
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-8 flex flex-col">
                    <div className="px-3 py-2 border-b border-slate-400 flex items-center justify-between gap-2 bg-slate-50">
                      <span className="text-sm font-extrabold font-mono text-slate-900">
                        SMX — K-{selectedLog.wellNumber}
                      </span>
                      <span className="text-[11px] font-medium text-slate-600 truncate">
                        {selectedLog.projectName}
                        {selectedLog.projectAdaParsel ? ` · ${selectedLog.projectAdaParsel}` : ''}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 divide-x divide-slate-300 text-[11px] font-mono tabular-nums">
                      <div className="p-2.5 space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Tarih:</span>
                          <span className="font-semibold">{fmtDate(selectedLog.dateStr)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">İniş / Çıkış:</span>
                          <span className="font-semibold">
                            {fmtClockMMSS(summary.downDurationSec)} / {fmtClockMMSS(summary.upDurationSec)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Toplam Süre:</span>
                          <span className="font-semibold">{fmtClockMMSS(selectedLog.durationSec)}</span>
                        </div>
                      </div>
                      <div className="p-2.5 space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Boy / Çap:</span>
                          <span className="font-semibold">
                            {selectedLog.maxDepthM.toFixed(2).replace('.', ',')} m · Ø{selectedLog.diameterCm}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Eğim X / Y:</span>
                          <span className="font-semibold">
                            {(selectedLog.incX ?? 0).toFixed(2).replace('.', ',')}° /{' '}
                            {(selectedLog.incY ?? 0).toFixed(2).replace('.', ',')}°
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Ort. BRN / Hacim:</span>
                          <span className="font-semibold">
                            {selectedLog.avgBrn} /m · {selectedLog.totalSlurryL.toLocaleString('tr-TR')} L
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* V-Shaped Depth vs Time Chart */}
                <div>
                  <div className="text-[11px] font-bold text-slate-700 text-center mb-1">
                    Ölçüm Süresi (dk:sn) — İniş & Çıkış Derinlik Profili
                  </div>
                  <DepthTimeVChart
                    trace={selectedLog.trace}
                    maxDepthM={Math.max(selectedLog.targetDepthM, selectedLog.maxDepthM)}
                    totalDurationSec={selectedLog.durationSec}
                    theme="paper"
                    heightClass="h-32"
                  />
                </div>

                {/* 5 Filled-Area Columns */}
                <DialogMx4DepthColumns
                  trace={selectedLog.trace}
                  maxDepthM={Math.max(selectedLog.targetDepthM, selectedLog.maxDepthM)}
                  diameterCm={selectedLog.diameterCm}
                  scRatio={selectedLog.scRatio}
                  bladeCount={selectedLog.bladeCount || 6}
                  totalSlurryL={selectedLog.totalSlurryL}
                  flowSensorActive={selectedLog.flowSensorActive}
                  theme="paper"
                  heightClass="h-[340px]"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] p-12 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Görüntülenecek kolon kaydı bulunamadı.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Canlı DIALOG MX4 sekmesinden bir kuyu simülasyonu başlatın veya 4G canlı veriyi bağlayın.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
