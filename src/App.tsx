import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AJ_LOGO_DATA_URI } from './assets/ajLogoData';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  ClipboardList,
  Download,
  FolderKanban,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  Sun,
  Unlock,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { AccessLogsModal } from './components/AccessLogsModal';
import { CompareView } from './components/CompareView';
import { DailyEntryView } from './components/DailyEntryView';
import { DashboardView } from './components/DashboardView';
import { JeanLutzMonitorView } from './components/JeanLutzMonitorView';
import { MaintenanceView } from './components/MaintenanceView';
import {
  AuthModal,
  EditRecordModal,
  QuickEntryModal,
  ReportModal,
  ReportModalMode,
} from './components/Modals';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { ProjectsView } from './components/ProjectsView';
import { RecordsView } from './components/RecordsView';
import { TimerLogsModal } from './components/TimerLogsModal';
import { TimerView } from './components/TimerView';
import { DsmStore, useDsmStore } from './hooks/useDsmStore';
import { DailyRecord, Project, TabId } from './types/dsm';
import {
  DEV_TAG,
  DSM_DEV_ID,
  dsmWin,
  logDsmAccess,
  nowHM,
  PRES_URL,
  sendAdminTg,
  subscribeWebPush,
} from './utils/dsmCloud';
import { formatProjectLocation, getCompletedWells, getLocalTodayStr } from './utils/dsmMath';

interface NavItem {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Özet', shortLabel: 'Özet', icon: LayoutDashboard },
  { id: 'live', label: 'Canlı Monitör', shortLabel: 'Monitör', icon: Activity },
  { id: 'projects', label: 'Projeler', shortLabel: 'Projeler', icon: FolderKanban },
  { id: 'daily', label: 'Veri Giriş', shortLabel: 'Veri Giriş', icon: Plus },
  { id: 'records', label: 'Kayıtlar', shortLabel: 'Kayıtlar', icon: ClipboardList },
  { id: 'compare', label: 'Karşılaştırma', shortLabel: 'Kıyas', icon: BarChart3 },
  { id: 'degisim', label: 'Değişim & Bakım', shortLabel: 'Değişim', icon: Wrench },
];

