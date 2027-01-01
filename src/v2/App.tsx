import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Database,
  FolderKanban,
  Gauge,
  Home,
  PlusCircle,
  Timer,
  Wrench,
} from 'lucide-react';
import type { DailyRecord, DowntimeLog, DsmStoreData, Project, TabId } from './types';
import { EMPTY_STORE, loadLocalStore, LS_KEYS, saveLocalStore } from './services/storage';
import { fetchFirebaseReadOnly } from './services/firebase';
import { BottomDock } from './components/ui/BottomDock';
import { Modal } from './components/ui/Modal';
import { DashboardScreen } from './screens/DashboardScreen';
import { ProjectsScreen } from './screens/ProjectsScreen';
import { ProjectDetailModal } from './screens/ProjectDetailModal';
import { DailyEntryScreen } from './screens/DailyEntryScreen';
import { RecordsScreen } from './screens/RecordsScreen';
import { CompareScreen } from './screens/CompareScreen';
import { MaintenanceScreen } from './screens/MaintenanceScreen';
import { PumpCalcScreen } from './screens/PumpCalcScreen';
import { LiveDrillScreen } from './screens/LiveDrillScreen';
import { BackupModal } from './screens/BackupModal';

const NAV_ITEMS: { id: TabId; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Özet', Icon: Home },
  { id: 'projects', label: 'Projeler', Icon: FolderKanban },
  { id: 'daily', label: 'Veri Giriş', Icon: PlusCircle },
  { id: 'records', label: 'Kayıtlar', Icon: ClipboardList },
  { id: 'compare', label: 'Karşılaştırma', Icon: BarChart3 },
  { id: 'degisim', label: 'Değişim & Bakım', Icon: Wrench },
  { id: 'pump', label: 'Debi & Hat', Icon: Gauge },
  { id: 'live', label: 'Canlı Delgi', Icon: Timer },
];

