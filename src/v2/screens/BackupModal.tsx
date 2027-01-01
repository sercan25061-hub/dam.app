import React, { useRef, useState } from 'react';
import { Download, LogOut, RefreshCw, ShieldCheck, Trash2, Upload, RotateCcw } from 'lucide-react';
import type { DsmStoreData } from '../types';
import { Modal } from '../components/ui/Modal';
import { exportBackupJson, normalizeBackupJson } from '../services/storage';
import {
  getStoredAuth,
  isAdminSession,
  isLiveWriteEnabled,
  setLiveWriteEnabled,
  signInFirebase,
  signOutFirebase,
} from '../services/firebase';

interface TrashEntry {
  id: string;
  kind?: string;
  label?: string;
  summary?: string;
  deletedAt?: number;
  data?: unknown;
}

interface Props {
  data: DsmStoreData;
  sourceLabel: string;
  onImport: (d: DsmStoreData, label: string) => void;
  onRefreshFirebase: () => Promise<void>;
  onRestoreTrash: (entry: TrashEntry) => void;
  onEmptyTrash: () => void;
  onAuthChange: () => void;
  onClose: () => void;
}

export const BackupModal: React.FC<Props> = ({
  data,
  sourceLabel,
  onImport,
  onRefreshFirebase,
  onRestoreTrash,
  onEmptyTrash,
  onAuthChange,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<'backup' | 'auth' | 'trash'>('backup');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const auth = getStoredAuth();
  const isAdmin = isAdminSession(auth);
  const [writeOn, setWriteOn] = useState(isLiveWriteEnabled());

  const trashItems = (data.trash || []) as TrashEntry[];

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
    setStatus('Firebase verisi okunuyor...');
    await onRefreshFirebase();
    setLoading(false);
    setStatus('Firebase verisi yenilendi.');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await signInFirebase(email, password);
    setLoading(false);
    if (!res.ok) {
      setStatus(res.error);
      return;
    }
    setPassword('');
    setStatus(`Giriş yapıldı: ${res.session.email}`);
    onAuthChange();
  };

  return (
    <Modal title="Yedek, Hesap & Çöp Kutusu" subtitle={`Kaynak: ${sourceLabel}`} onClose={onClose}>
      {/* Sekme hapları */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            ['backup', 'Yedek & Veri'],
            ['auth', isAdmin ? '✓ Yönetici' : 'Giriş'],
            ['trash', `Çöp (${trashItems.length})`],
          ] as const
        ).map(([k, lbl]) => {
          const on = section === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setSection(k)}
              className="px-4 py-1.5 rounded-full text-xs font-extrabold border shrink-0 cursor-pointer"
              style={{
                background: on ? '#FFFFFF' : 'transparent',
                color: on ? '#05060C' : '#CBD2E6',
                borderColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.25)',
              }}
            >
              {lbl}
            </button>
          );
        })}
      </div>

      {section === 'backup' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5 text-center text-xs tabnum">
            <div className="rounded-2xl bg-white/[0.05] p-3">
              <div className="text-xl font-black">{data.projects.length}</div>
              <div className="text-[var(--dsm-muted)]">Proje</div>
            </div>
            <div className="rounded-2xl bg-white/[0.05] p-3">
              <div className="text-xl font-black text-[var(--dsm-emerald)]">{data.dailyRecords.length}</div>
              <div className="text-[var(--dsm-muted)]">Kayıt</div>
            </div>
            <div className="rounded-2xl bg-white/[0.05] p-3">
              <div className="text-xl font-black text-[var(--dsm-sky)]">{data.degisimRecords.length}</div>
              <div className="text-[var(--dsm-muted)]">Keçe</div>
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
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Yenile
            </button>
          </div>
        </div>
      )}

      {section === 'auth' && (
        <div className="space-y-4 text-xs">
          {auth ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#1BF294]/12 border border-[#1BF294]/35 p-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-5 h-5 text-[#1BF294] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#1BF294]">
                      {isAdmin ? 'Yönetici Girişi Aktif' : 'Operatör Girişi'}
                    </div>
                    <div className="text-[var(--dsm-text-soft)] truncate">{auth.email}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    signOutFirebase();
                    setWriteOn(false);
                    setStatus('Çıkış yapıldı.');
                    onAuthChange();
                  }}
                  className="px-3 py-1.5 rounded-full border border-white/25 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Çıkış
                </button>
              </div>

              {isAdmin && (
                <label className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="font-extrabold">Canlı Firebase Yazma</div>
                    <div className="text-[var(--dsm-muted)] mt-0.5">
                      Kapalıyken yaptığınız test değişiklikleri canlı veriyi etkilemez.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={writeOn}
                    onChange={(e) => {
                      setWriteOn(e.target.checked);
                      setLiveWriteEnabled(e.target.checked);
                      setStatus(e.target.checked ? 'Canlı yazma AÇILDI.' : 'Canlı yazma KAPATILDI (güvenli mod).');
                      onAuthChange();
                    }}
                    className="w-5 h-5 accent-[#2563EB]"
                  />
                </label>
              )}
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-3">
              <label className="block space-y-1">
                <span className="font-bold text-[var(--dsm-text-soft)]">E-posta</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@mail.com"
                  className="dsm-input"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[var(--dsm-text-soft)]">Şifre</span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="dsm-input"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="dsm-btn-primary w-full py-3 font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Giriş yapılıyor...' : 'Yönetici Girişi Yap'}
              </button>
            </form>
          )}
        </div>
      )}

      {section === 'trash' && (
        <div className="space-y-3 text-xs">
          <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
            {trashItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-extrabold truncate">{item.label || item.kind || 'Kayıt'}</div>
                  <div className="text-[var(--dsm-muted)] truncate">{item.summary || '—'}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreTrash(item)}
                  className="px-3 py-1.5 rounded-full bg-[#1BF294]/16 text-[#1BF294] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Geri Al
                </button>
              </div>
            ))}
            {!trashItems.length && (
              <div className="py-6 text-center text-[var(--dsm-muted)]">Çöp kutusu boş.</div>
            )}
          </div>
          {trashItems.length > 0 && (
            <button
              type="button"
              onClick={onEmptyTrash}
              className="w-full py-2.5 rounded-full border border-[#FF3366]/50 text-[#FF3366] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Çöp Kutusunu Boşalt
            </button>
          )}
        </div>
      )}

      {status && (
        <div className="rounded-2xl bg-[#1BF294]/12 border border-[#1BF294]/35 px-3.5 py-2.5 text-xs font-bold text-[#1BF294]">
          {status}
        </div>
      )}
    </Modal>
  );
};
