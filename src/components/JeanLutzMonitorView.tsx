import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Gauge,
  Map,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings2,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DsmStore } from '../hooks/useDsmStore';
import {
  CompletedWellLog,
  GmtcntLivePacket,
  KellerTracePoint,
  LiveDrillPhase,
} from '../types/dsm';
import {
  calcSlurryMix,
  formatProjectAdaParsel,
  formatProjectLocation,
  formatProjectOptionLabel,
  getCompletedWells,
  getEffectiveLiterPerMin,
  getLocalTodayStr,
} from '../utils/dsmMath';
import {
  exportDatStepLogPDF,
  exportJeanLutzSmxPDF,
  exportKellerWellLogPDF,
} from '../utils/pdfExport';
import {
  buildSampleWellLogs,
  fmtClockHHMMSS,
} from '../utils/telemetryMath';
import { ColumnMapAndReport } from './telemetry/ColumnMapAndReport';
import { InclinometerBullseye } from './telemetry/InclinometerBullseye';
import {
  DatStepTableView,
  DepthTimeVChart,
  DialogMx4DepthColumns,
  KellerOverlayChart,
} from './telemetry/JeanLutzCharts';

const LIVE_TELEMETRY_URL = 'https://dsm-aydin-default-rtdb.firebaseio.com/dsm_live.json';
const LS_WELL_LOGS_KEY = 'dsm_keller_logs';

type WorkspaceTab = 'mx4' | 'map' | 'setup';
type SourceMode = 'sim' | 'live';
type SimScenario = 'normal' | 'hard_layer' | 'tilt';
type SimSpeed = 1 | 5 | 15;
type LiveChartStyle = 'jeanlutz' | 'keller' | 'dat';

interface LiveSnapshot {
  phase: LiveDrillPhase;
  depthM: number;
  speedMMin: number;
  augerRpm: number;
  flowLpm: number;
  pressureBar: number;
  dosageKgM3: number;
  brn: number;
  di: number;
  incX: number;
  incY: number;
  pumpedSlurryL: number;
  pumpedCementKg: number;
  elapsedSec: number;
  bottomMixRemSec: number;
  // Hitachi Zaxis 280 LCC SAE J1939 CAN + GNSS
  engineRpm: number;
  coolantTempC: number;
  engineHours: number;
  engineLoadPct: number;
  lat: number;
  lng: number;
}

interface JeanLutzMonitorViewProps {
  store: DsmStore;
}

function loadSavedLogs(): CompletedWellLog[] {
  try {
    const raw = localStorage.getItem(LS_WELL_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CompletedWellLog[]).slice(0, 30) : [];
  } catch {
    return [];
  }
}

function persistLogs(logs: CompletedWellLog[]): void {
  try {
    const nonDemo = logs.filter((l) => !l.id.startsWith('demo_')).slice(0, 30);
    localStorage.setItem(LS_WELL_LOGS_KEY, JSON.stringify(nonDemo));
  } catch {
    // ignore storage quota errors
  }
}

function formatClockNow(): string {
  return new Date().toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function beepTone(freq: number, durMs: number, vol = 0.1): void {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durMs / 1000 + 0.02);
    window.setTimeout(() => ctx.close().catch(() => {}), durMs + 120);
  } catch {
    // ignore audio block
  }
}

