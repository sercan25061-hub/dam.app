// Pure JS domain layer for "Pompa Debi, Verim ve Hat Analizi" (KM-P 120 default preset)
// Shared by unit tests (test/pump_calc.test.mjs) and embedded in index.html.

export function parseTrNum(v, fallback = 0) {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  const s = String(v ?? "").trim().replace(/\s+/g, "");
  if (!s) return fallback;
  // If both "." and "," appear, decide which is decimal by last occurrence
  let norm = s;
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      norm = s.replace(/\./g, "").replace(",", ".");
    } else {
      norm = s.replace(/,/g, "");
    }
  } else if (s.includes(",")) {
    norm = s.replace(",", ".");
  }
  const n = Number(norm);
  return Number.isFinite(n) ? n : fallback;
}

export function fmtTr(n, dec = 1) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("tr-TR", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

export function fmtIntTr(n) {
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("tr-TR");
}

export function fmtMinSec(totalSec) {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return "—";
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export const DEFAULT_PUMP_PROFILE = {
  id: "kmp120-1",
  name: "KM-P 120 (1. Pompa)",
  // Çimento bloğu
  cementBoreMm: 125,
  cementRodMm: 30,
  isDoubleActing: true,
  cylinderCount: 1,
  strokeCm: 22,
  isFullCycleRate: true,
  rate: 21.6,
  volEffPct: 88,
  checkValveNote:
    "Alt emiş bilya ~70 mm, üst basma bilya ~63,5 mm, yatak iç delik ~50–52 mm, kılavuzsuz serbest bilya yapısı.",
  // Tahrik ve hidrolik
  motorNote:
    "Omega Motor 3MAS 180LA4, 22 kW (S1), 4 kutup, 1470 d/dk @ 50 Hz (400 V ~42,2 A, Y-Δ kol ~24,4 A)",
  nominalRpm: 1470,
  motorKwNominal: 22,
  freqHz: 51.2,
  pumpModel: "Casappa KP30.43D0",
  pumpType: "fixed", // "fixed" | "variable"
  pumpDispCc: 43.98,
  oilPumpVolEffPct: 93.5,
  oilPumpHmEffPct: 90,
  hydBoreMm: 80,
  hydRodMm: 40,
  mechEffPct: 85,
  hydLossBar: 12,
  reliefBar: 155,
  powerLimiterEnabled: true,
  pumpNote: "",
  oilNote: "ISO VG 46 / VG 68 karışımı (kışın salt ISO VG 46 önerilir).",
  // Emiş, basma hattı ve uç takım
  suctionNote: '6 m yatay U-yay, ~2½"–3" spiralli vakum hortumu (önerilen hedef ~2,5–3 m).',
  mainHoseLengthM: 70,
  mainHoseIdMm: 19.0,
  includeEndAssembly: true,
  crmEnabled: true,
  crmIdMm: 12.0,
  crmLengthM: 0.4,
  kCrm: 2.5,
  tijMode: "hose", // "off" | "hose" | "steel"
  tijHoseLengthM: 9.0,
  tijHoseIdMm: 15.9,
  tijSteelIdMm: 40.0,
  tijSteelRoughnessMm: 0.06,
  nozzleEnabled: true,
  nozzleCount: 3,
  nozzleDiaMm: 8.0,
  nozzleCd: 0.75,
  viscosityCp: 5.0,
  roughnessMm: 0.04,
  kFitMain: 2.0,
  // Karışım ve hedef
  wcRatio: 1.0,
  rhoCement: 3.15,
  rhoWater: 1.0,
  batchCementKg: 475,
  measuredMin: 7,
  measuredSecPart: 0,
  targetMode: "cement", // "cement" | "flow"
  targetCementKgH: 5500,
  targetFlowLpm: 120.77,
  siloTon: 27,
  dailyWorkHours: 5.5,
  otherLoadKw: 22,
  fuelPriceTl: 86.7,
};

export const KMP500_PUMP_PROFILE = {
  ...DEFAULT_PUMP_PROFILE,
  id: "kmp500-2",
  name: "KM-P 500 (2. Pompa)",
  cementBoreMm: 125,
  cementRodMm: 30,
  isDoubleActing: true,
  cylinderCount: 1,
  strokeCm: 22,
  motorNote:
    "Omega 3MAS 180LA4, 22 kW (S1), 4 kutup, 1470 d/dk @ 50 Hz (400 V ~42,2 A)",
  nominalRpm: 1470,
  motorKwNominal: 22,
  freqHz: 51.2,
  pumpModel: "Kawasaki K3VL45",
  pumpType: "variable",
  pumpDispCc: 45.0,
  oilPumpVolEffPct: 95,
  oilPumpHmEffPct: 92,
  hydBoreMm: 80,
  hydRodMm: 40,
  hydLossBar: 12,
  reliefBar: 155,
  powerLimiterEnabled: true,
  pumpNote:
    "Kawasaki K3VL45 değişken debili eksenel pistonlu pompa; üstte iki kademeli kontrol bloğu var, metal tip etiketi teyit bekler.",
};

export const DEFAULT_PUMP_PROFILES = [DEFAULT_PUMP_PROFILE, KMP500_PUMP_PROFILE];

export const DEFAULT_PUMP_TESTS = [];

export function validateProfile(p) {
  const errs = [];
  if (!(p.cementBoreMm > 0)) errs.push("Çimento gömlek çapı 0'dan büyük olmalı.");
  if (p.isDoubleActing && p.cementRodMm >= p.cementBoreMm)
    errs.push("Çimento mil çapı, gömlek çapından küçük olmalı.");
  if (!(p.strokeCm > 0)) errs.push("Strok uzunluğu 0'dan büyük olmalı.");
  if (!(p.cylinderCount >= 1)) errs.push("Silindir sayısı en az 1 olmalı.");
  if (!(p.volEffPct > 0 && p.volEffPct <= 100))
    errs.push("Hacimsel verim %1–%100 arasında olmalı.");
  if (!(p.freqHz > 0)) errs.push("Jeneratör frekansı 0'dan büyük olmalı.");
  if (!(p.hydBoreMm > 0)) errs.push("Hidrolik silindir çapı 0'dan büyük olmalı.");
  if (p.hydRodMm >= p.hydBoreMm)
    errs.push("Hidrolik mil çapı, silindir çapından küçük olmalı.");
  if (!(p.reliefBar > p.hydLossBar))
    errs.push("Tahliye ayarı, hidrolik devre kaybından büyük olmalı.");
  if (!(p.rhoCement > 0 && p.rhoWater > 0))
    errs.push("Çimento ve su özgül ağırlıkları 0'dan büyük olmalı.");
  return errs;
}

export function pipeDpBar(qLpm, lengthM, idMm, rhoKgM3, muPaS, epsMm) {
  if (!(qLpm > 0) || !(lengthM > 0) || !(idMm > 0)) return 0;
  const D = idMm / 1000;
  const eps = Math.max(0, epsMm) / 1000;
  const A = (Math.PI * D * D) / 4;
  const v = qLpm / 60000 / A;
  const Re = (rhoKgM3 * v * D) / Math.max(1e-7, muPaS);
  let f;
  if (Re < 2300) {
    f = 64 / Math.max(1e-6, Re);
  } else {
    const term = eps / (3.7 * D) + 5.74 / Math.pow(Re, 0.9);
    const lg = Math.log10(term);
    f = 0.25 / (lg * lg);
  }
  return (f * (lengthM / D) * ((rhoKgM3 * v * v) / 2)) / 1e5;
}

export function minorDpBar(qLpm, idMm, kCoeff, rhoKgM3) {
  if (!(qLpm > 0) || !(idMm > 0) || !(kCoeff > 0)) return 0;
  const D = idMm / 1000;
  const A = (Math.PI * D * D) / 4;
  const v = qLpm / 60000 / A;
  return (kCoeff * ((rhoKgM3 * v * v) / 2)) / 1e5;
}

export function nozzleDpBar(qLpm, count, diaMm, cd, rhoKgM3) {
  if (!(qLpm > 0) || !(count > 0) || !(diaMm > 0) || !(cd > 0)) {
    return { dpBar: 0, jetMs: 0 };
  }
  const d = diaMm / 1000;
  const A = count * ((Math.PI * d * d) / 4);
  const vJet = qLpm / 60000 / A;
  const dpBar = ((rhoKgM3 / 2) * Math.pow(vJet / cd, 2)) / 1e5;
  return { dpBar, jetMs: vJet };
}

export function calcPump(raw) {
  const p = { ...DEFAULT_PUMP_PROFILE, ...raw };
  const errors = validateProfile(p);

  // A. Geometry & slurry
  const boreCm = p.cementBoreMm / 10;
  const rodCm = p.cementRodMm / 10;
  const A_cb = (Math.PI * boreCm * boreCm) / 4;
  const A_cr = p.isDoubleActing
    ? Math.max(0, (Math.PI * (boreCm * boreCm - rodCm * rodCm)) / 4)
    : 0;
  const V_cb = (A_cb * p.strokeCm) / 1000;
  const V_cr = (A_cr * p.strokeCm) / 1000;
  const cyl = Math.max(1, Number(p.cylinderCount) || 1);
  const V_c_cycle = (V_cb + V_cr) * cyl;
  const cpm = p.isDoubleActing && !p.isFullCycleRate ? p.rate / 2 : p.rate;

  const slurryLPerKgC = 1 / p.rhoCement + p.wcRatio / p.rhoWater;
  const slurryDensity = (1 + p.wcRatio) / slurryLPerKgC; // kg/L
  const rhoKgM3 = slurryDensity * 1000;
  const muPaS = Math.max(0.1, p.viscosityCp) / 1000;
  const batchSlurryL = p.batchCementKg * slurryLPerKgC;

  // B. Tab 1 — Debi Hesapla
  const Q_theo_lpm = cpm * V_c_cycle;
  const eff = p.volEffPct / 100;
  const Q_net_lpm = Q_theo_lpm * eff;
  const Q_net_m3h = (Q_net_lpm * 60) / 1000;
  const cementKgH_net = (Q_net_lpm * 60) / slurryLPerKgC;
  const waterLpm_net = (cementKgH_net / 60) * (p.wcRatio / p.rhoWater);
  const batchTimeSec_net = Q_net_lpm > 0 ? (batchSlurryL / Q_net_lpm) * 60 : 0;
  const siloHours_net =
    p.siloTon > 0 && cementKgH_net > 0 ? (p.siloTon * 1000) / cementKgH_net : 0;

  // C. Tab 2 — Test Doğrula
  const measuredSec = Math.max(
    1,
    Math.round((Number(p.measuredMin) || 0) * 60 + (Number(p.measuredSecPart) || 0))
  );
  const Q_real_lpm = (batchSlurryL / measuredSec) * 60;
  const realCementKgH = p.batchCementKg / (measuredSec / 3600);
  const realVolEffPct = Q_theo_lpm > 0 ? (Q_real_lpm / Q_theo_lpm) * 100 : 0;
  const lossLpm = Q_theo_lpm - Q_real_lpm;
  const testStatus =
    realVolEffPct >= 85
      ? { level: "good", label: "Sağlıklı (%85 ve üzeri)" }
      : realVolEffPct >= 75
        ? { level: "warn", label: "Hafif Kayıp / Kontrol Önerilir" }
        : { level: "bad", label: "Yüksek Kaçak / Emiş-Bilya-Keçe Kontrolü" };

  // D. Tab 3 — Ters Hesap
  const targetLpm =
    p.targetMode === "flow"
      ? Math.max(0, Number(p.targetFlowLpm) || 0)
      : (Math.max(0, Number(p.targetCementKgH) || 0) / 60) * slurryLPerKgC;
  const requiredCpm = V_c_cycle * eff > 0 ? targetLpm / (V_c_cycle * eff) : 0;
  const requiredHalfStrokes = p.isDoubleActing ? requiredCpm * 2 : requiredCpm;
  const targetCementKgH_eff = (targetLpm * 60) / slurryLPerKgC;
  const targetBatchSec = targetLpm > 0 ? (batchSlurryL / targetLpm) * 60 : 0;
  const targetSiloHours =
    p.siloTon > 0 && targetCementKgH_eff > 0
      ? (p.siloTon * 1000) / targetCementKgH_eff
      : 0;

  // E. Tab 4 — Hidrolik & Hat Kaybı (Darcy-Weisbach + Swamee-Jain)
  const hbCm = p.hydBoreMm / 10;
  const hrCm = p.hydRodMm / 10;
  const A_hb = (Math.PI * hbCm * hbCm) / 4;
  const A_hr = Math.max(0.01, (Math.PI * (hbCm * hbCm - hrCm * hrCm)) / 4);
  const V_hb = (A_hb * p.strokeCm) / 1000;
  const V_hr = (A_hr * p.strokeCm) / 1000;
  const V_h_cycle = (V_hb + V_hr) * cyl;

  const eta_m = Math.max(0.1, p.mechEffPct / 100);
  const eta_pv = Math.max(0.1, p.oilPumpVolEffPct / 100);
  const eta_phm = Math.max(0.1, p.oilPumpHmEffPct / 100);

  const rQb = A_cb / A_hb;
  const rQm = A_cr / A_hr;
  const rQa = (A_cb + A_cr) / (A_hb + A_hr);
  const rPb = rQb / eta_m;
  const rPm = rQm / eta_m;

  const motorRpm = (Number(p.nominalRpm) || 1470) * (p.freqHz / 50);
  const Q_oil_theo = (p.pumpDispCc * motorRpm) / 1000;
  const Q_oil_real = Q_oil_theo * eta_pv;
  const maxCpmFromOil = V_h_cycle > 0 ? Q_oil_real / V_h_cycle : 0;
  const Q_healthy_avg = maxCpmFromOil * V_c_cycle * eff;
  const Q_healthy_b = Q_oil_real * rQb * eff;
  const Q_healthy_m = Q_oil_real * rQm * eff;

  const crmOn = p.crmEnabled !== undefined ? !!p.crmEnabled : p.includeEndAssembly !== false;
  const tijMode =
    p.tijMode === "off" || p.tijMode === "hose" || p.tijMode === "steel"
      ? p.tijMode
      : p.includeEndAssembly === false
        ? "off"
        : "hose";
  const nozOn = p.nozzleEnabled !== undefined ? !!p.nozzleEnabled : p.includeEndAssembly !== false;
  const tijIdMm = tijMode === "steel" ? (Number(p.tijSteelIdMm) || 40.0) : (Number(p.tijHoseIdMm) || 15.9);
  const tijEpsMm = tijMode === "steel" ? (Number(p.tijSteelRoughnessMm) || 0.06) : (Number(p.roughnessMm) || 0.04);

  const lineBreakdown = (qLpm, mainIdMmOverride) => {
    const idMain = mainIdMmOverride ?? p.mainHoseIdMm;
    const mainPipe = pipeDpBar(qLpm, p.mainHoseLengthM, idMain, rhoKgM3, muPaS, p.roughnessMm);
    const mainMinor = minorDpBar(qLpm, idMain, p.kFitMain, rhoKgM3);
    const crmPipe = crmOn
      ? pipeDpBar(qLpm, p.crmLengthM, p.crmIdMm, rhoKgM3, muPaS, p.roughnessMm)
      : 0;
    const crmMinor = crmOn
      ? minorDpBar(qLpm, p.crmIdMm, p.kCrm, rhoKgM3)
      : 0;
    const hose58 =
      tijMode !== "off"
        ? pipeDpBar(qLpm, p.tijHoseLengthM, tijIdMm, rhoKgM3, muPaS, tijEpsMm)
        : 0;
    const tijD = tijIdMm / 1000;
    const tijVelMs =
      tijMode !== "off" && qLpm > 0 && tijD > 0
        ? (qLpm / 60000) / ((Math.PI * tijD * tijD) / 4)
        : 0;
    const noz = nozOn
      ? nozzleDpBar(qLpm, p.nozzleCount, p.nozzleDiaMm, p.nozzleCd, rhoKgM3)
      : { dpBar: 0, jetMs: 0 };
    const total = mainPipe + mainMinor + crmPipe + crmMinor + hose58 + noz.dpBar;
    return {
      mainPipe,
      mainMinor,
      mainTotal: mainPipe + mainMinor,
      crmPipe,
      crmMinor,
      crmTotal: crmPipe + crmMinor,
      hose58,
      tijVelMs,
      tijIdMm,
      tijMode,
      crmOn,
      nozOn,
      nozzle: noz.dpBar,
      jetMs: noz.jetMs,
      total,
    };
  };

  const isVariablePump = p.pumpType === "variable";
  const powerLimitOn = p.powerLimiterEnabled !== false;
  const motorLimKw = Math.max(0.1, Number(p.motorKwNominal) || 22);

  const solveLineForHose = (mainIdMm) => {
    const pCementMax_b = Math.max(0, (p.reliefBar - p.hydLossBar) / rPb);
    const pCementMax_m = Math.max(0, (p.reliefBar - p.hydLossBar) / rPm);

    const solveQ = (pMax, qCap) => {
      if (pMax <= 0 || qCap <= 0) return 0;
      if (lineBreakdown(qCap, mainIdMm).total <= pMax) return qCap;
      let lo = 0,
        hi = qCap;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (lineBreakdown(mid, mainIdMm).total <= pMax) lo = mid;
        else hi = mid;
      }
      return lo;
    };

    const solveQVar = (rQ, rP) => {
      const qOilMax = Q_oil_real;
      const qCap = qOilMax * rQ * eff;
      if (qCap <= 0 || p.reliefBar <= p.hydLossBar) return 0;
      const ok = (q) => {
        const qOil = q / eff / rQ;
        const pOil = lineBreakdown(q, mainIdMm).total * rP + p.hydLossBar;
        const kw = (qOil * pOil) / (600 * eta_pv * eta_phm);
        return (
          qOil <= qOilMax + 1e-9 &&
          pOil <= p.reliefBar + 1e-9 &&
          (!powerLimitOn || kw <= motorLimKw + 1e-9)
        );
      };
      if (ok(qCap)) return qCap;
      let lo = 0,
        hi = qCap;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (ok(mid)) lo = mid;
        else hi = mid;
      }
      return lo;
    };

    const Q_b_lim = isVariablePump
      ? solveQVar(rQb, rPb)
      : Math.min(Q_healthy_b, solveQ(pCementMax_b, Q_healthy_b));
    const Q_m_lim = isVariablePump
      ? solveQVar(rQm, rPm)
      : Math.min(Q_healthy_m, solveQ(pCementMax_m, Q_healthy_m));
    const t_b = Q_b_lim > 0 ? ((V_cb * cyl) / Q_b_lim) * 60 : 0;
    const t_m = Q_m_lim > 0 ? ((V_cr * cyl) / Q_m_lim) * 60 : 0;
    const t_tot = t_b + t_m;
    const Q_achievable_avg = t_tot > 0 ? (V_c_cycle / t_tot) * 60 : 0;
    const cpm_achievable = t_tot > 0 ? 60 / t_tot : 0;
    const cementKgH_ach = (Q_achievable_avg * 60) / slurryLPerKgC;
    const batchSec_ach =
      Q_achievable_avg > 0 ? (batchSlurryL / Q_achievable_avg) * 60 : 0;

    const dp_b = lineBreakdown(Q_b_lim, mainIdMm).total;
    const dp_m = lineBreakdown(Q_m_lim, mainIdMm).total;
    const qOil_b = isVariablePump
      ? rQb > 0 && eff > 0
        ? Q_b_lim / eff / rQb
        : 0
      : Q_oil_real;
    const qOil_m = isVariablePump
      ? rQm > 0 && eff > 0
        ? Q_m_lim / eff / rQm
        : 0
      : Q_oil_real;
    const swashPct_b =
      Q_oil_real > 0 ? Math.min(100, (qOil_b / Q_oil_real) * 100) : 0;
    const swashPct_m =
      Q_oil_real > 0 ? Math.min(100, (qOil_m / Q_oil_real) * 100) : 0;

    const pOil_b = isVariablePump
      ? dp_b * rPb + p.hydLossBar
      : Q_b_lim < Q_healthy_b - 1e-3
        ? p.reliefBar
        : dp_b * rPb + p.hydLossBar;
    const pOil_m = isVariablePump
      ? dp_m * rPm + p.hydLossBar
      : Q_m_lim < Q_healthy_m - 1e-3
        ? p.reliefBar
        : dp_m * rPm + p.hydLossBar;

    const motorKwAt = (qOil, pOil) => (qOil * pOil) / (600 * eta_pv * eta_phm);
    const motorKw_b = motorKwAt(qOil_b, pOil_b);
    const motorKw_m = motorKwAt(qOil_m, pOil_m);
    const motorKw_avg =
      t_tot > 0 ? (t_b * motorKw_b + t_m * motorKw_m) / t_tot : 0;

    const oilDump_b = isVariablePump ? 0 : Math.max(0, Q_oil_real - Q_b_lim / eff / rQb);
    const oilDump_m = isVariablePump ? 0 : Math.max(0, Q_oil_real - Q_m_lim / eff / rQm);
    const reliefHeatKw_avg = isVariablePump
      ? 0
      : t_tot > 0
        ? (t_b * ((oilDump_b * p.reliefBar) / 600) +
            t_m * ((oilDump_m * p.reliefBar) / 600)) /
          t_tot
        : 0;

    const bdAtTarget = lineBreakdown(targetLpm, mainIdMm);
    const bdAtAch = lineBreakdown(Q_achievable_avg, mainIdMm);

    return {
      mainIdMm,
      pCementMax_b,
      pCementMax_m,
      Q_b_lim,
      Q_m_lim,
      Q_achievable_avg,
      cpm_achievable,
      cementKgH_ach,
      batchSec_ach,
      pOil_b,
      pOil_m,
      qOil_b,
      qOil_m,
      swashPct_b,
      swashPct_m,
      motorKw_b,
      motorKw_m,
      motorKw_avg,
      oilDump_b,
      oilDump_m,
      reliefHeatKw_avg,
      bdAtTarget,
      bdAtAch,
    };
  };

  const hydActive = solveLineForHose(p.mainHoseIdMm);
  const cmp34 = solveLineForHose(19.0);
  const cmp1 = solveLineForHose(25.4);

  // Instant relief dump from current user-entered rate (fixed-displacement only)
  const oilUsed = cpm * V_h_cycle;
  const oilDump = isVariablePump ? 0 : Math.max(0, Q_oil_real - oilUsed);
  const heatAtReliefKw = isVariablePump ? 0 : (oilDump * p.reliefBar) / 600;

  return {
    errors,
    isVariablePump,
    powerLimitOn,
    A_cb,
    A_cr,
    V_cb,
    V_cr,
    V_c_cycle,
    cpm,
    slurryLPerKgC,
    slurryDensity,
    rhoKgM3,
    batchSlurryL,
    Q_theo_lpm,
    Q_net_lpm,
    Q_net_m3h,
    cementKgH_net,
    waterLpm_net,
    batchTimeSec_net,
    siloHours_net,
    measuredSec,
    Q_real_lpm,
    realCementKgH,
    realVolEffPct,
    lossLpm,
    testStatus,
    targetLpm,
    requiredCpm,
    requiredHalfStrokes,
    targetCementKgH_eff,
    targetBatchSec,
    targetSiloHours,
    A_hb,
    A_hr,
    V_hb,
    V_hr,
    V_h_cycle,
    rQb,
    rQm,
    rQa,
    rPb,
    rPm,
    motorRpm,
    Q_oil_theo,
    Q_oil_real,
    maxCpmFromOil,
    Q_healthy_avg,
    Q_healthy_b,
    Q_healthy_m,
    oilUsed,
    oilDump,
    heatAtReliefKw,
    hydActive,
    cmp34,
    cmp1,
  };
}
