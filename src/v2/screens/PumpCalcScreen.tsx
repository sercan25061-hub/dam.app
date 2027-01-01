import React, { useMemo, useState } from 'react';
import { calcPump, DEFAULT_PUMP_PROFILE, fmtIntTr, fmtMinSec, fmtTr } from '../../pumpCalc.js';

export const PumpCalcScreen: React.FC = () => {
  const [reliefBar, setReliefBar] = useState(DEFAULT_PUMP_PROFILE.reliefBar);
  const [hoseLen, setHoseLen] = useState(DEFAULT_PUMP_PROFILE.mainHoseLengthM);
  const [freqHz, setFreqHz] = useState(DEFAULT_PUMP_PROFILE.freqHz);
  const [hoseId, setHoseId] = useState<number>(DEFAULT_PUMP_PROFILE.mainHoseIdMm); // 19 = 3/4", 25.4 = 1"
  const [wcRatio, setWcRatio] = useState<number>(DEFAULT_PUMP_PROFILE.wcRatio);
  const [rate, setRate] = useState<number>(DEFAULT_PUMP_PROFILE.rate);
  const [tijMode, setTijMode] = useState<'off' | 'hose' | 'steel'>(DEFAULT_PUMP_PROFILE.tijMode);

  const res = useMemo(
    () =>
      calcPump({
        ...DEFAULT_PUMP_PROFILE,
        reliefBar,
        mainHoseLengthM: hoseLen,
        freqHz,
        mainHoseIdMm: hoseId,
        wcRatio,
        rate,
        tijMode,
      }),
    [reliefBar, hoseLen, freqHz, hoseId, wcRatio, rate, tijMode]
  );

  const resetAll = () => {
    setReliefBar(DEFAULT_PUMP_PROFILE.reliefBar);
    setHoseLen(DEFAULT_PUMP_PROFILE.mainHoseLengthM);
    setFreqHz(DEFAULT_PUMP_PROFILE.freqHz);
    setHoseId(DEFAULT_PUMP_PROFILE.mainHoseIdMm);
    setWcRatio(DEFAULT_PUMP_PROFILE.wcRatio);
    setRate(DEFAULT_PUMP_PROFILE.rate);
    setTijMode(DEFAULT_PUMP_PROFILE.tijMode);
  };

  return (
    <div className="space-y-4 dsm-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">Debi &amp; Hat Analizi</h1>
        <p className="text-xs text-[var(--dsm-muted)] mt-0.5">
          KM-P 120 · Doğrulanmış <code>src/pumpCalc.js</code> motoru ile canlı hesap
        </p>
      </div>

      {/* Üst Kart (Foto 5 tarzı) */}
      <section
        className="dsm-glass-card p-5 space-y-4"
        style={{
          background: 'radial-gradient(circle at 85% 12%, rgba(37,99,235,0.3), #121423 65%)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-black"
              style={{ background: '#F59E0B', color: '#05060C' }}
            >
              KM
            </span>
            <div>
              <div className="text-sm font-extrabold">KM-P 120</div>
              <div className="text-xs text-[var(--dsm-muted)]">{hoseId >= 25 ? '1"' : '3/4"'} hat · {hoseLen} m</div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#1BF294]/16 text-[#1BF294]">
            Hacimsel %{fmtTr(res.realVolEffPct || 88, 1)}
          </span>
        </div>

        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="text-4xl sm:text-5xl font-black tabnum leading-none">
            {fmtTr(res.Q_net_lpm, 1)}
          </span>
          <span className="text-lg font-bold text-[var(--dsm-muted)]">L/dk</span>
          <span className="text-sm font-bold text-[var(--dsm-sky)] ml-auto tabnum">
            {fmtIntTr(res.cementKgH_net)} kg/saat
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-white/10 text-xs tabnum">
          <div>
            <div className="text-[var(--dsm-muted)]">Teorik Debi</div>
            <div className="font-extrabold text-sm mt-0.5">{fmtTr(res.Q_theo_lpm, 1)} L/dk</div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">475 kg Süre</div>
            <div className="font-extrabold text-sm mt-0.5">{fmtMinSec(res.batchTimeSec_net)}</div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">Hidrolik Tavan</div>
            <div className="font-extrabold text-sm text-[var(--dsm-amber)] mt-0.5">
              {fmtTr(res.maxCpmFromOil, 1)} çev/dk
            </div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">27t Silo Süresi</div>
            <div className="font-extrabold text-sm text-[var(--dsm-emerald)] mt-0.5">
              {fmtTr(res.siloHours_net, 1)} sa
            </div>
          </div>
        </div>
      </section>

      {/* Özel Parlak Sliderlar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 dsm-glass-card p-5 space-y-4 text-xs">
          <div className="space-y-2">
            <div className="flex justify-between font-bold">
              <span>Çalışma Basıncı (Relief)</span>
              <span className="tabnum text-sm text-[var(--dsm-sky)]">{reliefBar} bar</span>
            </div>
            <input
              type="range"
              min={80}
              max={220}
              step={5}
              value={reliefBar}
              onChange={(e) => setReliefBar(Number(e.target.value))}
              className="dsm-slider"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between font-bold">
              <span>Ana Hortum Boyu</span>
              <span className="tabnum text-sm text-[var(--dsm-emerald)]">{hoseLen} m</span>
            </div>
            <input
              type="range"
              min={20}
              max={120}
              step={5}
              value={hoseLen}
              onChange={(e) => setHoseLen(Number(e.target.value))}
              className="dsm-slider"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between font-bold">
              <span>Frekans (İnverter)</span>
              <span className="tabnum text-sm text-[var(--dsm-amber)]">{fmtTr(freqHz, 1)} Hz</span>
            </div>
            <input
              type="range"
              min={35}
              max={55}
              step={0.2}
              value={freqHz}
              onChange={(e) => setFreqHz(Number(e.target.value))}
              className="dsm-slider"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between font-bold">
              <span>Tam Çevrim / Dakika</span>
              <span className="tabnum text-sm text-[var(--dsm-violet)]">{fmtTr(rate, 1)} çev/dk</span>
            </div>
            <input
              type="range"
              min={10}
              max={34}
              step={0.2}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="dsm-slider"
            />
          </div>

          {/* Çerçeveli Beyaz Seçili Haplar */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="font-bold text-[var(--dsm-muted)]">Hortum, S/Ç ve Tij Hattı</div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 19.0, lbl: '3/4"' },
                { id: 25.4, lbl: '1"' },
              ].map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHoseId(h.id)}
                  className="px-4 py-1.5 rounded-full font-extrabold border cursor-pointer"
                  style={{
                    background: hoseId === h.id ? '#FFFFFF' : 'transparent',
                    color: hoseId === h.id ? '#05060C' : '#CBD2E6',
                    borderColor: hoseId === h.id ? '#FFFFFF' : 'rgba(255,255,255,0.28)',
                  }}
                >
                  {h.lbl}
                </button>
              ))}
              {[0.85, 0.95, 1.0].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWcRatio(w)}
                  className="px-3.5 py-1.5 rounded-full font-extrabold border cursor-pointer tabnum"
                  style={{
                    background: wcRatio === w ? '#FFFFFF' : 'transparent',
                    color: wcRatio === w ? '#05060C' : '#CBD2E6',
                    borderColor: wcRatio === w ? '#FFFFFF' : 'rgba(255,255,255,0.28)',
                  }}
                >
                  S/Ç {fmtTr(w, 2)}
                </button>
              ))}
              {(
                [
                  ['hose', 'Tij Hortum'],
                  ['steel', 'Çelik Boru'],
                  ['off', 'Tij Yok'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTijMode(k)}
                  className={`px-3 py-1.5 rounded-full font-extrabold border cursor-pointer ${
                    tijMode === k ? 'dsm-pill-hot' : 'border-white/20 text-[var(--dsm-text-soft)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button type="button" onClick={resetAll} className="dsm-btn-outline py-3 text-xs font-extrabold cursor-pointer">
              Varsayılana Dön
            </button>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(`KM-P 120: ${fmtTr(res.Q_net_lpm, 1)} L/dk · ${fmtIntTr(res.cementKgH_net)} kg/saat`)}
              className="dsm-btn-primary py-3 text-xs font-extrabold cursor-pointer"
            >
              Özeti Kopyala
            </button>
          </div>
        </section>

        {/* 3/4" vs 1" Karşılaştırma */}
        <section className="lg:col-span-5 space-y-3">
          {[
            { title: '3/4" Hortum (19 mm)', d: res.cmp34, active: hoseId < 25 },
            { title: '1" Hortum (25,4 mm)', d: res.cmp1, active: hoseId >= 25 },
          ].map(({ title, d, active }) => (
            <div
              key={title}
              className="dsm-glass-card p-4 space-y-2.5"
              style={{
                borderColor: active ? 'rgba(27,242,148,0.55)' : 'rgba(255,255,255,0.08)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold">{title}</span>
                {active && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1BF294]/16 text-[#1BF294]">
                    SEÇİLİ
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs tabnum">
                <div className="rounded-xl bg-white/[0.04] p-2.5">
                  <div className="text-[var(--dsm-muted)]">Ulaşılabilir Debi</div>
                  <div className="font-black text-base text-[var(--dsm-sky)] mt-0.5">
                    {fmtTr(d?.Q_achievable_avg ?? 0, 1)} L/dk
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-2.5">
                  <div className="text-[var(--dsm-muted)]">Kapasite</div>
                  <div className="font-black text-base text-[var(--dsm-emerald)] mt-0.5">
                    {fmtIntTr(d?.cementKgH_ach ?? 0)} kg/s
                  </div>
                </div>
              </div>
              <div className="text-xs text-[var(--dsm-muted)] tabnum flex justify-between">
                <span>475 kg: <strong className="text-white">{fmtMinSec(d?.batchSec_ach ?? 0)}</strong></span>
                <span>ΔP: <strong className="text-white">{fmtTr(d?.bdAtTarget?.total ?? 0, 1)} bar</strong></span>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};
