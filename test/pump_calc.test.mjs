import assert from "node:assert/strict";
import { calcPump, DEFAULT_PUMP_PROFILE, KMP500_PUMP_PROFILE, fmtMinSec } from "../src/pumpCalc.js";

function approxPct(actual, expected, label, tolPct = 0.5) {
  const errPct = Math.abs(actual - expected) / Math.max(1e-9, Math.abs(expected)) * 100;
  console.log(
    `  ${errPct <= tolPct ? "PASS" : "FAIL"} ${label}: actual=${actual.toFixed(2)} expected=${expected.toFixed(2)} (err=${errPct.toFixed(2)}%)`
  );
  assert.ok(errPct <= tolPct, `${label} outside ±${tolPct}%: got ${actual}, want ${expected}`);
}

console.log("=== Test 1: Son Saha Testi (IMG_7707 — 22 cm, 3x8 mm, 475 kg, 7:00, 160 bar) ===");
const t1 = calcPump({ ...DEFAULT_PUMP_PROFILE, reliefBar: 160 });
approxPct(t1.V_c_cycle, 5.244, "V_c_cycle (L)");
approxPct(t1.V_cb, 2.7, "V_cb (L)");
approxPct(t1.V_cr, 2.544, "V_cr (L)");
approxPct(t1.V_h_cycle, 1.935, "V_h_cycle (L)");
approxPct(t1.Q_theo_lpm, 113.27, "Q_theo_lpm");
approxPct(t1.batchSlurryL, 625.79, "batchSlurryL");
approxPct(t1.Q_real_lpm, 89.4, "Q_real_lpm");
approxPct(t1.realCementKgH, 4071, "realCementKgH");
approxPct(t1.realVolEffPct, 78.9, "realVolEffPct");
approxPct(t1.lossLpm, 23.87, "lossLpm");
approxPct(t1.oilUsed, 41.8, "oilUsed (L/dk)");
approxPct(t1.oilDump, 20.1, "oilDump (L/dk)");
approxPct(t1.heatAtReliefKw, 5.36, "heat@160bar (kW)");

console.log("\n=== Test 2: KM-P 120 Hidrolik Tavan (51.2 Hz, %88) ===");
const t2 = calcPump({ ...DEFAULT_PUMP_PROFILE, freqHz: 51.2, volEffPct: 88 });
approxPct(t2.Q_oil_theo, 66.2, "Q_oil_theo");
approxPct(t2.Q_oil_real, 61.9, "Q_oil_real");
approxPct(t2.maxCpmFromOil, 32.0, "maxCpmFromOil");
approxPct(t2.Q_healthy_avg, 147.6, "Q_net_lpm @ ceiling");
approxPct((t2.Q_healthy_avg * 60) / t2.slurryLPerKgC, 6722, "cementKgH @ ceiling");

console.log('\n=== Test 3: 70 m 3/4" vs 70 m 1" Hat Kaybi (155 bar) ===');
const t3 = calcPump({ ...DEFAULT_PUMP_PROFILE, reliefBar: 155, mainHoseLengthM: 70 });
approxPct(t3.cmp34.bdAtTarget.total, 62.7, '3/4" dP @ 120.77 L/dk (bar)');
approxPct(t3.cmp1.bdAtTarget.total, 32.4, '1" dP @ 120.77 L/dk (bar)');
approxPct(t3.cmp34.Q_achievable_avg, 100.5, '3/4" achievable Q (L/dk)');
approxPct(t3.cmp34.cementKgH_ach, 4579, '3/4" achievable kg/saat');
approxPct(t3.cmp1.Q_achievable_avg, 133.5, '1" achievable Q (L/dk)');
approxPct(t3.cmp1.cementKgH_ach, 6079, '1" achievable kg/saat');
console.log(`  INFO 3/4" 475 kg: ${fmtMinSec(t3.cmp34.batchSec_ach)} | 1" 475 kg: ${fmtMinSec(t3.cmp1.batchSec_ach)}`);

