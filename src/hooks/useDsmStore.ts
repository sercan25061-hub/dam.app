import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DailyRecord,
  DegisimRecord,
  DegisimType,
  MaintHistoryItem,
  MaintSettings,
  PhotosMap,
  Project,
  SantralSettings,
  ThemeMode,
} from '../types/dsm';
import {
  getFirstRecordDate,
  getLastDegisim,
  getLocalTodayStr,
  getWellsBetween,
  getWellsUpToDate,
  round1,
  roundHours,
  wellsToHours,
} from '../utils/dsmMath';
import { downloadBlob } from '../utils/pdfExport';

const FB_DB_URL = 'https://dsm-aydin-default-rtdb.firebaseio.com/dsm.json';

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export interface DsmStore {
  projects: Project[];
  dailyRecords: DailyRecord[];
  degisimRecords: DegisimRecord[];
  maintSettings: MaintSettings;
  santralSettings: SantralSettings;
  maintHistory: MaintHistoryItem[];
  photos: PhotosMap;
  activeProject: Project | null;
  selectedActiveProjectId: number | null;
  setSelectedActiveProjectId: (id: number | null) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  isAdmin: boolean;
  loginWithPin: (pin: string) => boolean;
  loginWithFaceId: () => Promise<boolean>;
  logoutAdmin: () => void;
  hasFaceIdCred: boolean;
  toast: string | null;
  notify: (msg: string) => void;
  addOrUpdateProject: (
    data: Omit<Project, 'id' | 'totalCement' | 'createdAt'>,
    editingId: number | null
  ) => void;
  deleteProject: (id: number) => void;
  addDailyRecord: (params: {
    projectId: number;
    wells: number;
    wellsDate: string | null;
    siloCement: number;
    siloDate: string | null;
    overwriteIndex?: number;
  }) => { duplicateIndex: number } | { saved: true; addedHours: number; overwritten: boolean };
  updateDailyRecord: (
    id: number,
    data: {
      projectId: number;
      wells: number;
      wellsDate: string | null;
      siloCement: number;
      siloDate: string | null;
    }
  ) => void;
  deleteDailyRecord: (id: number) => void;
  updateMaintSettings: (next: Partial<MaintSettings>) => void;
  updateSantralSettings: (next: Partial<SantralSettings>) => void;
  completeMaintenance: (type: 'jenerator' | 'santral') => void;
  addDegisimRecord: (type: DegisimType, date: string, kece: string) => void;
  deleteDegisimRecord: (id: number) => void;
  addProjectPhotos: (pid: number, files: FileList) => void;
  deleteProjectPhoto: (pid: number, index: number) => void;
  exportBackup: () => void;
  importBackup: (file: File) => void;
}

