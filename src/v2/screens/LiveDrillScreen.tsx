import React, { useEffect, useState } from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import type { DailyRecord, Project } from '../types';
import { summarizeProject } from '../utils/dsmCalc';
import { SiloTank } from '../components/ui/SiloTank';
import { fetchLiveTimer, type LiveTimerPayload } from '../services/firebase';

interface Props {
  activeProject: Project | null;
  records: DailyRecord[];
}

const PHASES = [
  { key: 'down', lbl: '▼ İNİŞ', col: '#38BDF8' },
  { key: 'bottom_mix', lbl: '⟳ DİP', col: '#FBBF24' },
  { key: 'up', lbl: '▲ ÇIKIŞ', col: '#1BF294' },
  { key: 'moving', lbl: '🚶 GEÇİŞ', col: '#A855F7' },
] as const;

function speakTr(text: string): void {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tr-TR';
    u.rate = 1.04;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function playBeep(): void {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch {
    // ignore
  }
}

export const LiveDrillScreen: React.FC<Props> = ({ activeProject, records }) => {
  const [live, setLive] = useState<LiveTimerPayload | null>(null);
  const [mode, setMode] = useState<'auto' | 'test'>('auto');
  const [soundOn, setSoundOn] = useState(true);

  // Test simulation state
  const simMaxDepth = Math.max(4, parseFloat(String(activeProject?.depth || '8').replace(',', '.')) || 8);
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [depth, setDepth] = useState(Math.min(simMaxDepth, 5.2));
  const [sec, setSec] = useState(194);
  const [wellNum, setWellNum] = useState(1);

  const sum = activeProject ? summarizeProject(activeProject, records) : null;

  // Poll real Firebase live drilling stream every 4 seconds
  useEffect(() => {
    let alive = true;
    const pull = () => {
      if (document.hidden) return;
      fetchLiveTimer().then((d) => {
        if (!alive) return;
        setLive(d);
      });
    };
    pull();
    const iv = window.setInterval(pull, 4000);
    const onVis = () => !document.hidden && pull();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const isRealLiveActive = !!(live && live.active && Date.now() - (live.updatedAt || 0) < 7200000);
  const showingReal = mode === 'auto' && isRealLiveActive;

  // Test simulation ticker
  useEffect(() => {
    if (showingReal || !running) return;
    const t = window.setInterval(() => {
      setSec((s) => s + 1);
      setDepth((d) => {
        if (phaseIdx === 0) {
          const nd = Math.min(simMaxDepth, +(d + 0.14).toFixed(2));
          if (nd >= simMaxDepth) {
            setPhaseIdx(1);
            if (soundOn) {
              playBeep();
              speakTr('Dip karıştırma başladı.');
            }
          }
          return nd;
        }
        if (phaseIdx === 2) {
          return Math.max(0, +(d - 0.16).toFixed(2));
        }
        return d;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [showingReal, running, phaseIdx, simMaxDepth, soundOn]);

  const maxDepth = showingReal ? Math.max(4, Number(live?.maxDepthM) || simMaxDepth) : simMaxDepth;
  const curDepth = showingReal ? Number(live?.depthM) || 0 : depth;
  const curSec = showingReal ? Number(live?.elapsedSec) || 0 : sec;
  const targetSec = showingReal ? Number(live?.targetSec) || 790 : 790;
  const curPhaseKey = showingReal ? live?.phase || 'down' : PHASES[phaseIdx].key;
  const curPhaseIdx = Math.max(0, PHASES.findIndex((p) => p.key === curPhaseKey));
  const ph = PHASES[curPhaseIdx] || PHASES[0];
  const curLpm = showingReal ? Math.round(Number(live?.lpm) || 96) : 96;
  const curRpm = showingReal ? Math.round(Number(live?.rpm) || 36) : curPhaseIdx === 3 ? 0 : 36;
  const curSpd = showingReal ? Number(live?.speedMpm) || 0 : curPhaseIdx === 3 ? 0 : 1.4;
  const curWp = showingReal ? Math.round(Number(live?.workPress) || 0) : curPhaseIdx === 3 ? 0 : 155;
  const curCp = showingReal ? Math.round(Number(live?.crowdPress) || 0) : curPhaseIdx === 3 ? 0 : 124;
  const curIncX = showingReal ? Number(live?.incX) || 0 : -0.15;
  const curIncY = showingReal ? Number(live?.incY) || 0 : 0.1;
  const incWarn = Math.abs(curIncX) >= 1.0 || Math.abs(curIncY) >= 1.0;
  const curWell = showingReal ? Number(live?.wellIndex) || 1 : wellNum;

  const fmtMMSS = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  const reached = curPhaseIdx === 3 ? 0 : curPhaseIdx === 1 || curPhaseIdx === 2 ? maxDepth : curDepth;

  const W = 380;
  const H = 250;
  const topY = 44;
  const x0 = 36;
  const cw = (W - x0 - 6) / 5;
  const pxM = H / maxDepth;
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round((maxDepth / 4) * i * 10) / 10);
  const strips = [
    { title: 'Dozaj', val: curPhaseIdx === 3 ? 0 : 218, u: 'kg/m³', mL: '300', mV: 300, fill: '#38BDF8', t: 210, fn: (z: number) => 185 + Math.sin(z * 1.2) * 24 },
    { title: 'BRN', val: curPhaseIdx === 3 ? 0 : 36, u: '/m', mL: '60', mV: 60, fill: '#FBBF24', t: 34, fn: (z: number) => 31 + Math.cos(z * 1.1) * 6 },
    { title: 'İndeks', val: curPhaseIdx === 3 ? 0 : 62, u: 'idx', mL: '100', mV: 100, fill: '#A855F7', t: null, fn: (z: number) => 48 + Math.sin(z + 0.8) * 16 + (z / maxDepth) * 12 },
    { title: 'Çal.Bas', val: curWp, u: 'bar', mL: '250', mV: 250, fill: '#FF3366', t: 200, fn: (z: number) => Math.max(20, curWp * 0.82) + Math.sin(z * 1.4) * 22 },
    { title: 'İtme B.', val: curCp, u: 'bar', mL: '250', mV: 250, fill: '#1BF294', t: 180, fn: (z: number) => Math.max(20, curCp * 0.82) + Math.cos(z * 1.2) * 18 },
  ];
  const lineY = topY + Math.min(maxDepth, curDepth) * pxM;

  return (
    <div className="space-y-4 dsm-enter">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
              style={{
                background: showingReal ? 'rgba(27,242,148,0.16)' : 'rgba(56,189,248,0.16)',
                color: showingReal ? '#1BF294' : '#38BDF8',
              }}
            >
              <Radio className={`w-3 h-3 ${showingReal ? 'dsm-pulse' : ''}`} />
              {showingReal ? 'CANLI YAYIN AKTİF' : 'TEST / SİMÜLASYON'}
            </span>
            <span className="text-xs text-[var(--dsm-muted)] font-bold">{curWell}. Kuyu</span>
          </div>
          <h1 className="text-lg sm:text-xl font-black truncate mt-1">
            {(showingReal && live?.projectName) || activeProject?.company || 'Aktif Proje'} · {maxDepth} m · Ø{activeProject?.diameter || 60} cm
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {isRealLiveActive && (
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'auto' ? 'test' : 'auto'))}
              className="px-3 py-2 rounded-full border border-white/20 bg-white/5 text-xs font-bold cursor-pointer"
            >
              {showingReal ? 'Test Modu' : 'Canlıya Dön'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="px-3.5 py-2 rounded-full border border-white/20 bg-white/5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[var(--dsm-emerald)]" /> : <VolumeX className="w-4 h-4 text-[var(--dsm-muted)]" />}
            <span>{soundOn ? 'Ses Açık' : 'Sessiz'}</span>
          </button>
        </div>
      </div>

      {incWarn && (
        <div className="rounded-2xl px-4 py-2.5 text-xs font-extrabold bg-[#FF3366]/20 border border-[#FF3366]/55 text-[#FF3366] dsm-pulse">
          ⚠ MAST EĞİM LİMİT AŞIMI (±1,0°): X {curIncX.toFixed(2)}° · Y {curIncY.toFixed(2)}°
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-7 dsm-glass-card p-4 space-y-3">
          <div className="grid grid-cols-4 gap-1.5">
            {PHASES.map((p, i) => {
              const on = i === curPhaseIdx;
              return (
                <button
                  key={p.key}
                  type="button"
                  disabled={showingReal}
                  onClick={() => {
                    setPhaseIdx(i);
                    if (i === 1) setDepth(maxDepth);
                    if (i === 3) setDepth(0);
                    if (soundOn) {
                      playBeep();
                      speakTr(`${p.lbl.replace(/[▼⟳▲🚶]/g, '').trim()} aşamasına geçildi.`);
                    }
                  }}
                  className="py-2 rounded-full text-xs font-extrabold border cursor-pointer disabled:cursor-default transition-all"
                  style={{
                    background: on ? p.col : 'rgba(255,255,255,0.04)',
                    color: on ? '#05060C' : '#A3AAC2',
                    borderColor: on ? p.col : 'rgba(255,255,255,0.14)',
                  }}
                >
                  {p.lbl}
                </button>
              );
            })}
          </div>

          <div className="flex items-end justify-between px-1">
            <div>
              <div className="text-xs text-[var(--dsm-muted)]">Anlık Derinlik</div>
              <div className="text-4xl font-black tabnum leading-none mt-0.5" style={{ color: ph.col }}>
                {curDepth.toFixed(2).replace('.', ',')} <span className="text-lg text-white">m</span>
              </div>
            </div>
            <div className="text-right tabnum">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#1BF294]/16 text-[#1BF294] mb-1">
                <span className={`w-1.5 h-1.5 rounded-full bg-[#1BF294] ${showingReal || running ? 'dsm-pulse' : ''}`} />
                POMPA {curLpm} L/dk
              </div>
              <div className="text-2xl font-black leading-none">{fmtMMSS(Math.max(0, targetSec - curSec))}</div>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${topY + H + 12}`} className="w-full h-auto block rounded-2xl bg-[#090B14] border border-white/[0.07]">
            {ticks.map((m) => {
              const ty = topY + m * pxM;
              return (
                <g key={m}>
                  <line x1={x0 - 2} y1={ty} x2={W - 6} y2={ty} stroke="rgba(255,255,255,0.06)" strokeDasharray="2 3" />
                  <text x={x0 - 6} y={ty + 3.5} textAnchor="end" fontSize="9" fill="#8E96B3">
                    {m}m
                  </text>
                </g>
              );
            })}
            {strips.map((s, i) => {
              const sx = x0 + i * cw;
              let pts = `${sx.toFixed(1)},${topY} `;
              if (reached > 0.08) {
                for (let k = 0; k <= 18; k++) {
                  const z = (k / 18) * reached;
                  const vx = sx + Math.min(0.95, Math.max(0.06, s.fn(z) / s.mV)) * (cw - 2);
                  pts += `${vx.toFixed(1)},${(topY + z * pxM).toFixed(1)} `;
                }
                pts += `${sx.toFixed(1)},${(topY + reached * pxM).toFixed(1)}`;
              }
              const tx = s.t ? sx + (s.t / s.mV) * (cw - 2) : null;
              return (
                <g key={s.title}>
                  <rect x={sx + 0.5} y="3" width={cw - 1} height="36" rx="6" fill="#151829" stroke="rgba(255,255,255,0.08)" />
                  <text x={sx + cw / 2} y="14" textAnchor="middle" fontSize="8" fontWeight="700" fill="#CBD2E6">
                    {s.title}
                  </text>
                  <text x={sx + cw / 2} y="27" textAnchor="middle" fontSize="11" fontWeight="900" fill={s.fill}>
                    {s.val}
                    <tspan fontSize="6.5" fill="#8E96B3"> {s.u}</tspan>
                  </text>
                  <text x={sx + 3} y="36" fontSize="6.4" fill="#6F7694">0</text>
                  <text x={sx + cw - 3} y="36" textAnchor="end" fontSize="6.4" fill="#6F7694">{s.mL}</text>
                  <rect x={sx + 0.5} y={topY} width={cw - 1} height={H} fill="#090B14" stroke="rgba(255,255,255,0.07)" />
                  {reached > 0.08 && <polygon points={pts} fill={s.fill} opacity="0.86" />}
                  {tx && <line x1={tx} y1={topY} x2={tx} y2={topY + H} stroke="rgba(255,255,255,0.4)" strokeDasharray="3 3" />}
                </g>
              );
            })}
            {curPhaseIdx !== 3 && (
              <g>
                <line x1={x0 - 2} y1={lineY} x2={W - 6} y2={lineY} stroke="#FFFFFF" strokeWidth="1.6" />
                <rect x="2" y={lineY - 7} width="30" height="14" rx="5" fill="#2563EB" />
                <text x="17" y={lineY + 3} textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#FFFFFF">
                  {curDepth.toFixed(1).replace('.', ',')}
                </text>
              </g>
            )}
          </svg>

          {!showingReal && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRunning((r) => {
                    const next = !r;
                    if (soundOn) {
                      playBeep();
                      speakTr(next ? 'Test delgisi başladı.' : 'Duraklatıldı.');
                    }
                    return next;
                  });
                }}
                className="dsm-btn-primary py-3.5 text-sm font-extrabold cursor-pointer"
              >
                {running ? '⏸ Duraklat' : '▶ Test Başlat'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setDepth(0);
                  setSec(0);
                  setPhaseIdx(0);
                }}
                className="dsm-btn-outline py-3.5 text-sm font-extrabold cursor-pointer"
              >
                ↺ Sıfırla
              </button>
            </div>
          )}
        </section>

        <div className="xl:col-span-5 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-xs tabnum">
            <div className="dsm-glass-card p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[var(--dsm-muted)]">Dönüş (RPM)</div>
                <div className="text-xl font-black mt-0.5">{curRpm}</div>
              </div>
              <svg
                viewBox="-12 -12 24 24"
                className={`w-8 h-8 ${(showingReal || running) && curPhaseIdx !== 3 ? 'dsm-bit-spin' : ''}`}
              >
                <circle r="10" fill="#171A2B" stroke="#38BDF8" strokeWidth="1.5" />
                <path d="M-6 0 H6 M0 -6 V6" stroke="#1BF294" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <div className="dsm-glass-card p-3.5">
              <div className="text-[var(--dsm-muted)]">İlerleme Hızı</div>
              <div className="text-xl font-black text-[var(--dsm-sky)] mt-0.5">
                {String(curSpd).replace('.', ',')} m/dk
              </div>
            </div>
            <div className="dsm-glass-card p-3.5">
              <div className="text-[var(--dsm-muted)]">Çal. Basıncı</div>
              <div className="text-xl font-black text-[var(--dsm-crimson)] mt-0.5">{curWp} bar</div>
            </div>
            <div className="dsm-glass-card p-3.5">
              <div className="text-[var(--dsm-muted)]">İtme Basıncı</div>
              <div className="text-xl font-black text-[var(--dsm-emerald)] mt-0.5">{curCp} bar</div>
            </div>
          </div>

          <section className="dsm-glass-card p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 48 48" className="w-12 h-12 shrink-0">
                <circle cx="24" cy="24" r="20" fill="#0B0E1A" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
                <circle cx="24" cy="24" r="11" fill="none" stroke="rgba(27,242,148,0.45)" strokeWidth="1" strokeDasharray="2 2" />
                <line x1="24" y1="4" x2="24" y2="44" stroke="rgba(255,255,255,0.12)" />
                <line x1="4" y1="24" x2="44" y2="24" stroke="rgba(255,255,255,0.12)" />
                <circle
                  cx={Math.max(8, Math.min(40, 24 + curIncX * 10))}
                  cy={Math.max(8, Math.min(40, 24 + curIncY * 10))}
                  r="3.5"
                  fill={incWarn ? '#FF3366' : '#1BF294'}
                />
              </svg>
              <div className="text-xs tabnum">
                <div className="font-extrabold" style={{ color: incWarn ? '#FF3366' : '#1BF294' }}>
                  Mast Eğim (±1,0°)
                </div>
                <div className="text-[var(--dsm-text-soft)] mt-0.5">
                  X {curIncX.toFixed(2).replace('.', ',')}° · Y {curIncY.toFixed(2).replace('.', ',')}°
                </div>
              </div>
            </div>
            {!showingReal && (
              <button
                type="button"
                onClick={() => {
                  setWellNum((n) => n + 1);
                  setDepth(0);
                  setSec(0);
                  setPhaseIdx(0);
                  setRunning(false);
                }}
                className="px-3.5 py-2 rounded-full border border-white/25 text-xs font-extrabold cursor-pointer hover:bg-white/10"
              >
                Sonraki Kuyu
              </button>
            )}
          </section>

          {sum && (
            <section className="dsm-glass-card p-4 flex items-center gap-3">
              <SiloTank pct={sum.siloPct} size="sm" />
              <div className="text-xs tabnum">
                <div className="text-[var(--dsm-muted)]">Siloda Kalan</div>
                <div className="text-xl font-black mt-0.5">{sum.siloKalan.toLocaleString('tr-TR')} kg</div>
                <div className="text-[var(--dsm-sky)] font-bold">%{sum.siloPct} doluluk</div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
