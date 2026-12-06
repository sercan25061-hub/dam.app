import { DailyRecord, DegisimRecord, DegisimType, MaintSettings, Project, ProjectETA, SantralSettings } from '../types/dsm';

export const TURKISH_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export const TURKISH_MONTHS_SHORT = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
];

export const TURKISH_DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function roundHours(val: number): number {
  return Math.max(0, round1(val));
}

export function getKgPerMin(maint: MaintSettings): number {
  const r = Number(maint.kgPerMin);
  return r && r > 0 ? r : 68;
}

export function getMinutesPerWell(projectId: number, projects: Project[], maint: MaintSettings): number {
  const rate = getKgPerMin(maint);
  const p = projects.find((pr) => pr.id === projectId);
  if (p && p.cementPerWell && p.cementPerWell > 0) {
    return p.cementPerWell / rate;
  }
  return 16;
}

export function wellsToHours(wells: number, projectId: number, projects: Project[], maint: MaintSettings): number {
  const mins = getMinutesPerWell(projectId, projects, maint);
  return ((Number(wells) || 0) * mins) / 60;
}

export function getLocalTodayStr(): string {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const dt = d instanceof Date ? d : new Date(d.includes('T') ? d : `${d}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function fmtDateShort(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const dt = d instanceof Date ? d : new Date(d.includes('T') ? d : `${d}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

export function calcElapsedDays(dateStr: string): number {
  if (!dateStr) return 0;
  const start = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  return Math.max(0, Math.floor((Date.now() - start.getTime()) / 86400000));
}

export function getCompletedWells(pid: number, records: DailyRecord[]): number {
  return records
    .filter((r) => r.projectId === pid)
    .reduce((sum, r) => sum + (Number(r.wells) || 0), 0);
}

export function getProjectSiloIn(pid: number, records: DailyRecord[]): number {
  return records
    .filter((r) => r.projectId === pid)
    .reduce((sum, r) => sum + (Number(r.siloCement) || 0), 0);
}

export function calcProjectETA(pid: number, projects: Project[], records: DailyRecord[]): ProjectETA | null {
  const p = projects.find((pr) => pr.id === pid);
  if (!p) return null;
  const comp = getCompletedWells(pid, records);
  const rem = Math.max(0, p.wellCount - comp);
  if (rem === 0) return { done: true };

  const dayMap: Record<string, number> = {};
  records.forEach((r) => {
    if (r.projectId === pid && r.wellsDate && (Number(r.wells) || 0) > 0) {
      dayMap[r.wellsDate] = (dayMap[r.wellsDate] || 0) + (Number(r.wells) || 0);
    }
  });
  const dayKeys = Object.keys(dayMap).sort();
  if (!dayKeys.length) return null;

  const recent = dayKeys.slice(-7);
  const avgPerDay = recent.reduce((s, k) => s + dayMap[k], 0) / recent.length;
  if (avgPerDay <= 0) return null;

  const daysLeft = Math.ceil(rem / avgPerDay);
  const estDate = new Date();
  estDate.setDate(estDate.getDate() + daysLeft);

  return {
    done: false,
    avgPerDay: round1(avgPerDay),
    daysLeft,
    dateText: fmtDateShort(estDate),
  };
}

export function getWellsUpToDate(dateStr: string, records: DailyRecord[]): number {
  const d = new Date(`${dateStr}T23:59:59`);
  return records.reduce((s, r) => {
    if (!r.wellsDate) return s;
    const rd = new Date(`${r.wellsDate}T12:00:00`);
    return rd <= d ? s + (Number(r.wells) || 0) : s;
  }, 0);
}

export function getLastDegisim(type: DegisimType, degisimRecords: DegisimRecord[]): DegisimRecord | null {
  const recs = degisimRecords.filter((r) => r.type === type);
  if (!recs.length) return null;
  recs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  return recs[recs.length - 1];
}

export function getFirstRecordDate(records: DailyRecord[]): string | null {
  const dates = records.map((r) => r.wellsDate || r.date).filter(Boolean).sort();
  return dates.length ? dates[0] : null;
}

export function getWellsBetween(
  type: DegisimType,
  toDateStr: string,
  records: DailyRecord[],
  degisimRecords: DegisimRecord[]
): number {
  const last = getLastDegisim(type, degisimRecords);
  const toD = new Date(`${toDateStr}T23:59:59`);
  if (!last) return getWellsUpToDate(toDateStr, records);
  const fromD = new Date(`${last.date}T23:59:59`);
  return records.reduce((s, r) => {
    if (!r.wellsDate) return s;
    const rd = new Date(`${r.wellsDate}T12:00:00`);
    return rd > fromD && rd <= toD ? s + (Number(r.wells) || 0) : s;
  }, 0);
}

export function buildWhatsAppReportText(params: {
  specificPid?: number;
  projects: Project[];
  records: DailyRecord[];
  activeProject: Project | null;
  maint: MaintSettings;
  santral: SantralSettings;
}): string {
  const { specificPid, projects, records, activeProject, maint, santral } = params;
  const now = new Date();

  if (specificPid) {
    const p = projects.find((x) => x.id === specificPid);
    if (!p) return '';
    const comp = getCompletedWells(p.id, records);
    const rem = Math.max(0, p.wellCount - comp);
    const pct = p.wellCount > 0 ? Math.min(100, Math.round((comp / p.wellCount) * 100)) : 0;
    const siloIn = getProjectSiloIn(p.id, records);
    const used = comp * (Number(p.cementPerWell) || 0);
    const siloRem = siloIn - used;
    const eta = calcProjectETA(p.id, projects, records);

    const lines = [
      `*DSM Proje Raporu* — ${fmtDate(now)}`,
      `*Firma:* ${p.company}`,
      `• İlerleme: *${comp} / ${p.wellCount} kuyu* (%${pct})`,
      `• Kalan Kuyu: ${rem} adet`,
      `• Kuyu Süresi: ~${round1(getMinutesPerWell(p.id, projects, maint))} dk (${p.cementPerWell} kg @ ${getKgPerMin(maint)} kg/dk)`,
      `• Silo Durumu: ${Math.abs(siloRem).toLocaleString('tr-TR')} kg ${siloRem < 0 ? 'eksik' : 'kalan'}`,
    ];
    if (eta && !eta.done && rem > 0) {
      lines.push(`• Tahmini Bitiş: ${eta.dateText} (~${eta.daysLeft} iş günü)`);
    }
    lines.push('', '_Aydın Jeoteknik DSM Takip_');
    return lines.join('\n');
  }

  const totalComp = projects.reduce((s, p) => s + getCompletedWells(p.id, records), 0);
  const todayWells = records
    .filter((r) => r.wellsDate === getLocalTodayStr())
    .reduce((s, r) => s + (Number(r.wells) || 0), 0);

  const lines = [
    `*DSM Günlük Özet* — ${fmtDate(now)}`,
    `• Toplam Tamamlanan: *${totalComp} kuyu*${todayWells > 0 ? ` (Bugün +${todayWells})` : ''}`,
    `• Jeneratör: ${maint.current || 0}h · Santral: ${santral.current || 0}h`,
    '',
  ];
  if (activeProject) {
    const ac = getCompletedWells(activeProject.id, records);
    const apct = activeProject.wellCount > 0 ? Math.min(100, Math.round((ac / activeProject.wellCount) * 100)) : 0;
    lines.push(`*Aktif Proje:* ${activeProject.company} (${ac}/${activeProject.wellCount} · %${apct})`);
  }
  lines.push('', '_Aydın Jeoteknik DSM Takip_');
  return lines.join('\n');
}
