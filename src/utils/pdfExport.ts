import { jsPDF } from 'jspdf';
import { DailyRecord, PhotosMap, Project } from '../types/dsm';
import { fmtDate, getCompletedWells } from './dsmMath';

function tr(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
}

function makePDF(): jsPDF {
  return new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
}

function pdfHeader(doc: jsPDF, title: string, subtitle?: string): number {
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(12, 13, 198, 13);
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('DSM', 14, 9.5);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 38, 9.5);
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Aydin Jeoteknik Muhendislik Tic. Ltd. Sti.', 196, 9.5, { align: 'right' });
  let y = 22;
  if (subtitle) {
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.text(subtitle, 14, y);
    y += 8;
  }
  return y;
}

function pdfFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(12, 285, 198, 285);
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('DSM Takip Sistemi - Aydin Jeoteknik Muhendislik Tic. Ltd. Sti.', 14, 290);
    doc.text(`${i} / ${pageCount}`, 196, 290, { align: 'right' });
  }
}

function pdfSectionTitle(doc: jsPDF, text: string, y: number): number {
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.3);
  doc.line(12, y + 1.5, 198, y + 1.5);
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text(text, 14, y);
  doc.setFont('helvetica', 'normal');
  return y + 8;
}

export function downloadBlob(filename: string, blob: Blob, onDone?: (msg: string) => void, label = 'Dosya'): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onDone?.(`${label} indirildi`);
  }, 100);
}

