/**
 * FORMA — pruebas del motor de entrenamiento.
 *
 * Se ejecutan con el runner nativo de Node (`node --test`). Cero dependencias,
 * cero instalación, cero costo. Prueban DECISIONES DE ENTRENAMIENTO, no UI.
 *
 *   npm test    (o:  node --test tests/)
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getNextAvailableLoad, calculateBarbellPlateSetup, getLoadableBarbellTotals,
  formatLoad, getStartingLoad,
} from '../src/engine/loads.js';
import { calculateNextPrescription, summarizeSets } from '../src/engine/progression.js';
import { calculateCalibrationAdjustment } from '../src/engine/calibration.js';
import { detectSessionFatigueSignal, shouldEnterRecoveryMode } from '../src/engine/fatigue.js';
import { buildQuickWorkout } from '../src/engine/quickWorkout.js';
import { resolveSubstitutions } from '../src/engine/substitutions.js';
import { calculateReturnAdjustment } from '../src/engine/missedWorkouts.js';
import { createInitialProgramState, advanceProgram, getWeekProgress } from '../src/engine/program.js';
import {
  createActiveWorkout, appendSet, advancePointer, startRestTimer,
  restSecondsRemaining, serializeActiveWorkout, deserializeActiveWorkout, undoLastSet,
} from '../src/engine/session.js';
import { WORKOUTS, EXERCISES, getPhaseForWeek } from '../src/config/program.js';

// ── Fixtures ────────────────────────────────────────────────

/** @type {import('../src/types.js').EquipmentProfile} */
const GYM = {
  dumbbellWeightsLb: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70],
  barbellWeightLb: 45,
  availablePlateWeightsLb: [1.25, 2.5, 5, 10, 25, 35, 45],
  cableMode: 'level',
  cableValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  hasBench: true,
  hasKettlebells: true,
  hasRowErg: true,
  hasSkiErg: true,
  hasBike: true,
  hasTreadmill: true,
};

const HIP_THRUST_BB = EXERCISES.hip_thrust_bb;
const GOBLET = EXERCISES.goblet_squat;
const BULGARIAN = EXERCISES.bulgarian_split_squat;

/** Construye series homogéneas para las pruebas. */
function sets(reps, { rir = 2, technique = 'good', load = { type: 'barbell', totalLb: 65 } } = {}) {
  return reps.map((r, i) => ({
    setNumber: i + 1,
    reps: r,
    load,
    rir,
    technique,
    completedAt: new Date().toISOString(),
  }));
}

// ── TEST 1 — Subir carga ────────────────────────────────────

test('TEST 1 — 12/12/12 con técnica buena y RIR 2 sube un escalón real (65 → 67.5 lb)', () => {
  const result = calculateNextPrescription({
    sets: sets([12, 12, 12], { rir: 2 }),
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'barbell', totalLb: 65 },
    previousTotalReps: 34,
    phase: 'progress',
    exercise: HIP_THRUST_BB,
    equipment: GYM,
  });

  assert.equal(result.action, 'increase_load');
  assert.equal(result.increaseLoad, true);
  assert.deepEqual(result.load, { type: 'barbell', totalLb: 67.5 });
});

// ── TEST 2 — Progresión por repeticiones ────────────────────

test('TEST 2 — 10/10/9 mantiene la carga y pide más repeticiones totales', () => {
  const result = calculateNextPrescription({
    sets: sets([10, 10, 9], { rir: 2 }),
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'barbell', totalLb: 65 },
    previousTotalReps: 28,
    phase: 'progress',
    exercise: HIP_THRUST_BB,
    equipment: GYM,
  });

  assert.equal(result.action, 'progress_reps');
  assert.deepEqual(result.load, { type: 'barbell', totalLb: 65 });
  assert.ok(result.targetTotalReps > 29, `esperaba > 29, recibí ${result.targetTotalReps}`);
});

// ── TEST 3 — Demasiado pesado ───────────────────────────────

test('TEST 3 — 8/6/5 con RIR 0 y técnica perdida baja un escalón', () => {
  const result = calculateNextPrescription({
    sets: [
      ...sets([8], { rir: 0, technique: 'good' }),
      ...sets([6, 5], { rir: 0, technique: 'degraded' }),
    ],
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'barbell', totalLb: 65 },
    previousTotalReps: 30,
    phase: 'progress',
    exercise: HIP_THRUST_BB,
    equipment: GYM,
  });

  assert.equal(result.action, 'decrease_load');
  assert.deepEqual(result.load, { type: 'barbell', totalLb: 62.5 });
});

