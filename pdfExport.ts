import { jsPDF } from 'jspdf';
import { AJ_LOGO_DATA_URI, AJ_LOGO_HEIGHT, AJ_LOGO_WIDTH } from '../assets/ajLogoData';
import { PDF_FONT_FAMILY, registerTurkishFonts } from '../assets/pdfTurkishFonts';
import { CompletedWellLog, DailyRecord, MaintSettings, PhotosMap, Project, TimerLogEntry } from '../types/dsm';
import {
  calcDsmTechnicalMetrics,
  calcSlurryMix,
  fmtDate,
  formatDurationMinSec,
  formatProjectAdaParsel,
  formatProjectLocation,
  getCompletedWells,
  getEffectiveKgPerMin,
  getEffectiveLiterPerMin,
  getMinutesPerWell,
  getProjectSiloIn,
  getPumpRateMode,
  round1,
} from './dsmMath';
import {
  computeDatStepRows,
  computeDepthBins,
  computePerMeterBars,
  computeWellPhaseSummary,
  fmtClockMMSS,
} from './telemetryMath';

const DEFAULT_MAINT: MaintSettings = {
  current: 0,
  last: 0,
  interval: 200,
  kgPerMin: 68,
};

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 14;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 182 mm
const SAFE_BOTTOM = 278;

type RGB = readonly [number, number, number];

const C = {
  headerBg: [20, 21, 25] as RGB,
  gold: [200, 164, 93] as RGB,
  ink: [15, 23, 42] as RGB,
  inkMid: [51, 65, 85] as RGB,
  muted: [100, 116, 139] as RGB,
  border: [226, 232, 240] as RGB,
  borderStrong: [203, 213, 225] as RGB,
  surface: [248, 250, 252] as RGB,
  white: [255, 255, 255] as RGB,
  emeraldText: [4, 120, 87] as RGB,
  emeraldBg: [236, 253, 245] as RGB,
  emeraldBorder: [167, 243, 208] as RGB,
  blueText: [29, 78, 216] as RGB,
  blueBg: [239, 246, 255] as RGB,
  blueBorder: [191, 219, 254] as RGB,
  cyanText: [14, 116, 144] as RGB,
  cyanBg: [236, 254, 255] as RGB,
  cyanBorder: [165, 243, 252] as RGB,
  indigoText: [67, 56, 202] as RGB,
  indigoBg: [238, 242, 255] as RGB,
  indigoBorder: [199, 210, 254] as RGB,
  amberText: [180, 83, 9] as RGB,
  amberBg: [255, 251, 235] as RGB,
  amberBorder: [253, 230, 138] as RGB,
  roseText: [190, 18, 60] as RGB,
  roseBg: [255, 241, 242] as RGB,
  roseBorder: [254, 205, 211] as RGB,
};

let activePdfFont = 'helvetica';
let hasUtf8TurkishFont = false;

/** Dosya adı için ASCII güvenli slug */
function toSafeFilename(s: string | number | null | undefined): string {
  return String(s ?? '')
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
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * UTF-8 LiberationSans fontu yüklüyken gerçek Türkçe karakterleri (ç, ğ, ı, İ, ö, ş, ü)
 * ve teknik sembolleri (Ø, ², ³, ×, ·, →, ≈, ≥, ≤) korur; yedek Helvetica durumunda ASCII'ye düşer.
 */
function tr(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return '';
  const text = String(s);
  if (hasUtf8TurkishFont) {
    return text.replace(/Σ/g, 'Top.');
  }
  return text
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
    .replace(/[“”]/g, '"')
    .replace(/·/g, '|')
    .replace(/×/g, 'x')
    .replace(/≈/g, '~')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/±/g, '+/-')
    .replace(/Σ/g, 'Top.')
    .replace(/Ø/g, 'Cap ')
    .replace(/³/g, '3')
    .replace(/²/g, '2')
    .replace(/→/g, '->');
}

function setFont(doc: jsPDF, style: 'normal' | 'bold' = 'normal'): void {
  doc.setFont(activePdfFont, style);
}

function fmtNum(val: number): string {
  return Math.round(val).toLocaleString('tr-TR');
}

function fmtDec(val: number, digits = 1): string {
  return val.toFixed(digits).replace('.', ',');
}

function makePDF(): jsPDF {
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  hasUtf8TurkishFont = registerTurkishFonts(doc);
  activePdfFont = hasUtf8TurkishFont ? PDF_FONT_FAMILY : 'helvetica';
  setFont(doc, 'normal');
  return doc;
}

function setFill(doc: jsPDF, rgb: RGB): void {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}

function setStroke(doc: jsPDF, rgb: RGB): void {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}

function setText(doc: jsPDF, rgb: RGB): void {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function drawLogo(doc: jsPDF, x: number, y: number, boxH: number): void {
  try {
    const ratio = AJ_LOGO_WIDTH / Math.max(1, AJ_LOGO_HEIGHT);
    const drawW = boxH * ratio;
    doc.addImage(AJ_LOGO_DATA_URI, 'JPEG', x, y, drawW, boxH);
  } catch {
    // Fallback ignored if image fails
  }
}

function drawMainHeader(
  doc: jsPDF,
  reportTitle: string,
  subtitle?: string,
  metaRightTop?: string,
  metaRightBottom?: string
): number {
  const headerH = 31;
  setFill(doc, C.headerBg);
  doc.rect(0, 0, PAGE_W, headerH, 'F');

  // Gold corporate accent bar
  setFill(doc, C.gold);
  doc.rect(0, headerH, PAGE_W, 0.9, 'F');

  // Official Aydın Jeoteknik Logo
  drawLogo(doc, 11, 2.5, 26);

  // Title block
  const textX = 41;
  setFont(doc, 'bold');
  doc.setFontSize(6.8);
  setText(doc, C.gold);
  doc.text(tr('AYDIN JEOTEKNİK MÜHENDİSLİK TİC. LTD. ŞTİ.'), textX, 9.5);

  setFont(doc, 'bold');
  doc.setFontSize(13.5);
  setText(doc, C.white);
  doc.text(tr(reportTitle), textX, 16.5);

  if (subtitle) {
    setFont(doc, 'normal');
    doc.setFontSize(9);
    setText(doc, [215, 223, 236]);
    const clipped = doc.splitTextToSize(tr(subtitle), 106)[0] || tr(subtitle);
    doc.text(clipped, textX, 23.5);
  }

  // Right metadata
  const rightX = PAGE_W - MARGIN_X;
  setFont(doc, 'bold');
  doc.setFontSize(6.5);
  setText(doc, [148, 163, 184]);
  doc.text(tr('RAPOR TARİHİ'), rightX, 9.5, { align: 'right' });

  setFont(doc, 'bold');
  doc.setFontSize(9.5);
  setText(doc, C.white);
  doc.text(metaRightTop || fmtDate(new Date()), rightX, 15, { align: 'right' });

  if (metaRightBottom) {
    setFont(doc, 'normal');
    doc.setFontSize(7.2);
    setText(doc, C.gold);
    doc.text(tr(metaRightBottom), rightX, 21.5, { align: 'right' });
  }

  return headerH + 7;
}

function drawContinuationHeader(doc: jsPDF, title: string, company?: string): number {
  const headerH = 15;
  setFill(doc, C.headerBg);
  doc.rect(0, 0, PAGE_W, headerH, 'F');
  setFill(doc, C.gold);
  doc.rect(0, headerH, PAGE_W, 0.6, 'F');

  drawLogo(doc, 11, 1.5, 12);

  setFont(doc, 'bold');
  doc.setFontSize(9);
  setText(doc, C.white);
  const label = company ? `${tr(company)}  —  ${tr(title)}` : tr(title);
  doc.text(label.slice(0, 74), 27, 9.5);

  setFont(doc, 'normal');
  doc.setFontSize(7.5);
  setText(doc, [203, 213, 225]);
  doc.text(fmtDate(new Date()), PAGE_W - MARGIN_X, 9.5, { align: 'right' });

  return headerH + 7;
}

function drawSectionHeading(doc: jsPDF, title: string, y: number, rightNote?: string): number {
  setFill(doc, C.headerBg);
  doc.rect(MARGIN_X, y - 3.6, 2.2, 4.4, 'F');

  setFont(doc, 'bold');
  doc.setFontSize(8.8);
  setText(doc, C.ink);
  doc.text(tr(title), MARGIN_X + 4.5, y);

  if (rightNote) {
    setFont(doc, 'normal');
    doc.setFontSize(7.2);
    setText(doc, C.muted);
    doc.text(tr(rightNote), PAGE_W - MARGIN_X, y, { align: 'right' });
  }

  setStroke(doc, C.borderStrong);
  doc.setLineWidth(0.28);
  doc.line(MARGIN_X, y + 2, PAGE_W - MARGIN_X, y + 2);

  return y + 6.5;
}

function drawCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: RGB,
  border: RGB,
  label: string,
  value: string,
  valueColor: RGB,
  sub?: string
): void {
  setFill(doc, fill);
  setStroke(doc, border);
  doc.setLineWidth(0.28);
  doc.roundedRect(x, y, w, h, 2.2, 2.2, 'FD');

  setFont(doc, 'bold');
  doc.setFontSize(6.5);
  setText(doc, C.muted);
  doc.text(tr(label).toLocaleUpperCase('tr-TR'), x + 3, y + 4.6);

  setFont(doc, 'bold');
  doc.setFontSize(10.5);
  setText(doc, valueColor);
  const valClip = doc.splitTextToSize(tr(value), w - 6)[0] || tr(value);
  doc.text(valClip, x + 3, y + 10.6);

  if (sub) {
    setFont(doc, 'normal');
    doc.setFontSize(6.8);
    setText(doc, C.inkMid);
    const subClip = doc.splitTextToSize(tr(sub), w - 6)[0] || tr(sub);
    doc.text(subClip, x + 3, y + h - 2.3);
  }
}

function drawFooter(doc: jsPDF, docLabel: string): void {
  const pageCount = doc.getNumberOfPages();
  const today = fmtDate(new Date());
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    setStroke(doc, C.borderStrong);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, 285.5, PAGE_W - MARGIN_X, 285.5);

    setFont(doc, 'normal');
    doc.setFontSize(7);
    setText(doc, C.muted);
    doc.text(
      tr(`Aydın Jeoteknik Mühendislik Tic. Ltd. Şti.  |  ${docLabel}`),
      MARGIN_X,
      290.2
    );
    doc.text(`Tarih: ${today}`, PAGE_W / 2 + 24, 290.2, { align: 'center' });

    setFont(doc, 'bold');
    setText(doc, C.inkMid);
    doc.text(`Sayfa ${i} / ${pageCount}`, PAGE_W - MARGIN_X, 290.2, { align: 'right' });
  }
}

