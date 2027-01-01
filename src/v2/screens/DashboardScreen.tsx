import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, Menu, Plus, Timer, ArrowUpRight, Droplets, Hammer } from 'lucide-react';
import type { DsmStoreData, Project, TabId, WeatherDay } from '../types';
import {
  buildDailySeries,
  buildMonthlySeries,
  fmtDateTr,
  fmtNum,
  summarizeProject,
} from '../utils/dsmCalc';
import { fetchWeather, weatherIcon } from '../services/external';
import { DivergingBarChart } from '../components/ui/DivergingBarChart';
import { SiloTank } from '../components/ui/SiloTank';

interface Props {
  data: DsmStoreData;
  activeProject: Project | null;
  onSelectProject: (id: number) => void;
  onNavigate: (tab: TabId) => void;
  onOpenDetail: (p: Project) => void;
  onOpenBackup: () => void;
}

export const DashboardScreen: React.FC<Props> = ({
  data,
  activeProject,
  onSelectProject,
  onNavigate,
  onOpenDetail,
  onOpenBackup,
}) => {
  const [period, setPeriod] = useState<'7G' | '14G' | '24G' | 'AY'>('24G');
  const [weather, setWeather] = useState<WeatherDay[] | null>(null);

  const totalWells = useMemo(
    () => data.dailyRecords.reduce((s, r) => s + (Number(r.wells) || 0), 0),
    [data.dailyRecords]
  );

  const totalMeters = useMemo(() => {
    const pMap = new Map(data.projects.map((p) => [p.id, parseFloat(String(p.depth || '').replace(',', '.')) || 0]));
    return Math.round(
      data.dailyRecords.reduce((s, r) => {
        const d = pMap.get(r.projectId) || 0;
        return s + (Number(r.wells) || 0) * d;
      }, 0)
    );
  }, [data.projects, data.dailyRecords]);

  const completedProjCount = useMemo(
    () =>
      data.projects.filter((p) => {
        const sum = data.dailyRecords
          .filter((r) => r.projectId === p.id)
          .reduce((a, b) => a + (Number(b.wells) || 0), 0);
        return p.wellCount > 0 && sum >= p.wellCount;
      }).length,
    [data.projects, data.dailyRecords]
  );

  const latestDay = useMemo(() => {
    const byDate: Record<string, number> = {};
    for (const r of data.dailyRecords) {
      if (r.wellsDate && (Number(r.wells) || 0) > 0) {
        const k = r.wellsDate.slice(0, 10);
        byDate[k] = (byDate[k] || 0) + Number(r.wells);
      }
    }
    const entries = Object.entries(byDate).sort((a, b) => b[0].localeCompare(a[0]));
    return entries[0] ? { date: entries[0][0], wells: entries[0][1] } : null;
  }, [data.dailyRecords]);

  const sum = useMemo(
    () => (activeProject ? summarizeProject(activeProject, data.dailyRecords) : null),
    [activeProject, data.dailyRecords]
  );

  const chart = useMemo(() => {
    if (period === '7G') return buildDailySeries(data.dailyRecords, 7);
    if (period === '14G') return buildDailySeries(data.dailyRecords, 14);
    if (period === '24G') return buildDailySeries(data.dailyRecords, 24);
    return buildMonthlySeries(data.dailyRecords);
  }, [data.dailyRecords, period]);

  const genRemain = Math.round(
    ((data.maintSettings.last || 0) + (data.maintSettings.interval || 200) - (data.maintSettings.current || 0)) * 10
  ) / 10;
  const sanRemain = Math.round(
    ((data.santralSettings.last || 0) + (data.santralSettings.interval || 20) - (data.santralSettings.current || 0)) * 10
  ) / 10;

  const recentRecs = useMemo(
    () =>
      data.dailyRecords
        .slice()
        .sort((a, b) => (b.wellsDate || b.siloDate || '').localeCompare(a.wellsDate || a.siloDate || '') || b.id - a.id)
        .slice(0, 5),
    [data.dailyRecords]
  );

  useEffect(() => {
    const place = activeProject?.district || activeProject?.city || 'Karasu';
    fetchWeather(place).then(setWeather);
  }, [activeProject?.district, activeProject?.city]);

  return (
    <div className="space-y-4 dsm-enter">
      {/* ÜST HERO: Elektrik Mavi → Camgöbeği (Foto 4) */}
      <section className="dsm-hero-grad p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenBackup}
            title="Yedek & Veri Yönetimi"
            className="w-10 h-10 rounded-full bg-white text-[#05060C] flex items-center justify-center shadow-md cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="text-center leading-tight">
            <div className="text-xs text-white/80 font-medium">Aydın Jeoteknik</div>
            <div className="text-sm font-extrabold tracking-tight">DSM Saha Paneli</div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('live')}
            title="Canlı Delgi"
            className="w-10 h-10 rounded-full bg-white/20 border border-white/30 text-white flex items-center justify-center cursor-pointer"
          >
            <Timer className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-white/80 font-medium">Tamamlanan Toplam Kuyu</div>
            <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
              <span className="text-4xl sm:text-5xl font-black tracking-tight tabnum leading-none">
                {fmtNum(totalWells)}
              </span>
              <span className="text-sm font-bold text-white/85">kuyu</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {latestDay && (
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-extrabold tabnum"
                  style={{ background: '#1BF294', color: '#05060C' }}
                >
                  +{latestDay.wells} ({fmtDateTr(latestDay.date).slice(0, 5)})
                </span>
              )}
              <span className="text-xs text-white/90 font-semibold tabnum">
                {completedProjCount}/{data.projects.length} proje bitti · {fmtNum(totalMeters)} m
              </span>
            </div>
          </div>

          {activeProject && (
            <div className="w-full sm:w-auto sm:min-w-[240px]">
              <select
                aria-label="Aktif projeyi değiştir"
                value={activeProject.id}
                onChange={(e) => onSelectProject(Number(e.target.value))}
                className="w-full rounded-full bg-white/18 border border-white/35 text-white px-4 py-2.5 text-xs font-bold outline-none cursor-pointer"
              >
                {data.projects
                  .slice()
                  .reverse()
                  .map((p) => (
                    <option key={p.id} value={p.id} className="text-[#05060C] bg-white">
                      {p.company} {p.ada ? `(${p.ada}/${p.parsel})` : ''}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* BAKIM UYARI BANDI */}
      {(genRemain <= 50 || sanRemain <= 10) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {genRemain <= 50 && (
            <button
              type="button"
              onClick={() => onNavigate('degisim')}
              className="dsm-glass-card px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
              style={{ borderColor: genRemain <= 0 ? 'rgba(255,51,102,0.45)' : 'rgba(251,191,36,0.4)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: genRemain <= 0 ? 'rgba(255,51,102,0.16)' : 'rgba(251,191,36,0.16)',
                    color: genRemain <= 0 ? '#FF3366' : '#FBBF24',
                  }}
                >
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-xs font-extrabold truncate"
                    style={{ color: genRemain <= 0 ? '#FF3366' : '#FBBF24' }}
                  >
                    {genRemain <= 0
                      ? `Jeneratör Bakımı Geçti! (${Math.abs(genRemain)} sa)`
                      : `Jeneratör Bakımına ${genRemain} sa kaldı`}
                  </div>
                  <div className="text-xs tabnum text-[var(--dsm-muted)]">
                    Mevcut: {data.maintSettings.current}h — Son: {data.maintSettings.last}h
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--dsm-muted)] shrink-0" />
            </button>
          )}
          {sanRemain <= 10 && (
            <button
              type="button"
              onClick={() => onNavigate('degisim')}
              className="dsm-glass-card px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
              style={{ borderColor: sanRemain <= 0 ? 'rgba(255,51,102,0.45)' : 'rgba(251,191,36,0.4)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: sanRemain <= 0 ? 'rgba(255,51,102,0.16)' : 'rgba(251,191,36,0.16)',
                    color: sanRemain <= 0 ? '#FF3366' : '#FBBF24',
                  }}
                >
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-xs font-extrabold truncate"
                    style={{ color: sanRemain <= 0 ? '#FF3366' : '#FBBF24' }}
                  >
                    {sanRemain <= 0
                      ? `Santral Bakımı Geçti! (${Math.abs(sanRemain)} sa)`
                      : `Santral Bakımına ${sanRemain} sa kaldı`}
                  </div>
                  <div className="text-xs tabnum text-[var(--dsm-muted)]">
                    Mevcut: {data.santralSettings.current}h — Son: {data.santralSettings.last}h
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--dsm-muted)] shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* ANA 2 SÜTUN */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* SOL SÜTUN */}
        <div className="xl:col-span-6 space-y-4">
          {activeProject && sum && (
            <>
              {/* Aktif Proje Özet Kartı + Parlak Çok Parçalı Çubuk (Foto 3 & 4) */}
              <section className="dsm-glass-card p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-black shrink-0 tabnum"
                      style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
                    >
                      %{sum.pct}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-[var(--dsm-sky)] font-bold uppercase tracking-wider">Aktif Proje</div>
                      <h2 className="text-base font-extrabold truncate">{activeProject.company}</h2>
                      <div className="text-xs text-[var(--dsm-muted)] tabnum truncate">
                        {activeProject.cementPerWell} kg/kuyu · {activeProject.depth} m · Ø{activeProject.diameter || 60} cm
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(activeProject)}
                    className="w-9 h-9 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
                    title="Proje Detayı"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Parlak çok parçalı durum çubuğu (Foto 3!) */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 h-3.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, sum.pct)}%`,
                        background: '#1BF294',
                        boxShadow: '0 0 14px rgba(27,242,148,0.55)',
                        border: '1.5px solid rgba(255,255,255,0.6)',
                      }}
                    />
                    {sum.rem > 0 && (
                      <div
                        className="h-2 rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(6, 100 - sum.pct)}%`, background: '#FBBF24' }}
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center pt-1">
                    <div className="rounded-2xl bg-white/[0.04] p-2.5">
                      <div className="text-lg font-black tabnum">{activeProject.wellCount}</div>
                      <div className="text-[11px] text-[var(--dsm-muted)]">Hedef</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-2.5">
                      <div className="text-lg font-black tabnum text-[var(--dsm-emerald)]">{sum.comp}</div>
                      <div className="text-[11px] text-[var(--dsm-muted)]">Yapılan</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-2.5">
                      <div className="text-lg font-black tabnum text-[var(--dsm-amber)]">{sum.rem}</div>
                      <div className="text-[11px] text-[var(--dsm-muted)]">Kalan</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-2.5">
                      <div className="text-lg font-black tabnum text-[var(--dsm-violet)]">{sum.elapsed}</div>
                      <div className="text-[11px] text-[var(--dsm-muted)]">Gün</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08] text-xs tabnum">
                  <span className="text-[var(--dsm-muted)]">
                    Ort: <strong className="text-white">{String(sum.avgPerDay).replace('.', ',')} kuyu/gün</strong>
                  </span>
                  <span className="font-bold text-[var(--dsm-emerald)]">
                    {sum.rem === 0
                      ? 'Tamamlandı'
                      : sum.etaDaysLeft > 0
                        ? `Tahmini Bitiş: ${sum.etaDateText} (~${sum.etaDaysLeft} iş günü)`
                        : 'Kayıt bekleniyor'}
                  </span>
                </div>
              </section>

              {/* Çift Buton (Elektrik Mavi Gradient + Beyaz Çerçeve — Foto 5) */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('daily')}
                  className="dsm-btn-primary py-3.5 px-4 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Hızlı Giriş
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('live')}
                  className="dsm-btn-outline py-3.5 px-4 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Timer className="w-4 h-4" /> Canlı Delgi
                </button>
              </div>

              {/* Çimento Silo Durumu */}
              <section className="dsm-glass-card p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--dsm-sky)]">
                      Çimento Silo Durumu
                    </div>
                    <div className="text-xs text-[var(--dsm-muted)] mt-0.5">
                      {sum.siloCount} silobas · Kapasite hesabı
                    </div>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full text-xs font-extrabold tabnum"
                    style={{
                      background: sum.siloPct <= 15 ? 'rgba(255,51,102,0.16)' : sum.siloPct <= 30 ? 'rgba(251,191,36,0.16)' : 'rgba(56,189,248,0.16)',
                      color: sum.siloPct <= 15 ? '#FF3366' : sum.siloPct <= 30 ? '#FBBF24' : '#38BDF8',
                    }}
                  >
                    %{sum.siloPct} Doluluk
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <SiloTank pct={sum.siloPct} />
                  <div className="grid grid-cols-2 gap-2 flex-1 min-w-0 text-xs tabnum">
                    <div className="rounded-2xl bg-white/[0.04] p-2.5 min-w-0">
                      <div className="text-[var(--dsm-muted)] truncate">Gelen</div>
                      <div className="font-extrabold text-sm text-[var(--dsm-sky)] truncate mt-0.5">
                        {fmtNum(sum.siloGiren)} kg
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-2.5 min-w-0">
                      <div className="text-[var(--dsm-muted)] truncate">Harcanan</div>
                      <div className="font-extrabold text-sm truncate mt-0.5">{fmtNum(sum.usedCement)} kg</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-2.5 min-w-0">
                      <div className="text-[var(--dsm-muted)] truncate">Kalan Stok</div>
                      <div
                        className="font-extrabold text-sm truncate mt-0.5"
                        style={{ color: sum.siloKalan < 0 ? '#FF3366' : '#1BF294' }}
                      >
                        {fmtNum(sum.siloKalan)} kg
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-2.5 min-w-0">
                      <div className="text-[var(--dsm-muted)] truncate">İhtiyaç</div>
                      <div className="font-extrabold text-sm text-[var(--dsm-amber)] truncate mt-0.5">
                        {fmtNum(sum.remCement)} kg
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* SAĞ SÜTUN */}
        <div className="xl:col-span-6 space-y-4">
          {/* Ayrışan Üretim Grafiği (Foto 3 & 5) */}
          <section className="dsm-glass-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold">Üretim Performansı</div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(['7G', '14G', '24G', 'AY'] as const).map((p) => {
                  const on = period === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-extrabold border cursor-pointer shrink-0 transition-all"
                      style={{
                        background: on ? '#FFFFFF' : 'transparent',
                        color: on ? '#05060C' : '#CBD2E6',
                        borderColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.28)',
                      }}
                    >
                      {p === 'AY' ? 'Aylık' : p}
                    </button>
                  );
                })}
              </div>
            </div>
            <DivergingBarChart points={chart.points} avg={chart.avg} unit="kuyu" />
          </section>

          {/* Hava Durumu Şeridi */}
          {weather && (
            <section className="dsm-glass-card p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-extrabold">
                {activeProject?.district || 'Karasu'} / {activeProject?.city || 'Sakarya'}
              </div>
              <div className="flex items-center gap-3 text-xs tabnum">
                {weather.map((w, i) => (
                  <span key={w.date} className="inline-flex items-center gap-1 text-[var(--dsm-text-soft)]">
                    <span>{weatherIcon(w.code)}</span>
                    <strong>{i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : w.date.slice(8, 10)}</strong>
                    <span>
                      {w.max}°/{w.min}°
                    </span>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Son Hareketler (Foto 3: Recent Operations) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-extrabold">Son Hareketler</h3>
              <button
                type="button"
                onClick={() => onNavigate('records')}
                className="text-xs font-bold text-[var(--dsm-muted)] hover:text-white cursor-pointer"
              >
                Tümünü gör ›
              </button>
            </div>
            <div className="space-y-2">
              {recentRecs.map((r) => {
                const isSilo = (Number(r.siloCement) || 0) > 0 && !(Number(r.wells) > 0);
                const col = isSilo ? '#38BDF8' : '#1BF294';
                return (
                  <div
                    key={r.id}
                    className="dsm-glass-card px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: `${col}20`, color: col, border: `1px solid ${col}55` }}
                      >
                        {isSilo ? <Droplets className="w-4 h-4" /> : <Hammer className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {Number(r.wells) > 0 && Number(r.siloCement) > 0
                            ? 'Kuyu & Silobas Girişi'
                            : isSilo
                              ? 'Silobas Çimento'
                              : 'Günlük Kuyu Üretimi'}
                        </div>
                        <div className="text-xs text-[var(--dsm-muted)] tabnum truncate">
                          {fmtDateTr(r.wellsDate || r.siloDate)} {r.operator ? `· ${r.operator}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-xs font-extrabold tabnum shrink-0">
                      {Number(r.wells) > 0 && (
                        <div className="text-[var(--dsm-emerald)]">+{r.wells} kuyu</div>
                      )}
                      {Number(r.siloCement) > 0 && (
                        <div className="text-[var(--dsm-sky)]">+{fmtNum(Number(r.siloCement))} kg</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