export function exportProjectPDF(
  p: Project,
  records: DailyRecord[],
  photos: PhotosMap,
  onDone?: (msg: string) => void
): void {
  const doc = makePDF();
  let y = pdfHeader(doc, 'Proje Raporu');
  y = pdfSectionTitle(doc, 'PROJE BILGILERI', y);

  const info: [string, string][] = [
    ['Firma Adi', tr(p.company)],
    ['Proje Baslangic Tarihi', fmtDate(p.date)],
    ['Toplam Kuyu Sayisi', `${p.wellCount} adet`],
    ['Kuyu Basi Cimento', `${p.cementPerWell.toLocaleString('tr-TR')} kg`],
    ['Toplam Proje Cimentosu', `${p.totalCement.toLocaleString('tr-TR')} kg CEM I 42,5 R DOKME`],
  ];
  if (p.scRatio) info.push(['Su/Cimento Orani', p.scRatio]);
  if (p.diameter) info.push(['Kolon Capi', `${p.diameter} cm`]);
  if (p.depth) info.push(['Derinlik', `${p.depth} m`]);

  info.forEach((r, i) => {
    const rowY = y + i * 7;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.15);
    doc.line(12, rowY + 2, 198, rowY + 2);
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.text(r[0], 14, rowY);
    doc.setDrawColor(203, 213, 225);
    doc.line(105, rowY - 4, 105, rowY + 2);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.text(String(r[1]), 108, rowY);
  });

  y += info.length * 7 + 12;
  const recs = records.filter((r) => r.projectId === p.id);
  const wellRecs = recs.filter((r) => r.wells && r.wellsDate);
  const siloRecs = recs.filter((r) => r.siloCement && r.siloDate);

  const drawTH = (yPos: number, cols: { t: string; x: number }[]) => {
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.35);
    doc.line(12, yPos + 2, 198, yPos + 2);
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    cols.forEach((c) => doc.text(c.t, c.x, yPos));
    doc.setFont('helvetica', 'normal');
    return yPos + 7;
  };

  if (wellRecs.length) {
    if (y > 240) {
      doc.addPage();
      y = pdfHeader(doc, 'Proje Raporu (devam)', tr(p.company));
    }
    y = pdfSectionTitle(doc, 'KUYU KAYITLARI', y);
    y = drawTH(y, [
      { t: 'No', x: 16 },
      { t: 'Tarih', x: 32 },
      { t: 'Kuyu Adedi', x: 90 },
    ]);
    wellRecs.forEach((r, i) => {
      if (y > 272) {
        doc.addPage();
        y = pdfHeader(doc, 'Proje Raporu (devam)', tr(p.company));
        y = drawTH(y, [
          { t: 'No', x: 16 },
          { t: 'Tarih', x: 32 },
          { t: 'Kuyu Adedi', x: 90 },
        ]);
      }
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.1);
      doc.line(12, y + 2, 198, y + 2);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(String(i + 1), 16, y);
      doc.setTextColor(30, 41, 59);
      doc.text(fmtDate(r.wellsDate), 32, y);
      doc.setFont('helvetica', 'bold');
      doc.text(`${r.wells} adet`, 90, y);
      doc.setFont('helvetica', 'normal');
      y += 7;
    });
    const tw = wellRecs.reduce((s, r) => s + (r.wells || 0), 0);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.35);
    doc.line(12, y - 4, 198, y - 4);
    doc.setFont('helvetica', 'bold');
    doc.text('TOPLAM', 16, y);
    doc.text(`${tw} adet`, 90, y);
    y += 12;
  }

  if (siloRecs.length) {
    if (y > 240) {
      doc.addPage();
      y = pdfHeader(doc, 'Proje Raporu (devam)', tr(p.company));
    }
    y = pdfSectionTitle(doc, 'SILOBAS / CIMENTO KAYITLARI', y);
    y = drawTH(y, [
      { t: 'No', x: 16 },
      { t: 'Tarih', x: 32 },
      { t: 'Miktar (kg)', x: 90 },
    ]);
    siloRecs.forEach((r, i) => {
      if (y > 272) {
        doc.addPage();
        y = pdfHeader(doc, 'Proje Raporu (devam)', tr(p.company));
        y = drawTH(y, [
          { t: 'No', x: 16 },
          { t: 'Tarih', x: 32 },
          { t: 'Miktar (kg)', x: 90 },
        ]);
      }
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.1);
      doc.line(12, y + 2, 198, y + 2);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(String(i + 1), 16, y);
      doc.setTextColor(30, 41, 59);
      doc.text(fmtDate(r.siloDate), 32, y);
      doc.setFont('helvetica', 'bold');
      doc.text(`${(r.siloCement || 0).toLocaleString('tr-TR')} kg`, 90, y);
      doc.setFont('helvetica', 'normal');
      y += 7;
    });
    const ts = siloRecs.reduce((s, r) => s + (r.siloCement || 0), 0);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.35);
    doc.line(12, y - 4, 198, y - 4);
    doc.setFont('helvetica', 'bold');
    doc.text('TOPLAM', 16, y);
    doc.text(`${ts.toLocaleString('tr-TR')} kg`, 90, y);
    y += 12;
  }

  const pPhotos = photos[p.id] || [];
  if (pPhotos.length) {
    if (y > 220) {
      doc.addPage();
      y = pdfHeader(doc, 'Proje Raporu (devam)', tr(p.company));
    }
    y = pdfSectionTitle(doc, 'FOTOGRAFLAR', y);
    let col = 0;
    pPhotos.forEach((photo) => {
      if (y > 210) {
        doc.addPage();
        y = pdfHeader(doc, 'Proje Raporu (devam)', tr(p.company));
        col = 0;
      }
      const x = col === 0 ? 12 : 110;
      try {
        doc.addImage(photo.data, 'JPEG', x, y, 88, 64);
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(fmtDate(photo.date), x, y + 67);
      } catch {
        // Ignore unsupported image format in PDF
      }
      col++;
      if (col === 2) {
        col = 0;
        y += 74;
      }
    });
  }

  pdfFooter(doc);
  downloadBlob(`DSM_${tr(p.company).replace(/\s+/g, '_')}.pdf`, doc.output('blob'), onDone, 'PDF');
}

