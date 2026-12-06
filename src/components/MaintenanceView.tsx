import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Gauge,
  Minus,
  Plus,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { DegisimType } from '../types/dsm';
import {
  fmtDate,
  getFirstRecordDate,
  getKgPerMin,
  getLastDegisim,
  getWellsBetween,
  getWellsUpToDate,
  round1,
  roundHours,
} from '../utils/dsmMath';

interface MaintenanceViewProps {
  store: DsmStore;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({ store }) => {
  const {
    dailyRecords,
    degisimRecords,
    maintSettings,
    santralSettings,
    maintHistory,
    isAdmin,
    updateMaintSettings,
    updateSantralSettings,
    completeMaintenance,
    addDegisimRecord,
    deleteDegisimRecord,
    notify,
  } = store;

  const [confirmMaint, setConfirmMaint] = useState<'jenerator' | 'santral' | null>(null);
  const [confirmDelDegId, setConfirmDelDegId] = useState<number | null>(null);

  // Seal forms
  const [pistonDate, setPistonDate] = useState('');
  const [pistonKece, setPistonKece] = useState('');
  const [milDate, setMilDate] = useState('');
  const [milKece, setMilKece] = useState('');

  const inputClass =
    'w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm font-mono font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/40 tabular-nums';
  const labelClass = 'block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5';

  // Machine metrics
  const jenNext = roundHours((maintSettings.last || 0) + (maintSettings.interval || 200));
  const jenRem = round1(jenNext - (maintSettings.current || 0));
  const jenUsedSince = Math.max(0, round1((maintSettings.current || 0) - (maintSettings.last || 0)));
  const jenPct = Math.min(100, Math.round((jenUsedSince / Math.max(1, maintSettings.interval || 200)) * 100));

  const sanNext = roundHours((santralSettings.last || 0) + (santralSettings.interval || 200));
  const sanRem = round1(sanNext - (santralSettings.current || 0));
  const sanUsedSince = Math.max(0, round1((santralSettings.current || 0) - (santralSettings.last || 0)));
  const sanPct = Math.min(100, Math.round((sanUsedSince / Math.max(1, santralSettings.interval || 200)) * 100));

  const handleCompleteMaint = (type: 'jenerator' | 'santral') => {
    if (confirmMaint === type) {
      completeMaintenance(type);
      setConfirmMaint(null);
    } else {
      setConfirmMaint(type);
      window.setTimeout(() => setConfirmMaint((c) => (c === type ? null : c)), 4000);
    }
  };

  const renderSealSection = (
    type: DegisimType,
    title: string,
    dateVal: string,
    setDateVal: (v: string) => void,
    keceVal: string,
    setKeceVal: (v: string) => void
  ) => {
    const recs = degisimRecords
      .filter((r) => r.type === type)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const autoKuyu = dateVal ? getWellsUpToDate(dateVal, dailyRecords) : null;
    const autoKullanim = dateVal
      ? getWellsBetween(type, dateVal, dailyRecords, degisimRecords)
      : null;
    const last = getLastDegisim(type, degisimRecords);
    const refDate = last ? last.date : getFirstRecordDate(dailyRecords);
    const autoGun =
      dateVal && refDate
        ? Math.floor((new Date(dateVal).getTime() - new Date(refDate).getTime()) / 86400000)
        : null;

    const handleAdd = (e: React.FormEvent) => {
      e.preventDefault();
      if (!dateVal) {
        notify('Değişim tarihi girin');
        return;
      }
      addDegisimRecord(type, dateVal, keceVal);
      setDateVal('');
      setKeceVal('');
    };

    const handleDel = (id: number) => {
      if (confirmDelDegId === id) {
        deleteDegisimRecord(id);
        setConfirmDelDegId(null);
      } else {
        setConfirmDelDegId(id);
        window.setTimeout(() => setConfirmDelDegId((c) => (c === id ? null : c)), 3500);
      }
    };

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">{title}</h3>

        {isAdmin && (
          <form onSubmit={handleAdd} className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Değişim Tarihi</label>
                <input
                  type="date"
                  value={dateVal}
                  onChange={(e) => setDateVal(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Keçe Adı / Türü</label>
                <input
                  type="text"
                  value={keceVal}
                  onChange={(e) => setKeceVal(e.target.value)}
                  placeholder="Keçe bilgisi girin"
                  className={`${inputClass} font-sans`}
                />
              </div>
            </div>

            {dateVal && (
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-sans">
                    O Güne Kadar
                  </span>
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {autoKuyu} kuyu
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-sans">
                    Kullanım
                  </span>
                  <strong className="text-amber-700 dark:text-amber-400">
                    {autoKullanim} kuyu
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-sans">
                    Gün Süre
                  </span>
                  <strong className="text-blue-700 dark:text-blue-400">
                    {autoGun !== null && autoGun >= 0 ? `${autoGun} gün` : '—'}
                  </strong>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 min-h-[42px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
            >
              Değişim Kaydı Ekle
            </button>
          </form>
        )}

        {!recs.length ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
            Henüz değişim kaydı yok.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recs.map((r, idx) => (
              <div key={r.id} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {idx + 1}. {fmtDate(r.date)}
                    {r.kece && (
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {' '}
                        · {r.kece}
                      </span>
                    )}
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDel(r.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        confirmDelDegId === r.id
                          ? 'bg-red-600 text-white'
                          : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{confirmDelDegId === r.id ? 'Onayla' : 'Sil'}</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  <span>
                    Toplam:{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      {r.kuyuOAnda} kuyu
                    </strong>
                  </span>
                  <span>
                    Ömür:{' '}
                    <strong className="text-amber-700 dark:text-amber-400">
                      {r.kullanimKuyu} kuyu
                    </strong>
                  </span>
                  <span>
                    Süre:{' '}
                    <strong className="text-blue-700 dark:text-blue-400">
                      {r.gunSure !== null && r.gunSure !== undefined ? `${r.gunSure} gün` : '—'}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const jenHist = maintHistory.filter((h) => h.type === 'jenerator').slice(0, 5);
  const sanHist = maintHistory.filter((h) => h.type === 'santral').slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Bakım & Keçe Değişimi
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Jeneratör, santral çalışma saatleri, çimento basım hızı ve keçe ömür takibi
        </p>
      </div>

      {/* Working Time Rate Calibration */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                Çalışma Süresi Hesaplama Hızı
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Her kuyu eklendiğinde kuyu başı çimento bu hıza bölünerek makine saatine otomatik eklenir.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="w-28">
              <label className="sr-only" htmlFor="rate-kg-min">
                Dakikada kg
              </label>
              <input
                id="rate-kg-min"
                type="number"
                inputMode="decimal"
                disabled={!isAdmin}
                value={maintSettings.kgPerMin}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (v > 0) updateMaintSettings({ kgPerMin: v });
                }}
                className={`${inputClass} disabled:opacity-70`}
              />
            </div>
            <div className="text-xs font-mono tabular-nums">
              <div className="font-bold text-slate-900 dark:text-slate-100">kg / dk</div>
              <div className="text-emerald-700 dark:text-emerald-400">
                1020 kg ≈ {round1(1020 / getKgPerMin(maintSettings))} dk
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Generator & Santral Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Generator */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Gauge className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Jeneratör Bakımı
                </h2>
                <p
                  className={`text-xs font-semibold font-mono tabular-nums mt-0.5 ${
                    jenRem <= 0
                      ? 'text-red-600 dark:text-red-400'
                      : jenRem <= 50
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {jenRem <= 0
                    ? `${Math.abs(jenRem)} saat gecikme (${jenNext}h hedefli)`
                    : `Sonraki bakım ${jenNext}h · ${jenRem} saat kaldı`}
                </p>
              </div>
            </div>
            <span className="font-mono text-xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {maintSettings.current}h
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                jenRem <= 0 ? 'bg-red-500' : jenRem <= 50 ? 'bg-amber-500' : 'bg-blue-600 dark:bg-blue-500'
              }`}
              style={{ width: `${jenPct}%` }}
            />
          </div>

          {isAdmin ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Mevcut Saat</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="1 saat azalt"
                      onClick={() => updateMaintSettings({ current: maintSettings.current - 1 })}
                      className="w-10 h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      step="0.1"
                      value={maintSettings.current}
                      onChange={(e) =>
                        updateMaintSettings({ current: parseFloat(e.target.value) || 0 })
                      }
                      className={`${inputClass} text-center px-1.5`}
                    />
                    <button
                      type="button"
                      aria-label="1 saat artır"
                      onClick={() => updateMaintSettings({ current: maintSettings.current + 1 })}
                      className="w-10 h-[42px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Son Bakım (h)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={maintSettings.last}
                    onChange={(e) => updateMaintSettings({ last: parseFloat(e.target.value) || 0 })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Aralık (saat)</label>
                  <input
                    type="number"
                    value={maintSettings.interval}
                    onChange={(e) =>
                      updateMaintSettings({ interval: parseFloat(e.target.value) || 200 })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCompleteMaint('jenerator')}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  confirmMaint === 'jenerator'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {confirmMaint === 'jenerator'
                    ? `${maintSettings.current}h olarak onaylamak için tekrar tıklayın`
                    : 'Jeneratör Bakımı Yapıldı (Sıfırla)'}
                </span>
              </button>
            </div>
          ) : (
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              Son Bakım: {maintSettings.last}h · Bakım Aralığı: {maintSettings.interval}h
            </p>
          )}

          {jenHist.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Son Bakım Geçmişi
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs font-mono tabular-nums">
                {jenHist.map((h) => (
                  <div key={h.id} className="py-2 flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">{fmtDate(h.date)}</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {h.hour} h
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Santral */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wrench className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Santral Bakımı
                </h2>
                <p
                  className={`text-xs font-semibold font-mono tabular-nums mt-0.5 ${
                    sanRem <= 0
                      ? 'text-red-600 dark:text-red-400'
                      : sanRem <= 10
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {sanRem <= 0
                    ? `${Math.abs(sanRem)} saat gecikme (${sanNext}h hedefli)`
                    : `Sonraki bakım ${sanNext}h · ${sanRem} saat kaldı`}
                </p>
              </div>
            </div>
            <span className="font-mono text-xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {santralSettings.current}h
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                sanRem <= 0 ? 'bg-red-500' : sanRem <= 10 ? 'bg-amber-500' : 'bg-blue-600 dark:bg-blue-500'
              }`}
              style={{ width: `${sanPct}%` }}
            />
          </div>

          {isAdmin ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Mevcut Saat</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="1 saat azalt"
                      onClick={() => updateSantralSettings({ current: santralSettings.current - 1 })}
                      className="w-10 h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      step="0.1"
                      value={santralSettings.current}
                      onChange={(e) =>
                        updateSantralSettings({ current: parseFloat(e.target.value) || 0 })
                      }
                      className={`${inputClass} text-center px-1.5`}
                    />
                    <button
                      type="button"
                      aria-label="1 saat artır"
                      onClick={() => updateSantralSettings({ current: santralSettings.current + 1 })}
                      className="w-10 h-[42px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Son Bakım (h)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={santralSettings.last}
                    onChange={(e) =>
                      updateSantralSettings({ last: parseFloat(e.target.value) || 0 })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Aralık (saat)</label>
                  <input
                    type="number"
                    value={santralSettings.interval}
                    onChange={(e) =>
                      updateSantralSettings({ interval: parseFloat(e.target.value) || 200 })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCompleteMaint('santral')}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  confirmMaint === 'santral'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {confirmMaint === 'santral'
                    ? `${santralSettings.current}h olarak onaylamak için tekrar tıklayın`
                    : 'Santral Bakımı Yapıldı (Sıfırla)'}
                </span>
              </button>
            </div>
          ) : (
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              Son Bakım: {santralSettings.last}h · Bakım Aralığı: {santralSettings.interval}h
            </p>
          )}

          {sanHist.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Son Bakım Geçmişi
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs font-mono tabular-nums">
                {sanHist.map((h) => (
                  <div key={h.id} className="py-2 flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">{fmtDate(h.date)}</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {h.hour} h
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Seal Replacements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderSealSection(
          'piston',
          'Piston Keçe Değişimi',
          pistonDate,
          setPistonDate,
          pistonKece,
          setPistonKece
        )}
        {renderSealSection('mil', 'Mil Keçe Değişimi', milDate, setMilDate, milKece, setMilKece)}
      </div>

      {/* Backup & Restore Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Veri Yedekleme ve Eski Verileri Yükleme
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Mevcut tüm projeleri, günlük kayıtları, bakım geçmişini ve fotoğrafları JSON olarak yedekleyin veya önceki yedeğinizi geri yükleyin.
            </p>
          </div>

          {isAdmin ? (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={store.exportBackup}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Yedek İndir (.json)</span>
              </button>
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap">
                <Upload className="w-4 h-4" />
                <span>Eski Yedeği Yükle</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) store.importBackup(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          ) : (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              Yedekleme ve yükleme için yönetici girişi yapın.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
