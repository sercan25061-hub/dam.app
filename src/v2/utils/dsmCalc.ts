import type { DailyRecord, Project } from '../types';

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fmtDateTr(iso?: string): string {
  if (!iso) return '—';
  const s = iso.slice(0, 10);
  const parts = s.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function fmtShortDateTr(iso: string): string {
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const [, m, d] = iso.slice(0, 10).split('-');
  return `${Number(d)} ${months[Number(m) - 1] || m}`;
}

export function fmtNum(n: number, dec = 0): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('tr-TR', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

export function projectCompletedWells(projectId: number, records: DailyRecord[]): number {
  return records
    .filter((r) => r.projectId === projectId)
    .reduce((sum, r) => sum + (Number(r.wells) || 0), 0);
}

export function projectSiloIncoming(projectId: number, records: DailyRecord[]): number {
  return records
    .filter((r) => r.projectId === projectId)
    .reduce((sum, r) => sum + (Number(r.siloCement) || 0), 0);
}

export function projectElapsedDays(projectId: number, records: DailyRecord[]): number {
  const dates = new Set(
    records
      .filter((r) => r.projectId === projectId && (Number(r.wells) || 0) > 0 && r.wellsDate)
      .map((r) => r.wellsDate!.slice(0, 10))
  );
  return dates.size;
}

export function projectLocation(p: Project): string {
  return [p.district, p.city].filter(Boolean).join(' / ');
}

export function projectFullAddress(p: Project): string {
  const parts = [p.neighborhood];
  if (p.ada || p.parsel) parts.push(`${p.ada || '—'} Ada / ${p.parsel || '—'} Parsel`);
  const loc = projectLocation(p);
  if (loc) parts.push(loc);
  return parts.filter(Boolean).join(' · ');
}

export function projectInitials(name: string): string {
  const words = (name || 'PR').trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function projectSpark(projectId: number, records: DailyRecord[], points = 7): number[] {
  const byDay: Record<string, number> = {};
  for (const r of records) {
    if (r.projectId === projectId && r.wellsDate && (Number(r.wells) || 0) > 0) {
      const k = r.wellsDate.slice(0, 10);
      byDay[k] = (byDay[k] || 0) + Number(r.wells);
    }
  }
  return Object.entries(byDay)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-points)
    .map((x) => x[1]);
}

export interface ProjectSummary {
  comp: number;
  rem: number;
  pct: number;
  elapsed: number;
  totalCement: number;
  usedCement: number;
  siloGiren: number;
  siloCount: number;
  lastSiloEntry: number;
  siloKalan: number;
  siloPct: number;
  remCement: number;
  depthM: number;
  doneMeters: number;
  avgPerDay: number;
  etaDaysLeft: number;
  etaDateText: string;
  variancePct: number;
}

export function summarizeProject(p: Project, records: DailyRecord[]): ProjectSummary {
  const recs = records.filter((r) => r.projectId === p.id);
  const comp = recs.reduce((s, r) => s + (Number(r.wells) || 0), 0);
  const target = Number(p.wellCount) || 0;
  const rem = Math.max(0, target - comp);
  const pct = target > 0 ? Math.min(100, Math.round((comp / target) * 100)) : 0;
  const elapsed = projectElapsedDays(p.id, records);

  const cpw = Number(p.cementPerWell) || 0;
  const totalCement = Number(p.totalCement) || cpw * target;
  const usedCement = comp * cpw;

  const siloRecs = recs
    .filter((r) => (Number(r.siloCement) || 0) > 0)
    .sort((a, b) => (b.siloDate || '').localeCompare(a.siloDate || '') || b.id - a.id);
  const siloGiren = siloRecs.reduce((s, r) => s + (Number(r.siloCement) || 0), 0);
  const lastSiloEntry = siloRecs.length ? Number(siloRecs[0].siloCement) || 0 : 0;
  const siloKalan = siloGiren - usedCement;
  const siloPct = siloGiren > 0 ? Math.max(0, Math.min(100, Math.round((siloKalan / siloGiren) * 100))) : 0;
  const remCement = Math.max(0, totalCement - siloGiren);

  const depthM = parseFloat(String(p.depth || '').replace(',', '.')) || 0;
  const doneMeters = Math.round(comp * depthM * 10) / 10;

  const avgPerDay = elapsed > 0 ? Math.round((comp / elapsed) * 10) / 10 : 0;
  const etaDaysLeft = rem > 0 && avgPerDay > 0 ? Math.ceil(rem / avgPerDay) : 0;
  let etaDateText = rem === 0 ? 'Tamamlandı' : '—';
  if (etaDaysLeft > 0) {
    const dt = new Date();
    let added = 0;
    while (added < etaDaysLeft) {
      dt.setDate(dt.getDate() + 1);
      if (dt.getDay() !== 0) added++;
    }
    etaDateText = `${dt.getDate()} ${['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'][dt.getMonth()]}`;
  }

  const variancePct =
    totalCement > 0 && siloGiren > 0 && comp === target
      ? Math.round(((siloGiren - totalCement) / totalCement) * 1000) / 10
      : 0;

  return {
    comp,
    rem,
    pct,
    elapsed,
    totalCement,
    usedCement,
    siloGiren,
    siloCount: siloRecs.length,
    lastSiloEntry,
    siloKalan,
    siloPct,
    remCement,
    depthM,
    doneMeters,
    avgPerDay,
    etaDaysLeft,
    etaDateText,
    variancePct,
  };
}

export interface SeriesPoint {
  key: string;
  label: string;
  value: number;
}

export function buildDailySeries(records: DailyRecord[], limit = 24): { points: SeriesPoint[]; avg: number } {
  const byDay: Record<string, number> = {};
  for (const r of records) {
    if (r.wellsDate && (Number(r.wells) || 0) > 0) {
      const k = r.wellsDate.slice(0, 10);
      byDay[k] = (byDay[k] || 0) + Number(r.wells);
    }
  }
  const all = Object.entries(byDay)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-limit)
    .map(([k, v]) => ({ key: k, label: fmtShortDateTr(k), value: v }));

  const avg = all.length ? Math.round((all.reduce((s, p) => s + p.value, 0) / all.length) * 10) / 10 : 0;
  return { points: all, avg };
}

export function buildMonthlySeries(records: DailyRecord[]): { points: SeriesPoint[]; avg: number } {
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const byM: Record<string, number> = {};
  for (const r of records) {
    if (r.wellsDate && (Number(r.wells) || 0) > 0) {
      const k = r.wellsDate.slice(0, 7);
      byM[k] = (byM[k] || 0) + Number(r.wells);
    }
  }
  const all = Object.entries(byM)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([k, v]) => {
      const [, m] = k.split('-');
      return { key: k, label: months[Number(m) - 1] || m, value: v };
    });
  const avg = all.length ? Math.round((all.reduce((s, p) => s + p.value, 0) / all.length) * 10) / 10 : 0;
  return { points: all, avg };
}

export interface OperatorStat {
  name: string;
  days: number;
  wells: number;
  avg: number;
  share: number;
}

export function buildOperatorStats(records: DailyRecord[]): OperatorStat[] {
  const map: Record<string, { wells: number; dates: Set<string> }> = {};
  let total = 0;
  for (const r of records) {
    const w = Number(r.wells) || 0;
    if (w <= 0) continue;
    const op = (r.operator || 'Belirtilmemiş').trim() || 'Belirtilmemiş';
    if (!map[op]) map[op] = { wells: 0, dates: new Set() };
    map[op].wells += w;
    if (r.wellsDate) map[op].dates.add(r.wellsDate.slice(0, 10));
    total += w;
  }
  return Object.entries(map)
    .map(([name, info]) => {
      const days = info.dates.size || 1;
      return {
        name,
        days,
        wells: info.wells,
        avg: Math.round((info.wells / days) * 10) / 10,
        share: total > 0 ? Math.round((info.wells / total) * 100) : 0,
      };
    })
    .sort((a, b) => b.wells - a.wells);
}
