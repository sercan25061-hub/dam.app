export interface WellNote {
  note: string;
  issue: boolean;
  updatedAt: number;
}

export interface Project {
  id: number;
  company: string;
  name?: string;
  location?: string;
  city?: string;
  district?: string;
  neighborhood?: string;
  ada?: string;
  parsel?: string;
  date: string;
  cementPerWell: number;
  wellCount: number;
  totalCement: number;
  scRatio?: string;
  diameter?: string;
  wellDiameter?: string;
  depth?: string;
  wellDepth?: string;
  rigName?: string;
  wellNotes?: Record<string, WellNote>;
  createdAt?: string;
}

export interface DailyRecord {
  id: number;
  projectId: number;
  wells: number | null;
  wellsDate: string | null;
  siloCement: number | null;
  siloDate: string | null;
  operator?: string;
  addedBy?: 'admin' | 'operator' | string;
  date: string;
}

export type DowntimeReason =
  | 'cement'
  | 'breakdown'
  | 'pump_fault'
  | 'drill_weld'
  | 'gen_maint'
  | 'gen_fault'
  | 'plant_fault'
  | 'plant_maint'
  | 'site'
  | 'weather'
  | 'other';

export interface DowntimeLog {
  id: number;
  date: string;
  reason: DowntimeReason;
  hours?: number;
  note?: string;
  projectId?: number;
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

export type PumpRateMode = 'kg' | 'liter';

export interface MaintSettings {
  current: number;
  last: number;
  interval: number;
  kgPerMin: number;
  pumpRateMode?: PumpRateMode;
  literPerMin?: number;
  rpm?: number;
  bladeCount?: number;
  injectionDownPct?: number;
  workStart?: string;
  lunchStart?: string;
  lunchEnd?: string;
  workEnd?: string;
  workSunday?: boolean;
  rigName?: string;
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

export type TabId =
  | 'dashboard'
  | 'projects'
  | 'daily'
  | 'records'
  | 'compare'
  | 'degisim'
  | 'timer'
  | 'live';

export type UserRole = 'guest' | 'operator' | 'admin';

export type SyncStatus = 'synced' | 'syncing' | 'pending';

export type LiveTimerPhase =
  | 'idle'
  | 'down'
  | 'bottom_mix'
  | 'wait_up'
  | 'up'
  | 'moving'
  | 'done';

export interface LiveTimerState {
  active: boolean;
  controllerId?: string;
  sessionId?: number;
  sessionStartedAt?: number;
  startedBy?: string;
  projectId: number;
  projectName?: string;
  operator?: string;
  wellIndex: number;
  completedCount: number;
  phase: LiveTimerPhase;
  phaseStartMs?: number;
  paused?: boolean;
  pausedTotalMs?: number;
  pauseStartMs?: number;
  depthM?: number;
  diameterCm?: number;
  cementPerWellKg?: number;
  scRatio?: string;
  downPct?: number;
  bottomMixSec?: number;
  downTotalSec?: number | null;
  upTotalSec?: number | null;
  downSpeedMPerMin?: number | null;
  upSpeedMPerMin?: number | null;
  downSecPerMeter?: number | null;
  upSecPerMeter?: number | null;
  effectiveLiterPerMin?: number;
  effectiveKgPerMin?: number;
  rpm?: number;
  bladeCount?: number;
  brn?: number;
  brnLabel?: string;
  totalLiters?: number;
  pumpNotice?: string;
  updatedAt: number;
}

export interface TimerLogEntry {
  id: number;
  projectId?: number;
  projectName?: string;
  operator?: string;
  startedBy?: string;
  startedAt?: number;
  endedAt?: number | null;
  durationSec?: number;
  completedWells?: number;
  avgWellSec?: number;
  avgMoveSec?: number;
  totalMoveSec?: number;
  moveCount?: number;
  status?: string;
  depthM?: number;
  diameterCm?: number;
  cementPerWellKg?: number;
  scRatio?: string;
  downPct?: number;
  bottomMixSec?: number;
  effectiveLiterPerMin?: number;
  effectiveKgPerMin?: number;
  rpm?: number;
  bladeCount?: number;
  brn?: number;
  downSpeedMPerMin?: number | null;
  upSpeedMPerMin?: number | null;
  downTotalSec?: number | null;
  upTotalSec?: number | null;
  incX?: number;
  incY?: number;
}

export interface AccessLogGps {
  lat: number;
  lng: number;
  acc?: number;
  ts?: number;
}

export interface AccessLogEntry {
  _id?: string;
  ts: number;
  tag?: string;
  devId?: string;
  role?: string;
  action?: string;
  dev?: string;
  detail?: string;
  durSec?: number;
  gps?: AccessLogGps | null;
}

export interface OpLogEntry {
  _id?: string;
  ts: number;
  tag?: string;
  role?: string;
  dev?: string;
  kind?: string;
  summary?: string;
  detail?: string;
}

export type LiveDrillPhase = 'idle' | 'down' | 'bottom_mix' | 'up' | 'done';

export interface KellerTracePoint {
  depth: number;
  dosage: number;
  brn: number;
  di: number;
  speed: number;
  rpm: number;
  flow: number;
  phase: 'down' | 'bottom_mix' | 'up';
  elapsedSec: number;
  pressureBar?: number;
  incX?: number;
  incY?: number;
  engineRpm?: number;
  coolantTempC?: number;
}

export interface CompletedWellLog {
  id: string;
  wellNumber: number;
  projectId: number | null;
  projectName: string;
  projectLocation?: string;
  projectAdaParsel?: string;
  mode: 'sim' | 'live';
  diameterCm: number;
  targetDepthM: number;
  maxDepthM: number;
  scRatio: number;
  targetDosageKgM3: number;
  avgDosageKgM3: number;
  avgBrn: number;
  totalCementKg: number;
  totalSlurryL: number;
  downPct: number;
  bottomMixSec: number;
  durationSec: number;
  maxInclinationDeg: number;
  startedAt: string;
  finishedAt: string;
  dateStr: string;
  trace: KellerTracePoint[];
  savedToRecord?: boolean;
  lat?: number;
  lng?: number;
  incX?: number;
  incY?: number;
  downDurationSec?: number;
  upDurationSec?: number;
  avgDownSpeedMMin?: number;
  avgUpSpeedMMin?: number;
  avgRpm?: number;
  bladeCount?: number;
  rigName?: string;
  flowSensorActive?: boolean;
  pressureSensorActive?: boolean;
}

export interface GmtcntLivePacket {
  ts?: number;
  projectId?: number;
  well_no?: number;
  phase?: LiveDrillPhase;
  depth_m?: number;
  target_depth_m?: number;
  speed_m_min?: number;
  auger_rpm?: number;
  flow_lpm?: number;
  pressure_bar?: number;
  dosage_kg_m3?: number;
  brn?: number;
  di?: number;
  inc_x?: number;
  inc_y?: number;
  auto_mode?: boolean;
  pumped_slurry_l?: number;
  pumped_cement_kg?: number;
  bottom_mix_rem_s?: number;
  // Hitachi Zaxis 280 LCC SAE J1939 CAN + RUT204 GNSS fields
  engine_rpm?: number;
  coolant_temp_c?: number;
  engine_hours?: number;
  engine_load_pct?: number;
  fuel_level_pct?: number;
  lat?: number;
  lng?: number;
  pump_1?: boolean;
  pump_2?: boolean;
  pump_3?: boolean;
  timer_active?: boolean;
}

export type ThemeMode = 'dark' | 'light';

export type BarMode = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ProjectETA {
  done: boolean;
  avgPerDay?: number;
  daysLeft?: number;
  workHoursLeft?: number;
  kgPerHour?: number;
  dateText?: string;
  fieldAvgPerDay?: number;
  fieldDaysLeft?: number;
  fieldDateText?: string;
}
