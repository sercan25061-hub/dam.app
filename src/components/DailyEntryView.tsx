import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, CircleDot, FolderPlus, Lock, Truck } from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import { Project } from '../types/dsm';
import {
  calcElapsedDays,
  getKgPerMin,
  getLocalTodayStr,
  round1,
  wellsToHours,
} from '../utils/dsmMath';

interface DailyEntryViewProps {
  store: DsmStore;
  editingProject: Project | null;
  onClearEditingProject: () => void;
  onOpenAuth: () => void;
}

export const DailyEntryView: React.FC<DailyEntryViewProps> = ({
  store,
  editingProject,
  onClearEditingProject,
  onOpenAuth,
}) => {
  const { projects, maintSettings, isAdmin, addDailyRecord, addOrUpdateProject, notify } = store;

  // Daily entry form state
  const [selectedPid, setSelectedPid] = useState<string>(() =>
    projects.length ? String(projects[projects.length - 1].id) : ''
  );
  const [wells, setWells] = useState('');
  const [wellsDate, setWellsDate] = useState(getLocalTodayStr);
  const [siloKg, setSiloKg] = useState('');
  const [siloDate, setSiloDate] = useState(getLocalTodayStr);
  const [duplicateConfirmIdx, setDuplicateConfirmIdx] = useState<number | null>(null);

  // Project form state
  const [company, setCompany] = useState('');
  const [projDate, setProjDate] = useState(getLocalTodayStr);
  const [cpw, setCpw] = useState('');
  const [wc, setWc] = useState('');
  const [scRatio, setScRatio] = useState('1/1');
  const [diameter, setDiameter] = useState('60');
  const [depth, setDepth] = useState('8');

  // Keep selected project synced if projects arrive from Firebase
  useEffect(() => {
    if (!selectedPid && projects.length) {
      setSelectedPid(String(projects[projects.length - 1].id));
    }
  }, [projects, selectedPid]);

  // Populate project form when editing
  useEffect(() => {
    if (editingProject) {
      setCompany(editingProject.company);
      setProjDate(editingProject.date);
      setCpw(String(editingProject.cementPerWell));
      setWc(String(editingProject.wellCount));
      setScRatio(editingProject.scRatio || '');
      setDiameter(editingProject.diameter || '');
      setDepth(editingProject.depth || '');
    }
  }, [editingProject]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center max-w-lg mx-auto mt-8">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
          Yönetici Yetkisi Gerekli
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
          Günlük kuyu/silobas girişi yapmak veya yeni proje oluşturmak için yönetici şifresiyle oturum açın.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
        >
          Yönetici Girişi Yap
        </button>
      </div>
    );
  }

  const clearDaily = () => {
    setWells('');
    setSiloKg('');
    const today = getLocalTodayStr();
    setWellsDate(today);
    setSiloDate(today);
    setDuplicateConfirmIdx(null);
  };

  const handleSaveDaily = (overwriteIndex?: number) => {
    const pid = parseInt(selectedPid, 10);
    const wVal = parseInt(wells, 10) || 0;
    const sVal = parseFloat(siloKg) || 0;

    if (!pid) {
      notify('Lütfen proje seçin');
      return;
    }
    if (!wVal && !sVal) {
      notify('Kuyu sayısı veya çimento miktarı girin');
      return;
    }
    if (wVal > 0 && !wellsDate) {
      notify('Kuyu için tarih seçin');
      return;
    }
    if (sVal > 0 && !siloDate) {
      notify('Çimento için tarih seçin');
      return;
    }

    const res = addDailyRecord({
      projectId: pid,
      wells: wVal,
      wellsDate: wVal > 0 ? wellsDate : null,
      siloCement: sVal,
      siloDate: sVal > 0 ? siloDate : null,
      overwriteIndex,
    });

    if ('duplicateIndex' in res) {
      setDuplicateConfirmIdx(res.duplicateIndex);
      return;
    }
    clearDaily();
  };

  const clearProject = () => {
    setCompany('');
    setProjDate(getLocalTodayStr());
    setCpw('');
    setWc('');
    setScRatio('1/1');
    setDiameter('60');
    setDepth('8');
    onClearEditingProject();
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    const cpwNum = parseFloat(cpw);
    const wcNum = parseFloat(wc);
    if (!company.trim() || !projDate || !cpwNum || !wcNum) {
      notify('Tüm zorunlu proje alanlarını doldurun');
      return;
    }
    addOrUpdateProject(
      {
        company: company.trim(),
        date: projDate,
        cementPerWell: cpwNum,
        wellCount: wcNum,
        scRatio: scRatio.trim(),
        diameter: diameter.trim(),
        depth: depth.trim(),
      },
      editingProject ? editingProject.id : null
    );
    clearProject();
  };

  const previewHours =
    selectedPid && Number(wells) > 0
      ? round1(wellsToHours(Number(wells), Number(selectedPid), projects, maintSettings))
      : 0;
  const totalCementPreview = (parseFloat(cpw) || 0) * (parseFloat(wc) || 0);
  const wellDurPreview = parseFloat(cpw) > 0 ? round1(parseFloat(cpw) / getKgPerMin(maintSettings)) : 0;
  const elapsedPreview = projDate ? calcElapsedDays(projDate) : 0;

  const inputClass =
    'w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/40 transition-colors';
  const labelClass = 'block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Veri Girişi & Proje Tanımı
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Günlük kuyu / silobas verilerini kaydedin veya yeni saha projesi ekleyin
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left: Daily Well & Silobas Entry */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Günlük Saha Kaydı
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Girilen kuyular jeneratör ve santral saatine otomatik eklenir
            </p>
          </div>

          <div>
            <label htmlFor="daily-project" className={labelClass}>
              Proje Seç
            </label>
            <select
              id="daily-project"
              value={selectedPid}
              onChange={(e) => {
                setSelectedPid(e.target.value);
                setDuplicateConfirmIdx(null);
              }}
              className={inputClass}
            >
              <option value="">— Proje seçin —</option>
              {projects
                .slice()
                .reverse()
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.company} ({p.date})
                  </option>
                ))}
            </select>
          </div>

          {/* Wells section */}
          <div className="pt-2 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-400">
                <CircleDot className="w-4 h-4" />
                <span>Yapılan Kuyu</span>
              </div>
              {previewHours > 0 && (
                <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  +{previewHours} saat çalışma
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="daily-wells" className={labelClass}>
                  Kuyu Sayısı (Adet)
                </label>
                <input
                  id="daily-wells"
                  type="number"
                  inputMode="numeric"
                  placeholder="örn: 18"
                  value={wells}
                  onChange={(e) => {
                    setWells(e.target.value);
                    setDuplicateConfirmIdx(null);
                  }}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="daily-wells-date" className={labelClass}>
                  Tarih
                </label>
                <input
                  id="daily-wells-date"
                  type="date"
                  value={wellsDate}
                  onChange={(e) => {
                    setWellsDate(e.target.value);
                    setDuplicateConfirmIdx(null);
                  }}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Silobas section */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-400">
              <Truck className="w-4 h-4" />
              <span>Silobas / Çimento Girişi</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="daily-silo" className={labelClass}>
                  Miktar (kg)
                </label>
                <input
                  id="daily-silo"
                  type="number"
                  inputMode="numeric"
                  placeholder="örn: 27000"
                  value={siloKg}
                  onChange={(e) => {
                    setSiloKg(e.target.value);
                    setDuplicateConfirmIdx(null);
                  }}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="daily-silo-date" className={labelClass}>
                  Tarih
                </label>
                <input
                  id="daily-silo-date"
                  type="date"
                  value={siloDate}
                  onChange={(e) => {
                    setSiloDate(e.target.value);
                    setDuplicateConfirmIdx(null);
                  }}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Inline Duplicate Warning */}
          {duplicateConfirmIdx !== null && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 space-y-3">
              <div className="flex items-start gap-2.5 text-xs font-medium text-amber-900 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>
                  Seçilen tarihte bu proje için zaten bir kayıt bulunuyor. Mevcut kaydın üzerine yazmak istiyor musunuz?
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveDaily(duplicateConfirmIdx)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                >
                  Üzerine Yaz
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateConfirmIdx(null)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  Vazgeç
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => handleSaveDaily()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Kaydet</span>
            </button>
            <button
              type="button"
              onClick={clearDaily}
              className="px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Temizle
            </button>
          </div>
        </div>

        {/* Right: New / Edit Project Form */}
        <form
          onSubmit={handleSaveProject}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4"
        >
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{editingProject ? 'Projeyi Düzenle' : 'Yeni Proje Oluştur'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Toplam çimento ve kuyu süresi otomatik hesaplanır
              </p>
            </div>
            {editingProject && (
              <button
                type="button"
                onClick={clearProject}
                className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                Düzenlemeyi İptal Et
              </button>
            )}
          </div>

          <div>
            <label htmlFor="proj-company" className={labelClass}>
              Firma Adı
            </label>
            <input
              id="proj-company"
              type="text"
              placeholder="Firma adını girin"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proj-date" className={labelClass}>
                Başlangıç Tarihi
              </label>
              <input
                id="proj-date"
                type="date"
                value={projDate}
                onChange={(e) => setProjDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Geçen Süre (Otomatik)</label>
              <div className="px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 text-sm font-mono font-semibold text-slate-600 dark:text-slate-400 flex items-center tabular-nums">
                {elapsedPreview} gün
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proj-cpw" className={labelClass}>
                Kuyu Başı Çimento (kg)
              </label>
              <input
                id="proj-cpw"
                type="number"
                inputMode="numeric"
                placeholder="örn: 1020"
                value={cpw}
                onChange={(e) => setCpw(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="proj-wc" className={labelClass}>
                Toplam Kuyu Sayısı
              </label>
              <input
                id="proj-wc"
                type="number"
                inputMode="numeric"
                placeholder="örn: 250"
                value={wc}
                onChange={(e) => setWc(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Toplam Proje Çimentosu</label>
              <div className="px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 text-sm font-mono font-semibold text-slate-700 dark:text-slate-300 flex items-center tabular-nums">
                {totalCementPreview > 0 ? `${totalCementPreview.toLocaleString('tr-TR')} kg` : '—'}
              </div>
            </div>
            <div>
              <label className={labelClass}>
                Tahmini Kuyu Süresi ({getKgPerMin(maintSettings)} kg/dk)
              </label>
              <div className="px-3.5 py-2.5 min-h-[44px] rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/25 text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center tabular-nums">
                {wellDurPreview > 0 ? `${wellDurPreview} dk / kuyu` : '—'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="proj-sc" className={labelClass}>
                Su / Çimento
              </label>
              <input
                id="proj-sc"
                type="text"
                value={scRatio}
                onChange={(e) => setScRatio(e.target.value)}
                placeholder="1/1"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="proj-dia" className={labelClass}>
                Çap (cm)
              </label>
              <input
                id="proj-dia"
                type="number"
                inputMode="numeric"
                value={diameter}
                onChange={(e) => setDiameter(e.target.value)}
                placeholder="60"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="proj-depth" className={labelClass}>
                Derinlik (m)
              </label>
              <input
                id="proj-depth"
                type="number"
                inputMode="decimal"
                step="0.1"
                value={depth}
                onChange={(e) => setDepth(e.target.value)}
                placeholder="8"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="submit"
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer ${
                editingProject
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              <span>{editingProject ? 'Projeyi Güncelle' : 'Proje Ekle'}</span>
            </button>
            <button
              type="button"
              onClick={clearProject}
              className="px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Temizle
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