// ── TEST 4 — La técnica bloquea la subida ───────────────────

test('TEST 4 — 12/12/12 con técnica perdida NO sube la carga', () => {
  const result = calculateNextPrescription({
    sets: sets([12, 12, 12], { rir: 2, technique: 'degraded' }),
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'barbell', totalLb: 65 },
    previousTotalReps: 36,
    phase: 'progress',
    exercise: HIP_THRUST_BB,
    equipment: GYM,
  });

  assert.equal(result.increaseLoad, false);
  assert.notEqual(result.action, 'increase_load');
  assert.deepEqual(result.load, { type: 'barbell', totalLb: 65 });
  assert.equal(result.reason, 'technique_first');
});

// ── TEST 5 — Dolor ──────────────────────────────────────────

test('TEST 5 — dolor detiene el ejercicio, desactiva progresión y exige sustitución', () => {
  const result = calculateNextPrescription({
    sets: sets([8, 5], { rir: 1, technique: 'pain' }),
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'barbell', totalLb: 65 },
    phase: 'progress',
    exercise: HIP_THRUST_BB,
    equipment: GYM,
  });

  assert.equal(result.action, 'stop_and_substitute');
  assert.equal(result.progressionDisabled, true);
  assert.equal(result.increaseLoad, false);

  const alternatives = resolveSubstitutions('hip_thrust_bb', GYM);
  assert.ok(alternatives.length > 0, 'debe existir al menos una alternativa de la misma familia');
  assert.ok(alternatives.every((a) => a.family === 'hip_thrust'));
});

// ── TEST 6 — Mancuerna imposible ────────────────────────────

test('TEST 6 — con mancuernas 6/8/10 el siguiente escalón desde 8 es 10, nunca 9', () => {
  const limited = { ...GYM, dumbbellWeightsLb: [15, 20, 25] };
  const next = getNextAvailableLoad({ type: 'single_dumbbell', lb: 20 }, limited, GOBLET, 'up');

  assert.deepEqual(next, { type: 'single_dumbbell', lb: 25 });

  const top = getNextAvailableLoad({ type: 'single_dumbbell', lb: 25 }, limited, GOBLET, 'up');
  assert.equal(top, null, 'no debe inventar cargas por encima de la mancuerna más pesada');
});

test('TEST 6b — llegar al tope disponible mantiene carga en vez de inventar peso', () => {
  const limited = { ...GYM, dumbbellWeightsLb: [15, 20, 25] };
  const result = calculateNextPrescription({
    sets: sets([12, 12, 12], { rir: 3, load: { type: 'single_dumbbell', lb: 25 } }),
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'single_dumbbell', lb: 25 },
    phase: 'progress',
    exercise: GOBLET,
    equipment: limited,
  });

  assert.equal(result.action, 'maintain');
  assert.equal(result.reason, 'increase_unavailable');
  assert.deepEqual(result.load, { type: 'single_dumbbell', lb: 25 });
});

// ── TEST 7 — Cálculo de discos ──────────────────────────────

test('TEST 7 — 70 lb con barra de 45 son 10 + 2.5 lb por lado', () => {
  const setup = calculateBarbellPlateSetup(70, 45, [2.5, 5, 10, 25, 35, 45]);

  assert.equal(setup.exact, true);
  assert.deepEqual(setup.perSide, [10, 2.5]);
  assert.equal(setup.perSide.reduce((a, b) => a + b, 0), 12.5);
  assert.equal(setup.achievableTotal, 70);
  assert.equal(setup.barLb, 45);
});

test('TEST 7b — los totales montables solo usan discos disponibles', () => {
  const totals = getLoadableBarbellTotals(45, [5, 10]);
  assert.ok(totals.includes(55), 'con un disco de 5 por lado: 55 lb');
  assert.ok(totals.includes(65), 'con uno de 10 por lado: 65 lb');
  assert.ok(!totals.includes(70), 'sin discos de 2.5 no existe 70 lb');
});

// ── TEST 8 — Restauración de sesión activa ──────────────────