console.log("\n=== Test 4: Ters Hesap (5500 kg/saat, S/C=1.0, %88) ===");
const t4 = calcPump({ ...DEFAULT_PUMP_PROFILE, targetMode: "cement", targetCementKgH: 5500 });
approxPct(t4.targetLpm, 120.77, "targetLpm");
approxPct(t4.requiredCpm, 26.17, "requiredCpm");
approxPct(t4.requiredHalfStrokes, 52.34, "requiredHalfStrokes");
console.log(`  INFO 475 kg @ target: ${fmtMinSec(t4.targetBatchSec)}`);

console.log('\n=== Test 5: Bagimsiz CRM, Tij (Hortum / Hortumsuz) ve Nozul ===');
const c5a = calcPump({ ...DEFAULT_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19, crmEnabled: true, tijMode: "hose", nozzleEnabled: true, nozzleCount: 3, nozzleDiaMm: 8 });
approxPct(c5a.hydActive.bdAtTarget.total, 62.7, "CRM+Hose+3x8 total (bar)");
approxPct(c5a.hydActive.bdAtTarget.hose58, 12.4, "CRM+Hose+3x8 Tij (bar)");

const c5b = calcPump({ ...DEFAULT_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19, crmEnabled: true, tijMode: "steel", tijSteelIdMm: 40, nozzleEnabled: true, nozzleCount: 3, nozzleDiaMm: 8 });
approxPct(c5b.hydActive.bdAtTarget.total, 50.5, "CRM+Steel40+3x8 total (bar)");
approxPct(c5b.hydActive.bdAtTarget.hose58, 0.13, "CRM+Steel40+3x8 Tij (bar)", 2.0);

const c5c = calcPump({ ...DEFAULT_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19, crmEnabled: false, tijMode: "hose", nozzleEnabled: true, nozzleCount: 3, nozzleDiaMm: 8 });
approxPct(c5c.hydActive.bdAtTarget.total, 54.4, "noCRM+Hose+3x8 total (bar)");
assert.equal(c5c.hydActive.bdAtTarget.crmTotal, 0, "CRM must be 0 bar when disabled");

const c5d = calcPump({ ...DEFAULT_PUMP_PROFILE, crmEnabled: undefined, tijMode: undefined, nozzleEnabled: undefined, includeEndAssembly: false });
assert.equal(c5d.hydActive.bdAtTarget.crmTotal, 0, "Legacy fallback CRM off");
assert.equal(c5d.hydActive.bdAtTarget.hose58, 0, "Legacy fallback Tij off");
assert.equal(c5d.hydActive.bdAtTarget.nozzle, 0, "Legacy fallback Nozzle off");

console.log("\n=== Test 6: S/C 0,85 & 0,95 + Degisken Debili Pompa ===");
const c6a = calcPump({ ...DEFAULT_PUMP_PROFILE, wcRatio: 0.85, batchCementKg: 500, rate: 21.6, volEffPct: 88, strokeCm: 22 });
approxPct(c6a.rhoKgM3, 1585, "S/C 0,85 rho (kg/m3)");
approxPct(c6a.batchSlurryL, 583.7, "S/C 0,85 500 kg batch (L)");
approxPct(c6a.cementKgH_net, 5123, "S/C 0,85 net (kg/saat)");

const c6b = calcPump({ ...DEFAULT_PUMP_PROFILE, wcRatio: 0.95, batchCementKg: 500, rate: 21.6, volEffPct: 88, strokeCm: 22 });
approxPct(c6b.rhoKgM3, 1539, "S/C 0,95 rho (kg/m3)");
approxPct(c6b.batchSlurryL, 633.7, "S/C 0,95 500 kg batch (L)");
approxPct(c6b.cementKgH_net, 4719, "S/C 0,95 net (kg/saat)");

const c6v = calcPump({ ...DEFAULT_PUMP_PROFILE, pumpType: "variable" });
assert.equal(c6v.isVariablePump, true, "Variable pump flag must be true");
assert.equal(c6v.oilDump, 0, "Variable pump oilDump must be 0");
assert.equal(c6v.heatAtReliefKw, 0, "Variable pump heatAtReliefKw must be 0");
assert.equal(c6v.hydActive.reliefHeatKw_avg, 0, "Variable pump reliefHeatKw_avg must be 0");
console.log("  PASS Variable-displacement pump bypass = 0 kW");

