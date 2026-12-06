import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Fingerprint,
  Lock,
  Minus,
  Plus,
  Unlock,
  X,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { DailyRecord } from '../types/dsm';
import {
  buildWhatsAppReportText,
  fmtDate,
  getCompletedWells,
  getLocalTodayStr,
  getMinutesPerWell,
  round1,
} from '../utils/dsmMath';

const inputClass =
  'w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/40';
const labelClass = 'block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5';

/* ─── QUICK ENTRY MODAL ──────────────────────────────────────────── */
interface QuickEntryModalProps {
  open: boolean;
  store: DsmStore;
  onClose: () => void;
}

export const QuickEntryModal: React.FC<QuickEntryModalProps> = ({ open, store, onClose }) => {
  const { projects, dailyRecords, activeProject, maintSettings, addDailyRecord, notify } = store;

  const [pid, setPid] = useState<string>('');
  const [wells, setWells] = useState<string>('');
  const [date, setDate] = useState<string>(getLocalTodayStr());
  const [dupIdx, setDupIdx] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setPid(activeProject ? String(activeProject.id) : projects.length ? String(projects[projects.length - 1].id) : '');
      setWells('');
      setDate(getLocalTodayStr());
      setDupIdx(null);
    }
  }, [open, activeProject, projects]);

  if (!open) return null;

  const proj = projects.find((p) => p.id === Number(pid));
  const comp = proj ? getCompletedWells(proj.id, dailyRecords) : 0;
  const rem = proj ? Math.max(0, proj.wellCount - comp) : 0;
  const pct = proj && proj.wellCount > 0 ? Math.min(100, Math.round((comp / proj.wellCount) * 100)) : 0;

  const handleSave = (overwriteIndex?: number) => {
    const pidNum = Number(pid);
    const wNum = parseInt(wells, 10) || 0;
    if (!pidNum) {
      notify('Proje seçin');
      return;
    }
    if (!wNum) {
      notify('Kuyu sayısı girin');
      return;
    }
    if (!date) {
      notify('Tarih seçin');
      return;
    }
    const res = addDailyRecord({
      projectId: pidNum,
      wells: wNum,
      wellsDate: date,
      siloCement: 0,
      siloDate: null,
      overwriteIndex,
    });
    if ('duplicateIndex' in res) {
      setDupIdx(res.duplicateIndex);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">Hızlı Kuyu Girişi</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {proj && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
            <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {proj.company}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-1">
              <span>Tamamlanan: {comp}</span>
              <span>·</span>
              <span>Kalan: {rem}</span>
              <span>·</span>
              <span>
                %{pct} · ~{round1(getMinutesPerWell(proj.id, projects, maintSettings))} dk/kuyu
              </span>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="quick-proj" className={labelClass}>
            Proje
          </label>
          <select
            id="quick-proj"
            value={pid}
            onChange={(e) => {
              setPid(e.target.value);
              setDupIdx(null);
            }}
            className={inputClass}
          >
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="quick-wells" className={labelClass}>
              Kuyu Sayısı
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Azalt"
                onClick={() => setWells(String(Math.max(0, (parseInt(wells, 10) || 0) - 1)))}
                className="w-11 h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                id="quick-wells"
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={wells}
                onChange={(e) => {
                  setWells(e.target.value);
                  setDupIdx(null);
                }}
                className={`${inputClass} text-center font-mono tabular-nums`}
              />
              <button
                type="button"
                aria-label="Artır"
                onClick={() => setWells(String((parseInt(wells, 10) || 0) + 1))}
                className="w-11 h-[44px] rounded-xl bg-blue-600 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="quick-date" className={labelClass}>
              Tarih
            </label>
            <input
              id="quick-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setDupIdx(null);
              }}
              className={inputClass}
            />
          </div>
        </div>

        {dupIdx !== null && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>Bu tarihte bu proje için zaten bir kuyu kaydı var. Üzerine yazılsın mı?</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSave(dupIdx)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white cursor-pointer"
              >
                Üzerine Yaz
              </button>
              <button
                type="button"
                onClick={() => setDupIdx(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                Vazgeç
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleSave()}
          className="w-full py-3 min-h-[46px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
        >
          Kaydet
        </button>
      </div>
    </div>
  );
};

/* ─── EDIT RECORD MODAL ──────────────────────────────────────────── */
interface EditRecordModalProps {
  record: DailyRecord | null;
  store: DsmStore;
  onClose: () => void;
}