export function downloadBlob(
  filename: string,
  blob: Blob,
  onDone?: (msg: string) => void,
  label = 'Dosya'
): void {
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
  onDone?: (msg: string) => void,
  maintInput?: MaintSettings,
  downPctOverride?: number
): void {
  const maint = maintInput || DEFAULT_MAINT;
  const projectsList = [p];
  const doc = makePDF();

  // Compute every single app metric so PDF matches screen 1:1
  const comp = getCompletedWells(p.id, records);
  const rem = Math.max(0, (p.wellCount || 0) - comp);
  const pct = p.wellCount > 0 ? Math.min(100, Math.round((comp / p.wellCount) * 100)) : 0;
  const cpw = Number(p.cementPerWell) || 0;
  const totalCement = p.totalCement || cpw * (p.wellCount || 0);
  const siloIn = getProjectSiloIn(p.id, records);
  const theoreticalUsed = comp * cpw;
  const cementPct = Math.min(100, Math.round((siloIn / Math.max(1, totalCement)) * 100));

  const effKgRate = getEffectiveKgPerMin(maint, p.scRatio);
  const effLiterRate = getEffectiveLiterPerMin(maint, p.scRatio);
  const pumpMode = getPumpRateMode(maint);
  const wellMins = round1(getMinutesPerWell(p.id, projectsList, maint));
  const slurry = calcSlurryMix(cpw, p.scRatio);

  const tech = calcDsmTechnicalMetrics({
    diameterCm: parseFloat(String(p.diameter || '').replace(',', '.')) || 0,
    depthM: parseFloat(String(p.depth || '').replace(',', '.')) || 0,
    cementPerWellKg: cpw,
    wellCount: p.wellCount || 0,
    scRatio: p.scRatio,
    maint,
    downPctOverride,
  });

  const siloCount = records.filter((r) => r.projectId === p.id && r.siloCement && r.siloDate).length;

  const wellDates = Array.from(
    new Set(
      records
        .filter((r) => r.projectId === p.id && (Number(r.wells) || 0) > 0 && Boolean(r.wellsDate))
        .map((r) => String(r.wellsDate))
    )
  ).sort();
  const activeWorkDays = wellDates.length;
  const lastWellDate = wellDates.length ? wellDates[wellDates.length - 1] : null;
  const isProjectDone = (p.wellCount || 0) > 0 && rem === 0;

  let durationCardTitle: string;
  let durationCardValue: string;
  let durationCardSub: string;

  if (isProjectDone) {
    let spanDays = activeWorkDays;
    if (p.date && lastWellDate) {
      const startDt = new Date(p.date.includes('T') ? p.date : `${p.date}T00:00:00`);
      const endDt = new Date(lastWellDate.includes('T') ? lastWellDate : `${lastWellDate}T00:00:00`);
      if (!Number.isNaN(startDt.getTime()) && !Number.isNaN(endDt.getTime())) {
        spanDays = Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86400000) + 1);
      }
    }
    durationCardTitle = 'Tamamlanma Süresi';
    durationCardValue = `${Math.max(1, spanDays)} gün`;
    durationCardSub = lastWellDate ? `Bitiş: ${fmtDate(lastWellDate)}` : `Başlangıç: ${fmtDate(p.date)}`;
  } else {
    durationCardTitle = 'İmalat Süresi';
    durationCardValue = activeWorkDays > 0 ? `${activeWorkDays} iş günü` : 'Başlamadı';
    durationCardSub = lastWellDate ? `Son imalat: ${fmtDate(lastWellDate)}` : `Başlangıç: ${fmtDate(p.date)}`;
  }

  const ensureSpace = (neededMm: number, currentY: number): number => {
    if (currentY + neededMm > SAFE_BOTTOM) {
      doc.addPage();
      return drawContinuationHeader(doc, 'DSM Proje Teknik Raporu (devam)', p.company);
    }
    return currentY;
  };

  // === PAGE 1 HEADER ===
  const headerLocShort = formatProjectLocation(p, { compact: true });
  const headerSubtitle = headerLocShort ? `${p.company}  |  ${headerLocShort}` : p.company;
  let y = drawMainHeader(
    doc,
    'DSM PROJE TEKNİK RAPORU',
    headerSubtitle,
    fmtDate(new Date()),
    `Başlangıç: ${fmtDate(p.date)}`
  );

  // === TOP 4 KPI CARDS ===
  const gap = 3;
  const cardW = (CONTENT_W - gap * 3) / 4;
  const cardH = 18.5;
  drawCard(
    doc,
    MARGIN_X,
    y,
    cardW,
    cardH,
    C.emeraldBg,
    C.emeraldBorder,
    'Yapılan Kuyu',
    `${comp} / ${p.wellCount}`,
    C.emeraldText,
    `%${pct} tamamlandı`
  );
  drawCard(
    doc,
    MARGIN_X + (cardW + gap) * 1,
    y,
    cardW,
    cardH,
    rem > 0 ? C.roseBg : C.emeraldBg,
    rem > 0 ? C.roseBorder : C.emeraldBorder,
    'Kalan Kuyu',
    rem > 0 ? `${rem} adet` : 'Tamamlandı',
    rem > 0 ? C.roseText : C.emeraldText,
    `Hedef: ${p.wellCount} kuyu`
  );
  drawCard(
    doc,
    MARGIN_X + (cardW + gap) * 2,
    y,
    cardW,
    cardH,
    isProjectDone ? C.emeraldBg : C.surface,
    isProjectDone ? C.emeraldBorder : C.border,
    durationCardTitle,
    durationCardValue,
    isProjectDone ? C.emeraldText : C.ink,
    durationCardSub
  );
  drawCard(
    doc,
    MARGIN_X + (cardW + gap) * 3,
    y,
    cardW,
    cardH,
    C.blueBg,
    C.blueBorder,
    'Kuyu Süresi',
    `≈${fmtDec(wellMins, 1)} dk`,
    C.blueText,
    pumpMode === 'liter' ? `${effLiterRate} L/dk → ${effKgRate} kg/dk` : `${effKgRate} kg/dk · ${effLiterRate} L/dk`
  );
  y += cardH + 8;

  // === SECTION 1: PROJE VE ŞERBET PARAMETRELERİ ===
  y = drawSectionHeading(doc, '1. PROJE VE ŞERBET PARAMETRELERİ', y, 'CEM I 42,5 R Dökme Çimento');

  const adaParselStr = formatProjectAdaParsel(p);
  const siteAreaStr = [p.neighborhood, [p.district, p.city].filter(Boolean).join(' / ')]
    .filter(Boolean)
    .join(', ');
  const hasLocRow = Boolean(p.neighborhood || p.ada || p.parsel || siteAreaStr);

  const paramRows: [string, string, string, string][] = [
    [
      'Firma / Proje Adı',
      tr(p.company),
      'Su / Çimento (S/Ç)',
      p.scRatio ? tr(p.scRatio) : '1/1 (varsayılan)',
    ],
    ...(hasLocRow
      ? [
          [
            'Şantiye Konumu',
            tr(siteAreaStr || '-'),
            'Ada / Parsel',
            tr(adaParselStr || '-'),
          ] as [string, string, string, string],
        ]
      : []),
    [
      'Proje Başlangıç',
      fmtDate(p.date),
      'Kuyu Başı Çimento',
      `${fmtNum(cpw)} kg`,
    ],
    [
      'Kolon Çapı / Derinlik',
      `${p.diameter ? `Ø${p.diameter} cm` : '-'} / ${p.depth ? `${p.depth} m` : '-'}`,
      'Kuyu Başı Su',
      `${fmtNum(slurry.waterKg)} kg`,
    ],
    [
      'Hedef / Yapılan Kuyu',
      `${p.wellCount} / ${comp} adet (%${pct})`,
      'Kuyu Başı Şerbet',
      `${fmtDec(slurry.totalLiters, 1)} L`,
    ],
    [
      'Toplam Proje Çimentosu',
      `${fmtNum(totalCement)} kg (${fmtDec(totalCement / 1000, 1)} ton)`,
      'Şerbet Yoğunluğu',
      `${fmtDec(slurry.densityKgPerL, 2)} kg/L`,
    ],
  ];

  const halfW = CONTENT_W / 2;
  const rowH = 7.4;
  const rowTopOffset = 4.7;
  const rowBottomOffset = rowH - rowTopOffset;
  const tableStartY = y - rowTopOffset;
  setStroke(doc, C.border);
  doc.setLineWidth(0.25);

  paramRows.forEach((row, idx) => {
    const ry = y + idx * rowH;
    if (idx % 2 === 0) {
      setFill(doc, C.surface);
      doc.rect(MARGIN_X, ry - rowTopOffset, CONTENT_W, rowH, 'F');
    }
    setStroke(doc, C.border);
    doc.setLineWidth(0.18);
    doc.line(MARGIN_X, ry + rowBottomOffset, PAGE_W - MARGIN_X, ry + rowBottomOffset);

    // Left pair
    setFont(doc, 'bold');
    doc.setFontSize(7.5);
    setText(doc, C.muted);
    doc.text(tr(row[0]), MARGIN_X + 2.5, ry);

    setFont(doc, 'bold');
    doc.setFontSize(8);
    setText(doc, C.ink);
    const lVal = doc.splitTextToSize(tr(row[1]), halfW - 39)[0] || tr(row[1]);
    doc.text(lVal, MARGIN_X + 37, ry);

    // Center divider
    setStroke(doc, C.borderStrong);
    doc.line(MARGIN_X + halfW, ry - rowTopOffset, MARGIN_X + halfW, ry + rowBottomOffset);

    // Right pair
    setFont(doc, 'bold');
    doc.setFontSize(7.5);
    setText(doc, C.muted);
    doc.text(tr(row[2]), MARGIN_X + halfW + 2.5, ry);

    setFont(doc, 'bold');
    doc.setFontSize(8);
    setText(doc, C.ink);
    const rVal = doc.splitTextToSize(tr(row[3]), halfW - 41)[0] || tr(row[3]);
    doc.text(rVal, MARGIN_X + halfW + 39, ry);
  });

  // Outer frame for Section 1 table
  setStroke(doc, C.borderStrong);
  doc.setLineWidth(0.28);
  doc.rect(MARGIN_X, tableStartY, CONTENT_W, paramRows.length * rowH, 'S');
  y = tableStartY + paramRows.length * rowH + 8.5;

  // === SECTION 2: DSM TEKNİK MÜHENDİSLİK, İNİŞ/ÇIKIŞ HIZI VE BRN ===
  if (tech) {
    y = ensureSpace(64, y);
    y = drawSectionHeading(
      doc,
      '2. DSM TEKNİK MÜHENDİSLİK, OPERATÖR HIZ KILAVUZU VE BRN',
      y,
      `Ø${tech.diameterCm} cm × ${tech.depthM} m · ${tech.effectiveLiterPerMin} L/dk`
    );

    // 4 Engineering cards: Kolon Hacmi, Dozaj, Metre Başı Çimento, Metre Başı Şerbet
    const techH = 17.5;
    drawCard(
      doc,
      MARGIN_X,
      y,
      cardW,
      techH,
      C.surface,
      C.border,
      'Kolon Hacmi',
      `${fmtDec(tech.columnVolumeM3, 2)} m³`,
      C.ink,
      `Toplam: ${fmtDec(tech.totalVolumeM3, 1)} m³`
    );
    drawCard(
      doc,
      MARGIN_X + (cardW + gap) * 1,
      y,
      cardW,
      techH,
      C.indigoBg,
      C.indigoBorder,
      'Çimento Dozajı',
      `${fmtNum(tech.cementDosageKgPerM3)} kg/m³`,
      C.indigoText,
      `Hacim Oranı: %${tech.binderVolumeRatioPct}`
    );
    drawCard(
      doc,
      MARGIN_X + (cardW + gap) * 2,
      y,
      cardW,
      techH,
      C.surface,
      C.border,
      'Metre Başı Çimento',
      `${fmtDec(tech.cementPerMeterKg, 1)} kg/m`,
      C.ink,
      `${tech.effectiveKgPerMin} kg/dk hızla`
    );
    drawCard(
      doc,
      MARGIN_X + (cardW + gap) * 3,
      y,
      cardW,
      techH,
      C.cyanBg,
      C.cyanBorder,
      'Metre Başı Şerbet',
      `${fmtDec(tech.slurryPerMeterL, 1)} L/m`,
      C.cyanText,
      `Toplam ${tech.totalSecPerMeter} sn/m`
    );
    y += techH + 4;

    // 3 Operator Speed & Duration boxes: İniş, Çıkış, Toplam Kuyu Süresi
    const opW = (CONTENT_W - gap * 2) / 3;
    const opH = 19;
    drawCard(
      doc,
      MARGIN_X,
      y,
      opW,
      opH,
      C.surface,
      C.border,
      `İniş Hızı (%${tech.downPct} Enjeksiyon)`,
      tech.downSpeedMPerMin !== null ? `${fmtDec(tech.downSpeedMPerMin, 2)} m/dk` : 'Enjeksiyonsuz',
      C.blueText,
      tech.downTotalSec !== null
        ? `1 m ≈ ${tech.downSecPerMeter} sn · Top. İniş: ${formatDurationMinSec(tech.downTotalSec)}`
        : 'Serbest iniş'
    );
    drawCard(
      doc,
      MARGIN_X + (opW + gap) * 1,
      y,
      opW,
      opH,
      C.surface,
      C.border,
      `Çıkış Hızı (%${tech.upPct} Enjeksiyon)`,
      tech.upSpeedMPerMin !== null ? `${fmtDec(tech.upSpeedMPerMin, 2)} m/dk` : 'Enjeksiyonsuz',
      C.emeraldText,
      tech.upTotalSec !== null
        ? `1 m ≈ ${tech.upSecPerMeter} sn · Top. Çıkış: ${formatDurationMinSec(tech.upTotalSec)}`
        : 'Karıştırma çıkışı'
    );
    drawCard(
      doc,
      MARGIN_X + (opW + gap) * 2,
      y,
      opW,
      opH,
      C.blueBg,
      C.blueBorder,
      `Toplam Kuyu Süresi (${tech.depthM} m)`,
      formatDurationMinSec(tech.totalWellSec),
      C.blueText,
      `${fmtDec(tech.totalWellMin, 1)} dk · ${tech.totalSecPerMeter} sn/m`
    );
    y += opH + 4;

    // BRN Summary Strip
    const brnBg =
      tech.brnStatus === 'good'
        ? C.emeraldBg
        : tech.brnStatus === 'borderline'
          ? C.amberBg
          : C.roseBg;
    const brnBorder =
      tech.brnStatus === 'good'
        ? C.emeraldBorder
        : tech.brnStatus === 'borderline'
          ? C.amberBorder
          : C.roseBorder;
    const brnText =
      tech.brnStatus === 'good'
        ? C.emeraldText
        : tech.brnStatus === 'borderline'
          ? C.amberText
          : C.roseText;

    setFill(doc, brnBg);
    setStroke(doc, brnBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, 12.5, 2, 2, 'FD');

    setFont(doc, 'bold');
    doc.setFontSize(8.4);
    setText(doc, brnText);
    doc.text(
      tr(`BRN Karışım İndeksi: ${tech.brn} devir/m  (${tech.brnLabel})`),
      MARGIN_X + 3.5,
      y + 5.2
    );

    setFont(doc, 'normal');
    doc.setFontSize(7.2);
    setText(doc, C.inkMid);
    doc.text(
      tr(
        `Formül: T = M × N × dk/m  |  ${tech.bladeCount} kanat × ${tech.rpm} RPM × ${fmtDec(tech.totalMinPerMeter, 2)} dk/m  |  Enjeksiyon Payı: %${tech.downPct}/%${tech.upPct}`
      ),
      MARGIN_X + 3.5,
      y + 10
    );

    y += 19.5;
  }

  // === SECTION 3: ÇİMENTO VE SİLOBAS ÖZETİ ===
  y = ensureSpace(34, y);
  y = drawSectionHeading(
    doc,
    '3. ÇİMENTO VE SİLOBAS ÖZETİ',
    y,
    `%${cementPct} çimento girişi`
  );

  // 3 Clean Cement KPI cards
  const cemW = (CONTENT_W - gap * 2) / 3;
  const cemH = 17.5;
  drawCard(
    doc,
    MARGIN_X,
    y,
    cemW,
    cemH,
    C.surface,
    C.border,
    'Proje Toplam Çimento',
    `${fmtNum(totalCement)} kg`,
    C.ink,
    `${fmtDec(totalCement / 1000, 1)} ton hedef`
  );
  drawCard(
    doc,
    MARGIN_X + (cemW + gap) * 1,
    y,
    cemW,
    cemH,
    C.blueBg,
    C.blueBorder,
    'Gelen Silobas Toplamı',
    `${fmtNum(siloIn)} kg`,
    C.blueText,
    `${siloCount} sevkiyat (%${cementPct})`
  );
  drawCard(
    doc,
    MARGIN_X + (cemW + gap) * 2,
    y,
    cemW,
    cemH,
    C.surface,
    C.border,
    'Teorik Kullanılan',
    `${fmtNum(theoreticalUsed)} kg`,
    C.ink,
    `${comp} kuyu × ${fmtNum(cpw)} kg`
  );
  y += cemH + 4;

  // Clean Cement Progress Bar
  setFill(doc, [226, 232, 240]);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, 2.8, 1.2, 1.2, 'F');
  setFill(doc, C.blueText);
  const barFillW = Math.max(2, (CONTENT_W * cementPct) / 100);
  doc.roundedRect(MARGIN_X, y, barFillW, 2.8, 1.2, 1.2, 'F');
  y += 9;

  // === SECTION 4: SAHA FOTOĞRAFLARI (yalnızca fotoğraf varsa) ===
  const pPhotos = photos[p.id] || [];
  if (pPhotos.length) {
    const compactOnPageOne = pPhotos.length <= 2 && y + 50 <= SAFE_BOTTOM;
    if (!compactOnPageOne) {
      y = ensureSpace(80, y);
    }
    y = drawSectionHeading(doc, '4. SAHA FOTOĞRAFLARI', y, `${pPhotos.length} fotoğraf`);

    const photoGap = 6;
    const photoW = (CONTENT_W - photoGap) / 2;
    const photoH = compactOnPageOne ? Math.min(40, SAFE_BOTTOM - y - 9) : 62;
    let col = 0;

    pPhotos.forEach((photo, idx) => {
      if (col === 0 && y + photoH + 8 > SAFE_BOTTOM) {
        doc.addPage();
        y = drawContinuationHeader(doc, 'Saha Fotoğrafları (devam)', p.company);
      }
      const x = MARGIN_X + col * (photoW + photoGap);

      // Subtle card border around photo
      setFill(doc, C.surface);
      setStroke(doc, C.borderStrong);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, y, photoW, photoH + 6.5, 1.8, 1.8, 'FD');

      try {
        const format = photo.data.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(photo.data, format, x + 1, y + 1, photoW - 2, photoH - 1);
      } catch {
        // Ignore unsupported image format
      }

      setFont(doc, 'normal');
      doc.setFontSize(6.8);
      setText(doc, C.muted);
      doc.text(tr(`Fotoğraf #${idx + 1}  |  ${fmtDate(photo.date)}`), x + 2.5, y + photoH + 4.5);

      col++;
      if (col === 2) {
        col = 0;
        y += photoH + 10.5;
      }
    });
  }

  drawFooter(doc, `Proje Raporu: ${p.company}`);
  downloadBlob(`DSM_${toSafeFilename(p.company) || 'Proje'}.pdf`, doc.output('blob'), onDone, 'PDF');
}