export function useDsmStore(): DsmStore {
  const [projects, setProjects] = useState<Project[]>(() => readLS<Project[]>('dsm_projects', []));
  const [dailyRecords, setDailyRecords] = useState<DailyRecord[]>(() =>
    readLS<DailyRecord[]>('dsm_records', [])
  );
  const [degisimRecords, setDegisimRecords] = useState<DegisimRecord[]>(() =>
    readLS<DegisimRecord[]>('dsm_degisim', [])
  );
  const [maintSettings, setMaintSettings] = useState<MaintSettings>(() => {
    const saved = readLS<Partial<MaintSettings>>('dsm_maint', {});
    return {
      current: Number(saved.current) || 0,
      last: Number(saved.last) || 0,
      interval: Number(saved.interval) || 200,
      kgPerMin: Number(saved.kgPerMin) || 68,
    };
  });
  const [santralSettings, setSantralSettings] = useState<SantralSettings>(() => {
    const saved = readLS<Partial<SantralSettings>>('dsm_santral', {});
    return {
      current: Number(saved.current) || 0,
      last: Number(saved.last) || 0,
      interval: Number(saved.interval) || 200,
    };
  });
  const [maintHistory, setMaintHistory] = useState<MaintHistoryItem[]>(() =>
    readLS<MaintHistoryItem[]>('dsm_mhist', [])
  );
  const [photos, setPhotos] = useState<PhotosMap>(() => readLS<PhotosMap>('dsm_photos', {}));

  const [selectedActiveProjectId, setSelectedActiveProjectIdState] = useState<number | null>(() => {
    const raw = localStorage.getItem('dsm_active_proj');
    return raw ? parseInt(raw, 10) : null;
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('dsm_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [isAdmin, setIsAdmin] = useState<boolean>(() => localStorage.getItem('dsm_admin') === '1');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastFbJsonRef = useRef<string | null>(null);

  const stateRef = useRef({
    projects,
    dailyRecords,
    degisimRecords,
    maintSettings,
    santralSettings,
    maintHistory,
  });
  stateRef.current = {
    projects,
    dailyRecords,
    degisimRecords,
    maintSettings,
    santralSettings,
    maintHistory,
  };

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Theme application
  const applyThemeDom = useCallback((mode: ThemeMode) => {
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('dsm_theme', mode);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#090D16' : '#F4F6F9');
  }, []);

  useEffect(() => {
    applyThemeDom(theme);
  }, [theme, applyThemeDom]);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      notify(mode === 'light' ? 'Gündüz (Saha) modu aktif' : 'Karanlık (Gece) modu aktif');
    },
    [notify]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      notify(next === 'light' ? 'Gündüz (Saha) modu aktif' : 'Karanlık (Gece) modu aktif');
      return next;
    });
  }, [notify]);

  const setSelectedActiveProjectId = useCallback((id: number | null) => {
    setSelectedActiveProjectIdState(id);
    if (id) localStorage.setItem('dsm_active_proj', String(id));
    else localStorage.removeItem('dsm_active_proj');
  }, []);

  // Persist to localStorage & Firebase RTDB
  const persistSnapshot = useCallback(
    (snap: {
      projects: Project[];
      dailyRecords: DailyRecord[];
      degisimRecords: DegisimRecord[];
      maintSettings: MaintSettings;
      santralSettings: SantralSettings;
      maintHistory: MaintHistoryItem[];
    }) => {
      try {
        localStorage.setItem('dsm_projects', JSON.stringify(snap.projects));
        localStorage.setItem('dsm_records', JSON.stringify(snap.dailyRecords));
        localStorage.setItem('dsm_degisim', JSON.stringify(snap.degisimRecords));
        localStorage.setItem('dsm_maint', JSON.stringify(snap.maintSettings));
        localStorage.setItem('dsm_santral', JSON.stringify(snap.santralSettings));
        localStorage.setItem('dsm_mhist', JSON.stringify(snap.maintHistory));
      } catch {
        // Storage quota ignored
      }

      const payload = JSON.stringify({
        projects: snap.projects,
        records: snap.dailyRecords,
        degisim: snap.degisimRecords,
        maint: snap.maintSettings,
        santral: snap.santralSettings,
        maintHistory: snap.maintHistory,
      });
      lastFbJsonRef.current = payload;

      fetch(FB_DB_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      }).catch(() => {
        // Offline graceful fallback
      });
    },
    []
  );

  // Firebase RTDB polling
  useEffect(() => {
    let active = true;

    const poll = () => {
      fetch(FB_DB_URL)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data) return;
          const np: Project[] = Array.isArray(data.projects) ? data.projects : [];
          const nr: DailyRecord[] = Array.isArray(data.records) ? data.records : [];
          const nd: DegisimRecord[] = Array.isArray(data.degisim) ? data.degisim : [];
          const nm: MaintSettings = {
            current: Number(data.maint?.current) || 0,
            last: Number(data.maint?.last) || 0,
            interval: Number(data.maint?.interval) || 200,
            kgPerMin: Number(data.maint?.kgPerMin) || stateRef.current.maintSettings.kgPerMin || 68,
          };
          const ns: SantralSettings = {
            current: Number(data.santral?.current) || 0,
            last: Number(data.santral?.last) || 0,
            interval: Number(data.santral?.interval) || 200,
          };
          const nh: MaintHistoryItem[] = Array.isArray(data.maintHistory) ? data.maintHistory : [];

          const fbStr = JSON.stringify(data);
          if (fbStr === lastFbJsonRef.current) return;
          lastFbJsonRef.current = fbStr;

          if (np.length === 0 && nr.length === 0 && stateRef.current.projects.length > 0) {
            persistSnapshot(stateRef.current);
            return;
          }

          setProjects(np);
          setDailyRecords(nr);
          setDegisimRecords(nd);
          setMaintSettings(nm);
          setSantralSettings(ns);
          setMaintHistory(nh);

          try {
            localStorage.setItem('dsm_projects', JSON.stringify(np));
            localStorage.setItem('dsm_records', JSON.stringify(nr));
            localStorage.setItem('dsm_degisim', JSON.stringify(nd));
            localStorage.setItem('dsm_maint', JSON.stringify(nm));
            localStorage.setItem('dsm_santral', JSON.stringify(ns));
            localStorage.setItem('dsm_mhist', JSON.stringify(nh));
          } catch {
            // ignore
          }
        })
        .catch(() => {
          // Offline or unreachable
        });
    };

    poll();
    const timer = window.setInterval(poll, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [persistSnapshot]);

  const activeProject = useMemo(() => {
    if (!projects.length) return null;
    if (selectedActiveProjectId) {
      const found = projects.find((p) => p.id === selectedActiveProjectId);
      if (found) return found;
    }
    return projects[projects.length - 1];
  }, [projects, selectedActiveProjectId]);

  // Auth
  const loginWithPin = useCallback(
    (pin: string): boolean => {
      const expected = localStorage.getItem('dsm_admin_pw') || '8096';
      if (pin === expected) {
        setIsAdmin(true);
        localStorage.setItem('dsm_admin', '1');
        notify('Yönetici modu aktif');
        return true;
      }
      return false;
    },
    [notify]
  );

  const hasFaceIdCred = useMemo(
    () => typeof window !== 'undefined' && Boolean(window.PublicKeyCredential && localStorage.getItem('dsm_wa_cred')),
    []
  );

  const loginWithFaceId = useCallback(async (): Promise<boolean> => {
    const savedRaw = localStorage.getItem('dsm_wa_cred');
    if (!window.PublicKeyCredential || !savedRaw) return false;
    try {
      const rawId = Uint8Array.from(atob(savedRaw), (c) => c.charCodeAt(0));
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ type: 'public-key', id: rawId }],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      setIsAdmin(true);
      localStorage.setItem('dsm_admin', '1');
      notify('Face ID ile giriş yapıldı');
      return true;
    } catch {
      notify('Face ID doğrulaması başarısız');
      return false;
    }
  }, [notify]);

  const logoutAdmin = useCallback(() => {
    setIsAdmin(false);
    localStorage.removeItem('dsm_admin');
    notify('Yönetici oturumu kapatıldı');
  }, [notify]);

  // Project CRUD
  const addOrUpdateProject = useCallback(
    (data: Omit<Project, 'id' | 'totalCement' | 'createdAt'>, editingId: number | null) => {
      const cur = stateRef.current;
      let nextProjects: Project[];
      if (editingId) {
        nextProjects = cur.projects.map((p) =>
          p.id === editingId
            ? {
                ...p,
                ...data,
                totalCement: data.cementPerWell * data.wellCount,
              }
            : p
        );
        notify('Proje güncellendi');
      } else {
        const newId = Date.now();
        const created: Project = {
          id: newId,
          ...data,
          totalCement: data.cementPerWell * data.wellCount,
          createdAt: new Date().toISOString(),
        };
        nextProjects = [...cur.projects, created];
        setSelectedActiveProjectId(newId);
        notify('Yeni proje eklendi');
      }
      setProjects(nextProjects);
      persistSnapshot({ ...cur, projects: nextProjects });
    },
    [notify, persistSnapshot, setSelectedActiveProjectId]
  );

  const deleteProject = useCallback(
    (id: number) => {
      const cur = stateRef.current;
      const nextProjects = cur.projects.filter((p) => p.id !== id);
      const nextRecords = cur.dailyRecords.filter((r) => r.projectId !== id);
      if (selectedActiveProjectId === id) {
        setSelectedActiveProjectId(null);
      }
      setProjects(nextProjects);
      setDailyRecords(nextRecords);
      persistSnapshot({ ...cur, projects: nextProjects, dailyRecords: nextRecords });
      notify('Proje silindi');
    },
    [notify, persistSnapshot, selectedActiveProjectId, setSelectedActiveProjectId]
  );

  // Daily Record CRUD
  const addDailyRecord = useCallback(
    (params: {
      projectId: number;
      wells: number;
      wellsDate: string | null;
      siloCement: number;
      siloDate: string | null;
      overwriteIndex?: number;
    }) => {
      const cur = stateRef.current;
      const { projectId, wells, wellsDate, siloCement, siloDate, overwriteIndex } = params;

      if (overwriteIndex === undefined) {
        const dupIdx = cur.dailyRecords.findIndex((r) => {
          if (r.projectId !== projectId) return false;
          if (wells > 0 && r.wellsDate === wellsDate && (r.wells || 0) > 0) return true;
          if (siloCement > 0 && r.siloDate === siloDate && (r.siloCement || 0) > 0) return true;
          return false;
        });
        if (dupIdx !== -1) {
          return { duplicateIndex: dupIdx };
        }
      }

      let nextRecords = [...cur.dailyRecords];
      let nextMaint = { ...cur.maintSettings };
      let nextSantral = { ...cur.santralSettings };
      let overwritten = false;

      if (overwriteIndex !== undefined && nextRecords[overwriteIndex]) {
        const delRec = nextRecords[overwriteIndex];
        if (delRec.wells && delRec.wells > 0) {
          const subH = wellsToHours(delRec.wells, delRec.projectId, cur.projects, nextMaint);
          nextMaint.current = roundHours(nextMaint.current - subH);
          nextSantral.current = roundHours(nextSantral.current - subH);
        }
        nextRecords.splice(overwriteIndex, 1);
        overwritten = true;
      }

      const newRec: DailyRecord = {
        id: Date.now(),
        projectId,
        wells: wells || null,
        wellsDate: wells ? wellsDate : null,
        siloCement: siloCement || null,
        siloDate: siloCement ? siloDate : null,
        date: new Date().toISOString(),
      };
      nextRecords.push(newRec);

      let addedHours = 0;
      if (wells > 0) {
        const addH = wellsToHours(wells, projectId, cur.projects, nextMaint);
        addedHours = round1(addH);
        nextMaint.current = roundHours(nextMaint.current + addH);
        nextSantral.current = roundHours(nextSantral.current + addH);
      }

      setDailyRecords(nextRecords);
      setMaintSettings(nextMaint);
      setSantralSettings(nextSantral);
      persistSnapshot({
        ...cur,
        dailyRecords: nextRecords,
        maintSettings: nextMaint,
        santralSettings: nextSantral,
      });

      notify(
        `Kayıt ${overwritten ? 'güncellendi' : 'eklendi'}${addedHours > 0 ? ` (+${addedHours}h)` : ''}`
      );
      return { saved: true as const, addedHours, overwritten };
    },
    [notify, persistSnapshot]
  );

  const updateDailyRecord = useCallback(
    (
      id: number,
      data: {
        projectId: number;
        wells: number;
        wellsDate: string | null;
        siloCement: number;
        siloDate: string | null;
      }
    ) => {
      const cur = stateRef.current;
      const idx = cur.dailyRecords.findIndex((r) => r.id === id);
      if (idx === -1) return;

      const existing = cur.dailyRecords[idx];
      const nextMaint = { ...cur.maintSettings };
      const nextSantral = { ...cur.santralSettings };

      const oldH = wellsToHours(existing.wells || 0, existing.projectId, cur.projects, nextMaint);
      const newH = wellsToHours(data.wells || 0, data.projectId, cur.projects, nextMaint);
      const diffH = newH - oldH;
      if (diffH !== 0) {
        nextMaint.current = roundHours(nextMaint.current + diffH);
        nextSantral.current = roundHours(nextSantral.current + diffH);
      }

      const nextRecords = cur.dailyRecords.map((r) =>
        r.id === id
          ? {
              ...r,
              projectId: data.projectId,
              wells: data.wells || null,
              wellsDate: data.wells ? data.wellsDate : null,
              siloCement: data.siloCement || null,
              siloDate: data.siloCement ? data.siloDate : null,
            }
          : r
      );

      setDailyRecords(nextRecords);
      setMaintSettings(nextMaint);
      setSantralSettings(nextSantral);
      persistSnapshot({
        ...cur,
        dailyRecords: nextRecords,
        maintSettings: nextMaint,
        santralSettings: nextSantral,
      });
      notify('Kayıt güncellendi');
    },
    [notify, persistSnapshot]
  );

  const deleteDailyRecord = useCallback(
    (id: number) => {
      const cur = stateRef.current;
      const delRec = cur.dailyRecords.find((r) => r.id === id);
      const nextMaint = { ...cur.maintSettings };
      const nextSantral = { ...cur.santralSettings };

      if (delRec && delRec.wells && delRec.wells > 0) {
        const subH = wellsToHours(delRec.wells, delRec.projectId, cur.projects, nextMaint);
        nextMaint.current = roundHours(nextMaint.current - subH);
        nextSantral.current = roundHours(nextSantral.current - subH);
      }

      const nextRecords = cur.dailyRecords.filter((r) => r.id !== id);
      setDailyRecords(nextRecords);
      setMaintSettings(nextMaint);
      setSantralSettings(nextSantral);
      persistSnapshot({
        ...cur,
        dailyRecords: nextRecords,
        maintSettings: nextMaint,
        santralSettings: nextSantral,
      });
      notify('Kayıt silindi');
    },
    [notify, persistSnapshot]
  );

  // Maintenance settings
  const updateMaintSettings = useCallback(
    (next: Partial<MaintSettings>) => {
      const cur = stateRef.current;
      const merged: MaintSettings = {
        current: next.current !== undefined ? roundHours(next.current) : cur.maintSettings.current,
        last: next.last !== undefined ? roundHours(next.last) : cur.maintSettings.last,
        interval: next.interval !== undefined ? Math.max(1, next.interval) : cur.maintSettings.interval,
        kgPerMin: next.kgPerMin !== undefined && next.kgPerMin > 0 ? next.kgPerMin : cur.maintSettings.kgPerMin,
      };
      setMaintSettings(merged);
      persistSnapshot({ ...cur, maintSettings: merged });
    },
    [persistSnapshot]
  );

  const updateSantralSettings = useCallback(
    (next: Partial<SantralSettings>) => {
      const cur = stateRef.current;
      const merged: SantralSettings = {
        current: next.current !== undefined ? roundHours(next.current) : cur.santralSettings.current,
        last: next.last !== undefined ? roundHours(next.last) : cur.santralSettings.last,
        interval: next.interval !== undefined ? Math.max(1, next.interval) : cur.santralSettings.interval,
      };
      setSantralSettings(merged);
      persistSnapshot({ ...cur, santralSettings: merged });
    },
    [persistSnapshot]
  );

  const completeMaintenance = useCallback(
    (type: 'jenerator' | 'santral') => {
      const cur = stateRef.current;
      const isJen = type === 'jenerator';
      const hour = isJen ? cur.maintSettings.current : cur.santralSettings.current;
      const nextMaint = isJen ? { ...cur.maintSettings, last: hour } : cur.maintSettings;
      const nextSantral = !isJen ? { ...cur.santralSettings, last: hour } : cur.santralSettings;
      const nextHistory: MaintHistoryItem[] = [
        { id: Date.now(), type, date: getLocalTodayStr(), hour },
        ...cur.maintHistory,
      ];

      setMaintSettings(nextMaint);
      setSantralSettings(nextSantral);
      setMaintHistory(nextHistory);
      persistSnapshot({
        ...cur,
        maintSettings: nextMaint,
        santralSettings: nextSantral,
        maintHistory: nextHistory,
      });
      notify(`${isJen ? 'Jeneratör' : 'Santral'} bakımı kaydedildi (${hour}h)`);
    },
    [notify, persistSnapshot]
  );

  // Seal replacements
  const addDegisimRecord = useCallback(
    (type: DegisimType, date: string, kece: string) => {
      const cur = stateRef.current;
      const last = getLastDegisim(type, cur.degisimRecords);
      const refDate = last ? last.date : getFirstRecordDate(cur.dailyRecords);
      const gunSure = refDate
        ? Math.floor((new Date(date).getTime() - new Date(refDate).getTime()) / 86400000)
        : null;

      const rec: DegisimRecord = {
        id: Date.now(),
        type,
        date,
        kuyuOAnda: getWellsUpToDate(date, cur.dailyRecords),
        toplamHedef: cur.projects.reduce((s, p) => s + p.wellCount, 0),
        kullanimKuyu: getWellsBetween(type, date, cur.dailyRecords, cur.degisimRecords),
        gunSure,
        kece: kece.trim(),
      };
      const nextDegisim = [...cur.degisimRecords, rec];
      setDegisimRecords(nextDegisim);
      persistSnapshot({ ...cur, degisimRecords: nextDegisim });
      notify('Keçe değişim kaydı eklendi');
    },
    [notify, persistSnapshot]
  );

  const deleteDegisimRecord = useCallback(
    (id: number) => {
      const cur = stateRef.current;
      const nextDegisim = cur.degisimRecords.filter((r) => r.id !== id);
      setDegisimRecords(nextDegisim);
      persistSnapshot({ ...cur, degisimRecords: nextDegisim });
      notify('Değişim kaydı silindi');
    },
    [notify, persistSnapshot]
  );

  // Photos
  const addProjectPhotos = useCallback(
    (pid: number, files: FileList) => {
      const fileArr = Array.from(files);
      if (!fileArr.length) return;
      Promise.all(
        fileArr.map(
          (file) =>
            new Promise<{ data: string; date: string; name: string }>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  data: String(reader.result || ''),
                  date: new Date().toISOString(),
                  name: file.name,
                });
              reader.onerror = reject;
              reader.readAsDataURL(file);
            })
        )
      )
        .then((loaded) => {
          setPhotos((prev) => {
            const next = { ...prev, [pid]: [...(prev[pid] || []), ...loaded] };
            try {
              localStorage.setItem('dsm_photos', JSON.stringify(next));
            } catch {
              notify('Depolama alanı dolu');
            }
            return next;
          });
          notify(`${loaded.length} fotoğraf eklendi`);
        })
        .catch(() => notify('Fotoğraf yüklenemedi'));
    },
    [notify]
  );

  const deleteProjectPhoto = useCallback(
    (pid: number, index: number) => {
      setPhotos((prev) => {
        const list = [...(prev[pid] || [])];
        list.splice(index, 1);
        const next = { ...prev, [pid]: list };
        try {
          localStorage.setItem('dsm_photos', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      notify('Fotoğraf silindi');
    },
    [notify]
  );

  // Backup Export / Import
  const exportBackup = useCallback(() => {
    const cur = stateRef.current;
    const data = {
      version: 5,
      exportedAt: new Date().toISOString(),
      projects: cur.projects,
      dailyRecords: cur.dailyRecords,
      degisimRecords: cur.degisimRecords,
      maintSettings: cur.maintSettings,
      santralSettings: cur.santralSettings,
      maintHistory: cur.maintHistory,
      photos,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const filename = `DSM_Yedek_${new Date().toLocaleDateString('tr-TR').replace(/\./g, '-')}.json`;
    downloadBlob(filename, blob, notify, 'Yedek');
  }, [notify, photos]);

  const importBackup = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(String(e.target?.result || ''));
          if (!Array.isArray(data.projects) || !Array.isArray(data.dailyRecords)) {
            notify('Geçersiz yedek dosyası');
            return;
          }
          const nextProjects: Project[] = data.projects;
          const nextRecords: DailyRecord[] = data.dailyRecords;
          const nextDegisim: DegisimRecord[] = data.degisimRecords || [];
          const nextMaint: MaintSettings = {
            current: Number(data.maintSettings?.current) || 0,
            last: Number(data.maintSettings?.last) || 0,
            interval: Number(data.maintSettings?.interval) || 200,
            kgPerMin: Number(data.maintSettings?.kgPerMin) || 68,
          };
          const nextSantral: SantralSettings = {
            current: Number(data.santralSettings?.current) || 0,
            last: Number(data.santralSettings?.last) || 0,
            interval: Number(data.santralSettings?.interval) || 200,
          };
          const nextHist: MaintHistoryItem[] = data.maintHistory || [];

          setProjects(nextProjects);
          setDailyRecords(nextRecords);
          setDegisimRecords(nextDegisim);
          setMaintSettings(nextMaint);
          setSantralSettings(nextSantral);
          setMaintHistory(nextHist);

          if (data.photos) {
            setPhotos(data.photos);
            try {
              localStorage.setItem('dsm_photos', JSON.stringify(data.photos));
            } catch {
              // ignore
            }
          }

          persistSnapshot({
            projects: nextProjects,
            dailyRecords: nextRecords,
            degisimRecords: nextDegisim,
            maintSettings: nextMaint,
            santralSettings: nextSantral,
            maintHistory: nextHist,
          });
          notify(`Veriler yüklendi (${nextProjects.length} proje)`);
        } catch {
          notify('Dosya okunamadı');
        }
      };
      reader.readAsText(file);
    },
    [notify, persistSnapshot]
  );

  return {
    projects,
    dailyRecords,
    degisimRecords,
    maintSettings,
    santralSettings,
    maintHistory,
    photos,
    activeProject,
    selectedActiveProjectId,
    setSelectedActiveProjectId,
    theme,
    toggleTheme,
    setTheme,
    isAdmin,
    loginWithPin,
    loginWithFaceId,
    logoutAdmin,
    hasFaceIdCred,
    toast,
    notify,
    addOrUpdateProject,
    deleteProject,
    addDailyRecord,
    updateDailyRecord,
    deleteDailyRecord,
    updateMaintSettings,
    updateSantralSettings,
    completeMaintenance,
    addDegisimRecord,
    deleteDegisimRecord,
    addProjectPhotos,
    deleteProjectPhoto,
    exportBackup,
    importBackup,
  };
}
