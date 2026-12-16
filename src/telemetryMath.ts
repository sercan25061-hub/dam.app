import { CompletedWellLog, KellerTracePoint } from '../types/dsm';
import { calcSlurryMix } from './dsmMath';

export interface DepthBinMetric {
  depthStart: number;
  depthEnd: number;
  depthMid: number;
  downSpeed: number; // m/dk
  upSpeed: number; // m/dk
  avgSpeed: number; // m/dk
  speedMPerHour: number; // m/saat (Jean Lutz style)
  rpm: number;
  flowLpm: number;
  pressureBar: number;
  brnDown: number;
  brnUp: number;
  brnTotal: number;
  dosageKgM3: number;
  volumeL: number;
  volumeLPerM: number;
  di: number;
}

export interface MeterVolumeBar {
  meterIndex: number; // 1, 2, 3...
  depthFrom: number;
  depthTo: number;
  volumeLPerM: number;
  brnAvg: number;
  dosageAvg: number;
}

export interface DatStepRow {
  depthM: number;
  timeStr: string;
  stepSec: number;
  speedMMin: number;
  rpm: number;
  pressureBar: number;
  flowLpm: number;
  volumeL: number;
}

/**
 * Formats seconds as MM:SS
 */
export function fmtClockMMSS(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * Formats seconds as HH:MM:SS (DIALOG MX4 digital clock style)
 */
export function fmtClockHHMMSS(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * Adds seconds to an HH:MM:SS clock string
 */
function addSecondsToClock(baseTime: string, addSec: number): string {
  const parts = baseTime.split(':').map((v) => parseInt(v, 10) || 0);
  const baseTotal = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
  const next = (baseTotal + Math.max(0, Math.round(addSec))) % 86400;
  const h = Math.floor(next / 3600);
  const m = Math.floor((next % 3600) / 60);
  const s = next % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Computes TS EN 14679 depth-binned metrics from raw trace points (default 0.25m slices)
 */
export function computeDepthBins(
  trace: KellerTracePoint[],
  maxDepthM: number,
  diameterCm: number,
  scRatio: number,
  bladeCount = 6,
  binSizeM = 0.25
): DepthBinMetric[] {
  const depthCap = Math.max(1, maxDepthM);
  const numBins = Math.max(4, Math.ceil(depthCap / binSizeM));
  const colAreaM2 = Math.PI * Math.pow(Math.max(0.2, diameterCm / 100) / 2, 2);
  const slurry = calcSlurryMix(1, scRatio || 1);
  const cementKgPerL = slurry.litersPerKgCement > 0 ? 1 / slurry.litersPerKgCement : 0.76;

  const bins: DepthBinMetric[] = [];

  for (let i = 0; i < numBins; i++) {
    const d0 = Number((i * binSizeM).toFixed(2));
    const d1 = Number(Math.min(depthCap, (i + 1) * binSizeM).toFixed(2));
    const actualSliceM = Math.max(0.05, d1 - d0);
    const pts = trace.filter((p) => p.depth >= d0 && p.depth <= d1 + 0.001);
    const downPts = pts.filter((p) => p.phase === 'down');
    const upPts = pts.filter((p) => p.phase === 'up');

    const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

    const downSpd = avg(downPts.map((p) => p.speed).filter((v) => v > 0.02));
    const upSpd = avg(upPts.map((p) => p.speed).filter((v) => v > 0.02));
    const allSpd = avg(pts.map((p) => p.speed).filter((v) => v > 0.02));
    const downRpm = avg(downPts.map((p) => p.rpm));
    const upRpm = avg(upPts.map((p) => p.rpm));
    const allRpm = avg(pts.map((p) => p.rpm));
    const flowLpm = avg(pts.map((p) => p.flow));
    const pressureBar = avg(pts.map((p) => p.pressureBar ?? 0));
    const di = avg(pts.map((p) => p.di));

    // TS EN 14679 BRN = SigmaM * (N_down / v_down + N_up / v_up)
    const brnDown = downSpd > 0.05 ? bladeCount * (downRpm / downSpd) : 0;
    const brnUp = upSpd > 0.05 ? bladeCount * (upRpm / upSpd) : 0;
    const rawBrnAvg = avg(pts.map((p) => p.brn));
    const brnTotal = brnDown + brnUp > 0 ? Math.round(brnDown + brnUp) : Math.round(rawBrnAvg);

    // Estimate slurry volume in this slice from down + up transit times
    const downMin = downSpd > 0.05 ? actualSliceM / downSpd : 0;
    const upMin = upSpd > 0.05 ? actualSliceM / upSpd : 0;
    const downFlow = avg(downPts.map((p) => p.flow));
    const upFlow = avg(upPts.map((p) => p.flow));
    const volL = downMin * downFlow + upMin * upFlow;
    const volLPerM = actualSliceM > 0 ? volL / actualSliceM : 0;

    const rawDosageAvg = avg(pts.map((p) => p.dosage));
    const sliceVolM3 = colAreaM2 * actualSliceM;
    const computedDosage = sliceVolM3 > 0 && volL > 0 ? (volL * cementKgPerL) / sliceVolM3 : 0;
    const dosageKgM3 = rawDosageAvg > 0 ? rawDosageAvg : computedDosage;

    bins.push({
      depthStart: d0,
      depthEnd: d1,
      depthMid: Number(((d0 + d1) / 2).toFixed(2)),
      downSpeed: Number(downSpd.toFixed(2)),
      upSpeed: Number(upSpd.toFixed(2)),
      avgSpeed: Number((allSpd || downSpd || upSpd).toFixed(2)),
      speedMPerHour: Math.round((allSpd || downSpd || upSpd) * 60),
      rpm: Math.round(allRpm),
      flowLpm: Number(flowLpm.toFixed(1)),
      pressureBar: Number(pressureBar.toFixed(1)),
      brnDown: Math.round(brnDown),
      brnUp: Math.round(brnUp),
      brnTotal,
      dosageKgM3: Math.round(dosageKgM3),
      volumeL: Number(volL.toFixed(1)),
      volumeLPerM: Math.round(volLPerM),
      di: Math.round(di),
    });
  }

  return bins;
}

/**
 * Aggregates per-meter bars (1m intervals) exactly like Jean Lutz SMX right-most column (e.g. 283, 249, 197 l/m)
 */
export function computePerMeterBars(
  bins: DepthBinMetric[],
  maxDepthM: number,
  totalSlurryL?: number
): MeterVolumeBar[] {
  const totalMeters = Math.max(1, Math.ceil(maxDepthM));
  const bars: MeterVolumeBar[] = [];

  for (let m = 0; m < totalMeters; m++) {
    const d0 = m;
    const d1 = Math.min(maxDepthM, m + 1);
    const sliceBins = bins.filter((b) => b.depthMid >= d0 && b.depthMid < m + 1);
    const volSum = sliceBins.reduce((a, b) => a + b.volumeL, 0);
    const actualLen = Math.max(0.1, d1 - d0);
    const brnList = sliceBins.map((b) => b.brnTotal).filter((v) => v > 0);
    const dosList = sliceBins.map((b) => b.dosageKgM3).filter((v) => v > 0);
    const volPerM =
      volSum > 0
        ? Math.round(volSum / actualLen)
        : totalSlurryL && maxDepthM > 0
          ? Math.round(totalSlurryL / maxDepthM)
          : 0;

    bars.push({
      meterIndex: m + 1,
      depthFrom: d0,
      depthTo: Number(d1.toFixed(2)),
      volumeLPerM: volPerM,
      brnAvg: brnList.length ? Math.round(brnList.reduce((a, b) => a + b, 0) / brnList.length) : 0,
      dosageAvg: dosList.length ? Math.round(dosList.reduce((a, b) => a + b, 0) / dosList.length) : 0,
    });
  }

  return bars;
}

/**
 * Builds DAT Instruments step rows (0.25m steps) separately for drilling (down) and ascension (up)
 */
export function computeDatStepRows(
  log: CompletedWellLog,
  phase: 'down' | 'up',
  stepM = 0.25
): DatStepRow[] {
  const pts = log.trace.filter((p) => p.phase === phase);
  if (!pts.length) return [];

  const maxD = Math.max(0.5, log.maxDepthM || log.targetDepthM);
  const steps = Math.max(1, Math.ceil(maxD / stepM));
  const rows: DatStepRow[] = [];

  const indices = Array.from({ length: steps }, (_, i) => (phase === 'down' ? i : steps - 1 - i));

  for (const idx of indices) {
    const d0 = idx * stepM;
    const d1 = Math.min(maxD, (idx + 1) * stepM);
    const actualStepM = Math.max(0.05, d1 - d0);
    const slice = pts.filter((p) => p.depth >= d0 - 0.02 && p.depth <= d1 + 0.02);
    if (!slice.length) continue;

    const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const spd = Math.max(0.1, avg(slice.map((p) => p.speed).filter((v) => v > 0)));
    const rpm = Math.round(avg(slice.map((p) => p.rpm)));
    const flow = avg(slice.map((p) => p.flow));
    const press = avg(slice.map((p) => p.pressureBar ?? 0));
    const elapsed = slice[Math.floor(slice.length / 2)].elapsedSec;
    const stepSec = Number(((actualStepM / spd) * 60).toFixed(1));
    const volL = Number(((flow * stepSec) / 60).toFixed(1));

    rows.push({
      depthM: Number((phase === 'down' ? d1 : d0).toFixed(2)),
      timeStr: addSecondsToClock(log.startedAt || '08:00:00', elapsed),
      stepSec,
      speedMMin: Number(spd.toFixed(2)),
      rpm,
      pressureBar: Number(press.toFixed(1)),
      flowLpm: Number(flow.toFixed(1)),
      volumeL: volL,
    });
  }

  return rows;
}

/**
 * Extracts phase timing and speed summaries for a CompletedWellLog
 */
export function computeWellPhaseSummary(log: CompletedWellLog) {
  const downPts = log.trace.filter((p) => p.phase === 'down');
  const upPts = log.trace.filter((p) => p.phase === 'up');
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  const downDur =
    log.downDurationSec ??
    (downPts.length >= 2
      ? Math.max(1, Math.round(downPts[downPts.length - 1].elapsedSec - downPts[0].elapsedSec))
      : Math.round(log.durationSec * 0.55));
  const upDur =
    log.upDurationSec ??
    (upPts.length >= 2
      ? Math.max(1, Math.round(upPts[upPts.length - 1].elapsedSec - upPts[0].elapsedSec))
      : Math.max(1, log.durationSec - downDur - (log.bottomMixSec || 0)));

  const avgDownSpd =
    log.avgDownSpeedMMin ??
    (downPts.length ? Number(avg(downPts.map((p) => p.speed)).toFixed(2)) : Number(((log.maxDepthM / Math.max(1, downDur)) * 60).toFixed(2)));
  const avgUpSpd =
    log.avgUpSpeedMMin ??
    (upPts.length ? Number(avg(upPts.map((p) => p.speed)).toFixed(2)) : Number(((log.maxDepthM / Math.max(1, upDur)) * 60).toFixed(2)));
  const avgRpm = log.avgRpm ?? Math.round(avg(log.trace.map((p) => p.rpm)) || 40);
  const avgDownFlow = Number(avg(downPts.map((p) => p.flow)).toFixed(1));
  const avgUpFlow = Number(avg(upPts.map((p) => p.flow)).toFixed(1));

  return {
    downDurationSec: downDur,
    upDurationSec: upDur,
    avgDownSpeedMMin: avgDownSpd,
    avgUpSpeedMMin: avgUpSpd,
    avgRpm,
    avgDownFlow,
    avgUpFlow,
  };
}

/**
 * Generates realistic demo completed column logs anchored to the active project
 * so the Jean Lutz Map + SMX Report preview works out-of-the-box before RUT204 hardware arrives.
 */
export function buildSampleWellLogs(params: {
  projectId: number | null;
  projectName: string;
  projectLocation?: string;
  projectAdaParsel?: string;
  diameterCm: number;
  targetDepthM: number;
  cementPerWellKg: number;
  scRatio: number;
  rpm: number;
  bladeCount: number;
  downPct: number;
  literPerMin: number;
  rigName: string;
  baseWellNumber: number;
}): CompletedWellLog[] {
  const {
    projectId,
    projectName,
    projectLocation,
    projectAdaParsel,
    diameterCm,
    targetDepthM,
    cementPerWellKg,
    scRatio,
    rpm,
    bladeCount,
    downPct,
    literPerMin,
    rigName,
    baseWellNumber,
  } = params;

  const mix = calcSlurryMix(cementPerWellKg, scRatio);
  const colVolM3 = Math.PI * Math.pow(diameterCm / 200, 2) * targetDepthM;
  const targetDosage = colVolM3 > 0 ? Math.round(cementPerWellKg / colVolM3) : 380;
  const totalSlurryL = Math.round(mix.totalLiters);

  // Sample coordinates in İzmir / Aliağa industrial zone (realistic Turkish site grid)
  const baseLat = 38.79825;
  const baseLng = 26.97142;

  const specs = [
    { offsetIdx: -2, dLat: 0.0, dLng: 0.0, incX: 0.18, incY: -0.22, hardZone: 0.58, startTime: '08:42:10', seed: 101 },
    { offsetIdx: -1, dLat: 0.000018, dLng: 0.000024, incX: -0.34, incY: 0.29, hardZone: 0.42, startTime: '09:05:30', seed: 202 },
    { offsetIdx: 0, dLat: 0.000036, dLng: 0.000011, incX: 0.14, incY: -0.11, hardZone: 0.64, startTime: '09:28:45', seed: 303 },
  ];

  const today = new Date().toISOString().slice(0, 10);

  return specs.map((sp) => {
    let s = sp.seed * 7919;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    const downSec = Math.round((totalSlurryL * (downPct / 100) / Math.max(20, literPerMin)) * 60);
    const upSec = Math.round((totalSlurryL * ((100 - downPct) / 100) / Math.max(20, literPerMin)) * 60);
    const bottomMixSec = 10;
    const totalDur = downSec + bottomMixSec + upSec;

    const trace: KellerTracePoint[] = [];
    const nDown = 40;
    const nUp = 36;

    for (let i = 0; i <= nDown; i++) {
      const f = i / nDown;
      const d = Number((f * targetDepthM).toFixed(2));
      const inHard = Math.abs(f - sp.hardZone) < 0.07;
      const baseSpd = (targetDepthM / Math.max(10, downSec)) * 60;
      const spd = Math.max(0.25, Number((baseSpd * (inHard ? 0.64 : 1) + (rnd() - 0.5) * 0.14).toFixed(2)));
      const curRpm = Math.round(rpm + (inHard ? -4 : 0) + (rnd() - 0.5) * 4);
      const flow = Number((literPerMin + (rnd() - 0.5) * 6).toFixed(1));
      const brnEst = Math.round(bladeCount * (curRpm / Math.max(0.15, spd)) * 1.45);
      const dosage = Math.round(targetDosage * (f < 0.08 ? 0.72 + f * 3.2 : 1) + (rnd() - 0.5) * 28 + (inHard ? 35 : 0));
      trace.push({
        depth: d,
        dosage,
        brn: brnEst,
        di: Math.round((inHard ? 62 : 19) + (rnd() - 0.5) * 10),
        speed: spd,
        rpm: curRpm,
        flow,
        pressureBar: Number(((inHard ? 14.5 : 8.8) + (rnd() - 0.5) * 1.8).toFixed(1)),
        phase: 'down',
        elapsedSec: Math.round(f * downSec),
        incX: Number((sp.incX + (rnd() - 0.5) * 0.08).toFixed(2)),
        incY: Number((sp.incY + (rnd() - 0.5) * 0.08).toFixed(2)),
        engineRpm: 1680 + Math.round((rnd() - 0.5) * 60),
        coolantTempC: 83,
      });
    }

    // Bottom mix
    trace.push({
      depth: targetDepthM,
      dosage: targetDosage,
      brn: Math.round(bladeCount * (rpm / 0.6) * 1.6),
      di: 24,
      speed: 0.05,
      rpm,
      flow: literPerMin,
      pressureBar: 10.2,
      phase: 'bottom_mix',
      elapsedSec: downSec + Math.round(bottomMixSec / 2),
      incX: sp.incX,
      incY: sp.incY,
      engineRpm: 1650,
      coolantTempC: 84,
    });

    for (let i = 0; i <= nUp; i++) {
      const f = i / nUp;
      const d = Number(((1 - f) * targetDepthM).toFixed(2));
      const baseSpd = (targetDepthM / Math.max(10, upSec)) * 60;
      const spd = Math.max(0.3, Number((baseSpd + (rnd() - 0.5) * 0.16).toFixed(2)));
      const curRpm = Math.round(rpm + (rnd() - 0.5) * 4);
      const flow = Number((literPerMin + (rnd() - 0.5) * 5).toFixed(1));
      const brnEst = Math.round(bladeCount * (curRpm / Math.max(0.15, spd)) * 1.5);
      const dosage = Math.round(targetDosage + (rnd() - 0.5) * 24);
      trace.push({
        depth: d,
        dosage,
        brn: brnEst,
        di: Math.round(14 + (rnd() - 0.5) * 6),
        speed: spd,
        rpm: curRpm,
        flow,
        pressureBar: Number((7.5 + (rnd() - 0.5) * 1.4).toFixed(1)),
        phase: 'up',
        elapsedSec: downSec + bottomMixSec + Math.round(f * upSec),
        incX: Number((sp.incX + (rnd() - 0.5) * 0.06).toFixed(2)),
        incY: Number((sp.incY + (rnd() - 0.5) * 0.06).toFixed(2)),
        engineRpm: 1620 + Math.round((rnd() - 0.5) * 50),
        coolantTempC: 84,
      });
    }

    const bins = computeDepthBins(trace, targetDepthM, diameterCm, scRatio, bladeCount, 0.25);
    const avgBrn = Math.round(bins.reduce((a, b) => a + b.brnTotal, 0) / Math.max(1, bins.length));
    const avgDos = Math.round(bins.reduce((a, b) => a + b.dosageKgM3, 0) / Math.max(1, bins.length));
    const maxInc = Number(Math.hypot(sp.incX, sp.incY).toFixed(2));

    const wellNum = Math.max(1, baseWellNumber + sp.offsetIdx);

    return {
      id: `demo_${projectId || 0}_K${wellNum}`,
      wellNumber: wellNum,
      projectId,
      projectName,
      projectLocation,
      projectAdaParsel,
      mode: 'sim',
      diameterCm,
      targetDepthM,
      maxDepthM: targetDepthM,
      scRatio,
      targetDosageKgM3: targetDosage,
      avgDosageKgM3: avgDos || targetDosage,
      avgBrn,
      totalCementKg: Math.round(cementPerWellKg),
      totalSlurryL,
      downPct,
      bottomMixSec,
      durationSec: totalDur,
      maxInclinationDeg: maxInc,
      startedAt: sp.startTime,
      finishedAt: addSecondsToClock(sp.startTime, totalDur),
      dateStr: today,
      trace,
      lat: Number((baseLat + sp.dLat).toFixed(6)),
      lng: Number((baseLng + sp.dLng).toFixed(6)),
      incX: sp.incX,
      incY: sp.incY,
      downDurationSec: downSec,
      upDurationSec: upSec,
      avgDownSpeedMMin: Number(((targetDepthM / Math.max(1, downSec)) * 60).toFixed(2)),
      avgUpSpeedMMin: Number(((targetDepthM / Math.max(1, upSec)) * 60).toFixed(2)),
      avgRpm: rpm,
      bladeCount,
      rigName,
      flowSensorActive: false,
      pressureSensorActive: false,
    };
  });
}
