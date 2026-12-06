export interface Project {
  id: number;
  company: string;
  date: string;
  cementPerWell: number;
  wellCount: number;
  totalCement: number;
  scRatio?: string;
  diameter?: string;
  depth?: string;
  createdAt?: string;
}

export interface DailyRecord {
  id: number;
  projectId: number;
  wells: number | null;
  wellsDate: string | null;
  siloCement: number | null;
  siloDate: string | null;
  date: string;
}

export type DegisimType = 'piston' | 'mil';

export interface DegisimRecord {
  id: number;
  type: DegisimType;
  date: string;
  kuyuOAnda: number;
  toplamHedef: number;
  kullanimKuyu: number;
  gunSure: number | null;
  kece: string;
}

export interface MaintSettings {
  current: number;
  last: number;
  interval: number;
  kgPerMin: number;
}

export interface SantralSettings {
  current: number;
  last: number;
  interval: number;
}

export interface MaintHistoryItem {
  id: number;
  type: 'jenerator' | 'santral';
  date: string;
  hour: number;
}

export interface ProjectPhoto {
  data: string;
  date: string;
  name: string;
}

export type PhotosMap = Record<number, ProjectPhoto[]>;

export type TabId = 'dashboard' | 'projects' | 'daily' | 'records' | 'compare' | 'degisim';

export type ThemeMode = 'dark' | 'light';

export type BarMode = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ProjectETA {
  done: boolean;
  avgPerDay?: number;
  daysLeft?: number;
  dateText?: string;
}