test('TEST 8 — la sesión activa se restaura exactamente donde se quedó', () => {
  const plan = [
    { slotId: 'hip_thrust_main', exerciseId: 'hip_thrust_db', sets: 3, repMin: 8, repMax: 12, priority: 1 },
    { slotId: 'squat_main', exerciseId: 'goblet_squat', sets: 3, repMin: 8, repMax: 12, priority: 1 },
    { slotId: 'lunge', exerciseId: 'reverse_lunge', sets: 2, repMin: 8, repMax: 12, priority: 1 },
  ];

  let active = createActiveWorkout({
    sessionId: 's1', workoutType: 'A', programWeek: 3, phase: 'build', plan,
  });

  // Avanzamos hasta ejercicio índice 2, serie índice 1.
  active = { ...active, currentExerciseIndex: 2, currentSetIndex: 1 };
  active = appendSet(active, {
    setNumber: 1, reps: 10, load: { type: 'bodyweight' }, rir: 3, technique: 'good',
    completedAt: new Date().toISOString(),
  });

  // Simula guardar en disco y recargar la aplicación.
  const stored = JSON.stringify(serializeActiveWorkout(active));
  const restored = deserializeActiveWorkout(JSON.parse(stored));

  assert.equal(restored.workoutType, 'A');
  assert.equal(restored.currentExerciseIndex, 2);
  assert.equal(restored.currentSetIndex, 1);
  assert.equal(restored.loggedExercises[2].sets.length, 1);
  assert.equal(restored.loggedExercises[2].sets[0].reps, 10);
});

test('TEST 8b — el temporizador se calcula desde un timestamp, no desde un contador', () => {
  const plan = [{ slotId: 'a', exerciseId: 'goblet_squat', sets: 2, repMin: 8, repMax: 12, priority: 1 }];
  const active = startRestTimer(
    createActiveWorkout({ sessionId: 's2', workoutType: 'A', programWeek: 1, phase: 'learn', plan }),
    150,
    1_000_000
  );

  // La pestaña estuvo suspendida 100 segundos: el tiempo restante sigue siendo correcto.
  assert.equal(restSecondsRemaining(active, 1_100_000), 50);
  // Y tras vencer, no se vuelve negativo.
  assert.equal(restSecondsRemaining(active, 1_300_000), 0);
});

// ── TEST 9 — Secuencia del programa ─────────────────────────

test('TEST 9 — al completar A el siguiente es B, sin importar el día de la semana', () => {
  const state = createInitialProgramState('2026-01-05T10:00:00.000Z'); // lunes
  const { state: afterA } = advanceProgram(state, 'A');

  assert.equal(afterA.nextWorkout, 'B');
  assert.equal(afterA.currentProgramWeek, 1);
  assert.equal(afterA.completedCoreWorkouts, 1);

  // Seis días después sigue tocando B: la secuencia no depende del calendario.
  const { state: afterB } = advanceProgram(afterA, 'B');
  assert.equal(afterB.nextWorkout, 'C');
});

// ── TEST 10 — Semana completada ─────────────────────────────

test('TEST 10 — A → B → C completa la semana, avanza a la 2 y vuelve a A', () => {
  let state = createInitialProgramState();
  let weekCompleted = false;

  for (const workout of ['A', 'B', 'C']) {
    const result = advanceProgram(state, /** @type {any} */ (workout));
    state = result.state;
    weekCompleted = result.weekCompleted;
  }

  assert.equal(weekCompleted, true);
  assert.equal(state.currentProgramWeek, 2);
  assert.equal(state.nextWorkout, 'A');
  assert.equal(state.completedCoreWorkouts, 3);
});

test('TEST 10b — el bonus D no afecta la adherencia ni la secuencia', () => {
  let state = createInitialProgramState();
  state = advanceProgram(state, 'A').state;
  state = advanceProgram(state, 'B').state;
  state = advanceProgram(state, 'C').state;

  const progressBefore = getWeekProgress(state);
  const afterBonus = advanceProgram(state, 'D').state;

  assert.equal(afterBonus.completedCoreWorkouts, state.completedCoreWorkouts);
  assert.equal(afterBonus.completedBonusWorkouts, 1);
  assert.equal(afterBonus.nextWorkout, state.nextWorkout);
  assert.deepEqual(getWeekProgress(afterBonus), progressBefore);
});

test('TEST 10c — las fases se asignan por semana de programa', () => {
  assert.equal(getPhaseForWeek(1), 'learn');
  assert.equal(getPhaseForWeek(2), 'learn');
  assert.equal(getPhaseForWeek(3), 'build');
  assert.equal(getPhaseForWeek(5), 'build');
  assert.equal(getPhaseForWeek(6), 'progress');
  assert.equal(getPhaseForWeek(9), 'progress');
  assert.equal(getPhaseForWeek(10), 'consolidate');
  assert.equal(getPhaseForWeek(12), 'consolidate');
});

// ── TEST 11 — Entrenamiento express ─────────────────────────

