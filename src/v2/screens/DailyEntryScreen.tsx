import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { DailyRecord, DowntimeLog, Project } from '../types';
import { todayIso } from '../utils/dsmCalc';

interface Props {
  projects: Project[];
  activeProjectId: number | null;
  operators: string[];
  onAddRecord: (rec: DailyRecord, dt?: DowntimeLog) => void;
}

const REASONS = [
  { k: 'none', lbl: 'Yok' },
  { k: 'cement', lbl: 'Çimento Bekleme' },
  { k: 'machine', lbl: 'Makine Arıza' },
  { k: 'pump', lbl: 'Pompa Arızası' },
  { k: 'welding', lbl: 'Matkap Kaynak' },
  { k: 'weather', lbl: 'Hava / Yağmur' },
  { k: 'maint', lbl: 'Bakım' },
];

export const DailyEntryScreen: React.FC<Props> = ({
  projects,
  activeProjectId,
  operators,
  onAddRecord,
}) => {
  const [projId, setProjId] = useState<number>(activeProjectId || projects[projects.length - 1]?.id || 0);
  const [date, setDate] = useState(todayIso());
  const [wells, setWells] = useState('');
  const [silo, setSilo] = useState('');
  const [op, setOp] = useState(operators[0] || 'Serdar Acar');
  const [reason, setReason] = useState('none');
  const [lossHrs, setLossHrs] = useState('');
  const [note, setNote] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(wells) || 0;
    const s = Number(silo) || 0;
    if (!projId || (w <= 0 && s <= 0 && reason === 'none')) {
      setSavedMsg('Lütfen kuyu sayısı, silobas miktarı veya duruş seçin.');
      return;
    }
    const nowId = Date.now();
    const rec: DailyRecord = {
      id: nowId,
      projectId: projId,
      wells: w > 0 ? w : 0,
      wellsDate: w > 0 ? date : '',
      siloCement: s > 0 ? s : 0,
      siloDate: s > 0 ? date : '',
      operator: w > 0 ? op : '',
      date: new Date().toISOString(),
      note: note.trim() || undefined,
    };
    const dt =
      reason !== 'none'
        ? {
            id: nowId + 1,
            date,
            reason,
            hours: Number(lossHrs) || undefined,
            note: note.trim() || undefined,
            projectId: projId,
          }
        : undefined;
    onAddRecord(rec, dt);
    setWells('');
    setSilo('');
    setLossHrs('');
    setNote('');
    setReason('none');
    setSavedMsg('Kayıt eklendi. Yönetici girişiyle Firebase bulutuna otomatik eşitlenir.');
    setTimeout(() => setSavedMsg(''), 3500);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 dsm-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">Veri Girişi</h1>
        <p className="text-xs text-[var(--dsm-muted)] mt-0.5">
          Günlük kuyu, silobas çimento ve duruş kaydı — yönetici modunda buluta otomatik kaydedilir.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="dsm-glass-card p-5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--dsm-text-soft)]">Proje Seç</label>
          <select
            value={projId}
            onChange={(e) => setProjId(Number(e.target.value))}
            className="dsm-input cursor-pointer"
          >
            {projects
              .slice()
              .reverse()
              .map((p) => (
                <option key={p.id} value={p.id} className="bg-[#131522]">
                  {p.company} {p.ada ? `— ${p.ada}/${p.parsel}` : ''}
                </option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dsm-text-soft)]">Tarih</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="dsm-input" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dsm-text-soft)]">Operatör</label>
            <select value={op} onChange={(e) => setOp(e.target.value)} className="dsm-input cursor-pointer">
              {(operators.length ? operators : ['Serdar Acar']).map((name) => (
                <option key={name} value={name} className="bg-[#131522]">
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dsm-emerald)]">Yapılan Kuyu</label>
            <input
              type="number"
              min="0"
              placeholder="Örn: 15"
              value={wells}
              onChange={(e) => setWells(e.target.value)}
              className="dsm-input text-lg font-black tabnum"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dsm-sky)]">Silobas Miktarı (kg)</label>
            <input
              type="number"
              min="0"
              step="100"
              placeholder="Örn: 26600"
              value={silo}
              onChange={(e) => setSilo(e.target.value)}
              className="dsm-input text-lg font-black tabnum"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-white/[0.08] space-y-2">
          <div className="text-xs font-bold text-[var(--dsm-text-soft)]">Duruş / Bekleme (İsteğe bağlı)</div>
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => {
              const on = reason === r.k;
              return (
                <button
                  key={r.k}
                  type="button"
                  onClick={() => setReason(r.k)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${
                    on ? 'dsm-pill-hot' : 'border-white/20 text-[var(--dsm-text-soft)]'
                  }`}
                >
                  {r.lbl}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="Kayıp süre (saat)"
              value={lossHrs}
              onChange={(e) => setLossHrs(e.target.value)}
              className="dsm-input tabnum"
            />
            <input
              type="text"
              placeholder="Not (isteğe bağlı)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="dsm-input sm:col-span-2"
            />
          </div>
        </div>

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold bg-[#1BF294]/15 text-[#1BF294] border border-[#1BF294]/35">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button type="submit" className="dsm-btn-primary py-3.5 text-sm font-extrabold cursor-pointer">
            Kaydı Kaydet
          </button>
          <button
            type="button"
            onClick={() => {
              setWells('');
              setSilo('');
              setLossHrs('');
              setNote('');
              setReason('none');
            }}
            className="dsm-btn-outline py-3.5 text-sm font-extrabold cursor-pointer"
          >
            Temizle
          </button>
        </div>
      </form>
    </div>
  );
};