export default function App() {
  const rawStore = useDsmStore();

  // Client-Lock via ?proje=<id>
  const clientPid = useMemo(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('proje');
      return q ? parseInt(q, 10) || null : null;
    } catch {
      return null;
    }
  }, []);

  const isClientLock = Boolean(clientPid && !rawStore.isAdmin);

  const store: DsmStore = useMemo(() => {
    if (!isClientLock || !clientPid) return rawStore;
    const fp = rawStore.projects.filter((p) => p.id === clientPid);
    return {
      ...rawStore,
      projects: fp,
      activeProject: fp[0] || null,
      dailyRecords: rawStore.dailyRecords.filter((r) => r.projectId === clientPid),
      downtimeLogs: rawStore.downtimeLogs.filter((d) => d.projectId === clientPid),
      liveTimer:
        rawStore.liveTimer && rawStore.liveTimer.projectId === clientPid
          ? rawStore.liveTimer
          : null,
    };
  }, [rawStore, isClientLock, clientPid]);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [detailPid, setDetailPid] = useState<number | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editingRecord, setEditingRecord] = useState<DailyRecord | null>(null);
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [quickEntryExpandDt, setQuickEntryExpandDt] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [timerLogsOpen, setTimerLogsOpen] = useState(false);
  const [accessLogsOpen, setAccessLogsOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [timerCtx, setTimerCtx] = useState<{ projectId?: number | null; downPct?: number }>({});
  const [pushOn, setPushOn] = useState<boolean>(() => {
    try {
      return (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        localStorage.getItem('dsm_push_subscribed') === '1'
      );
    } catch {
      return false;
    }
  });
  const [nowTick, setNowTick] = useState(() => new Date());
  const [dismissedRemDate, setDismissedRemDate] = useState<string>(() => {
    try {
      return localStorage.getItem('dsm_evening_rem_dismissed') || '';
    } catch {
      return '';
    }
  });
  const [reportModal, setReportModal] = useState<{
    open: boolean;
    projectId?: number;
    initialMode?: ReportModalMode;
    downPctOverride?: number;
  }>({
    open: false,
  });

  const mainRef = useRef<HTMLDivElement>(null);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const visibleTabs = useMemo(
    () =>
      store.isAdmin || store.isOperator
        ? NAV_ITEMS
        : isClientLock
          ? NAV_ITEMS.filter((t) => t.id === 'dashboard' || t.id === 'records')
          : NAV_ITEMS.filter(
              (t) =>
                t.id === 'dashboard' ||
                t.id === 'live' ||
                t.id === 'records' ||
                t.id === 'degisim' ||
                t.id === 'compare'
            ),
    [store.isAdmin, store.isOperator, isClientLock]
  );

  const mobileTabs: TabId[] = useMemo(
    () =>
      store.isAdmin || store.isOperator
        ? ['dashboard', 'live', 'daily', 'records', 'degisim']
        : isClientLock
          ? ['dashboard', 'records']
          : ['dashboard', 'live', 'records', 'degisim'],
    [store.isAdmin, store.isOperator, isClientLock]
  );

  useEffect(() => {
    if (
      activeTab !== 'timer' &&
      !store.isAdmin &&
      !store.isOperator &&
      (activeTab === 'projects' || activeTab === 'daily')
    ) {
      setActiveTab('dashboard');
    }
  }, [store.isAdmin, store.isOperator, activeTab]);

  useEffect(() => {
    const fav = document.getElementById('app-favicon') as HTMLLinkElement | null;
    if (fav) fav.href = AJ_LOGO_DATA_URI;
    const apple = document.getElementById('app-apple-icon') as HTMLLinkElement | null;
    if (apple) apple.href = AJ_LOGO_DATA_URI;
  }, []);

  // Non-admin open / leave / presence telemetry
  useEffect(() => {
    if (store.isAdmin) return;
    const role = isClientLock ? 'client' : store.isOperator ? 'operator' : 'viewer';
    const roleKey = store.isOperator ? 'operator' : isClientLock ? `client_${clientPid}` : 'viewer';
    const clientLabel = isClientLock
      ? store.activeProject?.company || `Proje #${clientPid}`
      : '';

    const sendSeen = () => {
      try {
        const last = Number(localStorage.getItem(`dsm_tg_seen_${roleKey}`) || 0);
        if (Date.now() - last < 15000) return;
        localStorage.setItem(`dsm_tg_seen_${roleKey}`, String(Date.now()));
      } catch {
        // ignore
      }
      const txt = store.isOperator
        ? `👷 Operatör ${DEV_TAG} uygulamada aktif oldu (${nowHM()})`
        : isClientLock
          ? `🏢 Müşteri ${DEV_TAG} takip linkini açtı (${clientLabel} · ${nowHM()})`
          : `👀 İzleyici ${DEV_TAG} uygulamada aktif oldu (${nowHM()})`;
      dsmWin()._dsmOpenTs = Date.now();
      sendAdminTg(txt);
      logDsmAccess(role, 'open', clientLabel);
    };

    sendSeen();

    const handleLeave = () => {
      try {
        const lastLeft = Number(localStorage.getItem(`dsm_tg_left_${roleKey}`) || 0);
        if (Date.now() - lastLeft < 10000) return;
        localStorage.setItem(`dsm_tg_left_${roleKey}`, String(Date.now()));
      } catch {
        // ignore
      }
      try {
        fetch(`${PRES_URL}/${encodeURIComponent(DSM_DEV_ID)}.json`, {
          method: 'DELETE',
          keepalive: true,
        }).catch(() => {});
      } catch {
        // ignore
      }
      const lt = dsmWin()._dsmLastLive || store.liveTimer;
      const isActiveDrill = Boolean(
        store.isOperator && lt && lt.active && lt.controllerId === DSM_DEV_ID
      );
      const staySec = dsmWin()._dsmOpenTs
        ? Math.max(1, Math.round((Date.now() - (dsmWin()._dsmOpenTs || Date.now())) / 1000))
        : 0;

      const lTxt = isActiveDrill && lt
        ? `⚠️ Operatör ${DEV_TAG} DELGİ AÇIKKEN uygulamadan ayrıldı! (${lt.wellIndex || 1}. Kuyu devam ediyor · ${nowHM()})`
        : store.isOperator
          ? `🚪 Operatör ${DEV_TAG} uygulamadan ayrıldı / arka plana geçti (${nowHM()})`
          : isClientLock
            ? `🚪 Müşteri ${DEV_TAG} uygulamadan ayrıldı / arka plana geçti (${clientLabel} · ${nowHM()})`
            : `🚪 İzleyici ${DEV_TAG} uygulamadan ayrıldı / arka plana geçti (${nowHM()})`;

      sendAdminTg(lTxt, true);
      logDsmAccess(
        role,
        isActiveDrill ? 'leave_drilling' : 'leave',
        isActiveDrill && lt
          ? `${lt.projectName || 'Aktif Proje'} · ${lt.wellIndex || 1}. Kuyu`
          : clientLabel,
        true,
        staySec
      );
      dsmWin()._dsmOpenTs = 0;
    };

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        handleLeave();
      } else if (document.visibilityState === 'visible') {
        sendSeen();
      }
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', handleLeave);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', handleLeave);
    };
  }, [store.isAdmin, store.isOperator, isClientLock, clientPid]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const todayStr = getLocalTodayStr();
  const showEveningReminder = useMemo(() => {
    if (!store.isAdmin) return false;
    if (!store.projects.length) return false;
    if (dismissedRemDate === todayStr) return false;
    if (nowTick.getDay() === 0) return false;
    const minsNow = nowTick.getHours() * 60 + nowTick.getMinutes();
    if (minsNow < 17 * 60 + 30) return false;

    const hasWellsToday = store.dailyRecords.some(
      (r) => r.wellsDate === todayStr && (Number(r.wells) || 0) > 0
    );
    if (hasWellsToday) return false;

    const hasDowntimeToday = store.downtimeLogs.some((d) => d.date === todayStr);
    if (hasDowntimeToday) return false;

    return true;
  }, [
    store.isAdmin,
    store.projects.length,
    store.dailyRecords,
    store.downtimeLogs,
    dismissedRemDate,
    todayStr,
    nowTick,
  ]);

  const handleDismissEveningReminder = () => {
    setDismissedRemDate(todayStr);
    try {
      localStorage.setItem('dsm_evening_rem_dismissed', todayStr);
    } catch {
      // ignore
    }
  };

  const openQuickEntryFlow = (expandDowntime = false) => {
    if (!store.isAdmin) {
      store.notify('Kayıt girmek için yönetici girişi yapın');
      setAuthOpen(true);
      return;
    }
    setQuickEntryExpandDt(expandDowntime);
    setQuickEntryOpen(true);
  };

  const handleNavigate = (tab: TabId) => {
    setActiveTab(tab);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  const handleOpenTimer = (pid?: number, downPct?: number) => {
    setTimerCtx({ projectId: pid ?? store.activeProject?.id ?? null, downPct });
    handleNavigate('timer');
  };

  const handleLogoTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setAuthOpen(true);
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      if (tapCountRef.current === 1) {
        handleNavigate('dashboard');
      }
      tapCountRef.current = 0;
    }, 360);
  };

  const handleEditProject = (project: Project) => {
    setEditingProject(project);
    handleNavigate('daily');
  };

  const hasActiveLiveBanner = Boolean(
    store.liveTimer &&
      store.liveTimer.active &&
      Date.now() - (store.liveTimer.updatedAt || 0) < 7200000 &&
      activeTab !== 'timer'
  );

  const syncColor = store.isOffline
    ? '#F43F5E'
    : store.syncStatus === 'syncing'
      ? '#3B82F6'
      : store.syncStatus === 'pending'
        ? '#F59E0B'
        : '#10D98B';

  const syncLabel = store.isOffline
    ? 'Çevrimdışı'
    : store.syncStatus === 'syncing'
      ? 'Kaydediliyor'
      : store.syncStatus === 'pending'
        ? `Bekliyor (${store.pendingCount || 1})`
        : 'Bulut';

  const sharedModalsAndToast = (
    <>
      <ProjectDetailModal
        projectId={detailPid}
        store={store}
        onClose={() => setDetailPid(null)}
        onOpenReport={(pid, mode, downPct) =>
          setReportModal({
            open: true,
            projectId: pid,
            initialMode: mode,
            downPctOverride: downPct,
          })
        }
        onOpenTimer={handleOpenTimer}
      />

      <QuickEntryModal
        open={quickEntryOpen}
        initialExpandDowntime={quickEntryExpandDt}
        store={store}
        onClose={() => {
          setQuickEntryOpen(false);
          setQuickEntryExpandDt(false);
        }}
      />

      <EditRecordModal
        record={editingRecord}
        store={store}
        onClose={() => setEditingRecord(null)}
      />

      <AuthModal open={authOpen} store={store} onClose={() => setAuthOpen(false)} />

      <ReportModal
        open={reportModal.open}
        projectId={reportModal.projectId}
        initialMode={reportModal.initialMode}
        downPctOverride={reportModal.downPctOverride}
        store={store}
        onClose={() => setReportModal({ open: false })}
      />

      <TimerLogsModal
        open={timerLogsOpen}
        store={store}
        onClose={() => setTimerLogsOpen(false)}
      />

      <AccessLogsModal
        open={accessLogsOpen}
        store={store}
        onClose={() => setAccessLogsOpen(false)}
      />

      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#070812] text-xs font-bold shadow-2xl whitespace-nowrap max-w-[92vw] inline-flex items-center gap-2"
        >
          <span
            className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
              /hata|silindi|yetki|uyarı|dikkat|açılamadı|verilmedi/i.test(store.toast)
                ? 'bg-rose-500 text-white'
                : 'bg-[#10D98B] text-[#052E1C]'
            }`}
          >
            {/hata|silindi|yetki|uyarı|dikkat|açılamadı|verilmedi/i.test(store.toast) ? '!' : '✓'}
          </span>
          <span className="truncate">{store.toast}</span>
        </div>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 h-[100dvh] w-full flex flex-col overflow-hidden dsm-ambient-bg text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Top Bar */}
      <header className="shrink-0 z-30 bg-white/80 dark:bg-[#070812]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.08] pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand Wordmark + AJ Emblem */}
          <button
            type="button"
            onClick={handleLogoTap}
            aria-label="Aydın Jeoteknik DSM Ana Sayfa"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xl pr-1.5 py-0.5 group"
          >
            <img
              src={AJ_LOGO_DATA_URI}
              alt="Aydın Jeoteknik"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover bg-[#141519] ring-1 ring-black/10 dark:ring-white/15 shadow-xs shrink-0 transition-transform duration-150 group-hover:scale-[1.03]"
            />
            <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900 dark:text-white leading-none">
              DSM
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            className="hidden lg:flex items-center h-full gap-6 overflow-x-auto no-scrollbar"
            aria-label="Ana menü"
          >
            {visibleTabs.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative h-full flex items-center text-[13.5px] font-semibold tracking-tight whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#2563EB] dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-[#3B82F6]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Glass Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {store.isAdmin && (
              <>
                {/* Desktop Admin Tools */}
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTimerLogsOpen(true)}
                    title="Kronometre Geçmişi"
                    aria-label="Kronometre Geçmişi"
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>⏱</span>
                    <span>Geçmiş</span>
                    {(store.timerLogs?.length || 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#3B82F6]/15 text-[#2563EB] dark:text-[#60A5FA]">
                        {store.timerLogs.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={store.exportBackup}
                    title="Yedek İndir (.json)"
                    aria-label="Yedek İndir"
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
                    <span>Yedek</span>
                  </button>
                  <label
                    title="Eski Yedeği Yükle (.json)"
                    aria-label="Eski Yedeği Yükle"
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#10D98B]" />
                    <span>Yükle</span>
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

                {/* Mobile Admin Overflow Menu ("⋯") */}
                <div className="relative sm:hidden">
                  <button
                    type="button"
                    onClick={() => setAdminMenuOpen((v) => !v)}
                    aria-label="Yönetici menüsü"
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-base cursor-pointer"
                  >
                    ⋯
                  </button>
                  {adminMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setAdminMenuOpen(false)}
                      />
                      <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-[#101322] border border-slate-200 dark:border-white/[0.12] shadow-2xl p-1.5 z-50 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAdminMenuOpen(false);
                            setTimerLogsOpen(true);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-between cursor-pointer"
                        >
                          <span>⏱ Kronometre Geçmişi</span>
                          {(store.timerLogs?.length || 0) > 0 && (
                            <span className="font-mono text-[10px] font-bold text-[#3B82F6]">
                              {store.timerLogs.length}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminMenuOpen(false);
                            handleNavigate('projects');
                          }}
                          className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                        >
                          <FolderKanban className="w-3.5 h-3.5 text-[#3B82F6]" />
                          <span>Projeler</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminMenuOpen(false);
                            handleNavigate('compare');
                          }}
                          className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5 text-[#3B82F6]" />
                          <span>Proje Kıyaslama</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminMenuOpen(false);
                            store.exportBackup();
                          }}
                          className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
                          <span>Yedek İndir (.json)</span>
                        </button>
                        <label className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#10D98B]" />
                          <span>Yedeği Yükle (.json)</span>
                          <input
                            type="file"
                            accept=".json"
                            className="hidden"
                            onChange={(e) => {
                              setAdminMenuOpen(false);
                              const f = e.target.files?.[0];
                              if (f) store.importBackup(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}

            {/* Mobile Compare Shortcut (non-admin & non-client) */}
            {!store.isAdmin && !isClientLock && (
              <button
                type="button"
                onClick={() => handleNavigate('compare')}
                aria-label="Proje Karşılaştırma"
                className={`lg:hidden w-9 h-9 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                  activeTab === 'compare'
                    ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
              </button>
            )}

            {/* Cloud Sync Status Pill */}
            <button
              type="button"
              onClick={() => {
                if (store.syncStatus === 'pending' || store.isOffline) {
                  store.retrySync();
                } else {
                  store.notify(
                    store.syncStatus === 'syncing'
                      ? 'Bulut senkronizasyonu devam ediyor...'
                      : 'Tüm veriler bulut ile eşitlendi'
                  );
                }
              }}
              title={store.syncError || syncLabel}
              className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  store.syncStatus === 'syncing' ? 'animate-pulse' : ''
                }`}
                style={{ background: syncColor }}
              />
              <span className="hidden md:inline">{syncLabel}</span>
            </button>

            {/* Admin Online Users / Access Logs Button */}
            {store.isAdmin && (
              <button
                type="button"
                onClick={() => setAccessLogsOpen(true)}
                title="Çevrimiçi Cihazlar & Giriş-Çıkış Geçmişi"
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-[#10D98B] text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>👥</span>
                <span>{store.onlineCount || 1}</span>
              </button>
            )}

            {/* Web Push Bell Button */}
            <button
              type="button"
              onClick={async () => {
                const ok = await subscribeWebPush(store.notify);
                if (ok) setPushOn(true);
              }}
              title={pushOn ? 'Kilit ekranı bildirimleri açık' : 'Kilit ekranı bildirimlerini aç'}
              aria-label="Bildirimleri aç"
              className="relative w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {pushOn && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#10D98B] ring-2 ring-white dark:ring-[#070812]" />
              )}
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={store.toggleTheme}
              aria-label={store.theme === 'dark' ? 'Gündüz moduna geç' : 'Karanlık moda geç'}
              title={store.theme === 'dark' ? 'Gündüz Modu' : 'Karanlık Mod'}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              {store.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {/* Role-Aware Auth Lock Button */}
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              aria-label="Oturum Yönetimi"
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-full text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                store.isAdmin
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-[#10D98B]'
                  : store.isOperator
                    ? 'bg-[#3B82F6]/15 border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA]'
                    : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 border-transparent text-white dark:text-[#070812]'
              }`}
            >
              {store.isAdmin || store.isOperator ? (
                <Unlock className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {store.isAdmin ? 'Yönetici' : store.isOperator ? 'Operatör' : 'Giriş'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 h-full overflow-hidden bg-white/75 dark:bg-[#0B0D18]/85 backdrop-blur-xl border-r border-slate-200/80 dark:border-white/[0.07]">
          <div className="p-4 space-y-1">
            <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 tracking-wide">
              Aydın Jeoteknik
            </p>
            <nav className="space-y-1" aria-label="Sol menü">
              {visibleTabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-[#070812] shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-white dark:text-[#070812]' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mx-4 border-t border-slate-200/80 dark:border-white/[0.07]" />

          {/* Active Project Quick List */}
          <div className="p-4 flex-1 flex flex-col min-h-0">
            <div className="px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              <span>Projeler</span>
              <span className="font-mono tabular-nums">{store.projects.length}</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 mt-1 pr-0.5">
              {store.projects
                .slice()
                .reverse()
                .slice(0, 10)
                .map((p) => {
                  const comp = getCompletedWells(p.id, store.dailyRecords);
                  const isSelected = store.activeProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        store.setSelectedActiveProjectId(p.id);
                        handleNavigate('dashboard');
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#3B82F6]/12 dark:bg-[#3B82F6]/18 text-[#2563EB] dark:text-[#60A5FA] border border-[#3B82F6]/25'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.05] text-slate-700 dark:text-slate-300 border border-transparent'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold truncate">{p.company}</span>
                        {formatProjectLocation(p, { compact: true }) && (
                          <span className="block text-[10px] opacity-70 truncate mt-0.5">
                            {formatProjectLocation(p, { compact: true })}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[11px] font-bold tabular-nums shrink-0 opacity-80">
                        {comp}/{p.wellCount}
                      </span>
                    </button>
                  );
                })}
              {!store.projects.length && (
                <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400">
                  Henüz proje yok
                </p>
              )}
            </div>
          </div>

          {/* Theme Switcher */}
          <div className="p-4 border-t border-slate-200/80 dark:border-white/[0.07]">
            <div className="grid grid-cols-2 p-1 rounded-full bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => store.setTheme('light')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  store.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Gündüz</span>
              </button>
              <button
                type="button"
                onClick={() => store.setTheme('dark')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  store.theme === 'dark'
                    ? 'bg-white text-[#070812] shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Karanlık</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main
          ref={mainRef}
          className="flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-y-contain px-4 sm:px-6 py-5 pb-24 lg:pb-8"
        >
          {/* Evening Reminder (Admin only) */}
          {showEveningReminder && (
            <div className="mb-4 px-4 py-3 rounded-2xl border border-amber-500/35 bg-amber-500/[0.09] dark:bg-amber-500/[0.11] backdrop-blur-xl flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                    Bugünün kuyu kaydı henüz girilmedi
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    Gün sonu üretimini veya duruş sebebini tek dokunuşla ekleyebilirsiniz.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openQuickEntryFlow(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-[#070812] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Kuyu Gir</span>
                </button>
                <button
                  type="button"
                  onClick={() => openQuickEntryFlow(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Duruş Ekle</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissEveningReminder}
                  aria-label="Hatırlatmayı bugün için gizle"
                  title="Bugün gizle"
                  className="w-8 h-8 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Client-Lock Banner */}
          {isClientLock && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl border border-[#3B82F6]/30 bg-[#3B82F6]/10 text-[#1D4ED8] dark:text-[#93C5FD] text-xs font-semibold flex items-center justify-between gap-2">
              <span>🏢 Müşteri Proje Takip Ekranı · Sadece bu proje görüntülenir</span>
            </div>
          )}

          {/* Active Live Drilling Banner */}
          {hasActiveLiveBanner && store.liveTimer && (
            <button
              type="button"
              onClick={() => {
                setTimerCtx({ projectId: store.liveTimer?.projectId ?? null });
                handleNavigate('timer');
              }}
              className="w-full mb-4 px-4 py-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/[0.12] hover:bg-emerald-500/[0.18] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10D98B] animate-pulse shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-emerald-800 dark:text-[#10D98B] truncate">
                    CANLI DELGİ AKTİF · {store.liveTimer.projectName || 'Aktif Proje'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    {store.liveTimer.wellIndex || 1}. Kuyu
                    {store.liveTimer.operator ? ` · ${store.liveTimer.operator}` : ''}
                    {store.liveTimer.paused ? ' · Duraklatıldı' : ''}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#10D98B] text-[#052E1C] shrink-0">
                İzle →
              </span>
            </button>
          )}

          {/* Tab Content with Smooth Entrance */}
          <div key={activeTab} className="dsm-tab-in">
            {activeTab === 'dashboard' && (
              <DashboardView
                store={store}
                onNavigate={handleNavigate}
                onOpenDetail={(pid) => setDetailPid(pid)}
                onOpenQuickEntry={() => openQuickEntryFlow(false)}
                onOpenReport={(pid, mode) =>
                  setReportModal({ open: true, projectId: pid, initialMode: mode })
                }
                onOpenTimer={handleOpenTimer}
              />
            )}

            {activeTab === 'projects' && (
              <div className="space-y-3">
                {store.isOperator && (
                  <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    🔒 Salt Okunur (Operatör) — Proje ekleme/silme yalnızca yönetici hesabına açıktır.
                  </div>
                )}
                <ProjectsView
                  store={store}
                  onOpenDetail={(pid) => setDetailPid(pid)}
                  onEditProject={handleEditProject}
                  onNewProject={() => {
                    setEditingProject(null);
                    handleNavigate('daily');
                  }}
                />
              </div>
            )}

            {activeTab === 'daily' && (
              <div className="space-y-3">
                {store.isOperator && (
                  <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    🔒 Salt Okunur (Operatör) — Kuyu girişleri Canlı Kronometre üzerinden otomatik kaydedilir.
                  </div>
                )}
                <DailyEntryView
                  store={store}
                  editingProject={editingProject}
                  onClearEditingProject={() => setEditingProject(null)}
                  onOpenAuth={() => setAuthOpen(true)}
                />
              </div>
            )}

            {activeTab === 'records' && (
              <div className="space-y-3">
                {store.isOperator && (
                  <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    🔒 Salt Okunur (Operatör) — Kayıt düzenleme ve silme yalnızca yönetici hesabına açıktır.
                  </div>
                )}
                <RecordsView store={store} onEditRecord={(rec) => setEditingRecord(rec)} />
              </div>
            )}

            {activeTab === 'compare' && (
              <CompareView store={store} onOpenDetail={(pid) => setDetailPid(pid)} />
            )}

            {activeTab === 'degisim' && (
              <div className="space-y-3">
                {!store.isAdmin && (
                  <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    🔒 Salt Okunur — Bakım ve kalibrasyon ayarları yalnızca yönetici tarafından değiştirilebilir.
                  </div>
                )}
                <MaintenanceView store={store} />
              </div>
            )}

            {activeTab === 'timer' && (
              <TimerView
                store={store}
                initialProjectId={timerCtx.projectId}
                initialDownPct={timerCtx.downPct}
                onBack={() => handleNavigate('dashboard')}
              />
            )}

            {activeTab === 'live' && <JeanLutzMonitorView store={store} />}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobil menü"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 dark:bg-[#0B0D18]/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className={`grid items-center ${
            mobileTabs.length === 5
              ? 'grid-cols-5'
              : mobileTabs.length === 4
                ? 'grid-cols-4'
                : mobileTabs.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
          }`}
        >
          {mobileTabs.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 min-h-[58px] transition-colors cursor-pointer ${
                  active
                    ? 'text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-full bg-[#3B82F6]" />
                )}
                <Icon className="w-5 h-5" />
                <span className="text-[10.5px] font-semibold tracking-tight leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Modals & Toast */}
      {sharedModalsAndToast}
    </div>
  );
}