export default function App() {
  const [data, setData] = useState<DsmStoreData>(() => {
    const loc = loadLocalStore();
    return loc.projects.length ? loc : EMPTY_STORE;
  });
  const [sourceLabel, setSourceLabel] = useState('Yerel / Yükleniyor...');
  const [tab, setTab] = useState<TabId>('dashboard');
  const [selectedProjId, setSelectedProjId] = useState<number | null>(() => {
    const saved = Number(localStorage.getItem(LS_KEYS.activeProj));
    return saved || null;
  });
  const [detailProject, setDetailProject] = useState<Project | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [newTarget, setNewTarget] = useState('200');
  const [newCpw, setNewCpw] = useState('900');
  const [newDepth, setNewDepth] = useState('8');

  const refreshFirebase = async () => {
    const fb = await fetchFirebaseReadOnly();
    if (fb && fb.projects.length) {
      setData(fb);
      saveLocalStore(fb);
      setSourceLabel(`Firebase (Salt Okunur · ${fb.projects.length} proje)`);
    }
  };

  useEffect(() => {
    const loc = loadLocalStore();
    if (loc.projects.length) {
      setSourceLabel(`Yerel Önbellek (${loc.projects.length} proje)`);
    }
    refreshFirebase();
  }, []);

  const activeProject = useMemo(() => {
    if (!data.projects.length) return null;
    if (selectedProjId) {
      const hit = data.projects.find((p) => p.id === selectedProjId);
      if (hit) return hit;
    }
    return data.projects[data.projects.length - 1];
  }, [data.projects, selectedProjId]);

  const operators = useMemo(() => {
    const set = new Set<string>();
    for (const r of data.dailyRecords) {
      if (r.operator?.trim()) set.add(r.operator.trim());
    }
    return Array.from(set);
  }, [data.dailyRecords]);

  const handleSelectProject = (id: number) => {
    setSelectedProjId(id);
    try {
      localStorage.setItem(LS_KEYS.activeProj, String(id));
    } catch {
      // ignore
    }
  };

  const handleAddRecord = (rec: DailyRecord, dt?: DowntimeLog) => {
    setData((prev) => {
      const next: DsmStoreData = {
        ...prev,
        dailyRecords: [...prev.dailyRecords, rec],
        downtimeLogs: dt ? [...prev.downtimeLogs, dt] : prev.downtimeLogs,
      };
      saveLocalStore(next);
      return next;
    });
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim()) return;
    const p: Project = {
      id: Date.now(),
      company: newCompany.trim(),
      wellCount: Number(newTarget) || 100,
      cementPerWell: Number(newCpw) || 800,
      totalCement: (Number(newTarget) || 100) * (Number(newCpw) || 800),
      depth: newDepth,
      diameter: '60',
      scRatio: '1/1',
      city: 'Sakarya',
      district: 'Karasu',
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    setData((prev) => {
      const next = { ...prev, projects: [...prev.projects, p] };
      saveLocalStore(next);
      return next;
    });
    handleSelectProject(p.id);
    setNewCompany('');
    setNewProjOpen(false);
    setTab('projects');
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row" style={{ background: 'var(--dsm-bg)' }}>
      {/* MASAÜSTÜ SOL MENÜ */}
      <aside
        className="hidden lg:flex flex-col w-64 shrink-0 border-r border-white/[0.08] p-4 gap-5 sticky top-0 h-dvh"
        style={{ background: 'var(--dsm-bg-elevated)' }}
      >
        <div className="flex items-center gap-3 px-2">
          <img
            src="./icon.png"
            alt="AJ DSM"
            className="w-10 h-10 rounded-full object-cover border border-white/15"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight truncate">Aydın Jeoteknik</div>
            <div className="text-xs text-[var(--dsm-sky)] font-bold">DSM v2 · Temiz Mimari</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Ana menü">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  on ? 'dsm-btn-primary' : 'text-[var(--dsm-muted)] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setBackupOpen(true)}
          className="dsm-glass-card px-3.5 py-2.5 flex items-center gap-2.5 text-left text-xs font-bold cursor-pointer hover:border-white/25"
        >
          <Database className="w-4 h-4 text-[var(--dsm-emerald)] shrink-0" />
          <div className="min-w-0">
            <div className="truncate">Yedek &amp; Veri</div>
            <div className="text-[11px] text-[var(--dsm-muted)] truncate">{data.projects.length} proje</div>
          </div>
        </button>
      </aside>

      {/* ANA İÇERİK */}
      <main className="flex-1 min-w-0 p-3.5 sm:p-6 pb-28 lg:pb-10 max-w-6xl w-full mx-auto space-y-3.5">
        {/* Mobil hızlı araç şeridi (Debi & Hat, Karşılaştırma, Veri Giriş, Yedek) */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'compare' as TabId, label: 'Kıyas' },
            { id: 'pump' as TabId, label: 'Debi & Hat' },
            { id: 'daily' as TabId, label: 'Veri Giriş' },
          ].map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setTab(x.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-extrabold border shrink-0 cursor-pointer ${
                tab === x.id ? 'dsm-pill-hot' : 'border-white/15 bg-white/[0.04] text-[var(--dsm-text-soft)]'
              }`}
            >
              {x.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setBackupOpen(true)}
            className="px-3 py-1.5 rounded-full text-xs font-extrabold border border-white/15 bg-white/[0.04] text-[var(--dsm-emerald)] shrink-0 cursor-pointer"
          >
            Yedek ({data.projects.length})
          </button>
        </div>

        {tab === 'dashboard' && (
          <DashboardScreen
            data={data}
            activeProject={activeProject}
            onSelectProject={handleSelectProject}
            onNavigate={setTab}
            onOpenDetail={setDetailProject}
            onOpenBackup={() => setBackupOpen(true)}
          />
        )}
        {tab === 'projects' && (
          <ProjectsScreen
            data={data}
            onOpenDetail={setDetailProject}
            onCreateProject={() => setNewProjOpen(true)}
          />
        )}
        {tab === 'daily' && (
          <DailyEntryScreen
            projects={data.projects}
            activeProjectId={activeProject?.id || null}
            operators={operators}
            onAddRecord={handleAddRecord}
          />
        )}
        {tab === 'records' && <RecordsScreen data={data} />}
        {tab === 'compare' && <CompareScreen data={data} onOpenDetail={setDetailProject} />}
        {tab === 'degisim' && <MaintenanceScreen data={data} />}
        {tab === 'pump' && <PumpCalcScreen />}
        {tab === 'live' && <LiveDrillScreen activeProject={activeProject} records={data.dailyRecords} />}
      </main>

      {/* MOBİL YÜZEN ALT MENÜ */}
      <BottomDock active={tab} onSelect={setTab} />

      {/* MODALLAR */}
      {detailProject && (
        <ProjectDetailModal
          project={detailProject}
          records={data.dailyRecords}
          onClose={() => setDetailProject(null)}
          onAddEntry={() => {
            handleSelectProject(detailProject.id);
            setDetailProject(null);
            setTab('daily');
          }}
        />
      )}

      {backupOpen && (
        <BackupModal
          data={data}
          sourceLabel={sourceLabel}
          onImport={(d, label) => {
            setData(d);
            saveLocalStore(d);
            setSourceLabel(label);
          }}
          onRefreshFirebase={refreshFirebase}
          onClose={() => setBackupOpen(false)}
        />
      )}

      {newProjOpen && (
        <Modal title="Yeni Proje (Yerel Önizleme)" onClose={() => setNewProjOpen(false)}>
          <form onSubmit={handleCreateProject} className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-bold text-[var(--dsm-text-soft)]">Proje / Firma Adı</span>
              <input
                required
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Örn: Karasu Yeni Şantiye"
                className="dsm-input"
              />
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="font-bold text-[var(--dsm-text-soft)]">Hedef Kuyu</span>
                <input
                  type="number"
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="dsm-input tabnum"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[var(--dsm-text-soft)]">kg/Kuyu</span>
                <input
                  type="number"
                  value={newCpw}
                  onChange={(e) => setNewCpw(e.target.value)}
                  className="dsm-input tabnum"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[var(--dsm-text-soft)]">Derinlik (m)</span>
                <input
                  type="number"
                  value={newDepth}
                  onChange={(e) => setNewDepth(e.target.value)}
                  className="dsm-input tabnum"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button type="submit" className="dsm-btn-primary py-3 font-extrabold cursor-pointer">
                Projeyi Ekle
              </button>
              <button
                type="button"
                onClick={() => setNewProjOpen(false)}
                className="dsm-btn-outline py-3 font-extrabold cursor-pointer"
              >
                Vazgeç
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
