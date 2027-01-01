import { jsPDF } from 'jspdf';
import type { DailyRecord, Project } from '../types';
import { fmtDateTr, fmtNum, projectFullAddress, summarizeProject } from './dsmCalc';

function asciiTr(s: string): string {
  return String(s || '')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/Ø/g, 'D')
    .replace(/·/g, '-');
}

export function buildProjectTextReport(project: Project, records: DailyRecord[]): string {
  const s = summarizeProject(project, records);
  const addr = projectFullAddress(project);
  const lines = [
    `*Aydın Jeoteknik DSM — Proje Özeti*`,
    `Proje: *${project.company}*`,
    addr ? `Konum: ${addr}` : '',
    `Parametre: ${project.cementPerWell} kg/kuyu · Ø${project.diameter || 60} cm · ${project.depth || 0} m · S/Ç ${project.scRatio || '1/1'}`,
    ``,
    `• Hedef Kuyu: *${project.wellCount}*`,
    `• Yapılan Kuyu: *${s.comp}* (%${s.pct})`,
    `• Kalan Kuyu: *${s.rem}*`,
    `• Çalışma Günü: *${s.elapsed} gün* (Ort. ${String(s.avgPerDay).replace('.', ',')} kuyu/gün)`,
    s.etaDaysLeft > 0 ? `• Tahmini Bitiş: *${s.etaDateText}* (~${s.etaDaysLeft} iş günü)` : `• Durum: *Tamamlandı*`,
    ``,
    `• Gelen Silobas: *${fmtNum(s.siloGiren)} kg* (${s.siloCount} sefer)`,
    `• Harcanan Çimento: *${fmtNum(s.usedCement)} kg*`,
    `• Siloda Kalan: *${fmtNum(s.siloKalan)} kg* (%${s.siloPct})`,
    `• Kalan İhtiyaç: *${fmtNum(s.remCement)} kg*`,
  ];
  return lines.filter((l, i, arr) => l !== '' || arr[i - 1] !== '').join('\n');
}

export function buildSiloOrderText(project: Project, records: DailyRecord[]): string {
  const s = summarizeProject(project, records);
  const addr = projectFullAddress(project);
  return [
    `*Silobas Çimento Siparişi — Aydın Jeoteknik*`,
    `Şantiye: *${project.company}*`,
    addr ? `Adres: ${addr}` : '',
    `Mevcut Silo: *${fmtNum(s.siloKalan)} kg* (%${s.siloPct})`,
    `Kalan Proje İhtiyacı: *${fmtNum(s.remCement)} kg*`,
    `Talep: 1 adet silobas (~26–27 ton) rica ederiz.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function openWhatsApp(text: string): void {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

export function downloadProjectPdf(project: Project, records: DailyRecord[]): void {
  const s = summarizeProject(project, records);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  doc.setFillColor(12, 18, 38);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('AYDIN JEOTEKNIK - DSM PROJE RAPORU', 14, 15);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Olusturma: ${fmtDateTr(new Date().toISOString())}`, 14, 24);

  doc.setTextColor(15, 23, 42);
  let y = 44;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(asciiTr(project.company), 14, y);
  y += 7;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const addr = projectFullAddress(project);
  if (addr) {
    doc.text(asciiTr(addr), 14, y);
    y += 6;
  }
  doc.text(
    asciiTr(
      `Parametre: ${project.cementPerWell} kg/kuyu | Cap: ${project.diameter || 60} cm | Derinlik: ${project.depth || 0} m | S/C: ${project.scRatio || '1/1'}`
    ),
    14,
    y
  );
  y += 10;

  // KPI strip
  const kpis = [
    ['Hedef', String(project.wellCount)],
    ['Yapilan', `${s.comp} (%${s.pct})`],
    ['Kalan', String(s.rem)],
    ['Gelen Silo', `${fmtNum(s.siloGiren)} kg`],
  ];
  kpis.forEach(([k, v], i) => {
    const x = 14 + i * 46;
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(x, y, 43, 18, 3, 3, 'F');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(k, x + 4, y + 6);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(v, x + 4, y + 14);
  });
  y += 26;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    asciiTr(
      `Harcanan: ${fmtNum(s.usedCement)} kg | Siloda Kalan: ${fmtNum(s.siloKalan)} kg (%${s.siloPct}) | Kalan Ihtiyac: ${fmtNum(s.remCement)} kg`
    ),
    14,
    y
  );
  y += 6;
  doc.text(
    asciiTr(
      `Calisma Gunu: ${s.elapsed} | Ort: ${String(s.avgPerDay).replace('.', ',')} kuyu/gun | Tahmini Bitis: ${s.etaDateText}`
    ),
    14,
    y
  );
  y += 12;

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Son Gunluk Kayitlar', 14, y);
  y += 6;

  const pRecs = records
    .filter((r) => r.projectId === project.id)
    .sort((a, b) => (b.wellsDate || b.siloDate || '').localeCompare(a.wellsDate || a.siloDate || '') || b.id - a.id)
    .slice(0, 28);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setFillColor(226, 232, 240);
  doc.rect(14, y - 4, 182, 7, 'F');
  doc.text('Tarih', 16, y + 1);
  doc.text('Operator', 48, y + 1);
  doc.text('Kuyu', 110, y + 1);
  doc.text('Silobas (kg)', 145, y + 1);
  y += 7;

  doc.setFont('helvetica', 'normal');
  for (const r of pRecs) {
    if (y > 276) {
      doc.addPage();
      y = 20;
    }
    doc.text(fmtDateTr(r.wellsDate || r.siloDate), 16, y);
    doc.text(asciiTr(r.operator || '-'), 48, y);
    doc.text(r.wells ? `+${r.wells}` : '-', 110, y);
    doc.text(r.siloCement ? `+${fmtNum(Number(r.siloCement))}` : '-', 145, y);
    y += 6;
  }

  const fname = `${asciiTr(project.company).replace(/[^a-zA-Z0-9]+/g, '_')}_DSM_Rapor.pdf`;
  doc.save(fname);
}
