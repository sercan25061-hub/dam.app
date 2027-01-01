import React, { useRef, useState } from 'react';
import { Download, RefreshCw, Upload } from 'lucide-react';
import type { DsmStoreData } from '../types';
import { Modal } from '../components/ui/Modal';
import { exportBackupJson, normalizeBackupJson } from '../services/storage';

interface Props {
  data: DsmStoreData;
  sourceLabel: string;
  onImport: (d: DsmStoreData, label: string) => void;
  onRefreshFirebase: () => Promise<void>;
  onClose: () => void;
}

export const BackupModal: React.FC<Props> = ({
  data,
  sourceLabel,
  onImport,
  onRefreshFirebase,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = normalizeBackupJson(JSON.parse(txt));
      onImport(parsed, `Yedek: ${file.name}`);
      setStatus(`Yüklendi: ${parsed.projects.length} proje, ${parsed.dailyRecords.length} kayıt.`);
    } catch {
      setStatus('JSON dosyası okunamadı.');
    }
  };

  const handleSync = async () => {
    setLoading(true);
    setStatus('Firebase salt-okunur senkronizasyon yapılıyor...');
    await onRefreshFirebase();
    setLoading(false);
    setStatus('Firebase verisi yenilendi.');
  };

  return (
    <Modal title="Yedek & Veri Kaynağı" subtitle={`Aktif kaynak: ${sourceLabel}`} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2.5 text-center text-xs tabnum">
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-xl font-black">{data.projects.length}</div>
          <div className="text-[var(--dsm-muted)]">Proje</div>
        </div>
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-xl font-black text-[var(--dsm-emerald)]">{data.dailyRecords.length}</div>
          <div className="text-[var(--dsm-muted)]">Günlük Kayıt</div>
        </div>
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-xl font-black text-[var(--dsm-sky)]">{data.degisimRecords.length}</div>
          <div className="text-[var(--dsm-muted)]">Keçe Kaydı</div>
        </div>
      </div>

      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleFile} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="dsm-btn-primary py-3 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-4 h-4" /> Yedek Yükle
        </button>
        <button
          type="button"
          onClick={() => exportBackupJson(data)}
          className="dsm-btn-outline py-3 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-4 h-4" /> Yedek İndir
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={handleSync}
          className="dsm-btn-outline py-3 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Firebase Yenile
        </button>
      </div>

      {status && (
        <div className="rounded-2xl bg-[#1BF294]/12 border border-[#1BF294]/35 px-3.5 py-2.5 text-xs font-bold text-[#1BF294]">
          {status}
        </div>
      )}

      <p className="text-xs text-[var(--dsm-muted)] leading-relaxed">
        Bu yeni <strong>v2</strong> geliştirme dalında Firebase bağlantısı <strong>salt okunurdur</strong>; canlı
        uygulamanızdaki (<code>v20</code>) gerçek verilere hiçbir şey yazılmaz.
      </p>
    </Modal>
  );
};