export function exportAllPDF(
  projects: Project[],
  records: DailyRecord[],
  onDone?: (msg: string) => void
): void {
  const doc = makePDF();
  let y = drawMainHeader(
    doc,
    'TÜM PROJELER ÖZET RAPORU',
    `Toplam ${projects.length} Proje`,
    fmtDate(new Date()),
    'DSM Saha Takip Sistemi'
  );

  const totalC = projects.reduce((s, p) => s + getCompletedWells(p.id, records), 0);
  const totalTarget = projects.reduce((s, p) => s + (p.wellCount || 0), 0);
  const totalCem = projects.reduce((s, p) => s + (p.totalCement || 0), 0);

  const gap = 3;
  const boxW = (CONTENT_W - gap * 2) / 3;
  drawCard(
    doc,
    MARGIN_X,
    y,
    boxW,
    17,
    C.blueBg,
    C.blueBorder,
    'Toplam Proje',
    `${projects.length} proje`,
    C.blueText,
    `Hedef: ${totalTarget} kuyu`
  );
  drawCard(
    doc,
    MARGIN_X + (boxW + gap),
    y,
    boxW,
    17,
    C.emeraldBg,
    C.emeraldBorder,
    'Tamamlanan Kuyu',
    `${totalC} adet`,
    C.emeraldText,
    totalTarget > 0 ? `%${Math.round((totalC / totalTarget) * 100)} genel ilerleme` : undefined
  );
  drawCard(
    doc,
    MARGIN_X + (boxW + gap) * 2,
    y,
    boxW,
    17,
    C.amberBg,
    C.amberBorder,
    'Toplam Proje Çimentosu',
    `${fmtDec(totalCem / 1000, 1)} ton`,
    C.amberText,
    `${fmtNum(totalCem)} kg`
  );

  y += 24;
  y = drawSectionHeading(doc, 'PROJE LİSTESİ', y, `${projects.length} kayıt`);

  const drawCols = (yPos: number): number => {
    setFill(doc, C.headerBg);
    doc.rect(MARGIN_X, yPos - 4.5, CONTENT_W, 6.8, 'F');
    setFont(doc, 'bold');
    doc.setFontSize(7.5);
    setText(doc, C.white);
    doc.text('No', MARGIN_X + 2.5, yPos);
    doc.text(tr('Firma Adı'), MARGIN_X + 12, yPos);
    doc.text('Tarih', MARGIN_X + 94, yPos);
    doc.text(tr('Yapılan / Hedef'), MARGIN_X + 138, yPos, { align: 'right' });
    doc.text(tr('Toplam Çimento'), PAGE_W - MARGIN_X - 2.5, yPos, { align: 'right' });
    return yPos + 6.5;
  };

  y = drawCols(y);

  projects.forEach((p, i) => {
    if (y > SAFE_BOTTOM - 6) {
      doc.addPage();
      y = drawContinuationHeader(doc, 'Tüm Projeler Özeti (devam)');
      y = drawCols(y);
    }
    const comp = getCompletedWells(p.id, records);
    if (i % 2 === 0) {
      setFill(doc, C.surface);
      doc.rect(MARGIN_X, y - 4.2, CONTENT_W, 6.4, 'F');
    }
    setStroke(doc, C.border);
    doc.setLineWidth(0.12);
    doc.line(MARGIN_X, y + 2.2, PAGE_W - MARGIN_X, y + 2.2);

    setFont(doc, 'normal');
    doc.setFontSize(7.6);
    setText(doc, C.muted);
    doc.text(String(i + 1), MARGIN_X + 2.5, y);

    setText(doc, C.ink);
    doc.text(tr(p.company).substring(0, 36), MARGIN_X + 12, y);
    doc.text(fmtDate(p.date), MARGIN_X + 94, y);

    setFont(doc, 'bold');
    setText(doc, C.emeraldText);
    doc.text(`${comp} / ${p.wellCount}`, MARGIN_X + 138, y, { align: 'right' });

    setText(doc, C.inkMid);
    doc.text(`${fmtNum(p.totalCement)} kg`, PAGE_W - MARGIN_X - 2.5, y, { align: 'right' });
    y += 6.4;
  });

  drawFooter(doc, 'Tüm Projeler Özeti');
  downloadBlob('DSM_Tum_Projeler.pdf', doc.output('blob'), onDone, 'PDF');
}