console.log("\n=== Test 7: KM-P 500 (Kawasaki K3VL45) Degisken Debili & Guc Sinirlayici ===");
const k5_155 = calcPump({ ...KMP500_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19.0, reliefBar: 155 });
approxPct(k5_155.hydActive.Q_achievable_avg, 100.8, 'KM-P 500 3/4" @ 155 bar (L/dk)');
approxPct(k5_155.hydActive.cementKgH_ach, 4589, 'KM-P 500 3/4" @ 155 bar (kg/saat)');
approxPct(k5_155.hydActive.motorKw_avg, 12.5, 'KM-P 500 3/4" @ 155 bar (kW)');
approxPct(k5_155.hydActive.swashPct_b, 77, 'KM-P 500 swash bos (%)', 1.5);
approxPct(k5_155.hydActive.swashPct_m, 55, 'KM-P 500 swash mil (%)', 1.5);
assert.equal(k5_155.hydActive.reliefHeatKw_avg, 0, "KM-P 500 155 bar heat must be 0");

const k5_200 = calcPump({ ...KMP500_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19.0, reliefBar: 200, powerLimiterEnabled: true });
approxPct(k5_200.hydActive.Q_achievable_avg, 116.2, 'KM-P 500 3/4" @ 200 bar (L/dk)');
approxPct(k5_200.hydActive.cementKgH_ach, 5294, 'KM-P 500 3/4" @ 200 bar (kg/saat)');
approxPct(k5_200.hydActive.motorKw_avg, 18.6, 'KM-P 500 3/4" @ 200 bar (kW)');
assert.equal(k5_200.hydActive.reliefHeatKw_avg, 0, "KM-P 500 200 bar heat must be 0");

const k5_220 = calcPump({ ...KMP500_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19.0, reliefBar: 220, powerLimiterEnabled: true });
approxPct(k5_220.hydActive.Q_achievable_avg, 119.5, 'KM-P 500 3/4" @ 220 bar (L/dk)');
approxPct(k5_220.hydActive.cementKgH_ach, 5444, 'KM-P 500 3/4" @ 220 bar (kg/saat)');
approxPct(k5_220.hydActive.pOil_b, 200, 'KM-P 500 3/4" @ 220 bar pOil_b (bar)');
approxPct(k5_220.hydActive.pOil_m, 220, 'KM-P 500 3/4" @ 220 bar pOil_m (bar)');
approxPct(k5_220.hydActive.motorKw_avg, 19.9, 'KM-P 500 3/4" @ 220 bar (kW)');
assert.ok(k5_220.hydActive.motorKw_b <= 22.001, "Power limiter must cap bore stroke motor kW <= 22");
assert.equal(k5_220.hydActive.reliefHeatKw_avg, 0, "KM-P 500 220 bar heat must be 0");

const k5_1in = calcPump({ ...KMP500_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 25.4, reliefBar: 155 });
approxPct(k5_1in.hydActive.Q_achievable_avg, 136.2, 'KM-P 500 1" @ 155 bar (L/dk)');
approxPct(k5_1in.hydActive.cementKgH_ach, 6202, 'KM-P 500 1" @ 155 bar (kg/saat)');
approxPct(k5_1in.hydActive.motorKw_avg, 15.5, 'KM-P 500 1" @ 155 bar (kW)');
assert.equal(k5_1in.hydActive.reliefHeatKw_avg, 0, "KM-P 500 1in 155 bar heat must be 0");

const k5_220_off = calcPump({ ...KMP500_PUMP_PROFILE, mainHoseLengthM: 70, mainHoseIdMm: 19.0, reliefBar: 220, powerLimiterEnabled: false });
assert.ok(k5_220_off.hydActive.Q_achievable_avg > k5_220.hydActive.Q_achievable_avg, "Power limiter OFF must allow higher flow");
assert.ok(k5_220_off.hydActive.motorKw_b > 22, "Power limiter OFF must allow bore stroke > 22 kW");
assert.equal(k5_220_off.hydActive.reliefHeatKw_avg, 0, "Power limiter OFF heat must still be 0");

console.log("\nALL 7 TEST SUITES PASSED!");