export const EditRecordModal: React.FC<EditRecordModalProps> = ({ record, store, onClose }) => {
  const [pid, setPid] = useState('');
  const [wells, setWells] = useState('');
  const [wellsDate, setWellsDate] = useState('');
  const [silo, setSilo] = useState('');
  const [siloDate, setSiloDate] = useState('');

  useEffect(() => {
    if (record) {
      setPid(String(record.projectId));
      setWells(record.wells ? String(record.wells) : '');
      setWellsDate(record.wellsDate || '');
      setSilo(record.siloCement ? String(record.siloCement) : '');
      setSiloDate(record.siloDate || '');
    }
  }, [record]);

  if (!record) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const pidNum = Number(pid);
    const wNum = parseFloat(wells) || 0;
    const sNum = parseFloat(silo) || 0;
    if (!pidNum) {
      store.notify('Proje seçin');
      return;
    }
    if (!wNum && !sNum) {
      store.notify('Kuyu veya çimento girin');
      return;
    }
    if (wNum && !wellsDate) {
      store.notify('Kuyu tarihi girin');
      return;
    }
    if (sNum && !siloDate) {
      store.notify('Çimento tarihi girin');
      return;
    }
    store.updateDailyRecord(record.id, {
      projectId: pidNum,
      wells: wNum,
      wellsDate: wNum ? wellsDate : null,
      siloCement: sNum,
      siloDate: sNum ? siloDate : null,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">Kaydı Düzenle</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className={labelClass}>Proje</label>
          <select value={pid} onChange={(e) => setPid(e.target.value)} className={inputClass}>
            {store.projects
              .slice()
              .reverse()
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.company} ({fmtDate(p.date)})
                </option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Kuyu Sayısı</label>
            <input
              type="number"
              inputMode="numeric"
              value={wells}
              onChange={(e) => setWells(e.target.value)}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Kuyu Tarihi</label>
            <input
              type="date"
              value={wellsDate}
              onChange={(e) => setWellsDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Çimento (kg)</label>
            <input
              type="number"
              inputMode="numeric"
              value={silo}
              onChange={(e) => setSilo(e.target.value)}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Çimento Tarihi</label>
            <input
              type="date"
              value={siloDate}
              onChange={(e) => setSiloDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 min-h-[46px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
        >
          Güncelle
        </button>
      </form>
    </div>
  );
};

/* ─── AUTH MODAL ─────────────────────────────────────────────────── */
interface AuthModalProps {
  open: boolean;
  store: DsmStore;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, store, onClose }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (store.isAdmin) {
      store.logoutAdmin();
      onClose();
      return;
    }
    if (store.loginWithPin(pin)) {
      onClose();
    } else {
      setError('Hatalı şifre, tekrar deneyin.');
      setPin('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center">
          <div
            className={`w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center ${
              store.isAdmin
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
            }`}
          >
            {store.isAdmin ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
            {store.isAdmin ? 'Yönetici Oturumu Açık' : 'Yönetici Girişi'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {store.isAdmin
              ? 'Düzenleme yetkisini kapatmak için onaylayın'
              : 'Veri düzenlemek için yönetici PIN kodunu girin'}
          </p>
        </div>

        {!store.isAdmin && (
          <div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              placeholder="••••"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError('');
              }}
              className={`${inputClass} text-center font-mono text-lg tracking-[0.4em]`}
            />
            {error && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400 text-center mt-2">
                {error}
              </p>
            )}
          </div>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            className={`w-full py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer ${
              store.isAdmin ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {store.isAdmin ? 'Çıkış Yap' : 'Giriş Yap'}
          </button>

          {!store.isAdmin && store.hasFaceIdCred && (
            <button
              type="button"
              onClick={async () => {
                const ok = await store.loginWithFaceId();
                if (ok) onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Fingerprint className="w-4 h-4" />
              <span>Face ID / Touch ID</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 min-h-[40px] rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            İptal
          </button>
        </div>
      </form>
    </div>
  );
};

/* ─── WHATSAPP / TEXT REPORT MODAL ───────────────────────────────── */
interface ReportModalProps {
  open: boolean;
  projectId?: number;
  store: DsmStore;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ open, projectId, store, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const text = buildWhatsAppReportText({
    specificPid: projectId,
    projects: store.projects,
    records: store.dailyRecords,
    activeProject: store.activeProject,
    maint: store.maintSettings,
    santral: store.santralSettings,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      store.notify('Rapor panoya kopyalandı');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      store.notify('Kopyalama başarısız');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
            Rapor Önizleme
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <pre className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
          {text}
        </pre>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Kopyalandı' : 'Metni Kopyala'}</span>
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
          >
            <span>WhatsApp Aç</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
};