export const JeanLutzMonitorView: React.FC<JeanLutzMonitorViewProps> = ({ store }) => {
  const { projects, activeProject, dailyRecords, maintSettings: maint, notify, isAdmin, isOperator } = store;

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('mx4');
  const [sourceMode, setSourceMode] = useState<SourceMode>('sim');
  const [chartStyle, setChartStyle] = useState<LiveChartStyle>('jeanlutz');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
    activeProject?.id ?? projects[projects.length - 1]?.id ?? null
  );

  // Sensor & process parameters (from TELEMETRY_PLAN.md)
  const [flowSensorActive, setFlowSensorActive] = useState(false);
  const [pressureSensorActive, setPressureSensorActive] = useState(false);
  const [bladeCount, setBladeCount] = useState<number>(maint.bladeCount || 6);
  const [downPct, setDownPct] = useState<number>(maint.injectionDownPct ?? 50);
  const [bottomMixSec, setBottomMixSec] = useState<number>(10);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Simulation controls
  const [simScenario, setSimScenario] = useState<SimScenario>('normal');
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(5);
  const [isRunning, setIsRunning] = useState(false);

  // Live RTDB polling status
  const [liveConn, setLiveConn] = useState<'idle' | 'waiting' | 'online' | 'error'>('idle');
  const [lastPacketTs, setLastPacketTs] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const project = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || activeProject || projects[0] || null,
    [projects, selectedProjectId, activeProject]
  );

  const diameterCm = useMemo(() => {
    const raw = Number(project?.diameter || project?.wellDiameter || 60);
    return Number.isFinite(raw) && raw > 15 ? raw : 60;
  }, [project]);

  const targetDepthM = useMemo(() => {
    const raw = Number(project?.depth || project?.wellDepth || 8);
    return Number.isFinite(raw) && raw >= 1 ? raw : 8;
  }, [project]);

  const scRatio = useMemo(() => {
    const parsed = parseFloat(String(project?.scRatio || '1').replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0.3 && parsed < 3 ? parsed : 1.0;
  }, [project]);

  const cementPerWellKg = useMemo(() => {
    const val = Number(project?.cementPerWell || 950);
    return Number.isFinite(val) && val > 50 ? val : 950;
  }, [project]);

  const slurryMix = useMemo(() => calcSlurryMix(cementPerWellKg, scRatio), [cementPerWellKg, scRatio]);
  const nominalLpm = useMemo(() => getEffectiveLiterPerMin(maint, scRatio), [maint, scRatio]);
  const nominalRpm = useMemo(() => maint.rpm || 40, [maint.rpm]);
  const rigName = maint.rigName || project?.rigName || 'Hitachi Zaxis 280 LCC';

  const targetDosageKgM3 = useMemo(() => {
    const vol = Math.PI * Math.pow(diameterCm / 200, 2) * targetDepthM;
    return vol > 0 ? Math.round(cementPerWellKg / vol) : 380;
  }, [diameterCm, targetDepthM, cementPerWellKg]);

  const completedWellsCount = useMemo(
    () => (project ? getCompletedWells(project.id, dailyRecords) : 40),
    [project, dailyRecords]
  );

  const [wellNumber, setWellNumber] = useState<number>(() => Math.max(1, completedWellsCount + 1));

  // Saved logs + sample fallback logs for immediate Map & SMX inspection
  const [savedLogs, setSavedLogs] = useState<CompletedWellLog[]>(() => loadSavedLogs());

  const demoLogs = useMemo(
    () =>
      buildSampleWellLogs({
        projectId: project?.id ?? null,
        projectName: project?.company || 'Aydın Jeoteknik Örnek Şantiye',
        projectLocation: project ? formatProjectLocation(project) : 'İzmir / Aliağa',
        projectAdaParsel: project ? formatProjectAdaParsel(project) : '469 Ada / 701 Parsel',
        diameterCm,
        targetDepthM,
        cementPerWellKg,
        scRatio,
        rpm: nominalRpm,
        bladeCount,
        downPct,
        literPerMin: nominalLpm,
        rigName,
        baseWellNumber: Math.max(3, completedWellsCount),
      }),
    [
      project,
      diameterCm,
      targetDepthM,
      cementPerWellKg,
      scRatio,
      nominalRpm,
      bladeCount,
      downPct,
      nominalLpm,
      rigName,
      completedWellsCount,
    ]
  );

  const allLogs = useMemo(() => {
    return savedLogs.length > 0 ? savedLogs : demoLogs;
  }, [savedLogs, demoLogs]);

  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);

  // Live telemetry state + trace buffer
  const makeIdleSnapshot = useCallback(
    (): LiveSnapshot => ({
      phase: 'idle',
      depthM: 0,
      speedMMin: 0,
      augerRpm: 0,
      flowLpm: 0,
      pressureBar: 0,
      dosageKgM3: 0,
      brn: 0,
      di: 0,
      incX: 0.08,
      incY: -0.05,
      pumpedSlurryL: 0,
      pumpedCementKg: 0,
      elapsedSec: 0,
      bottomMixRemSec: bottomMixSec,
      engineRpm: 1050,
      coolantTempC: 81,
      engineHours: 21891.7,
      engineLoadPct: 24,
      lat: 38.79829,
      lng: 26.97145,
    }),
    [bottomMixSec]
  );

  const [snap, setSnap] = useState<LiveSnapshot>(() => makeIdleSnapshot());
  const [trace, setTrace] = useState<KellerTracePoint[]>([]);
  const traceRef = useRef<KellerTracePoint[]>([]);
  const startedClockRef = useRef<string>(formatClockNow());
  const maxIncRef = useRef<number>(0);
  const lastLivePhaseRef = useRef<LiveDrillPhase>('idle');

  const finalizeWell = useCallback(
    (finalSnap: LiveSnapshot, pts: KellerTracePoint[], mode: SourceMode) => {
      const finishedClock = formatClockNow();
      const downPts = pts.filter((p) => p.phase === 'down');
      const upPts = pts.filter((p) => p.phase === 'up');
      const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

      const maxD = Math.max(
        finalSnap.depthM,
        ...pts.map((p) => p.depth),
        0.5
      );
      const downDur =
        downPts.length >= 2
          ? Math.round(downPts[downPts.length - 1].elapsedSec - downPts[0].elapsedSec)
          : Math.round(finalSnap.elapsedSec * 0.55);
      const upDur =
        upPts.length >= 2
          ? Math.round(upPts[upPts.length - 1].elapsedSec - upPts[0].elapsedSec)
          : Math.max(1, Math.round(finalSnap.elapsedSec - downDur - bottomMixSec));

      const newLog: CompletedWellLog = {
        id: `well_${Date.now()}`,
        wellNumber,
        projectId: project?.id ?? null,
        projectName: project?.company || 'Aydın Jeoteknik Şantiye',
        projectLocation: project ? formatProjectLocation(project) : undefined,
        projectAdaParsel: project ? formatProjectAdaParsel(project) : undefined,
        mode,
        diameterCm,
        targetDepthM,
        maxDepthM: Number(maxD.toFixed(2)),
        scRatio,
        targetDosageKgM3,
        avgDosageKgM3: Math.round(avg(pts.map((p) => p.dosage)) || targetDosageKgM3),
        avgBrn: Math.round(avg(pts.map((p) => p.brn)) || 420),
        totalCementKg: Math.round(finalSnap.pumpedCementKg || cementPerWellKg),
        totalSlurryL: Math.round(finalSnap.pumpedSlurryL || slurryMix.totalLiters),
        downPct,
        bottomMixSec,
        durationSec: Math.max(1, Math.round(finalSnap.elapsedSec)),
        maxInclinationDeg: Number(Math.max(maxIncRef.current, Math.hypot(finalSnap.incX, finalSnap.incY)).toFixed(2)),
        startedAt: startedClockRef.current,
        finishedAt: finishedClock,
        dateStr: getLocalTodayStr(),
        trace: [...pts],
        lat: Number((finalSnap.lat + (Math.random() - 0.5) * 0.00004).toFixed(6)),
        lng: Number((finalSnap.lng + (Math.random() - 0.5) * 0.00004).toFixed(6)),
        incX: finalSnap.incX,
        incY: finalSnap.incY,
        downDurationSec: downDur,
        upDurationSec: upDur,
        avgDownSpeedMMin: Number(avg(downPts.map((p) => p.speed)).toFixed(2)),
        avgUpSpeedMMin: Number(avg(upPts.map((p) => p.speed)).toFixed(2)),
        avgRpm: Math.round(avg(pts.map((p) => p.rpm)) || nominalRpm),
        bladeCount,
        rigName,
        flowSensorActive,
        pressureSensorActive,
      };

      setSavedLogs((prev) => {
        const next = [newLog, ...prev].slice(0, 30);
        persistLogs(next);
        return next;
      });
      setSelectedLogId(newLog.id);
      setWellNumber((n) => n + 1);
      if (soundEnabled) beepTone(880, 260, 0.14);
      notify(`Kolon K-${newLog.wellNumber} tamamlandı ve arşive eklendi`);
    },
    [
      wellNumber,
      project,
      diameterCm,
      targetDepthM,
      scRatio,
      targetDosageKgM3,
      cementPerWellKg,
      slurryMix.totalLiters,
      downPct,
      bottomMixSec,
      nominalRpm,
      bladeCount,
      rigName,
      flowSensorActive,
      pressureSensorActive,
      soundEnabled,
      notify,
    ]
  );

  // Physics-based Simulation Loop
  useEffect(() => {
    if (sourceMode !== 'sim' || !isRunning) return;

    const totalSlurryTargetL = slurryMix.totalLiters;
    const downTargetSec = Math.max(25, ((totalSlurryTargetL * (downPct / 100)) / Math.max(25, nominalLpm)) * 60);
    const upTargetSec = Math.max(20, ((totalSlurryTargetL * ((100 - downPct) / 100)) / Math.max(25, nominalLpm)) * 60);
    const baseDownSpeed = (targetDepthM / downTargetSec) * 60;
    const baseUpSpeed = (targetDepthM / upTargetSec) * 60;

    const tickMs = 200;
    const iv = window.setInterval(() => {
      setSnap((prev) => {
        if (prev.phase === 'done') {
          setIsRunning(false);
          return prev;
        }
        const dtSim = (tickMs / 1000) * simSpeed;
        let phase: LiveDrillPhase = prev.phase === 'idle' ? 'down' : prev.phase;
        let depthM = prev.depthM;
        let bottomRem = prev.bottomMixRemSec;
        const elapsedSec = prev.elapsedSec + dtSim;

        const fracDepth = targetDepthM > 0 ? depthM / targetDepthM : 0;
        const inHardLayer = simScenario === 'hard_layer' && fracDepth > 0.55 && fracDepth < 0.7;

        let speedMMin = 0;
        let augerRpm = nominalRpm;
        let di = 18;

        if (phase === 'down') {
          speedMMin = Math.max(
            0.22,
            baseDownSpeed * (inHardLayer ? 0.52 : 1) + (Math.random() - 0.5) * 0.14
          );
          augerRpm = Math.round(nominalRpm + (inHardLayer ? -5 : 0) + (Math.random() - 0.5) * 3);
          di = Math.round((inHardLayer ? 72 : 20) + (Math.random() - 0.5) * 8);
          depthM = Math.min(targetDepthM, depthM + (speedMMin / 60) * dtSim);
          if (depthM >= targetDepthM - 0.01) {
            depthM = targetDepthM;
            phase = bottomMixSec > 0 ? 'bottom_mix' : 'up';
            bottomRem = bottomMixSec;
            if (soundEnabled) beepTone(660, 140, 0.1);
          }
        } else if (phase === 'bottom_mix') {
          speedMMin = 0.04;
          augerRpm = nominalRpm;
          di = 26;
          bottomRem = Math.max(0, bottomRem - dtSim);
          if (bottomRem <= 0) {
            phase = 'up';
            if (soundEnabled) beepTone(740, 140, 0.1);
          }
        } else if (phase === 'up') {
          speedMMin = Math.max(0.28, baseUpSpeed + (Math.random() - 0.5) * 0.16);
          augerRpm = Math.round(nominalRpm + (Math.random() - 0.5) * 3);
          di = Math.round(14 + (Math.random() - 0.5) * 5);
          depthM = Math.max(0, depthM - (speedMMin / 60) * dtSim);
          if (depthM <= 0.02) {
            depthM = 0;
            phase = 'done';
          }
        }

        const flowLpm = Number((nominalLpm + (Math.random() - 0.5) * 5).toFixed(1));
        const pressureBar = pressureSensorActive
          ? Number(((inHardLayer ? 15.2 : 8.6) + (Math.random() - 0.5) * 1.4).toFixed(1))
          : 0;
        const addedSlurryL = (flowLpm / 60) * dtSim;
        const pumpedSlurryL = prev.pumpedSlurryL + addedSlurryL;
        const pumpedCementKg =
          slurryMix.litersPerKgCement > 0 ? pumpedSlurryL / slurryMix.litersPerKgCement : 0;

        // Instantaneous cumulative-equivalent BRN estimate
        const brn =
          speedMMin > 0.1
            ? Math.round(bladeCount * (augerRpm / speedMMin) * 1.65)
            : Math.round(bladeCount * (augerRpm / 0.5));
        const dosageKgM3 = Math.round(
          targetDosageKgM3 * (fracDepth < 0.08 ? 0.72 + fracDepth * 3.5 : 1) +
            (Math.random() - 0.5) * 26 +
            (inHardLayer ? 38 : 0)
        );

        const targetIncX = simScenario === 'tilt' && fracDepth > 0.35 ? 1.12 : 0.22;
        const targetIncY = simScenario === 'tilt' && fracDepth > 0.35 ? -0.94 : -0.18;
        const incX = Number((prev.incX * 0.8 + targetIncX * 0.2 + (Math.random() - 0.5) * 0.06).toFixed(2));
        const incY = Number((prev.incY * 0.8 + targetIncY * 0.2 + (Math.random() - 0.5) * 0.06).toFixed(2));
        maxIncRef.current = Math.max(maxIncRef.current, Math.hypot(incX, incY));

        const engineRpm = Math.round((inHardLayer ? 1840 : 1680) + (Math.random() - 0.5) * 45);
        const coolantTempC = Math.round(83 + (inHardLayer ? 4 : 0) + (Math.random() - 0.5) * 1.5);
        const engineLoadPct = Math.round((inHardLayer ? 86 : 58) + (Math.random() - 0.5) * 6);

        const nextSnap: LiveSnapshot = {
          phase,
          depthM: Number(depthM.toFixed(2)),
          speedMMin: Number(speedMMin.toFixed(2)),
          augerRpm,
          flowLpm,
          pressureBar,
          dosageKgM3,
          brn,
          di,
          incX,
          incY,
          pumpedSlurryL,
          pumpedCementKg,
          elapsedSec,
          bottomMixRemSec: bottomRem,
          engineRpm,
          coolantTempC,
          engineHours: Number((prev.engineHours + dtSim / 3600).toFixed(1)),
          engineLoadPct,
          lat: prev.lat,
          lng: prev.lng,
        };

        if (phase === 'down' || phase === 'bottom_mix' || phase === 'up') {
          const pt: KellerTracePoint = {
            depth: nextSnap.depthM,
            dosage: nextSnap.dosageKgM3,
            brn: nextSnap.brn,
            di: nextSnap.di,
            speed: nextSnap.speedMMin,
            rpm: nextSnap.augerRpm,
            flow: nextSnap.flowLpm,
            pressureBar: nextSnap.pressureBar,
            phase,
            elapsedSec: Math.round(nextSnap.elapsedSec),
            incX: nextSnap.incX,
            incY: nextSnap.incY,
            engineRpm: nextSnap.engineRpm,
            coolantTempC: nextSnap.coolantTempC,
          };
          traceRef.current = [...traceRef.current, pt];
          setTrace(traceRef.current);
        }

        if (phase === 'done') {
          setIsRunning(false);
          window.setTimeout(() => finalizeWell(nextSnap, traceRef.current, 'sim'), 30);
        }

        return nextSnap;
      });
    }, tickMs);

    return () => window.clearInterval(iv);
  }, [
    sourceMode,
    isRunning,
    simSpeed,
    simScenario,
    cementPerWellKg,
    slurryMix,
    downPct,
    nominalLpm,
    targetDepthM,
    nominalRpm,
    bottomMixSec,
    bladeCount,
    targetDosageKgM3,
    pressureSensorActive,
    soundEnabled,
    finalizeWell,
  ]);

  // Real 4G Live Polling (Firebase RTDB dsm_live.json fed by RUT204 / Cloudflare Worker)
  useEffect(() => {
    if (sourceMode !== 'live') {
      setLiveConn('idle');
      return;
    }

    let cancelled = false;
    setLiveConn('waiting');

    const poll = async () => {
      try {
        const res = await fetch(`${LIVE_TELEMETRY_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const pkt = (await res.json()) as GmtcntLivePacket | null;
        if (cancelled) return;

        if (!pkt || typeof pkt !== 'object') {
          setLiveConn('waiting');
          return;
        }

        const ts = Number(pkt.ts || 0);
        const ageMs = ts > 0 ? Date.now() - ts : Infinity;
        setLastPacketTs(ts || null);
        setLiveConn(ageMs < 15000 ? 'online' : 'waiting');

        const phase: LiveDrillPhase = pkt.phase || 'idle';
        const depthM = Number(pkt.depth_m || 0);
        const speedMMin = Number(pkt.speed_m_min || 0);
        const augerRpm = Number(pkt.auger_rpm || 0);
        const flowLpm = flowSensorActive ? Number(pkt.flow_lpm || 0) : nominalLpm;
        const pressureBar = pressureSensorActive ? Number(pkt.pressure_bar || 0) : 0;
        const brn =
          pkt.brn ??
          (speedMMin > 0.08 ? Math.round(bladeCount * (augerRpm / speedMMin) * 1.6) : 0);

        setSnap((prev) => {
          const next: LiveSnapshot = {
            phase,
            depthM,
            speedMMin,
            augerRpm,
            flowLpm,
            pressureBar,
            dosageKgM3: pkt.dosage_kg_m3 ?? targetDosageKgM3,
            brn,
            di: pkt.di ?? 20,
            incX: pkt.inc_x ?? prev.incX,
            incY: pkt.inc_y ?? prev.incY,
            pumpedSlurryL: pkt.pumped_slurry_l ?? prev.pumpedSlurryL,
            pumpedCementKg: pkt.pumped_cement_kg ?? prev.pumpedCementKg,
            elapsedSec: phase !== 'idle' ? prev.elapsedSec + 1 : 0,
            bottomMixRemSec: pkt.bottom_mix_rem_s ?? 0,
            engineRpm: pkt.engine_rpm ?? prev.engineRpm,
            coolantTempC: pkt.coolant_temp_c ?? prev.coolantTempC,
            engineHours: pkt.engine_hours ?? prev.engineHours,
            engineLoadPct: pkt.engine_load_pct ?? prev.engineLoadPct,
            lat: pkt.lat ?? prev.lat,
            lng: pkt.lng ?? prev.lng,
          };

          const prevPh = lastLivePhaseRef.current;
          if (prevPh === 'idle' && (phase === 'down' || phase === 'up')) {
            startedClockRef.current = formatClockNow();
            traceRef.current = [];
            maxIncRef.current = 0;
          }
          if (phase === 'down' || phase === 'bottom_mix' || phase === 'up') {
            maxIncRef.current = Math.max(maxIncRef.current, Math.hypot(next.incX, next.incY));
            const pt: KellerTracePoint = {
              depth: next.depthM,
              dosage: next.dosageKgM3,
              brn: next.brn,
              di: next.di,
              speed: next.speedMMin,
              rpm: next.augerRpm,
              flow: next.flowLpm,
              pressureBar: next.pressureBar,
              phase,
              elapsedSec: Math.round(next.elapsedSec),
              incX: next.incX,
              incY: next.incY,
              engineRpm: next.engineRpm,
              coolantTempC: next.coolantTempC,
            };
            traceRef.current = [...traceRef.current, pt];
            setTrace(traceRef.current);
          }
          if (prevPh !== 'done' && phase === 'done' && traceRef.current.length > 3) {
            window.setTimeout(() => finalizeWell(next, traceRef.current, 'live'), 30);
          }
          lastLivePhaseRef.current = phase;
          return next;
        });
      } catch {
        if (!cancelled) setLiveConn('error');
      }
    };

    poll();
    const id = window.setInterval(poll, 1200);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [sourceMode, flowSensorActive, pressureSensorActive, nominalLpm, bladeCount, targetDosageKgM3, finalizeWell]);

  const handleStartToggle = () => {
    if (sourceMode !== 'sim') return;
    if (snap.phase === 'idle' || snap.phase === 'done') {
      startedClockRef.current = formatClockNow();
      traceRef.current = [];
      maxIncRef.current = 0;
      setTrace([]);
      setSnap({ ...makeIdleSnapshot(), phase: 'down' });
      setIsRunning(true);
      if (soundEnabled) beepTone(520, 120, 0.1);
    } else {
      setIsRunning((r) => !r);
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    traceRef.current = [];
    maxIncRef.current = 0;
    setTrace([]);
    setSnap(makeIdleSnapshot());
  };

  const handleSaveLogToDailyRecord = (log: CompletedWellLog) => {
    if (!isAdmin && !isOperator) {
      notify('Kayıt işlemek için yönetici veya operatör girişi yapın');
      return;
    }
    const targetPid = log.projectId || project?.id;
    if (!targetPid) {
      notify('Kayıt eklenecek aktif proje bulunamadı');
      return;
    }
    store.addDailyRecord({
      projectId: targetPid,
      wells: 1,
      wellsDate: log.dateStr || getLocalTodayStr(),
      siloCement: 0,
      siloDate: null,
      operator: isOperator ? 'Operatör' : 'Yönetici (MX4)',
      overwriteIds: [],
    });
    setSavedLogs((prev) => {
      const next = prev.map((item) =>
        item.id === log.id ? { ...item, savedToRecord: true } : item
      );
      persistLogs(next);
      return next;
    });
    notify(`K-${log.wellNumber} günlük kuyu kaydına (+1) işlendi`);
  };

  const handleDeleteLog = (id: string) => {
    setSavedLogs((prev) => {
      const next = prev.filter((l) => l.id !== id);
      persistLogs(next);
      return next;
    });
    notify('Kuyu kaydı silindi');
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    notify('Panoya kopyalandı');
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  // Active trace displayed on MX4 charts (falls back to latest log if idle & empty so screen is immediately informative)
  const displayTrace = trace.length > 0 ? trace : allLogs[0]?.trace || [];
  const displaySnap: LiveSnapshot =
    trace.length > 0
      ? snap
      : {
          ...snap,
          depthM: allLogs[0]?.maxDepthM || 0,
          augerRpm: allLogs[0]?.avgRpm || nominalRpm,
          speedMMin: allLogs[0]?.avgDownSpeedMMin || 1.08,
          brn: allLogs[0]?.avgBrn || 440,
          flowLpm: nominalLpm,
          dosageKgM3: allLogs[0]?.avgDosageKgM3 || targetDosageKgM3,
          pumpedSlurryL: allLogs[0]?.totalSlurryL || 0,
          pumpedCementKg: allLogs[0]?.totalCementKg || 0,
          incX: allLogs[0]?.incX ?? 0.18,
          incY: allLogs[0]?.incY ?? -0.14,
          elapsedSec: allLogs[0]?.durationSec || 0,
        };

  const activeDatLog: CompletedWellLog = useMemo(() => {
    if (trace.length > 0) {
      return {
        id: 'live_current',
        wellNumber,
        projectId: project?.id ?? null,
        projectName: project?.company || 'Canlı Delgi',
        mode: sourceMode,
        diameterCm,
        targetDepthM,
        maxDepthM: Math.max(snap.depthM, ...trace.map((p) => p.depth), 0.5),
        scRatio,
        targetDosageKgM3,
        avgDosageKgM3: snap.dosageKgM3,
        avgBrn: snap.brn,
        totalCementKg: Math.round(snap.pumpedCementKg),
        totalSlurryL: Math.round(snap.pumpedSlurryL),
        downPct,
        bottomMixSec,
        durationSec: Math.round(snap.elapsedSec),
        maxInclinationDeg: Number(Math.hypot(snap.incX, snap.incY).toFixed(2)),
        startedAt: startedClockRef.current,
        finishedAt: formatClockNow(),
        dateStr: getLocalTodayStr(),
        trace,
      };
    }
    return allLogs[0];
  }, [
    trace,
    wellNumber,
    project,
    sourceMode,
    diameterCm,
    targetDepthM,
    snap,
    scRatio,
    targetDosageKgM3,
    downPct,
    bottomMixSec,
    allLogs,
  ]);

  const phaseLabel =
    snap.phase === 'down'
      ? 'İNİŞ (DELME)'
      : snap.phase === 'bottom_mix'
        ? `DİP KARIŞTIRMA (${Math.ceil(snap.bottomMixRemSec)}s)`
        : snap.phase === 'up'
          ? 'ÇIKIŞ (GERİ ÇEKME)'
          : snap.phase === 'done'
            ? 'KOLON TAMAMLANDI'
            : trace.length === 0
              ? 'HAZIR (SON KAYIT ÖNİZLEME)'
              : 'BEKLEMEDE';

  const sampleJsonPayload = useMemo(
    () =>
      JSON.stringify(
        {
          ts: Date.now(),
          projectId: project?.id || 1,
          well_no: wellNumber,
          phase: 'down',
          depth_m: 6.45,
          target_depth_m: targetDepthM,
          speed_m_min: 1.05,
          auger_rpm: nominalRpm,
          inc_x: 0.18,
          inc_y: -0.14,
          timer_active: true,
          flow_lpm: flowSensorActive ? 85.0 : null,
          pressure_bar: pressureSensorActive ? 9.4 : null,
          engine_rpm: 1710,
          coolant_temp_c: 84,
          engine_hours: 21891.7,
          engine_load_pct: 62,
          lat: 38.79829,
          lng: 26.97145,
        },
        null,
        2
      ),
    [project?.id, wellNumber, targetDepthM, nominalRpm, flowSensorActive, pressureSensorActive]
  );

  return (
    <div className="space-y-5">
      {/* Top Workspace Header & Sub-View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Canlı Makine & DSM Kuyu Monitörü
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
            <span>{rigName}</span>
            <span aria-hidden="true">·</span>
            <span>GMTCNT PLC + RUT204 GNSS/CAN</span>
            <span aria-hidden="true">·</span>
            <span>TS EN 14679 · SMX Raporlama</span>
          </p>
        </div>

        {/* Workspace View Switcher (Interactive Segmented Control) */}
        <div className="inline-flex p-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setWorkspaceTab('mx4')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'mx4'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Canlı DIALOG MX4</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab('map')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'map'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Harita & SMX Rapor ({allLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab('setup')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'setup'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Bağlantı & Sensör</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: JEAN LUTZ DIALOG MX4 LIVE INSTRUMENT CONSOLE                   */}
      {/* ===================================================================== */}
      {workspaceTab === 'mx4' && (
        <div className="space-y-4">
          {/* Control Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Project Selector */}
              {projects.length > 0 && (
                <select
                  value={project?.id || ''}
                  onChange={(e) => setSelectedProjectId(Number(e.target.value) || null)}
                  aria-label="İzlenecek proje"
                  className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-semibold text-slate-900 dark:text-white max-w-[220px] truncate cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {projects
                    .slice()
                    .reverse()
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatProjectOptionLabel(p)}
                      </option>
                    ))}
                </select>
              )}

              {/* Data Source Switch */}
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('sim');
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    sourceMode === 'sim'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Simülasyon Test
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    setSourceMode('live');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    sourceMode === 'live'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Radio className="w-3 h-3" />
                  <span>4G Canlı (RUT204)</span>
                </button>
              </div>

              {/* Column Number Input */}
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Kolon:</span>
                <input
                  type="number"
                  min={1}
                  value={wellNumber}
                  onChange={(e) => setWellNumber(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-16 h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-xs font-bold text-center"
                />
              </label>
            </div>

            {/* Right Actions: Simulation Transport or Live Connection State */}
            <div className="flex flex-wrap items-center gap-2">
              {sourceMode === 'sim' ? (
                <>
                  <select
                    value={simScenario}
                    onChange={(e) => setSimScenario(e.target.value as SimScenario)}
                    aria-label="Simülasyon senaryosu"
                    className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="normal">Normal Zemin</option>
                    <option value="hard_layer">Sert Tabaka Geçişi</option>
                    <option value="tilt">Eğim Sapma Testi</option>
                  </select>

                  <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">
                    {([1, 5, 15] as SimSpeed[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setSimSpeed(sp)}
                        className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                          simSpeed === sp
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                            : 'text-slate-500'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleStartToggle}
                    className={`inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isRunning
                        ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>
                      {isRunning
                        ? 'Duraklat'
                        : snap.phase === 'idle' || snap.phase === 'done'
                          ? 'Kuyu Başlat'
                          : 'Devam Et'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    title="Sıfırla"
                    aria-label="Simülasyonu sıfırla"
                    className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <div className="text-xs font-mono flex items-center gap-2 px-3 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                  <span
                    className={
                      liveConn === 'online'
                        ? 'text-emerald-500'
                        : liveConn === 'error'
                          ? 'text-rose-500'
                          : 'text-amber-500'
                    }
                  >
                    {liveConn === 'online'
                      ? '● RUT204 Bağlı'
                      : liveConn === 'error'
                        ? '✖ Bağlantı Hatası'
                        : '▲ RUT204 Paketi Bekleniyor'}
                  </span>
                  {lastPacketTs && (
                    <span className="text-slate-400">
                      · {new Date(lastPacketTs).toLocaleTimeString('tr-TR')}
                    </span>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* ================================================================= */}
          {/* DIALOG MX4 OBSIDIAN INSTRUMENT BEZEL (Focal Anchor)               */}
          {/* ================================================================= */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B0F17] text-slate-100 overflow-hidden shadow-lg">
            {/* Top Instrument Telemetry Ribbon (38px) */}
            <div className="px-4 py-2.5 bg-[#0F1624] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="font-bold tracking-wide text-sky-400">DIALOG MX4</span>
                <span className="text-slate-600">|</span>
                <span className="text-slate-200 font-semibold">
                  K-{wellNumber} · Ø{diameterCm} cm · Hedef {targetDepthM.toFixed(1).replace('.', ',')} m
                </span>
                <span className="text-slate-600 hidden sm:inline">|</span>
                <span className="text-slate-400 hidden sm:inline">{phaseLabel}</span>
              </div>

              {/* Live Chart Style Toggle */}
              <div className="inline-flex p-0.5 rounded-lg bg-[#070B12] border border-slate-800">
                {(
                  [
                    { id: 'jeanlutz', label: 'Jean Lutz Sütun' },
                    { id: 'keller', label: 'Keller (BRN)' },
                    { id: 'dat', label: 'DAT Kademe' },
                  ] as Array<{ id: LiveChartStyle; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setChartStyle(item.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      chartStyle === item.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3-Column Asymmetric Instrument Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
              {/* ZONE 1 (Left): Digital Depth, Clock & Color-Coded Channels */}
              <div className="lg:col-span-3 p-4 space-y-3 bg-[#090D15]">
                {/* Primary Depth & Timer Readout */}
                <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>{fmtClockHHMMSS(displaySnap.elapsedSec)}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-sky-400">
                      {snap.phase === 'up' ? (
                        <>
                          <ArrowUp className="w-3.5 h-3.5 text-amber-400" /> ÇIKIŞ
                        </>
                      ) : (
                        <>
                          <ArrowDown className="w-3.5 h-3.5 text-sky-400" /> İNİŞ
                        </>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between">
                    <span className="text-3xl sm:text-4xl font-mono font-bold tracking-tight text-white tabular-nums">
                      {displaySnap.depthM.toFixed(2).replace('.', ',')}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      / {targetDepthM.toFixed(2).replace('.', ',')} m
                    </span>
                  </div>
                  {/* Depth Progress Bar */}
                  <div className="mt-2.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        snap.phase === 'up' ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{
                        width: `${Math.min(100, (displaySnap.depthM / Math.max(0.5, targetDepthM)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Color-coded Channel List (No thick left card borders — subtle inner color indicator dots/bars) */}
                <div className="space-y-1.5 font-mono tabular-nums">
                  {[
                    {
                      label: 'İlerleme Hızı',
                      val: displaySnap.speedMMin.toFixed(2).replace('.', ','),
                      unit: 'm/dk',
                      swatch: 'bg-sky-400',
                      sub: `${Math.round(displaySnap.speedMMin * 60)} m/saat`,
                    },
                    {
                      label: 'Burgu Devri',
                      val: String(displaySnap.augerRpm),
                      unit: 'RPM',
                      swatch: 'bg-amber-400',
                      sub: `${bladeCount} kanat`,
                    },
                    {
                      label: 'Karıştırma (BRN)',
                      val: String(displaySnap.brn),
                      unit: 'bıçak/m',
                      swatch: 'bg-[#C8A45D]',
                      sub: displaySnap.brn >= 360 ? 'Hedef ≥360 uygun' : 'Hedef altı',
                    },
                    {
                      label: flowSensorActive ? 'Enj. Debisi' : 'Debi (Hesap)',
                      val: displaySnap.flowLpm.toFixed(1).replace('.', ','),
                      unit: 'L/dk',
                      swatch: 'bg-emerald-400',
                      sub: flowSensorActive ? 'Debimetre aktif' : `Sabit pompa · S/Ç ${scRatio}`,
                    },
                    {
                      label: 'Enj. Basıncı',
                      val: pressureSensorActive ? displaySnap.pressureBar.toFixed(1).replace('.', ',') : '—',
                      unit: 'bar',
                      swatch: 'bg-fuchsia-400',
                      sub: pressureSensorActive ? 'Sensör aktif' : 'Soket pasif',
                    },
                    {
                      label: 'Şerbet / Çimento',
                      val: Math.round(displaySnap.pumpedSlurryL).toLocaleString('tr-TR'),
                      unit: 'L',
                      swatch: 'bg-slate-400',
                      sub: `${Math.round(displaySnap.pumpedCementKg).toLocaleString('tr-TR')} kg · ${displaySnap.dosageKgM3} kg/m³`,
                    },
                  ].map((ch) => (
                    <div
                      key={ch.label}
                      className="px-3 py-2 rounded-lg bg-[#0F1624] border border-slate-800/90 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-1.5 h-3.5 rounded-xs shrink-0 ${ch.swatch}`} />
                          <span className="text-[11px] font-sans font-semibold text-slate-300 truncate">
                            {ch.label}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 pl-3.5 truncate">{ch.sub}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-base font-bold text-white">{ch.val}</span>
                        <span className="text-[10px] text-slate-400 ml-1">{ch.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ZONE 2 (Center): Live Depth-Time V-Chart + 5 Filled Depth Tracks */}
              <div className="lg:col-span-6 p-4 space-y-3 bg-[#0B0F17]">
                {/* Upper Mini V-Chart (Depth vs Time) */}
                <div className="rounded-xl bg-[#070B12] border border-slate-800 p-2.5">
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Derinlik – Süre Profili (İniş & Çıkış)
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      İniş %{downPct} / Çıkış %{100 - downPct}
                    </span>
                  </div>
                  <DepthTimeVChart
                    trace={displayTrace}
                    maxDepthM={targetDepthM}
                    totalDurationSec={Math.max(120, displaySnap.elapsedSec)}
                    currentDepthM={trace.length > 0 ? snap.depthM : undefined}
                    theme="dark"
                    heightClass="h-28"
                  />
                </div>

                {/* Main Live Depth Tracks (Jean Lutz / Keller / DAT toggleable) */}
                <div className="rounded-xl bg-[#070B12] border border-slate-800 p-2.5">
                  {chartStyle === 'jeanlutz' && (
                    <DialogMx4DepthColumns
                      trace={displayTrace}
                      maxDepthM={targetDepthM}
                      currentDepthM={trace.length > 0 ? snap.depthM : undefined}
                      diameterCm={diameterCm}
                      scRatio={scRatio}
                      bladeCount={bladeCount}
                      totalSlurryL={displaySnap.pumpedSlurryL}
                      flowSensorActive={flowSensorActive}
                      theme="dark"
                      heightClass="h-[360px]"
                    />
                  )}
                  {chartStyle === 'keller' && (
                    <KellerOverlayChart
                      trace={displayTrace}
                      maxDepthM={targetDepthM}
                      targetDosageKgM3={targetDosageKgM3}
                    />
                  )}
                  {chartStyle === 'dat' && activeDatLog && <DatStepTableView log={activeDatLog} />}
                </div>
              </div>

              {/* ZONE 3 (Right): Green Bullseye Inclinometer + Hitachi Zaxis 280 LCC CAN Panel */}
              <div className="lg:col-span-3 p-4 space-y-4 bg-[#090D15]">
                {/* Kule Şakül (Bullseye Inclinometer) */}
                <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-3.5">
                  <div className="text-xs font-bold text-slate-200 mb-2 text-center">
                    Kule Şakül Hedefi (X / Y)
                  </div>
                  <InclinometerBullseye incX={displaySnap.incX} incY={displaySnap.incY} />
                </div>

                {/* Hitachi Zaxis 280 LCC Engine & CAN/J1939 Panel */}
                <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">Hitachi Zaxis 280 LCC</span>
                    <span className="text-[10px] font-mono text-slate-400">J1939 CAN</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                    <div className="p-2 rounded-lg bg-[#090D15] border border-slate-800">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Gauge className="w-3 h-3 text-sky-400" /> Motor
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {displaySnap.engineRpm} <span className="text-[10px] text-slate-400">rpm</span>
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#090D15] border border-slate-800">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Thermometer className="w-3 h-3 text-amber-400" /> Hararet
                      </div>
                      <div
                        className={`text-sm font-bold mt-0.5 ${
                          displaySnap.coolantTempC >= 95 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {displaySnap.coolantTempC} <span className="text-[10px] text-slate-400">°C</span>
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#090D15] border border-slate-800">
                      <div className="text-[10px] text-slate-400">Çalışma Saati</div>
                      <div className="text-xs font-bold text-slate-100 mt-0.5">
                        {displaySnap.engineHours.toFixed(1).replace('.', ',')} h
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#090D15] border border-slate-800">
                      <div className="text-[10px] text-slate-400">Motor Yükü</div>
                      <div className="text-xs font-bold text-slate-100 mt-0.5">
                        %{displaySnap.engineLoadPct}
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-slate-800 text-[10px] font-mono text-slate-400 flex items-center justify-between">
                    <span>GNSS Konum</span>
                    <span className="text-slate-300 tabular-nums">
                      {displaySnap.lat.toFixed(4)}°N, {displaySnap.lng.toFixed(4)}°E
                    </span>
                  </div>
                </div>

                {/* Quick Export Latest Report */}
                {allLogs[0] && (
                  <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-300">
                      Hızlı PDF Çıktısı (K-{allLogs[0].wellNumber})
                    </div>
                    <button
                      type="button"
                      onClick={() => exportJeanLutzSmxPDF(allLogs[0], notify)}
                      className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Jean Lutz SMX PDF</span>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => exportKellerWellLogPDF(allLogs[0], notify)}
                        className="py-1.5 px-2 rounded-lg border border-slate-700 bg-[#090D15] hover:bg-slate-800 text-slate-200 text-[11px] font-semibold cursor-pointer"
                      >
                        Keller PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => exportDatStepLogPDF(allLogs[0], notify)}
                        className="py-1.5 px-2 rounded-lg border border-slate-700 bg-[#090D15] hover:bg-slate-800 text-slate-200 text-[11px] font-semibold cursor-pointer"
                      >
                        DAT PDF
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: GPS COLUMN MAP & FULL SMX REPORT VIEWER                        */}
      {/* ===================================================================== */}
      {workspaceTab === 'map' && (
        <ColumnMapAndReport
          logs={allLogs}
          selectedLogId={selectedLogId}
          onSelectLog={(id) => setSelectedLogId(id)}
          onDeleteLog={handleDeleteLog}
          onSaveToDailyRecord={handleSaveLogToDailyRecord}
          liveRigGps={{ lat: displaySnap.lat, lng: displaySnap.lng }}
          canEdit={isAdmin || isOperator}
          notify={notify}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 3: SENSOR & RUT204 / GMTCNT PLC CONNECTION SETTINGS               */}
      {/* ===================================================================== */}
      {workspaceTab === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Sensor Activation & Mixing Parameters */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Makine Sensör & BRN Hesaplama Ayarları
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Debimetre ve basınç sensörü devre dışıyken hesaplama otomatik sabit pompa debisinden yapılır; sensörler takıldığında buradan tek dokunuşla açılır.
              </p>
            </div>

            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Debimetre (Akışmetre) Sensörü
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pasifken sabit pompa debisi ({nominalLpm.toFixed(1)} L/dk) ile hesaplanır
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={flowSensorActive}
                  onChange={(e) => setFlowSensorActive(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Enjeksiyon Basınç Sensörü (bar)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Soket yenilendiğinde canlı bar okuması ve PDF sütunu aktif olur
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={pressureSensorActive}
                  onChange={(e) => setPressureSensorActive(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Bıçak / Kanat Sayısı
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={bladeCount}
                    onChange={(e) => setBladeCount(Math.max(2, Math.min(12, Number(e.target.value) || 6)))}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    İniş Enjeksiyon (%)
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={100}
                    step={5}
                    value={downPct}
                    onChange={(e) => setDownPct(Math.max(20, Math.min(100, Number(e.target.value) || 50)))}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Dip Karıştırma (sn)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={bottomMixSec}
                    onChange={(e) => setBottomMixSec(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Teltonika RUT204 Data-to-Server Endpoint & JSON Schema */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111C] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Teltonika RUT204 → Bulut Telemetri Bağlantısı
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                RUT204 Data to Server (HTTPS JSON) modülü GMTCNT Modbus TCP + Hitachi CAN J1939 + GNSS verisini doğrudan aşağıdaki hedefe yazar.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Firebase RTDB Canlı Hedef URL
                </span>
                <button
                  type="button"
                  onClick={() => copyText('url', LIVE_TELEMETRY_URL)}
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold cursor-pointer"
                >
                  {copiedKey === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'url' ? 'Kopyalandı' : 'Kopyala'}</span>
                </button>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                {LIVE_TELEMETRY_URL}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Beklenen RUT204 JSON Paket Şeması
                </span>
                <button
                  type="button"
                  onClick={() => copyText('json', sampleJsonPayload)}
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold cursor-pointer"
                >
                  {copiedKey === 'json' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'json' ? 'Kopyalandı' : 'Kopyala'}</span>
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[#070B12] border border-slate-800 text-slate-200 font-mono text-[11px] overflow-x-auto max-h-56">
                {sampleJsonPayload}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