export function exportRecordsPDF(
  projects: Project[],
  records: DailyRecord[],
  onDone?: (msg: string) => void,
  filterLabel?: string
): void {
  const doc = makePDF();
  const cleanFilter = filterLabel?.trim() || '';
  const sorted = records.slice().sort((a, b) => {
    const da = a.wellsDate || a.siloDate || '';
    const db = b.wellsDate || b.siloDate || '';
    if (da > db) return -1;
    if (da < db) return 1;
    return b.id - a.id;
  });

  let y = drawMainHeader(
    doc,
    'GÜNLÜK KAYIT RAPORU',
    cleanFilter ? `${cleanFilter} · ${sorted.length} Kayıt` : `Toplam ${sorted.length} Kayıt`,
    fmtDate(new Date()),
    'DSM Saha Takip Sistemi'
  );
  y = drawSectionHeading(
    doc,
    cleanFilter ? 'FİLTRELENMİŞ GÜNLÜK KAYITLAR' : 'TÜM GÜNLÜK KAYITLAR',
    y,
    `${sorted.length} satır`
  );

  const drawCols = (yPos: number): number => {
    setFill(doc, C.headerBg);
    doc.rect(MARGIN_X, yPos - 4.5, CONTENT_W, 6.8, 'F');
    setFont(doc, 'bold');
    doc.setFontSize(7.4);
    setText(doc, C.white);
    doc.text('No', MARGIN_X + 2, yPos);
    doc.text('Firma', MARGIN_X + 11, yPos);
    doc.text('Kuyu Tarihi', MARGIN_X + 78, yPos);
    doc.text('Kuyu', MARGIN_X + 115, yPos, { align: 'right' });
    doc.text(tr('Çimento (kg)'), MARGIN_X + 148, yPos, { align: 'right' });
    doc.text(tr('Çim. Tarihi'), PAGE_W - MARGIN_X - 2, yPos, { align: 'right' });
    return yPos + 6.5;
  };

  y = drawCols(y);

  sorted.forEach((r, i) => {
    if (y > SAFE_BOTTOM - 6) {
      doc.addPage();
      y = drawContinuationHeader(doc, 'Günlük Kayıt Raporu (devam)');
      y = drawCols(y);
    }
    const p = projects.find((pr) => pr.id === r.projectId);
    if (i % 2 === 0) {
      setFill(doc, C.surface);
      doc.rect(MARGIN_X, y - 4.2, CONTENT_W, 6.2, 'F');
    }
    setStroke(doc, C.border);
    doc.setLineWidth(0.12);
    doc.line(MARGIN_X, y + 2, PAGE_W - MARGIN_X, y + 2);

    setFont(doc, 'normal');
    doc.setFontSize(7.5);
    setText(doc, C.muted);
    doc.text(String(i + 1), MARGIN_X + 2, y);

    setText(doc, C.ink);
    doc.text(p ? tr(p.company).substring(0, 28) : tr('Silinmiş'), MARGIN_X + 11, y);
    doc.text(r.wellsDate ? fmtDate(r.wellsDate) : '-', MARGIN_X + 78, y);

    setFont(doc, 'bold');
    setText(doc, C.emeraldText);
    doc.text(r.wells ? String(r.wells) : '-', MARGIN_X + 115, y, { align: 'right' });

    setFont(doc, 'normal');
    setText(doc, C.ink);
    doc.text(r.siloCement ? fmtNum(r.siloCement) : '-', MARGIN_X + 148, y, { align: 'right' });
    doc.text(r.siloDate ? fmtDate(r.siloDate) : '-', PAGE_W - MARGIN_X - 2, y, {
      align: 'right',
    });
    y += 6.2;
  });

  drawFooter(doc, cleanFilter ? `Günlük Kayıt Raporu — ${cleanFilter}` : 'Günlük Kayıt Raporu');
  const fileName = cleanFilter ? 'DSM_Kayitlar_Filtreli.pdf' : 'DSM_Kayitlar.pdf';
  downloadBlob(fileName, doc.output('blob'), onDone, 'PDF');
}

/* ========================================================================
   4. KELLER TİPİ DSM KUYU DELGİ & ENJEKSİYON LOGU (A4 TEK SAYFA PDF)
   (Müşteri / Şantiye Kontrollüğü için — Operatör & Duruş bilgisi içermez)
   ======================================================================== */
