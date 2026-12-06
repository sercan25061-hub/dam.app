import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Lock,
  Moon,
  PlusCircle,
  Sun,
  Unlock,
  Upload,
  Wrench,
} from 'lucide-react';
import { CompareView } from './components/CompareView';
import { DailyEntryView } from './components/DailyEntryView';
import { DashboardView } from './components/DashboardView';
import { MaintenanceView } from './components/MaintenanceView';
import { AuthModal, EditRecordModal, QuickEntryModal, ReportModal } from './components/Modals';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { ProjectsView } from './components/ProjectsView';
import { RecordsView } from './components/RecordsView';
import { useDsmStore } from './hooks/useDsmStore';
import { DailyRecord, Project, TabId } from './types/dsm';
import { fmtDate } from './utils/dsmMath';

interface NavItem {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Özet', shortLabel: 'Özet', icon: LayoutDashboard },
  { id: 'projects', label: 'Projeler', shortLabel: 'Projeler', icon: FolderKanban },
  { id: 'daily', label: 'Veri Girişi', shortLabel: 'Giriş', icon: PlusCircle },
  { id: 'records', label: 'Kayıtlar', shortLabel: 'Kayıtlar', icon: ListChecks },
  { id: 'compare', label: 'Karşılaştırma', shortLabel: 'Kıyas', icon: BarChart3 },
  { id: 'degisim', label: 'Bakım & Keçe', shortLabel: 'Bakım', icon: Wrench },
];

const MOBILE_TABS: TabId[] = ['dashboard', 'projects', 'daily', 'records', 'degisim'];

export default function App() {
  const store = useDsmStore();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [detailPid, setDetailPid] = useState<number | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editingRecord, setEditingRecord] = useState<DailyRecord | null>(null);
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [reportModal, setReportModal] = useState<{ open: boolean; projectId?: number }>({
    open: false,
  });

  const mainRef = useRef<HTMLDivElement>(null);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleNavigate = (tab: TabId) => {
    setActiveTab(tab);
    if (mainRef.current) mainRef.current.scrollTop = 0;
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

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-[#090D16] text-slate-900 dark:text-slate-50 transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0E1422] sticky top-0 h-screen">
        {/* Brand */}
        <div className="h-16 px-5 flex items-center border-b border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={handleLogoTap}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-display font-extrabold text-xs tracking-tight flex items-center justify-center shrink-0">
              DSM
            </div>
            <div className="min-w-0">
              <div className="font-display font-extrabold text-base tracking-tight text-slate-900 dark:text-white leading-none">
                Aydın Jeoteknik
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                Saha Takip Sistemi
              </div>
            </div>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Ana menü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Controls: Theme, Backup, Admin */}
        <div className="p-3.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
          {/* Theme Segmented Control */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70"
            role="group"
            aria-label="Görünüm teması"
          >
            <button
              type="button"
              onClick={() => store.setTheme('light')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                store.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Gündüz</span>
            </button>
            <button
              type="button"
              onClick={() => store.setTheme('dark')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                store.theme === 'dark'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Karanlık</span>
            </button>
          </div>

          {/* Backup Controls (Admin Only) */}
          {store.isAdmin && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={store.exportBackup}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Yedekle</span>
              </button>
              <label className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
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
          )}

          {/* Admin Auth Button */}
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              store.isAdmin
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {store.isAdmin ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{store.isAdmin ? 'Yönetici Aktif' : 'Yönetici Girişi'}</span>
            </span>
            <span className="text-[11px] opacity-75">{store.isAdmin ? 'Çıkış' : 'Kilitli'}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/85 dark:bg-[#0E1422]/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Mobile Brand / Desktop Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleLogoTap}
              className="lg:hidden font-display font-extrabold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              DSM
            </button>
            <span className="lg:hidden text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden lg:inline text-slate-400 dark:text-slate-500 font-medium">
                DSM
              </span>
              <span
                className="hidden lg:inline text-slate-300 dark:text-slate-700"
                aria-hidden="true"
              >
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNavMeta.label}
              </span>
              <span
                className="hidden sm:inline text-slate-300 dark:text-slate-700"
                aria-hidden="true"
              >
                ·
              </span>
              <span className="hidden sm:inline font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {fmtDate(new Date())}
              </span>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile / Tablet Backup & Restore (Admin Only) */}
            {store.isAdmin && (
              <div className="flex lg:hidden items-center gap-1.5">
                <button
                  type="button"
                  onClick={store.exportBackup}
                  title="Yedek İndir (.json)"
                  aria-label="Yedek İndir"
                  className="inline-flex items-center gap-1.5 px-2.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">Yedekle</span>
                </button>
                <label
                  title="Eski Yedeği Yükle (.json)"
                  aria-label="Eski Yedeği Yükle"
                  className="inline-flex items-center gap-1.5 px-2.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Yükle</span>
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
            )}

            {/* Mobile Compare Shortcut */}
            <button
              type="button"
              onClick={() => handleNavigate('compare')}
              aria-label="Proje Karşılaştırma"
              className={`lg:hidden w-10 h-10 rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                activeTab === 'compare'
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={store.toggleTheme}
              aria-label={store.theme === 'dark' ? 'Gündüz moduna geç' : 'Karanlık moda geç'}
              title={store.theme === 'dark' ? 'Gündüz (Saha) Modu' : 'Karanlık (Gece) Modu'}
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              {store.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Mobile Admin Lock */}
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              aria-label="Yönetici Girişi"
              className={`lg:hidden w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                store.isAdmin
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
              }`}
            >
              {store.isAdmin ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main
          ref={mainRef}
          className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10"
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              store={store}
              onNavigate={handleNavigate}
              onOpenDetail={(pid) => setDetailPid(pid)}
              onOpenQuickEntry={() => setQuickEntryOpen(true)}
              onOpenReport={(pid) => setReportModal({ open: true, projectId: pid })}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              store={store}
              onOpenDetail={(pid) => setDetailPid(pid)}
              onEditProject={handleEditProject}
              onNewProject={() => {
                setEditingProject(null);
                handleNavigate('daily');
              }}
            />
          )}

          {activeTab === 'daily' && (
            <DailyEntryView
              store={store}
              editingProject={editingProject}
              onClearEditingProject={() => setEditingProject(null)}
              onOpenAuth={() => setAuthOpen(true)}
            />
          )}

          {activeTab === 'records' && (
            <RecordsView store={store} onEditRecord={(rec) => setEditingRecord(rec)} />
          )}

          {activeTab === 'compare' && (
            <CompareView store={store} onOpenDetail={(pid) => setDetailPid(pid)} />
          )}

          {activeTab === 'degisim' && <MaintenanceView store={store} />}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (compact 60px height) */}
      <nav
        aria-label="Mobil menü"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/92 dark:bg-[#0E1422]/92 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center px-1"
      >
        {MOBILE_TABS.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavigate(id)}
              className={`flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] transition-colors cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Detail Overlay & Modals */}
      <ProjectDetailModal
        projectId={detailPid}
        store={store}
        onClose={() => setDetailPid(null)}
        onOpenReport={(pid) => setReportModal({ open: true, projectId: pid })}
      />

      <QuickEntryModal
        open={quickEntryOpen}
        store={store}
        onClose={() => setQuickEntryOpen(false)}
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
        store={store}
        onClose={() => setReportModal({ open: false })}
      />

      {/* Toast Notification */}
      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-xl border border-slate-800 dark:border-slate-200 whitespace-nowrap max-w-[92vw] truncate"
        >
          {store.toast}
        </div>
      )}
    </div>
  );
}