test('TEST 11 — la versión de 30 minutos conserva prioridad 1 y elimina prioridad 3', () => {
  const { plan, estimatedMinutes } = buildQuickWorkout(
    WORKOUTS.A.slots, 4, (slot) => slot.defaultExerciseId, 30
  );

  const priorities = plan.map((i) => i.priority);
  assert.ok(!priorities.includes(3), 'prioridad 3 debe eliminarse primero');
  assert.ok(plan.some((i) => i.slotId === 'hip_thrust_main'), 'el hip thrust debe conservarse');
  assert.ok(plan.some((i) => i.slotId === 'squat_main'));
  assert.ok(estimatedMinutes <= 30, `estimado ${estimatedMinutes} min debe caber en 30`);
});

// ── TEST 12 — Fatiga ────────────────────────────────────────

const previousPerformance = {
  hip_thrust_db: { totalReps: 33, medianRIR: 2, loadMagnitude: 20 },
  goblet_squat: { totalReps: 30, medianRIR: 2, loadMagnitude: 12 },
};

const badSession = {
  exercises: [
    {
      exerciseId: 'hip_thrust_db',
      sets: sets([8, 7, 7], { rir: 0, load: { type: 'single_dumbbell', lb: 50 } }),
    },
    {
      exerciseId: 'goblet_squat',
      sets: sets([8, 7, 6], { rir: 0, load: { type: 'single_dumbbell', lb: 30 } }),
    },
  ],
};

test('TEST 12 — un mal entrenamiento NO activa modo recuperación', () => {
  const { signal } = detectSessionFatigueSignal(badSession, previousPerformance);
  assert.equal(signal, true, 'la sesión sí produce señal');

  const recovery = shouldEnterRecoveryMode([
    { workoutType: 'A', completed: true, fatigueSignal: true },
    { workoutType: 'C', completed: true, fatigueSignal: false },
  ]);
  assert.equal(recovery, false, 'una sola sesión con señal no debe cambiar el programa');
});

test('TEST 12b — dos sesiones consecutivas con señal recomiendan recuperación', () => {
  const recovery = shouldEnterRecoveryMode([
    { workoutType: 'B', completed: true, fatigueSignal: true },
    { workoutType: 'A', completed: true, fatigueSignal: true },
  ]);
  assert.equal(recovery, true);
});

test('TEST 12c — una sola caída aislada no genera señal', () => {
  const oneDrop = { exercises: [badSession.exercises[0]] };
  const { signal } = detectSessionFatigueSignal(oneDrop, previousPerformance);
  assert.equal(signal, false, 'hace falta que al menos dos ejercicios caigan');
});

// ── Calibración ─────────────────────────────────────────────

test('Calibración — quedaban 4+ con buena técnica: sube un escalón y repite', () => {
  const result = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 15 },
    rir: 4, rirIsFourPlus: true, technique: 'good',
    repsCompleted: 10, attempt: 1,
    exercise: GOBLET, equipment: GYM,
  });

  assert.equal(result.action, 'retry');
  assert.deepEqual(result.load, { type: 'single_dumbbell', lb: 20 });
});

test('Calibración — quedaban 3 con buena técnica: se acepta y la serie ya cuenta', () => {
  const result = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 20 },
    rir: 3, technique: 'good', repsCompleted: 10, attempt: 2,
    exercise: GOBLET, equipment: GYM,
  });

  assert.equal(result.action, 'accept');
  assert.equal(result.countsAsWorkingSet, true);
  assert.deepEqual(result.load, { type: 'single_dumbbell', lb: 20 });
});

test('Calibración — no completó las repeticiones: baja dos escalones', () => {
  const result = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 30 },
    rir: 0, technique: 'good', repsCompleted: 6, targetReps: 10, attempt: 1,
    exercise: GOBLET, equipment: GYM,
  });

  assert.equal(result.action, 'accept');
  assert.deepEqual(result.load, { type: 'single_dumbbell', lb: 20 });
});

test('Calibración — dolor detiene y pide sustitución', () => {
  const result = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 20 },
    rir: 2, technique: 'pain', repsCompleted: 4, attempt: 1,
    exercise: GOBLET, equipment: GYM,
  });
  assert.equal(result.action, 'stop_and_substitute');
});

test('Calibración — máximo 3 intentos', () => {
  const result = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 20 },
    rir: 4, rirIsFourPlus: true, technique: 'good',
    repsCompleted: 10, attempt: 3,
    exercise: GOBLET, equipment: GYM,
  });
  assert.equal(result.action, 'accept', 'en el tercer intento se acepta, no se sigue probando');
});

// ── Peso corporal → carga ───────────────────────────────────