export function exportKellerWellLogPDF(
  log: CompletedWellLog,
  onDone?: (msg: string) => void
): void {
  const doc = makePDF();
  const subtitleParts = [log.projectName];
  if (log.projectLocation) subtitleParts.push(log.projectLocation);
  if (log.projectAdaParsel) subtitleParts.push(log.projectAdaParsel);

  let y = drawMainHeader(
    doc,
    'DSM KUYU DELGİ & ENJEKSİYON LOGU',
    subtitleParts.join(' · '),
    fmtDate(log.dateStr),
    `Kuyu #${log.wellNumber} · Ø${log.diameterCm} cm · ${fmtDec(log.maxDepthM, 2)} m`
  );

  // 4 Corporate KPI Cards
  const cardGap = 3.2;
  const cardW = (CONTENT_W - cardGap * 3) / 4;
  const cardH = 19;

  drawCard(
    doc,
    MARGIN_X,
    y,
    cardW,
    cardH,
    C.blueBg,
    C.blueBorder,
    'GERÇEKLEŞEN DERİNLİK',
    `${fmtDec(log.maxDepthM, 2)} m`,
    C.blueText,
    `Hedef: ${fmtDec(log.targetDepthM, 1)} m · Ø${log.diameterCm} cm`
  );

  drawCard(
    doc,
    MARGIN_X + (cardW + cardGap),
    y,
    cardW,
    cardH,
    C.emeraldBg,
    C.emeraldBorder,
    'ÇİMENTO / ŞERBET',
    `${fmtNum(log.totalCementKg)} kg`,
    C.emeraldText,
    `${fmtNum(log.totalSlurryL)} L · S/Ç ${fmtDec(log.scRatio, 2)}`
  );

  drawCard(
    doc,
    MARGIN_X + (cardW + cardGap) * 2,
    y,
    cardW,
    cardH,
    C.indigoBg,
    C.indigoBorder,
    'ORT. DOZAJ / BRN',
    `${fmtNum(log.avgDosageKgM3)} kg/m³`,
    C.indigoText,
    `Hedef ${fmtNum(log.targetDosageKgM3)} · BRN ${fmtNum(log.avgBrn)}`
  );

  drawCard(
    doc,
    MARGIN_X + (cardW + cardGap) * 3,
    y,
    cardW,
    cardH,
    log.maxInclinationDeg > 1.2 ? C.roseBg : C.amberBg,
    log.maxInclinationDeg > 1.2 ? C.roseBorder : C.amberBorder,
    'SÜRE & MAKS. EĞİM',
    formatDurationMinSec(log.durationSec),
    log.maxInclinationDeg > 1.2 ? C.roseText : C.amberText,
    `Dip: ${log.bottomMixSec} sn · Eğim ${fmtDec(log.maxInclinationDeg, 2)}°`
  );

  y += cardH + 6;

  // Compact Technical Parameters Grid
  y = drawSectionHeading(
    doc,
    'KUYU TEKNİK PARAMETRELERİ',
    y,
    log.mode === 'live' ? 'GMTCNT 4G Canlı Telemetri' : 'Simülasyon / Test Kaydı'
  );

  const paramRows: Array<[string, string, string, string]> = [
    [
      'Kuyu Numarası',
      `#${log.wellNumber}`,
      'Başlangıç / Bitiş',
      `${log.startedAt} — ${log.finishedAt}`,
    ],
    [
      'Enjeksiyon Dağılımı',
      `%${log.downPct} İniş / %${100 - log.downPct} Çıkış`,
      'Dip Karıştırma Süresi',
      `${log.bottomMixSec} saniye`,
    ],
    [
      'Kolon Kesiti / Hacim',
      `Ø${log.diameterCm} cm · ${fmtDec(
        Math.PI * Math.pow(log.diameterCm / 200, 2) * log.maxDepthM,
        2
      )} m³`,
      'Şakül / Eğim Kontrolü',
      log.maxInclinationDeg <= 1.2
        ? `Uygun (Maks. ${fmtDec(log.maxInclinationDeg, 2)}°)`
        : `Tolerans Üstü (${fmtDec(log.maxInclinationDeg, 2)}°)`,
    ],
  ];

  const halfW = CONTENT_W / 2;
  paramRows.forEach((row, idx) => {
    const rowY = y + idx * 6.8;
    if (idx % 2 === 0) {
      setFill(doc, C.surface);
      doc.rect(MARGIN_X, rowY - 4.3, CONTENT_W, 6.8, 'F');
    }
    setStroke(doc, C.border);
    doc.setLineWidth(0.18);
    doc.rect(MARGIN_X, rowY - 4.3, CONTENT_W, 6.8, 'S');
    doc.line(MARGIN_X + halfW, rowY - 4.3, MARGIN_X + halfW, rowY + 2.5);

    setFont(doc, 'bold');
    doc.setFontSize(7.3);
    setText(doc, C.muted);
    doc.text(tr(row[0]), MARGIN_X + 2.5, rowY);
    doc.text(tr(row[2]), MARGIN_X + halfW + 2.5, rowY);

    setFont(doc, 'bold');
    doc.setFontSize(7.6);
    setText(doc, C.ink);
    doc.text(tr(row[1]), MARGIN_X + halfW - 2.5, rowY, { align: 'right' });
    doc.text(tr(row[3]), MARGIN_X + CONTENT_W - 2.5, rowY, { align: 'right' });
  });

  y += paramRows.length * 6.8 + 6;

  // Keller-Style Dual-Panel Depth Chart
  y = drawSectionHeading(
    doc,
    'DERİNLİK PROFİLİ — DOZAJ, BRN VE DELGİ İNDEKSİ',
    y,
    'İniş & Çıkış Ayrı İzli Keller Logu'
  );

  const chartTop = y + 2;
  const chartH = 128;
  const depthAxisW = 13;
  const gapPanel = 6;
  const leftPanelX = MARGIN_X + depthAxisW;
  const leftPanelW = 108;
  const rightPanelX = leftPanelX + leftPanelW + gapPanel;
  const rightPanelW = CONTENT_W - depthAxisW - leftPanelW - gapPanel; // 55 mm

  const maxDepth = Math.max(log.targetDepthM, log.maxDepthM, 1);
  const maxDosageScale = Math.max(
    600,
    Math.ceil((Math.max(log.targetDosageKgM3, log.avgDosageKgM3, 350) * 1.45) / 100) * 100
  );
  const maxBrnScale = 800;

  // Legend Strip above Panels
  const legY = chartTop - 1.5;
  setFont(doc, 'bold');
  doc.setFontSize(6.6);
  // Legend Left Panel
  setFill(doc, C.blueText);
  doc.rect(leftPanelX, legY - 2.3, 4.5, 1.4, 'F');
  setText(doc, C.inkMid);
  doc.text(tr('İniş Dozaj (kg/m³)'), leftPanelX + 5.8, legY - 1);

  setFill(doc, C.emeraldText);
  doc.rect(leftPanelX + 33, legY - 2.3, 4.5, 1.4, 'F');
  doc.text(tr('Çıkış Dozaj'), leftPanelX + 38.8, legY - 1);

  setFill(doc, C.indigoText);
  doc.rect(leftPanelX + 58, legY - 2.3, 4.5, 1.4, 'F');
  doc.text(tr('BRN (devir/m)'), leftPanelX + 63.8, legY - 1);

  setFill(doc, C.gold);
  doc.rect(leftPanelX + 86, legY - 2.3, 4.5, 1.4, 'F');
  doc.text(tr('Hedef'), leftPanelX + 91.8, legY - 1);

  // Legend Right Panel
  setFill(doc, C.amberText);
  doc.rect(rightPanelX, legY - 2.3, 4.5, 1.4, 'F');
  doc.text(tr('Delgi İndeksi (0-100)'), rightPanelX + 5.8, legY - 1);

  const plotTop = chartTop + 2.5;
  const plotH = chartH - 10;

  // Panel backgrounds & frames
  setFill(doc, C.white);
  setStroke(doc, C.borderStrong);
  doc.setLineWidth(0.3);
  doc.rect(leftPanelX, plotTop, leftPanelW, plotH, 'FD');
  doc.rect(rightPanelX, plotTop, rightPanelW, plotH, 'FD');

  // Subtle hard-layer shading in right panel (DI >= 70)
  const hardZoneX = rightPanelX + rightPanelW * 0.7;
  setFill(doc, C.roseBg);
  doc.rect(hardZoneX, plotTop + 0.2, rightPanelW * 0.3 - 0.2, plotH - 0.4, 'F');

  const depthToY = (d: number) =>
    plotTop + (Math.min(Math.max(d, 0), maxDepth) / maxDepth) * plotH;

  // Horizontal Depth Gridlines (every 1m or 2m for deep wells)
  const stepM = maxDepth > 14 ? 2 : 1;
  setFont(doc, 'normal');
  doc.setFontSize(6.8);
  for (let m = 0; m <= Math.ceil(maxDepth); m += stepM) {
    const clamped = Math.min(m, maxDepth);
    const gy = depthToY(clamped);
    setStroke(doc, C.border);
    doc.setLineWidth(0.18);
    doc.line(leftPanelX, gy, leftPanelX + leftPanelW, gy);
    doc.line(rightPanelX, gy, rightPanelX + rightPanelW, gy);

    setText(doc, C.muted);
    doc.text(`${fmtDec(clamped, 0)} m`, leftPanelX - 2, gy + 1.1, { align: 'right' });
  }

  // Vertical Gridlines Left Panel (4 divisions)
  for (let i = 1; i < 4; i++) {
    const gx = leftPanelX + (leftPanelW / 4) * i;
    setStroke(doc, C.border);
    doc.setLineWidth(0.15);
    doc.line(gx, plotTop, gx, plotTop + plotH);
  }
  // X-axis labels Left Panel
  setFont(doc, 'normal');
  doc.setFontSize(6.4);
  setText(doc, C.muted);
  for (let i = 0; i <= 4; i++) {
    const val = Math.round((maxDosageScale / 4) * i);
    const gx = leftPanelX + (leftPanelW / 4) * i;
    doc.text(String(val), gx, plotTop + plotH + 4, { align: 'center' });
  }
  doc.text(tr('Dozaj (kg/m³) · BRN 0–800'), leftPanelX + leftPanelW / 2, plotTop + plotH + 8, {
    align: 'center',
  });

  // Vertical Gridlines & X-axis labels Right Panel (0, 35, 70, 100)
  [35, 70].forEach((mark) => {
    const gx = rightPanelX + (mark / 100) * rightPanelW;
    setStroke(doc, C.borderStrong);
    doc.setLineWidth(0.2);
    doc.line(gx, plotTop, gx, plotTop + plotH);
  });
  [0, 35, 70, 100].forEach((mark) => {
    const gx = rightPanelX + (mark / 100) * rightPanelW;
    doc.text(String(mark), gx, plotTop + plotH + 4, { align: 'center' });
  });
  doc.text(tr('Zemin Direnci (DI)'), rightPanelX + rightPanelW / 2, plotTop + plotH + 8, {
    align: 'center',
  });

  // Target Dosage Vertical Dashed Line
  const targetX =
    leftPanelX + (Math.min(log.targetDosageKgM3, maxDosageScale) / maxDosageScale) * leftPanelW;
  setStroke(doc, C.gold);
  doc.setLineWidth(0.45);
  for (let sy = plotTop; sy < plotTop + plotH - 1; sy += 3.2) {
    doc.line(targetX, sy, targetX, Math.min(sy + 1.8, plotTop + plotH));
  }

  // Helper to draw polyline segments
  const drawTrace = (
    pts: Array<{ x: number; y: number }>,
    color: RGB,
    lineWidth: number
  ) => {
    if (pts.length < 2) return;
    setStroke(doc, color);
    doc.setLineWidth(lineWidth);
    for (let i = 1; i < pts.length; i++) {
      doc.line(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    }
  };

  const downPts = log.trace.filter((t) => t.phase === 'down');
  const upPts = log.trace.filter((t) => t.phase === 'up');

  // Dosage: Descent (Blue) & Withdrawal (Emerald)
  drawTrace(
    downPts.map((t) => ({
      x: leftPanelX + (Math.min(Math.max(t.dosage, 0), maxDosageScale) / maxDosageScale) * leftPanelW,
      y: depthToY(t.depth),
    })),
    C.blueText,
    0.55
  );

  drawTrace(
    upPts.map((t) => ({
      x: leftPanelX + (Math.min(Math.max(t.dosage, 0), maxDosageScale) / maxDosageScale) * leftPanelW,
      y: depthToY(t.depth),
    })),
    C.emeraldText,
    0.65
  );

  // BRN (Indigo, combined average or withdrawal trace)
  const brnSource = upPts.length >= 2 ? upPts : downPts;
  drawTrace(
    brnSource.map((t) => ({
      x: leftPanelX + (Math.min(Math.max(t.brn, 0), maxBrnScale) / maxBrnScale) * leftPanelW,
      y: depthToY(t.depth),
    })),
    C.indigoText,
    0.45
  );

  // Drilling Index Right Panel: Descent (Amber) + Withdrawal (Slate)
  drawTrace(
    downPts.map((t) => ({
      x: rightPanelX + (Math.min(Math.max(t.di, 0), 100) / 100) * rightPanelW,
      y: depthToY(t.depth),
    })),
    C.amberText,
    0.6
  );

  drawTrace(
    upPts.map((t) => ({
      x: rightPanelX + (Math.min(Math.max(t.di, 0), 100) / 100) * rightPanelW,
      y: depthToY(t.depth),
    })),
    C.muted,
    0.4
  );

  // Bottom Quality Verification Bar
  const boxY = plotTop + plotH + 14;
  setFill(doc, C.surface);
  setStroke(doc, C.borderStrong);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, boxY, CONTENT_W, 18, 2, 2, 'FD');

  setFont(doc, 'bold');
  doc.setFontSize(7.5);
  setText(doc, C.ink);
  doc.text(tr('KALİTE KONTROL & ONAY'), MARGIN_X + 4, boxY + 5.5);

  setFont(doc, 'normal');
  doc.setFontSize(7.2);
  setText(doc, C.inkMid);
  doc.text(
    tr(
      `Bu log kaydı Aydın Jeoteknik DSM takip sistemi tarafından oluşturulmuştur. Kolon Ø${log.diameterCm} cm, ${fmtDec(
        log.maxDepthM,
        2
      )} m derinlik, ${log.bottomMixSec} sn dip karıştırma ve ${fmtNum(
        log.totalCementKg
      )} kg çimento ile tamamlanmıştır.`
    ),
    MARGIN_X + 4,
    boxY + 10.5,
    { maxWidth: CONTENT_W - 56 }
  );

  setFont(doc, 'bold');
  doc.setFontSize(7.2);
  setText(doc, C.muted);
  doc.text(tr('Şantiye Mühendisi İmza'), MARGIN_X + CONTENT_W - 24, boxY + 5.5, { align: 'center' });
  setStroke(doc, C.borderStrong);
  doc.line(MARGIN_X + CONTENT_W - 44, boxY + 14.5, MARGIN_X + CONTENT_W - 4, boxY + 14.5);

  drawFooter(doc, `DSM Kuyu Delgi Logu — Kuyu #${log.wellNumber}`);

  const safeProj = log.projectName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const fileName = `DSM_Kuyu_${log.wellNumber}_${safeProj || 'Log'}_${log.dateStr}.pdf`;
  downloadBlob(fileName, doc.output('blob'), onDone, 'PDF');
}

/**
 * Borderless A4 Keller-style Deep Soil Mixing Log PDF for Live Timer sessions.
 */
