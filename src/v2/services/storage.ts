import type { DsmStoreData } from '../types';

export const LS_KEYS = {
  projects: 'dsm_projects',
  dailyRecords: 'dsm_records',
  downtimeLogs: 'dsm_downtime',
  degisimRecords: 'dsm_degisim',
  maintSettings: 'dsm_maint',
  santralSettings: 'dsm_santral',
  maintHistory: 'dsm_mhist',
  timerLogs: 'dsm_timer_logs',
  pdfArchive: 'dsm_pdf_archive',
  trash: 'dsm_trash',
  activeProj: 'dsm_active_proj',
} as const;

export const EMPTY_STORE: DsmStoreData = {
  version: 7,
  projects: [],
  dailyRecords: [],
  downtimeLogs: [],
  degisimRecords: [],
  maintSettings: {
    current: 0,
    last: 0,
    interval: 200,
    kgPerMin: 73.1,
    pumpRateMode: 'kg',
    literPerMin: 96.3,
    rpm: 36,
    bladeCount: 4,
    injectionDownPct: 50,
  },
  santralSettings: { current: 0, last: 0, interval: 20 },
  maintHistory: [],
  timerLogs: [],
  pdfArchive: [],
  trash: [],
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadLocalStore(): DsmStoreData {
  return {
    version: 7,
    projects: readJson(LS_KEYS.projects, []),
    dailyRecords: readJson(LS_KEYS.dailyRecords, []),
    downtimeLogs: readJson(LS_KEYS.downtimeLogs, []),
    degisimRecords: readJson(LS_KEYS.degisimRecords, []),
    maintSettings: { ...EMPTY_STORE.maintSettings, ...readJson(LS_KEYS.maintSettings, {}) },
    santralSettings: { ...EMPTY_STORE.santralSettings, ...readJson(LS_KEYS.santralSettings, {}) },
    maintHistory: readJson(LS_KEYS.maintHistory, []),
    timerLogs: readJson(LS_KEYS.timerLogs, []),
    pdfArchive: readJson(LS_KEYS.pdfArchive, []),
    trash: readJson(LS_KEYS.trash, []),
  };
}

export function saveLocalStore(data: DsmStoreData): void {
  try {
    localStorage.setItem(LS_KEYS.projects, JSON.stringify(data.projects || []));
    localStorage.setItem(LS_KEYS.dailyRecords, JSON.stringify(data.dailyRecords || []));
    localStorage.setItem(LS_KEYS.downtimeLogs, JSON.stringify(data.downtimeLogs || []));
    localStorage.setItem(LS_KEYS.degisimRecords, JSON.stringify(data.degisimRecords || []));
    localStorage.setItem(LS_KEYS.maintSettings, JSON.stringify(data.maintSettings || EMPTY_STORE.maintSettings));
    localStorage.setItem(LS_KEYS.santralSettings, JSON.stringify(data.santralSettings || EMPTY_STORE.santralSettings));
    localStorage.setItem(LS_KEYS.maintHistory, JSON.stringify(data.maintHistory || []));
    localStorage.setItem(LS_KEYS.timerLogs, JSON.stringify(data.timerLogs || []));
    localStorage.setItem(LS_KEYS.pdfArchive, JSON.stringify(data.pdfArchive || []));
    localStorage.setItem(LS_KEYS.trash, JSON.stringify(data.trash || []));
  } catch {
    // ignore quota errors
  }
}

function toArr<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v.filter(Boolean) as T[];
  if (v && typeof v === 'object') return Object.values(v).filter(Boolean) as T[];
  return [];
}

export function normalizeBackupJson(raw: unknown): DsmStoreData {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const maintRaw = (obj.maintSettings || obj.maint || {}) as Record<string, unknown>;
  const santralRaw = (obj.santralSettings || obj.santral || {}) as Record<string, unknown>;
  return {
    version: Number(obj.version) || 7,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined,
    projects: toArr(obj.projects),
    dailyRecords: toArr(obj.dailyRecords ?? obj.records),
    downtimeLogs: toArr(obj.downtimeLogs ?? obj.downtime),
    degisimRecords: toArr(obj.degisimRecords ?? obj.degisim),
    maintSettings: { ...EMPTY_STORE.maintSettings, ...maintRaw },
    santralSettings: { ...EMPTY_STORE.santralSettings, ...santralRaw },
    maintHistory: toArr(obj.maintHistory ?? obj.mhist),
    timerLogs: toArr(obj.timerLogs ?? obj.timerLogsV1),
    pdfArchive: toArr(obj.pdfArchive),
    trash: toArr(obj.trash),
  };
}

export function exportBackupJson(data: DsmStoreData): void {
  const payload = { ...data, version: 7, exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  a.href = url;
  a.download = `DSM_Yedek_${d.getDate()}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