test('Peso corporal — la búlgara pasa a mancuernas cuando toca el techo del rango', () => {
  const result = calculateNextPrescription({
    sets: sets([12, 12, 12, 12], { rir: 2, load: { type: 'bodyweight' } }),
    repMin: 8,
    repMax: 12,
    currentLoad: { type: 'bodyweight' },
    phase: 'progress',
    exercise: BULGARIAN,
    equipment: GYM,
  });

  assert.equal(result.action, 'increase_load');
  assert.deepEqual(result.load, { type: 'double_dumbbell', lbPerHand: 5 });
  assert.equal(formatLoad(result.load), '2 × 5 lb');
});

// ── Fase y esfuerzo ─────────────────────────────────────────

test('Fase LEARN — techo de reps pero esfuerzo demasiado alto: consolidar, no subir', () => {
  const result = calculateNextPrescription({
    sets: sets([12, 12], { rir: 1 }),
    repMin: 10,
    repMax: 12,
    currentLoad: { type: 'barbell', totalLb: 65 },
    phase: 'learn',
    exercise: HIP_THRUST_BB,
    equipment: GYM,
  });

  assert.equal(result.action, 'maintain');
  assert.equal(result.reason, 'consolidate');
});

// ── Regreso tras pausa ──────────────────────────────────────

test('Regreso — las pausas ajustan la carga pero nunca reinician el programa', () => {
  assert.equal(calculateReturnAdjustment(3).band, 'normal');
  assert.equal(calculateReturnAdjustment(10).band, 'short_gap');
  assert.equal(calculateReturnAdjustment(10, true).loadStepsDown, 1);
  assert.equal(calculateReturnAdjustment(20).band, 'medium_gap');
  assert.equal(calculateReturnAdjustment(20).loadStepsDown, 1);
  assert.equal(calculateReturnAdjustment(40).recalibrate, true);
  assert.equal(calculateReturnAdjustment(40).band, 'long_gap');
});

// ── Deshacer ────────────────────────────────────────────────

test('Deshacer — se puede corregir una serie mal registrada', () => {
  const plan = [{ slotId: 'a', exerciseId: 'goblet_squat', sets: 3, repMin: 8, repMax: 12, priority: 1 }];
  let active = createActiveWorkout({ sessionId: 's3', workoutType: 'A', programWeek: 1, phase: 'learn', plan });

  active = appendSet(active, {
    setNumber: 1, reps: 22, load: { type: 'single_dumbbell', lb: 20 }, rir: 2,
    technique: 'good', completedAt: new Date().toISOString(),
  });
  active = advancePointer(active, plan);
  assert.equal(active.currentSetIndex, 1);

  active = undoLastSet(active);
  assert.equal(active.loggedExercises[0].sets.length, 0);
  assert.equal(active.currentSetIndex, 0);
  assert.equal(active.restTimerEndTimestamp, undefined);
});

// ── Resumen de series ───────────────────────────────────────

test('summarizeSets ignora las series de calibración al evaluar la progresión', () => {
  const summary = summarizeSets([
    { setNumber: 0, reps: 10, load: {}, rir: 4, technique: 'good', completedAt: '', isCalibration: true },
    { setNumber: 1, reps: 12, load: {}, rir: 2, technique: 'good', completedAt: '' },
    { setNumber: 2, reps: 12, load: {}, rir: 2, technique: 'good', completedAt: '' },
  ], 8, 12);

  assert.equal(summary.setCount, 2);
  assert.equal(summary.totalReps, 24);
  assert.equal(summary.allSetsAtUpperRepLimit, true);
});

// ── Carga inicial honesta ───────────────────────────────────

test('La carga inicial se ajusta al equipo real disponible', () => {
  const noSmallDumbbells = { ...GYM, dumbbellWeightsLb: [25, 30, 35] };
  const start = getStartingLoad(EXERCISES.db_shoulder_press, noSmallDumbbells);
  assert.deepEqual(start, { type: 'double_dumbbell', lbPerHand: 25 });

  const noDumbbells = { ...GYM, dumbbellWeightsLb: [] };
  assert.deepEqual(getStartingLoad(GOBLET, noDumbbells), { type: 'bodyweight' });
});

test('Sin barra configurada no se ofrece hip thrust con barra', () => {
  const noBar = { ...GYM, barbellWeightLb: null };
  const options = resolveSubstitutions('hip_thrust_db', noBar).map((e) => e.id);
  assert.ok(!options.includes('hip_thrust_bb'));
  assert.ok(options.includes('glute_bridge_db'));
});