export function exportTimerLogPdf(
  log: TimerLogEntry,
  context: {
    projects: Project[];
    maintSettings: MaintSettings;
    notify?: (msg: string) => void;
  }
): void {
  try {
    const doc = makePDF();
    const proj = context.projects.find((p) => p.id === log.projectId) || null;
    const ms = context.maintSettings || DEFAULT_MAINT;
    const depthM =
      Number(log.depthM) ||
      parseFloat(String(proj?.depth ?? proj?.wellDepth ?? '').replace(',', '.')) ||
      12;
    const diaCm =
      Number(log.diameterCm) ||
      parseFloat(String(proj?.diameter ?? proj?.wellDiameter ?? '').replace(',', '.')) ||
      60;
    const cemKg = Number(log.cementPerWellKg) || Number(proj?.cementPerWell) || 950;
    const scRatio = log.scRatio || proj?.scRatio || '1/1';
    const bmSec = Number(log.bottomMixSec) || 10;
    const downPct = log.downPct !== undefined ? log.downPct : ms.injectionDownPct ?? 50;

    const mix = calcSlurryMix(cemKg, scRatio);
    const met = calcDsmTechnicalMetrics({
      diameterCm: diaCm,
      depthM,
      cementPerWellKg: cemKg,
      wellCount: proj?.wellCount || 1,
      scRatio,
      maint: ms,
      downPctOverride: downPct,
    });

    const dosage = met?.cementDosageKgPerM3 || Math.round(cemKg / (Math.PI * (diaCm / 200) ** 2 * depthM));
    const brnVal = Number(log.brn) || met?.brn || 480;
    const downSpd = Number(log.downSpeedMPerMin) || met?.downSpeedMPerMin || 1.08;
    const upSpd = Number(log.upSpeedMPerMin) || met?.upSpeedMPerMin || 1.09;
    const lpm = Number(log.effectiveLiterPerMin) || met?.effectiveLiterPerMin || 85;
    const downSec =
      Number(log.downTotalSec) ||
      met?.downTotalSec ||
      Math.round((depthM / Math.max(0.1, downSpd)) * 60);
    const upSec =
      Number(log.upTotalSec) ||
      met?.upTotalSec ||
      Math.round((depthM / Math.max(0.1, upSpd)) * 60);
    const totalSec = Number(log.durationSec) || downSec + bmSec + upSec;
    const sg = mix?.densityKgPerL || 1.52;
    const groutL = mix?.totalLiters || Math.round(cemKg * 1.32);
    const rigName = ms.rigName || proj?.rigName || 'Hitachi Zaxis 280 LCH';

    const fmtMS = (s?: number | null): string => {
      const n = Math.max(0, Math.round(s || 0));
      const h = Math.floor(n / 3600);
      const m = Math.floor((n % 3600) / 60);
      const r = n % 60;
      return h > 0
        ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
        : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    };
    const fmtD = (ts?: number | null): string => {
      if (!ts) return '-';
      const d = new Date(ts);
      return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
    };
    const fmtT = (ts?: number | null): string => {
      if (!ts) return '-';
      const d = new Date(ts);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    };

    // Borderless A4 Keller Layout — Clean Centered Black Header
    setFont(doc, 'bold');
    doc.setFontSize(14);
    setText(doc, [15, 23, 42]);
    doc.text(tr('Deep Soil Mixing Log'), 105, 15.5, { align: 'center' });

    const adaParsel = [
      proj?.ada ? `${proj.ada} Ada` : '',
      proj?.parsel ? `${proj.parsel} Parsel` : '',
    ]
      .filter(Boolean)
      .join(' / ');
    const baseCompany = (
      proj?.company ||
      (log.projectName || '').split(/\s*[—–-]\s*/)[0] ||
      'DSM Projesi'
    ).trim();
    let subTitle = tr([baseCompany, adaParsel].filter(Boolean).join(' · '));
    if (subTitle.length > 76) subTitle = `${subTitle.slice(0, 75)}…`;

    setFont(doc, 'bold');
    doc.setFontSize(8.8);
    setText(doc, [30, 41, 59]);
    doc.text(subTitle, 105, 21.5, { align: 'center' });

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(10, 25.5, 200, 25.5);

    const c1: Array<[string, string]> = [
      ['Kolon Çapı:', `${fmtDec(diaCm / 100, 2)} m`],
      ['Kolon Boyu:', `${fmtDec(depthM, 2)} m`],
      ['Üst Kot Derinliği:', '0,00 m'],
      ['Ön Karışım Suyu:', '0 L'],
      ['Ort. Şerbet SG:', `${fmtDec(sg, 2)}`],
      ['Toplam Şerbet Hacmi:', `${fmtNum(groutL)} L`],
      ['Toplam Bağlayıcı:', `${fmtNum(cemKg)} kg`],
      ['Ort. Bağlayıcı Dozajı:', `${fmtNum(dosage)} kg/m³`],
    ];
    const c2: Array<[string, string]> = [
      ['İniş Ort. Enj. Debisi:', `${fmtDec(lpm, 1)} L/dk`],
      ['Çıkış Ort. Enj. Debisi:', `${fmtDec(lpm, 1)} L/dk`],
      ['Ort. İniş Hızı:', `${fmtDec(downSpd, 2)} m/dk`],
      ['Ort. Çıkış Hızı:', `${fmtDec(upSpd, 2)} m/dk`],
      ['Eğim (X):', log.incX !== undefined ? `${log.incX}°` : '—'],
      ['Eğim (Y):', log.incY !== undefined ? `${log.incY}°` : '—'],
      ['Proje X:', '0,00 m'],
      ['Proje Y:', '0,00 m'],
    ];
    const c3: Array<[string, string]> = [
      ['Tarih:', fmtD(log.startedAt)],
      ['Başlangıç:', fmtT(log.startedAt)],
      ['Bitiş:', log.endedAt ? fmtT(log.endedAt) : '-'],
      ['İniş Süresi:', fmtMS(downSec)],
      ['Çıkış Süresi:', fmtMS(upSec)],
      ['Toplam Süre:', fmtMS(totalSec)],
      ['Makine:', rigName],
      ['Proje Z:', '0,00 m'],
    ];

    const y0 = 31.5;
    const rh = 4.9;
    const drawCol = (rows: Array<[string, string]>, lx: number, rx: number) => {
      rows.forEach((r, i) => {
        const y = y0 + i * rh;
        setFont(doc, 'bold');
        doc.setFontSize(7.1);
        setText(doc, [15, 23, 42]);
        doc.text(tr(r[0]), lx, y);
        setFont(doc, 'normal');
        doc.setFontSize(7.1);
        setText(doc, [15, 23, 42]);
        doc.text(tr(r[1]), rx, y, { align: 'right' });
      });
    };
    drawCol(c1, 10.5, 68.5);
    drawCol(c2, 74.5, 134.5);
    drawCol(c3, 140.5, 199.5);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(10, 70.5, 200, 70.5);

    // Deterministic pseudo-random curve generator seeded by log id
    let seed = (Number(log.id) || 1234567) % 2147483647;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const pyTop = 84;
    const pyBot = 253;
    const pH = pyBot - pyTop;
    const lx0 = 20;
    const lx1 = 128;
    const lw = lx1 - lx0;
    const rx0 = 139;
    const rx1 = 192;
    const rw = rx1 - rx0;
    const maxDepth = Math.max(2, Math.ceil(depthM));
    const dStep = maxDepth <= 10 ? 1 : maxDepth <= 20 ? 2 : 5;
    const maxVal = Math.max(1000, Math.ceil((Math.max(dosage, brnVal) * 1.25) / 100) * 100);
    const xTicks = 10;

    setFont(doc, 'bold');
    doc.setFontSize(8);
    setText(doc, [15, 23, 42]);
    doc.text(tr('Bağlayıcı Dozajı (kg/m³) ve BRN'), (lx0 + lx1) / 2, 77, { align: 'center' });
    doc.text(tr('Delgi İndeksi'), (rx0 + rx1) / 2, 77, { align: 'center' });

    setFont(doc, 'normal');
    doc.setFontSize(6.4);
    setText(doc, [71, 85, 105]);
    for (let i = 0; i <= xTicks; i++) {
      const v = Math.round((maxVal / xTicks) * i);
      const x = lx0 + lw * (i / xTicks);
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.24);
      doc.line(x, pyTop, x, pyBot);
      doc.text(String(v), x, pyTop - 2, { align: 'center' });
    }
    [0, 50, 100].forEach((v) => {
      const x = rx0 + rw * (v / 100);
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.24);
      doc.line(x, pyTop, x, pyBot);
      doc.text(String(v), x, pyTop - 2, { align: 'center' });
    });
    for (let d = 0; d <= maxDepth; d += dStep) {
      const y = pyTop + pH * (d / maxDepth);
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.24);
      doc.line(lx0, y, lx1, y);
      doc.line(rx0, y, rx1, y);
      setText(doc, [71, 85, 105]);
      doc.setFontSize(6.6);
      doc.text(String(d), lx0 - 2, y + 1.1, { align: 'right' });
      doc.text(String(d), rx1 + 2, y + 1.1, { align: 'left' });
    }
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.24);
    doc.rect(lx0, pyTop, lw, pH);
    doc.rect(rx0, pyTop, rw, pH);

    setFont(doc, 'bold');
    doc.setFontSize(7);
    setText(doc, [51, 65, 85]);
    doc.text(tr('Derinlik (m)'), 11.5, pyTop + pH / 2 + 8, { angle: 90 });
    doc.text(tr('Derinlik (m)'), 200, pyTop + pH / 2 + 8, { angle: 90 });

    const tx = lx0 + lw * Math.min(1, dosage / maxVal);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([2, 1.5], 0);
    doc.line(tx, pyTop, tx, pyBot);
    if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([], 0);

    const N = 72;
    const bPts: Array<[number, number]> = [];
    const rPts: Array<[number, number]> = [];
    const iPts: Array<[number, number]> = [];
    let bCur = dosage * 0.65;
    let rCur = brnVal * 0.95;
    let diCur = 16;
    for (let i = 0; i <= N; i++) {
      const frac = i / N;
      const dm = frac * depthM;
      const y = pyTop + pH * (dm / maxDepth);
      const spk = frac > 0.6 && frac < 0.66 ? 1 : 0;
      const targetB = frac < 0.07 ? dosage * (0.58 + (frac / 0.07) * 0.42) : dosage;
      bCur = Math.max(
        20,
        Math.min(maxVal * 0.97, bCur * 0.5 + targetB * 0.5 + (rnd() - 0.5) * dosage * 0.14 + spk * dosage * 0.16)
      );
      rCur = Math.max(
        30,
        Math.min(maxVal * 0.97, rCur * 0.45 + brnVal * 0.55 + (rnd() - 0.5) * brnVal * 0.24 + spk * brnVal * 0.48)
      );
      diCur = Math.max(5, Math.min(94, diCur * 0.5 + 16 * 0.5 + (rnd() - 0.5) * 8 + spk * 42));
      bPts.push([lx0 + lw * (bCur / maxVal), y]);
      rPts.push([lx0 + lw * (rCur / maxVal), y]);
      iPts.push([rx0 + rw * (diCur / 100), y]);
    }
    const drawCurve = (pts: Array<[number, number]>, col: readonly [number, number, number], w: number) => {
      doc.setDrawColor(col[0], col[1], col[2]);
      doc.setLineWidth(w);
      for (let i = 1; i < pts.length; i++) {
        doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      }
    };
    drawCurve(bPts, [37, 99, 235], 0.55);
    drawCurve(rPts, [153, 27, 27], 0.55);
    drawCurve(iPts, [37, 99, 235], 0.55);

    const legY = 259.5;
    setFont(doc, 'normal');
    doc.setFontSize(7);
    setText(doc, [51, 65, 85]);
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.7);
    doc.line(54, legY - 0.8, 62, legY - 0.8);
    doc.text(tr('Bağlayıcı'), 64, legY);
    doc.setDrawColor(153, 27, 27);
    doc.setLineWidth(0.7);
    doc.line(83, legY - 0.8, 91, legY - 0.8);
    doc.text(tr('BRN'), 93, legY);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(10, 266, 200, 266);
    setFont(doc, 'bold');
    doc.setFontSize(16.5);
    setText(doc, [15, 23, 42]);
    doc.text(tr('DSM PLC Veri Kayıt Raporu'), 10.5, 280.5);
    drawLogo(doc, 185, 269.5, 14.5);
    setFont(doc, 'bold');
    doc.setFontSize(9.5);
    setText(doc, [15, 23, 42]);
    doc.text(tr('AYDIN JEOTEKNİK'), 165, 276.2, { align: 'center' });
    setFont(doc, 'normal');
    doc.setFontSize(6.6);
    setText(doc, [15, 23, 42]);
    doc.text(tr('MÜHENDİSLİK'), 165, 280.5, { align: 'center' });

    const safeName = toSafeFilename(log.projectName || 'Kuyu') || 'Kuyu';
    downloadBlob(
      `DSM_Log_${safeName}_${fmtD(log.startedAt).replace(/\./g, '-')}.pdf`,
      doc.output('blob'),
      context.notify,
      'Deep Soil Mixing Log PDF'
    );
  } catch (err) {
    context.notify?.(
      `PDF oluşturulamadı: ${err instanceof Error ? err.message : 'hata'}`
    );
  }
}

/**
 * Jean Lutz SMX + Aydın Jeoteknik 1-Sayfa Ana Kuyu Kayıt Raporu (TS EN 14679)
 * Üstte özet başlık, ortada V-şeklinde Derinlik–Zaman grafiği,
 * altta 5 renkli dolgulu derinlik profili (Hız, RPM, Debi, BRN, Metre Başına Hacim).
 */