export function exportAllPDF(projects: Project[], records: DailyRecord[], onDone?: (msg: string) => void): void {
  const doc = makePDF();
  let y = pdfHeader(doc, 'Tum Projeler Ozeti');
  const totalC = projects.reduce((s, p) => s + getCompletedWells(p.id, records), 0);
  const totalCem = projects.reduce((s, p) => s + p.totalCement, 0);

  const boxes = [
    { label: 'Toplam Proje', val: String(projects.length), color: [240, 246, 255], tc: [11, 99, 206] },
    { label: 'Yapilan Kuyu', val: `${totalC} adet`, color: [236, 253, 245], tc: [21, 128, 61] },
    { label: 'Toplam Cimento', val: `${(totalCem / 1000).toFixed(1)} ton`, color: [255, 251, 235], tc: [180, 83, 9] },
  ];
  boxes.forEach((b, i) => {
    doc.setFillColor(b.color[0], b.color[1], b.color[2]);
    doc.roundedRect(14 + i * 64, y, 59, 18, 2, 2, 'F');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(b.label, 14 + i * 64 + 29.5, y + 6, { align: 'center' });
    doc.setFontSize(11);
    doc.setTextColor(b.tc[0], b.tc[1], b.tc[2]);
    doc.setFont('helvetica', 'bold');
    doc.text(b.val, 14 + i * 64 + 29.5, y + 14, { align: 'center' });
  });

  y += 26;
  y = pdfSectionTitle(doc, 'PROJE LISTESI', y);
  doc.setFillColor(11, 99, 206);
  doc.rect(12, y - 4, 186, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('No', 16, y);
  doc.text('Firma Adi', 26, y);
  doc.text('Tarih', 110, y);
  doc.text('Yapilan', 135, y);
  doc.text('Toplam Cimento', 162, y);
  y += 7;

  projects.forEach((p, i) => {
    if (y > 272) {
      doc.addPage();
      y = pdfHeader(doc, 'Tum Projeler (devam)') + 7;
    }
    const comp = getCompletedWells(p.id, records);
    doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, 255);
    doc.rect(12, y - 4, 186, 7, 'F');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.text(String(i + 1), 16, y);
    doc.text(tr(p.company).substring(0, 28), 26, y);
    doc.text(fmtDate(p.date), 110, y);
    doc.setTextColor(21, 128, 61);
    doc.setFont('helvetica', 'bold');
    doc.text(`${comp} adet`, 135, y);
    doc.setTextColor(180, 83, 9);
    doc.text(`${p.totalCement.toLocaleString('tr-TR')} kg`, 162, y);
    y += 7;
  });

  pdfFooter(doc);
  downloadBlob('DSM_Tum_Projeler.pdf', doc.output('blob'), onDone, 'PDF');
}

export function exportRecordsPDF(projects: Project[], records: DailyRecord[], onDone?: (msg: string) => void): void {
  const doc = makePDF();
  let y = pdfHeader(doc, 'Gunluk Kayit Raporu');
  y = pdfSectionTitle(doc, 'TUM GUNLUK KAYITLAR', y);

  doc.setFillColor(11, 99, 206);
  doc.rect(12, y - 4, 186, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('No', 14, y);
  doc.text('Firma', 22, y);
  doc.text('Kuyu Tarihi', 78, y);
  doc.text('Kuyu', 112, y);
  doc.text('Cimento (kg)', 130, y);
  doc.text('Cim. Tarihi', 168, y);
  y += 7;

  records
    .slice()
    .reverse()
    .forEach((r, i) => {
      if (y > 272) {
        doc.addPage();
        y = pdfHeader(doc, 'Gunluk Kayit Raporu (devam)') + 7;
      }
      const p = projects.find((pr) => pr.id === r.projectId);
      doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, 255);
      doc.rect(12, y - 4, 186, 7, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(String(i + 1), 14, y);
      doc.setTextColor(30, 41, 59);
      doc.text(p ? tr(p.company).substring(0, 20) : 'Silinmis', 22, y);
      doc.text(r.wellsDate ? fmtDate(r.wellsDate) : '-', 78, y);
      doc.setTextColor(21, 128, 61);
      doc.setFont('helvetica', 'bold');
      doc.text(r.wells ? String(r.wells) : '-', 112, y);
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.text(r.siloCement ? r.siloCement.toLocaleString('tr-TR') : '-', 130, y);
      doc.text(r.siloDate ? fmtDate(r.siloDate) : '-', 168, y);
      y += 7;
    });

  pdfFooter(doc);
  downloadBlob('DSM_Kayitlar.pdf', doc.output('blob'), onDone, 'PDF');
}
