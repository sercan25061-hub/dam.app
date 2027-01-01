export interface Project {
  id: number;
  company: string;
  city?: string;
  district?: string;
  neighborhood?: string;
  ada?: string;
  parsel?: string;
  date?: string;
  cementPerWell: number;
  wellCount: number;
  totalCement?: number;
  scRatio?: string;
  diameter?: string | number;
  depth?: string | number;
  createdAt?: string;
}

export interface DailyRecord {
  id: number;
  projectId: number;
  wells?: number;
  wellsDate?: string;
  siloCement?: number;
  siloDate?: string;
  operator?: string;
  date?: string;
  note?: string;
}

export interface DowntimeLog {
  id: number;
  date: string;
  reason: string;
  hours?: number;
  note?: string;
  projectId?: number;
}

export interface DegisimRecord {
  id: number;
  date: string;
  gunSure?: number;
  kece: string;
  kullanimKuyu?: number;
  kuyuOAnda?: number;
  toplamHedef?: number;
  type: 'piston' | 'mil' | string;
}

export interface MaintSettings {
  current: number;
  last: number;
  interval: number;
  kgPerMin?: number;
  pumpRateMode?: 'kg' | 'liter';
  literPerMin?: number;
  rpm?: number;
  bladeCount?: number;
  injectionDownPct?: number;
  workStart?: string;
  lunchStart?: string;
  lunchEnd?: string;
  workEnd?: string;
  workSunday?: boolean;
}

export interface SantralSettings {
  current: number;
  last: number;
  interval: number;
}

export interface MaintHistoryItem {
  id: number;
  date: string;
  hour: number;
  type: 'generator' | 'santral' | string;
}

export interface DsmStoreData {
  version: number;
  exportedAt?: string;
  projects: Project[];
  dailyRecords: DailyRecord[];
  downtimeLogs: DowntimeLog[];
  degisimRecords: DegisimRecord[];
  maintSettings: MaintSettings;
  santralSettings: SantralSettings;
  maintHistory: MaintHistoryItem[];
  timerLogs: unknown[];
  pdfArchive: unknown[];
  trash: unknown[];
}

export type TabId =
  | 'dashboard'
  | 'projects'
  | 'daily'
  | 'records'
  | 'compare'
  | 'degisim'
  | 'pump'
  | 'live';

export interface FuelPrice {
  city: string;
  brand: string;
  diesel: number;
  gasoline?: number;
  lpg?: number;
  date: string;
  source?: string;
}

export interface WeatherDay {
  date: string;
  code: number;
  max: number;
  min: number;
  rainPct: number;
  wind: number;
}