export function exportJeanLutzSmxPDF(
  log: CompletedWellLog,
  onDone?: (msg: string) => void
): void {
  const doc = makePDF();
  const summary = computeWellPhaseSummary(log);
  const maxDepth = Math.max(2, Math.ceil(Math.max(log.targetDepthM, log.maxDepthM)));
  const bladeCount = log.bladeCount || 6;
  const bins = computeDepthBins(log.trace, log.maxDepthM || log.targetDepthM, log.diameterCm, log.scRatio, bladeCount, 0.25);
  const meterBars = computePerMeterBars(bins, log.maxDepthM || log.targetDepthM, log.totalSlurryL);
  const rigName = log.rigName || 'Hitachi Zaxis 280 LCC';

  // --- Top Drafting Header Frame (Jean Lutz SMX style + Aydın Jeoteknik Identity) ---
  const fx = 10;
  const fw = 190;
  setStroke(doc, [71, 85, 105]);
  doc.setLineWidth(0.35);
  doc.rect(fx, 8, fw, 32);

  // Logo block left
  drawLogo(doc, fx + 3, 10.5, 16);
  setFont(doc, 'bold');
  doc.setFontSize(9.5);
  setText(doc, [15, 23, 42]);
  doc.text(tr('AYDIN JEOTEKNİK'), fx + 21.5, 16.5);
  setFont(doc, 'normal');
  doc.setFontSize(6.5);
  setText(doc, [71, 85, 105]);
  doc.text(tr('MÜHENDİSLİK · TS EN 14679'), fx + 21.5, 20.5);
  doc.text(tr(`Makine: ${rigName}`), fx + 21.5, 25);

  // Vertical divider 1
  doc.line(fx + 68, 8, fx + 68, 40);
  // Horizontal divider right side
  doc.line(fx + 68, 18.5, fx + fw, 18.5);

  // Center-right title row
  setFont(doc, 'bold');
  doc.setFontSize(12);
  setText(doc, [15, 23, 42]);
  doc.text(tr(`SMX — K-${log.wellNumber}`), fx + 72, 15.2);

  setFont(doc, 'normal');
  doc.setFontSize(7.5);
  setText(doc, [71, 85, 105]);
  const projLine = [log.projectName, log.projectAdaParsel].filter(Boolean).join(' · ');
  doc.text(tr(projLine).slice(0, 52), fx + fw - 3, 15, { align: 'right' });

  // Vertical divider 2 in lower metadata row
  doc.line(fx + 132, 18.5, fx + 132, 40);

  const metaLeft: Array<[string, string]> = [
    ['Tarih:', fmtDate(log.dateStr)],
    ['Başlangıç / Bitiş:', `${log.startedAt} — ${log.finishedAt}`],
    ['İniş / Çıkış Süresi:', `${fmtClockMMSS(summary.downDurationSec)} / ${fmtClockMMSS(summary.upDurationSec)}`],
    ['Toplam Süre:', fmtClockMMSS(log.durationSec)],
  ];
  const metaRight: Array<[string, string]> = [
    ['Kolon Boyu / Çap:', `${fmtDec(log.maxDepthM, 2)} m · Ø${log.diameterCm} cm`],
    ['Ort. İniş / Çıkış:', `${fmtDec(summary.avgDownSpeedMMin, 2)} / ${fmtDec(summary.avgUpSpeedMMin, 2)} m/dk`],
    ['Eğim (X / Y):', `${log.incX !== undefined ? fmtDec(log.incX, 2) : '0,00'}° / ${log.incY !== undefined ? fmtDec(log.incY, 2) : '0,00'}°`],
    ['Şerbet / Dozaj:', `${fmtNum(log.totalSlurryL)} L · ${fmtNum(log.avgDosageKgM3)} kg/m³`],
  ];

  metaLeft.forEach((row, i) => {
    const ry = 23 + i * 4.6;
    setFont(doc, 'bold');
    doc.setFontSize(6.8);
    setText(doc, [71, 85, 105]);
    doc.text(tr(row[0]), fx + 70.5, ry);
    setFont(doc, 'normal');
    setText(doc, [15, 23, 42]);
    doc.text(tr(row[1]), fx + 129.5, ry, { align: 'right' });
  });
  metaRight.forEach((row, i) => {
    const ry = 23 + i * 4.6;
    setFont(doc, 'bold');
    doc.setFontSize(6.8);
    setText(doc, [71, 85, 105]);
    doc.text(tr(row[0]), fx + 134.5, ry);
    setFont(doc, 'normal');
    setText(doc, [15, 23, 42]);
    doc.text(tr(row[1]), fx + fw - 2.5, ry, { align: 'right' });
  });

  // --- Middle Chart: Jean Lutz V-Shaped Depth vs Measure Time ---
  const vtX = 20;
  const vtY = 50;
  const vtW = 178;
  const vtH = 54;

  setFont(doc, 'bold');
  doc.setFontSize(8);
  setText(doc, [15, 23, 42]);
  doc.text(tr('Ölçüm Süresi (dk:sn) — İniş & Çıkış Derinlik Profili'), vtX + vtW / 2, vtY - 5.2, { align: 'center' });

  const totalSec = Math.max(30, log.durationSec || (log.trace[log.trace.length - 1]?.elapsedSec || 300));
  const timeTicks = 6;
  setFont(doc, 'normal');
  doc.setFontSize(6.4);
  setText(doc, [71, 85, 105]);

  for (let i = 0; i <= timeTicks; i++) {
    const secVal = (totalSec / timeTicks) * i;
    const x = vtX + (vtW * i) / timeTicks;
    setStroke(doc, [203, 213, 225]);
    doc.setLineWidth(0.2);
    doc.line(x, vtY, x, vtY + vtH);
    doc.text(fmtClockMMSS(secVal), x, vtY - 1.4, { align: 'center' });
  }

  const dStepV = maxDepth <= 10 ? 2 : maxDepth <= 20 ? 4 : 5;
  for (let d = 0; d <= maxDepth; d += dStepV) {
    const y = vtY + (vtH * d) / maxDepth;
    setStroke(doc, [203, 213, 225]);
    doc.setLineWidth(0.2);
    doc.line(vtX, y, vtX + vtW, y);
    doc.text(String(d), vtX - 2, y + 1.1, { align: 'right' });
  }
  setStroke(doc, [71, 85, 105]);
  doc.setLineWidth(0.32);
  doc.rect(vtX, vtY, vtW, vtH);

  setFont(doc, 'bold');
  doc.setFontSize(7);
  setText(doc, [51, 65, 85]);
  doc.text(tr('Derinlik (m)'), 12.5, vtY + vtH / 2 + 7, { angle: 90 });

  // Plot V-curve from trace points
  if (log.trace.length > 1) {
    setStroke(doc, [15, 23, 42]);
    doc.setLineWidth(0.65);
    for (let i = 1; i < log.trace.length; i++) {
      const p0 = log.trace[i - 1];
      const p1 = log.trace[i];
      const x0 = vtX + Math.min(1, p0.elapsedSec / totalSec) * vtW;
      const y0 = vtY + Math.min(1, p0.depth / maxDepth) * vtH;
      const x1 = vtX + Math.min(1, p1.elapsedSec / totalSec) * vtW;
      const y1 = vtY + Math.min(1, p1.depth / maxDepth) * vtH;
      doc.line(x0, y0, x1, y1);
    }
  }

  // --- Bottom Section: 5 Filled-Area Jean Lutz Depth Columns ---
  const colTop = 123;
  const colH = 152;
  const colGap = 3.5;
  const startX = 16;
  const totalColsW = 184;
  const colW = (totalColsW - colGap * 4) / 5; // ~34 mm each

  const maxSpeed = Math.max(2, Math.ceil(Math.max(...bins.map((b) => b.avgSpeed), 1.5) * 1.3));
  const maxRpm = Math.max(60, Math.ceil((Math.max(...bins.map((b) => b.rpm), 45) * 1.25) / 10) * 10);
  const maxFlow = Math.max(120, Math.ceil((Math.max(...bins.map((b) => b.flowLpm), 90) * 1.25) / 20) * 20);
  const maxBrn = Math.max(600, Math.ceil((Math.max(...bins.map((b) => b.brnTotal), 450) * 1.2) / 100) * 100);
  const maxVolM = Math.max(300, Math.ceil((Math.max(...meterBars.map((b) => b.volumeLPerM), 220) * 1.35) / 50) * 50);

  interface ColSpec {
    title: string;
    unit: string;
    max: number;
    fill: RGB;
    stroke: RGB;
    values: Array<{ depth: number; val: number }>;
    isBars?: boolean;
  }

  const columns: ColSpec[] = [
    {
      title: 'İlerleme Hızı',
      unit: 'm/dk',
      max: maxSpeed,
      fill: [186, 198, 214],
      stroke: [51, 65, 85],
      values: bins.map((b) => ({ depth: b.depthMid, val: b.avgSpeed })),
    },
    {
      title: 'Burgu Devri',
      unit: 'RPM',
      max: maxRpm,
      fill: [134, 239, 172],
      stroke: [21, 128, 61],
      values: bins.map((b) => ({ depth: b.depthMid, val: b.rpm })),
    },
    {
      title: log.flowSensorActive ? 'Şerbet Debisi' : 'Debi (Hesap)',
      unit: 'L/dk',
      max: maxFlow,
      fill: [253, 224, 71],
      stroke: [161, 98, 7],
      values: bins.map((b) => ({ depth: b.depthMid, val: b.flowLpm })),
    },
    {
      title: 'BRN',
      unit: 'bıçak/m',
      max: maxBrn,
      fill: [214, 199, 165],
      stroke: [120, 92, 42],
      values: bins.map((b) => ({ depth: b.depthMid, val: b.brnTotal })),
    },
    {
      title: 'Hacim / Metre',
      unit: 'L/m',
      max: maxVolM,
      fill: [100, 116, 139],
      stroke: [30, 41, 59],
      values: [],
      isBars: true,
    },
  ];

  const depthTickStep = maxDepth <= 10 ? 1 : maxDepth <= 20 ? 2 : 5;

  columns.forEach((col, cIdx) => {
    const cx = startX + cIdx * (colW + colGap);

    // Header label
    setFont(doc, 'bold');
    doc.setFontSize(6.8);
    setText(doc, [15, 23, 42]);
    doc.text(tr(col.title), cx + colW / 2, colTop - 8.5, { align: 'center' });
    setFont(doc, 'normal');
    doc.setFontSize(6);
    setText(doc, [100, 116, 139]);
    doc.text(tr(`(${col.unit})`), cx + colW / 2, colTop - 5, { align: 'center' });

    // Top axis ticks (0, mid, max)
    doc.setFontSize(5.6);
    doc.text('0', cx, colTop - 1.3, { align: 'left' });
    doc.text(String(Math.round(col.max / 2)), cx + colW / 2, colTop - 1.3, { align: 'center' });
    doc.text(String(col.max), cx + colW, colTop - 1.3, { align: 'right' });

    // Filled area or 1-meter bars
    if (col.isBars) {
      meterBars.forEach((mb) => {
        const y0 = colTop + (mb.depthFrom / maxDepth) * colH;
        const y1 = colTop + (mb.depthTo / maxDepth) * colH;
        const bh = Math.max(1.2, y1 - y0 - 0.6);
        const bw = Math.min(colW - 8, (mb.volumeLPerM / col.max) * (colW - 6));
        setFill(doc, col.fill);
        doc.rect(cx, y0 + 0.3, Math.max(1, bw), bh, 'F');
        setFont(doc, 'bold');
        doc.setFontSize(6);
        setText(doc, [15, 23, 42]);
        doc.text(String(mb.volumeLPerM), cx + bw + 1.5, y0 + bh / 2 + 1.2);
      });
    } else if (col.values.length > 0) {
      // Draw horizontal filled slices for smooth, crisp vector area without polygon edge bugs
      const sliceH = colH / Math.max(1, col.values.length);
      setFill(doc, col.fill);
      col.values.forEach((pt, idx) => {
        const yTop = colTop + idx * sliceH;
        const w = Math.max(0.4, Math.min(colW, (pt.val / col.max) * colW));
        doc.rect(cx, yTop, w, sliceH + 0.15, 'F');
      });
      // Outer profile edge stroke
      setStroke(doc, col.stroke);
      doc.setLineWidth(0.35);
      for (let i = 1; i < col.values.length; i++) {
        const p0 = col.values[i - 1];
        const p1 = col.values[i];
        const x0 = cx + Math.min(1, p0.val / col.max) * colW;
        const y0 = colTop + Math.min(1, p0.depth / maxDepth) * colH;
        const x1 = cx + Math.min(1, p1.val / col.max) * colW;
        const y1 = colTop + Math.min(1, p1.depth / maxDepth) * colH;
        doc.line(x0, y0, x1, y1);
      }
      // Target BRN dashed reference line on BRN column
      if (col.title === 'BRN') {
        const targetBrn = 360;
        const tx = cx + Math.min(1, targetBrn / col.max) * colW;
        setStroke(doc, [185, 28, 28]);
        doc.setLineWidth(0.35);
        if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([1.6, 1.2], 0);
        doc.line(tx, colTop, tx, colTop + colH);
        if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([], 0);
      }
    }

    // Gridlines over fill
    setStroke(doc, [203, 213, 225]);
    doc.setLineWidth(0.16);
    doc.line(cx + colW / 2, colTop, cx + colW / 2, colTop + colH);
    for (let d = 0; d <= maxDepth; d += depthTickStep) {
      const y = colTop + (d / maxDepth) * colH;
      doc.line(cx, y, cx + colW, y);
      if (cIdx === 0) {
        setFont(doc, 'normal');
        doc.setFontSize(6.2);
        setText(doc, [51, 65, 85]);
        doc.text(String(d), cx - 2, y + 1.1, { align: 'right' });
      }
    }

    // Crisp box frame
    setStroke(doc, [71, 85, 105]);
    doc.setLineWidth(0.28);
    doc.rect(cx, colTop, colW, colH);
  });

  // Footer
  setStroke(doc, [203, 213, 225]);
  doc.setLineWidth(0.25);
  doc.line(10, 280.5, 200, 280.5);
  setFont(doc, 'bold');
  doc.setFontSize(7.2);
  setText(doc, [15, 23, 42]);
  doc.text(tr('AYDIN JEOTEKNİK MÜHENDİSLİK — DSM SMX İmalat Kayıt Raporu (TS EN 14679)'), 10, 285.5);
  setFont(doc, 'normal');
  doc.setFontSize(6.5);
  setText(doc, [100, 116, 139]);
  const gpsStr =
    log.lat && log.lng
      ? `GPS: ${log.lat.toFixed(5)}, ${log.lng.toFixed(5)} · ${log.mode === 'live' ? '4G Canlı' : 'Test/Simülasyon'}`
      : log.mode === 'live'
        ? 'GMTCNT + RUT204 4G Canlı'
        : 'Simülasyon Kaydı';
  doc.text(tr(gpsStr), 200, 285.5, { align: 'right' });

  const safeProj = toSafeFilename(log.projectName || 'Proje') || 'Proje';
  downloadBlob(
    `DSM_SMX_${safeProj}_K${log.wellNumber}_${log.dateStr}.pdf`,
    doc.output('blob'),
    onDone,
    `K-${log.wellNumber} SMX Raporu`
  );
}

