import React, { useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import type { DegisimRecord, DsmStoreData, FuelPrice } from '../types';
import { FALLBACK_FUEL, fetchFuelPrice } from '../services/external';
import { fmtDateTr, todayIso } from '../utils/dsmCalc';

interface Props {
  data: DsmStoreData;
  onUpdateHours: (kind: 'generator' | 'santral', current: number, markDone: boolean) => void;
  onAddSeal: (rec: DegisimRecord) => void;
}

export const MaintenanceScreen: React.FC<Props> = ({ data, onUpdateHours, onAddSeal }) => {
  const [fuel, setFuel] = useState<FuelPrice>(FALLBACK_FUEL);
  const [rateMode, setRateMode] = useState<'kg' | 'liter'>(data.maintSettings.pumpRateMode || 'kg');
  const [genInput, setGenInput] = useState(String(data.maintSettings.current || 0));
  const [sanInput, setSanInput] = useState(String(data.santralSettings.current || 0));
  const [sealType, setSealType] = useState<'piston' | 'mil'>('piston');
  const [sealName, setSealName] = useState('');
  const [sealDate, setSealDate] = useState(todayIso());
  const [sealWells, setSealWells] = useState('');
  const [sealDays, setSealDays] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchFuelPrice().then(setFuel);
  }, []);

  useEffect(() => {
    setGenInput(String(data.maintSettings.current || 0));
  }, [data.maintSettings.current]);

  useEffect(() => {
    setSanInput(String(data.santralSettings.current || 0));
  }, [data.santralSettings.current]);

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 2600);
  };

  const genNext = (data.maintSettings.last || 0) + (data.maintSettings.interval || 200);
  const genRem = Math.round((genNext - (data.maintSettings.current || 0)) * 10) / 10;
  const genPct = Math.max(0, Math.min(100, Math.round((((data.maintSettings.current || 0) - (data.maintSettings.last || 0)) / (data.maintSettings.interval || 200)) * 100)));

  const sanNext = (data.santralSettings.last || 0) + (data.santralSettings.interval || 20);
  const sanRem = Math.round((sanNext - (data.santralSettings.current || 0)) * 10) / 10;
  const sanPct = Math.max(0, Math.min(100, Math.round((((data.santralSettings.current || 0) - (data.santralSettings.last || 0)) / (data.santralSettings.interval || 20)) * 100)));

  const pistonSeals = data.degisimRecords.filter((x) => x.type === 'piston');
  const milSeals = data.degisimRecords.filter((x) => x.type !== 'piston');

  const submitSeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sealName.trim()) return;
    onAddSeal({
      id: Date.now(),
      date: sealDate,
      type: sealType,
      kece: sealName.trim(),
      kullanimKuyu: Number(sealWells) || 0,
      gunSure: Number(sealDays) || 0,
    });
    setSealName('');
    setSealWells('');
    setSealDays('');
    flash('Keçe değişim kaydı eklendi.');
  };

  return (
    <div className="space-y-4 dsm-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">Değişim &amp; Bakım</h1>
        <p className="text-xs text-[var(--dsm-muted)] mt-0.5">
          Jeneratör, santral sayaç güncelleme, güncel motorin fiyatı ve keçe ömür kayıtları
        </p>
      </div>

      {msg && (
        <div className="rounded-2xl bg-[#1BF294]/14 border border-[#1BF294]/35 px-4 py-2.5 text-xs font-bold text-[#1BF294] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" /> {msg}
        </div>
      )}

      {/* Jeneratör & Santral Kartları */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="dsm-glass-card p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--dsm-muted)]">Jeneratör Bakımı</div>
              <div className="text-3xl font-black tabnum mt-1">{data.maintSettings.current}h</div>
              <div className="text-xs text-[var(--dsm-muted)] tabnum">
                Son: {data.maintSettings.last}h · Hedef: {genNext}h
              </div>
            </div>
            <span
              className="px-3 py-1 rounded-full text-xs font-extrabold tabnum"
              style={{
                background: genRem <= 0 ? 'rgba(255,51,102,0.16)' : 'rgba(27,242,148,0.16)',
                color: genRem <= 0 ? '#FF3366' : '#1BF294',
              }}
            >
              {genRem <= 0 ? `${Math.abs(genRem)}h geçti!` : `${genRem}h kaldı`}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${genPct}%`,
                background: genRem <= 0 ? '#FF3366' : genRem <= 50 ? '#FBBF24' : '#1BF294',
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              value={genInput}
              onChange={(e) => setGenInput(e.target.value)}
              className="dsm-input tabnum"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateHours('generator', Number(genInput) || 0, false);
                flash('Jeneratör saati güncellendi.');
              }}
              className="px-3.5 py-2.5 rounded-full border border-white/25 text-xs font-extrabold shrink-0 cursor-pointer hover:bg-white/10"
            >
              Güncelle
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateHours('generator', Number(genInput) || 0, true);
                flash('Jeneratör bakımı yapıldı olarak işaretlendi.');
              }}
              className="dsm-btn-primary px-3.5 py-2.5 text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Yapıldı
            </button>
          </div>
          <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between text-xs tabnum">
            <span className="text-[var(--dsm-muted)]">
              {fuel.brand} {fuel.city} Motorin
            </span>
            <strong className="text-[var(--dsm-sky)]">{String(fuel.diesel).replace('.', ',')} TL/L</strong>
          </div>
        </section>

        <section className="dsm-glass-card p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--dsm-muted)]">Santral Bakımı</div>
              <div className="text-3xl font-black tabnum mt-1">{data.santralSettings.current}h</div>
              <div className="text-xs text-[var(--dsm-muted)] tabnum">
                Son: {data.santralSettings.last}h · Hedef: {sanNext}h
              </div>
            </div>
            <span
              className="px-3 py-1 rounded-full text-xs font-extrabold tabnum"
              style={{
                background: sanRem <= 0 ? 'rgba(255,51,102,0.16)' : sanRem <= 10 ? 'rgba(251,191,36,0.16)' : 'rgba(27,242,148,0.16)',
                color: sanRem <= 0 ? '#FF3366' : sanRem <= 10 ? '#FBBF24' : '#1BF294',
              }}
            >
              {sanRem <= 0 ? `${Math.abs(sanRem)}h geçti!` : `${sanRem}h kaldı`}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${sanPct}%`,
                background: sanRem <= 0 ? '#FF3366' : sanRem <= 10 ? '#FBBF24' : '#1BF294',
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              value={sanInput}
              onChange={(e) => setSanInput(e.target.value)}
              className="dsm-input tabnum"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateHours('santral', Number(sanInput) || 0, false);
                flash('Santral saati güncellendi.');
              }}
              className="px-3.5 py-2.5 rounded-full border border-white/25 text-xs font-extrabold shrink-0 cursor-pointer hover:bg-white/10"
            >
              Güncelle
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateHours('santral', Number(sanInput) || 0, true);
                flash('Santral bakımı yapıldı olarak işaretlendi.');
              }}
              className="dsm-btn-primary px-3.5 py-2.5 text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Yapıldı
            </button>
          </div>
          <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between text-xs tabnum">
            <span className="text-[var(--dsm-muted)]">Pompa Hızı</span>
            <div className="flex items-center gap-1.5">
              {(['kg', 'liter'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRateMode(m)}
                  className="px-2.5 py-0.5 rounded-full font-extrabold cursor-pointer"
                  style={{
                    background: rateMode === m ? '#FFFFFF' : 'transparent',
                    color: rateMode === m ? '#05060C' : '#CBD2E6',
                  }}
                >
                  {m === 'kg' ? `${data.maintSettings.kgPerMin || 0} kg/dk` : `${data.maintSettings.literPerMin || 0} L/dk`}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Keçe Değişimi Ekle */}
      <form onSubmit={submitSeal} className="dsm-glass-card p-4 sm:p-5 space-y-3 text-xs">
        <div className="font-extrabold text-sm">Yeni Keçe Değişimi Ekle</div>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
          <select
            value={sealType}
            onChange={(e) => setSealType(e.target.value as 'piston' | 'mil')}
            className="dsm-input cursor-pointer"
          >
            <option value="piston" className="bg-[#131522]">Piston</option>
            <option value="mil" className="bg-[#131522]">Mil</option>
          </select>
          <input
            type="date"
            value={sealDate}
            onChange={(e) => setSealDate(e.target.value)}
            className="dsm-input"
          />
          <input
            required
            placeholder="Keçe adı / açıklaması"
            value={sealName}
            onChange={(e) => setSealName(e.target.value)}
            className="dsm-input col-span-2"
          />
          <input
            type="number"
            placeholder="Kuyu ömrü"
            value={sealWells}
            onChange={(e) => setSealWells(e.target.value)}
            className="dsm-input tabnum"
          />
          <input
            type="number"
            placeholder="Gün"
            value={sealDays}
            onChange={(e) => setSealDays(e.target.value)}
            className="dsm-input tabnum"
          />
        </div>
        <button type="submit" className="dsm-btn-primary px-5 py-2.5 font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Keçe Kaydı Ekle
        </button>
      </form>

      {/* Keçe Değişim Tabloları */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { title: 'Piston Keçe Değişimi', list: pistonSeals },
          { title: 'Mil Keçe Değişimi', list: milSeals },
        ].map(({ title, list }) => (
          <section key={title} className="dsm-glass-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">{title}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#2563EB]/20 text-[var(--dsm-sky)] tabnum">
                {list.length} kayıt
              </span>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {list.map((x) => (
                <div key={x.id} className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{x.kece}</div>
                    <div className="text-[var(--dsm-muted)] tabnum mt-0.5">{fmtDateTr(x.date)}</div>
                  </div>
                  <div className="text-right tabnum shrink-0">
                    <div className="font-extrabold text-[var(--dsm-emerald)]">{x.kullanimKuyu || 0} kuyu</div>
                    <div className="text-[var(--dsm-muted)]">{x.gunSure || 0} gün</div>
                  </div>
                </div>
              ))}
              {!list.length && <div className="text-xs text-[var(--dsm-muted)] py-4 text-center">Kayıt yok.</div>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