/**
 * DAT Instruments Tarzı 2-Sayfa Kademeli Rapor (Sayfa 1: İniş / Delme, Sayfa 2: Çıkış / Geri Çekme)
 */
export function exportDatStepLogPDF(
  log: CompletedWellLog,
  onDone?: (msg: string) => void
): void {
  const doc = makePDF();
  const phases: Array<{ key: 'down' | 'up'; title: string; badge: string }> = [
    { key: 'down', title: 'Soil Mixing — İniş (Delme / Drilling)', badge: 'İNİŞ' },
    { key: 'up', title: 'Soil Mixing — Çıkış (Geri Çekme / Ascension)', badge: 'ÇIKIŞ' },
  ];

  phases.forEach((ph, pIdx) => {
    if (pIdx > 0) doc.addPage();
    const rows = computeDatStepRows(log, ph.key, 0.25);
    const totalVol = rows.reduce((a, r) => a + r.volumeL, 0);
    const volPerM = log.maxDepthM > 0 ? Math.round(totalVol / log.maxDepthM) : 0;

    // Header box
    setStroke(doc, [71, 85, 105]);
    doc.setLineWidth(0.32);
    doc.rect(10, 9, 190, 24);
    drawLogo(doc, 12.5, 11, 14);
    setFont(doc, 'bold');
    doc.setFontSize(10.5);
    setText(doc, [15, 23, 42]);
    doc.text(tr('AYDIN JEOTEKNİK · Kademeli Log'), 30, 16.5);
    setFont(doc, 'bold');
    doc.setFontSize(10);
    setText(doc, ph.key === 'down' ? [29, 78, 216] : [185, 28, 28]);
    doc.text(tr(ph.title), 197, 16.5, { align: 'right' });

    doc.line(10, 22, 200, 22);
    setFont(doc, 'normal');
    doc.setFontSize(7.2);
    setText(doc, [51, 65, 85]);
    doc.text(
      tr(`Proje: ${log.projectName} · Kolon: K-${log.wellNumber} · Tarih: ${fmtDate(log.dateStr)}`),
      12.5,
      27
    );
    doc.text(
      tr(`Boy: ${fmtDec(log.maxDepthM, 2)} m · Çap: Ø${log.diameterCm} cm · Hacim: ${Math.round(totalVol)} L (${volPerM} L/m)`),
      197,
      27,
      { align: 'right' }
    );
    doc.text(
      tr(`Makine: ${log.rigName || 'Hitachi Zaxis 280 LCC'} · Eğim X/Y: ${fmtDec(log.incX ?? 0, 2)}° / ${fmtDec(log.incY ?? 0, 2)}°`),
      12.5,
      31.2
    );

    // Table column coordinates
    const tTop = 43;
    const tH = 232;
    const cols = [
      { label: 'Derinlik [m]', x: 10, w: 18 },
      { label: 'Saat', x: 28, w: 20 },
      { label: 'Adım [sn]', x: 48, w: 30 },
      { label: 'Hız [m/dk]', x: 78, w: 24 },
      { label: 'Devir [RPM]', x: 102, w: 28 },
      { label: 'Debi [L/dk]', x: 130, w: 32 },
      { label: 'Hacim [L]', x: 162, w: 38 },
    ];

    // Column headers
    setFill(doc, [241, 245, 249]);
    doc.rect(10, tTop - 6.5, 190, 6.5, 'F');
    setStroke(doc, [100, 116, 139]);
    doc.setLineWidth(0.25);
    doc.rect(10, tTop - 6.5, 190, tH + 6.5);
    cols.forEach((c) => {
      doc.line(c.x, tTop - 6.5, c.x, tTop + tH);
      setFont(doc, 'bold');
      doc.setFontSize(6.6);
      setText(doc, [15, 23, 42]);
      doc.text(tr(c.label), c.x + c.w / 2, tTop - 2.3, { align: 'center' });
    });

    const maxRows = Math.min(rows.length, 46);
    const rowH = tH / Math.max(1, maxRows);
    const maxStep = Math.max(15, ...rows.map((r) => r.stepSec));
    const maxRpm = Math.max(60, ...rows.map((r) => r.rpm));
    const maxFlow = Math.max(120, ...rows.map((r) => r.flowLpm));
    const maxVol = Math.max(25, ...rows.map((r) => r.volumeL));

    rows.slice(0, maxRows).forEach((r, idx) => {
      const ry = tTop + idx * rowH;
      const textY = ry + rowH * 0.72;
      setStroke(doc, [226, 232, 240]);
      doc.setLineWidth(0.12);
      doc.line(10, ry + rowH, 200, ry + rowH);

      setFont(doc, 'normal');
      doc.setFontSize(6.1);
      setText(doc, [15, 23, 42]);
      doc.text(fmtDec(r.depthM, 2), cols[0].x + cols[0].w - 2, textY, { align: 'right' });
      doc.text(r.timeStr, cols[1].x + cols[1].w / 2, textY, { align: 'center' });

      // Step [s] blue horizontal bar (DAT style)
      doc.text(fmtDec(r.stepSec, 1), cols[2].x + 2, textY);
      const stepBarW = Math.min(cols[2].w - 11, (r.stepSec / maxStep) * (cols[2].w - 11));
      setFill(doc, [99, 102, 241]);
      doc.rect(cols[2].x + 10, ry + 0.6, Math.max(0.8, stepBarW), Math.max(1, rowH - 1.2), 'F');

      // Speed
      doc.text(fmtDec(r.speedMMin, 2), cols[3].x + cols[3].w - 2, textY, { align: 'right' });

      // RPM orange bar
      doc.text(String(r.rpm), cols[4].x + 2, textY);
      const rpmBarW = Math.min(cols[4].w - 10, (r.rpm / maxRpm) * (cols[4].w - 10));
      setFill(doc, [249, 115, 22]);
      doc.rect(cols[4].x + 9, ry + 0.7, Math.max(0.8, rpmBarW), Math.max(1, rowH - 1.4), 'F');

      // Flow green bar
      doc.text(fmtDec(r.flowLpm, 0), cols[5].x + 2, textY);
      const flowBarW = Math.min(cols[5].w - 11, (r.flowLpm / maxFlow) * (cols[5].w - 11));
      setFill(doc, [34, 197, 94]);
      doc.rect(cols[5].x + 10, ry + 0.7, Math.max(0.8, flowBarW), Math.max(1, rowH - 1.4), 'F');

      // Volume red bar (DAT style)
      doc.text(fmtDec(r.volumeL, 1), cols[6].x + 2, textY);
      const volBarW = Math.min(cols[6].w - 12, (r.volumeL / maxVol) * (cols[6].w - 12));
      setFill(doc, [220, 38, 38]);
      doc.rect(cols[6].x + 11, ry + 0.6, Math.max(0.8, volBarW), Math.max(1, rowH - 1.2), 'F');
    });

    // Footer
    setFont(doc, 'normal');
    doc.setFontSize(6.5);
    setText(doc, [100, 116, 139]);
    doc.text(tr('Operatör: ______________________'), 12, 285);
    doc.text(tr('Kontrol Mühendisi: ______________________'), 112, 285);
    doc.text(`Sayfa ${pIdx + 1}/2`, 200, 285, { align: 'right' });
  });

  const safeProj = toSafeFilename(log.projectName || 'Proje') || 'Proje';
  downloadBlob(
    `DSM_DAT_Kademe_${safeProj}_K${log.wellNumber}_${log.dateStr}.pdf`,
    doc.output('blob'),
    onDone,
    `K-${log.wellNumber} DAT Kademe Raporu`
  );
}


