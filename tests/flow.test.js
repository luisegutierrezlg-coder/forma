/**
 * FORMA — prueba de flujo completo.
 *
 * Automatiza la "prueba manual básica" de la especificación:
 *   Onboarding → Workout A → calibración → series → completar → refresh →
 *   aparece Workout B → completar B → completar C → semana 1 cerrada →
 *   empieza semana 2 → la progresión previa se recuerda.
 *
 * Corre sin navegador: usa el motor puro más un repositorio en memoria.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createInitialProgramState, advanceProgram } from '../src/engine/program.js';
import { buildTodayPlan } from '../src/engine/planner.js';
import { calculateCalibrationAdjustment } from '../src/engine/calibration.js';
import { calculateNextPrescription, summarizeSets } from '../src/engine/progression.js';
import { formatLoad, loadMagnitude } from '../src/engine/loads.js';
import {
  createActiveWorkout, appendSet, serializeActiveWorkout, deserializeActiveWorkout,
} from '../src/engine/session.js';
import { defaultEquipment } from '../src/data/repositories.js';

/** Mundo simulado: equipo, estado del programa y estados por ejercicio. */
function createWorld() {
  return {
    equipment: defaultEquipment(),
    program: { ...createInitialProgramState('2026-03-02T09:00:00.000Z'), onboardingCompleted: true },
    exerciseStates: {},
    sessions: [],
  };
}

const mkSet = (n, reps, load, rir, technique = 'good', isCalibration = false) => ({
  setNumber: n, reps, load, rir, rirIsFourPlus: rir === 4, technique,
  completedAt: new Date().toISOString(), isCalibration,
});

/**
 * Ejecuta un entrenamiento completo, calibrando lo que haga falta y
 * registrando `repsPerSet` en cada ejercicio. Devuelve la sesión.
 */
function runWorkout(world, workoutId, { repsFactory, rir = 2, technique = 'good' } = {}) {
  const built = buildTodayPlan({
    workoutId,
    programState: world.program,
    equipment: world.equipment,
    exerciseStates: world.exerciseStates,
  });

  const exercises = [];

  for (const item of built.plan) {
    let load = item.load;
    const sets = [];

    // Calibración si el ejercicio es nuevo.
    if (item.needsCalibration) {
      let attempt = 1;
      let calibrating = true;
      while (calibrating && attempt <= 3) {
        const result = calculateCalibrationAdjustment({
          load, rir: 3, technique: 'good', repsCompleted: 10, attempt,
          exercise: item.exercise, equipment: world.equipment,
        });
        sets.push(mkSet(sets.length + 1, 10, load, 3, 'good', !result.countsAsWorkingSet));
        load = result.load;
        calibrating = result.action === 'retry';
        attempt++;
      }
    }

    const totalSets = item.sets * (item.exercise.perSide ? 2 : 1);
    const already = sets.filter((s) => !s.isCalibration).length;
    for (let i = already; i < totalSets; i++) {
      const reps = repsFactory ? repsFactory(item, i) : item.repMax;
      sets.push(mkSet(sets.length + 1, reps, load, rir, technique, false));
    }

    const working = sets.filter((s) => !s.isCalibration);
    const result = calculateNextPrescription({
      sets: working,
      repMin: item.repMin,
      repMax: item.repMax,
      currentLoad: load,
      previousTotalReps: item.previousTotalReps,
      phase: world.program.currentPhase,
      exercise: item.exercise,
      equipment: world.equipment,
    });
    const summary = summarizeSets(working, item.repMin, item.repMax);

    world.exerciseStates[item.exerciseId] = {
      exerciseId: item.exerciseId,
      calibrated: true,
      currentWorkingLoad: load,
      nextRecommendedLoad: result.load,
      previousTotalReps: summary.totalReps,
      previousMedianRIR: summary.medianRIR,
      targetTotalReps: result.targetTotalReps,
      lastTechniqueStatus: 'good',
      lastExposureDate: new Date().toISOString(),
      lastReason: result.reason,
      startingLoad: world.exerciseStates[item.exerciseId]?.startingLoad || item.load,
    };

    exercises.push({ slotId: item.slotId, exerciseId: item.exerciseId, sets, repMin: item.repMin, repMax: item.repMax });
  }

  const session = {
    id: `${workoutId}-${world.sessions.length}`,
    workoutType: workoutId,
    programWeek: world.program.currentProgramWeek,
    phase: world.program.currentPhase,
    completedAt: new Date().toISOString(),
    completed: true,
    exercises,
    wasQuickWorkout: false,
    wasRecoveryWorkout: false,
  };

  world.sessions.push(session);
  const advanced = advanceProgram(world.program, workoutId);
  world.program = advanced.state;
  return { session, built, weekCompleted: advanced.weekCompleted };
}

// ─────────────────────────────────────────────────────────────

test('FLUJO — A → B → C cierra la semana 1 y abre la 2 recordando la progresión', () => {
  const world = createWorld();

  // Semana 1, fase LEARN: hip thrust con 2 series de 10–12.
  const first = buildTodayPlan({
    workoutId: 'A', programState: world.program,
    equipment: world.equipment, exerciseStates: world.exerciseStates,
  });
  assert.equal(first.plan[0].exerciseId, 'hip_thrust_db');
  assert.equal(first.plan[0].sets, 2, 'la fase LEARN usa menos volumen');
  assert.equal(first.plan[0].needsCalibration, true, 'un ejercicio nuevo se calibra');
  assert.equal(formatLoad(first.plan[0].load), '20 lb', 'carga de prueba inicial del hip thrust');

  // Workout A: llega al techo del rango con buena técnica y esfuerzo de fase.
  const a = runWorkout(world, 'A', { rir: 3 });
  assert.equal(world.program.nextWorkout, 'B', 'tras A toca B');
  assert.equal(a.weekCompleted, false);

  // La serie de calibración fueron ~10 reps y el techo del rango es 12: no
  // están "todas al techo", así que la doble progresión pide REPETICIONES
  // antes que carga. Subir aquí sería saltarse el principio maestro.
  const hipThrust = world.exerciseStates.hip_thrust_db;
  assert.equal(hipThrust.lastReason, 'progress_reps');
  assert.deepEqual(hipThrust.nextRecommendedLoad, hipThrust.currentWorkingLoad,
    'primero se ganan repeticiones dentro del rango');

  // Workout B y C.
  runWorkout(world, 'B', { rir: 3 });
  assert.equal(world.program.nextWorkout, 'C');

  const c = runWorkout(world, 'C', { rir: 3 });
  assert.equal(c.weekCompleted, true);

  // El hip thrust se entrena en A y en C a propósito y COMPARTE estado de
  // progresión: la segunda exposición de la semana ya llegó al techo del
  // rango, así que ahí sí subió la carga.
  const hipThrustAfterWeek1 = world.exerciseStates.hip_thrust_db;
  assert.equal(hipThrustAfterWeek1.lastReason, 'increase');
  assert.equal(world.program.currentProgramWeek, 2, 'la semana avanza al completar A, B y C');
  assert.equal(world.program.nextWorkout, 'A');
  assert.equal(world.program.completedCoreWorkouts, 3);

  // Semana 2: el hip thrust arranca con la carga que ganó, no desde cero.
  const week2 = buildTodayPlan({
    workoutId: 'A', programState: world.program,
    equipment: world.equipment, exerciseStates: world.exerciseStates,
  });
  const hipThrustWeek2 = week2.plan[0];
  assert.equal(hipThrustWeek2.needsCalibration, false, 'ya calibrado: no se vuelve a calibrar');
  assert.deepEqual(hipThrustWeek2.load, hipThrustAfterWeek1.nextRecommendedLoad, 'recuerda la progresión');

  // Y ahora sí: todas las series al techo del rango con esfuerzo de fase
  // → sube un escalón real de carga.
  const loadBefore = loadMagnitude(hipThrustWeek2.load);
  runWorkout(world, 'A', { rir: 3 });
  const after = world.exerciseStates.hip_thrust_db;
  assert.equal(after.lastReason, 'increase');
  assert.ok(loadMagnitude(after.nextRecommendedLoad) > loadBefore,
    'con el rango completado, la carga sube exactamente un escalón disponible');
  assert.equal(formatLoad(after.nextRecommendedLoad), '30 lb', 'siguiente mancuerna real, no un peso inventado');
});

test('FLUJO — la semana 3 sube el volumen de 2 a 3 series sin recalibrar', () => {
  const world = createWorld();
  for (let week = 1; week <= 2; week++) {
    runWorkout(world, 'A', { rir: 3 });
    runWorkout(world, 'B', { rir: 3 });
    runWorkout(world, 'C', { rir: 3 });
  }

  assert.equal(world.program.currentProgramWeek, 3);
  assert.equal(world.program.currentPhase, 'build');

  const week3 = buildTodayPlan({
    workoutId: 'A', programState: world.program,
    equipment: world.equipment, exerciseStates: world.exerciseStates,
  });
  assert.equal(week3.plan[0].sets, 3, 'la fase BUILD sube a 3 series');
  assert.equal(week3.plan[0].repMin, 8);
  assert.equal(week3.plan[0].needsCalibration, false);
});

test('FLUJO — quedarse corta de repeticiones NO sube la carga', () => {
  const world = createWorld();
  runWorkout(world, 'A', { rir: 3 });          // calibra y sube
  const loadAfterFirst = world.exerciseStates.goblet_squat.nextRecommendedLoad;

  runWorkout(world, 'B', { rir: 3 });
  runWorkout(world, 'C', { rir: 3 });

  // Semana 2: se queda en la mitad del rango. Debe mantener carga y pedir reps.
  runWorkout(world, 'A', { repsFactory: (item) => item.repMin + 1, rir: 2 });
  const goblet = world.exerciseStates.goblet_squat;

  assert.deepEqual(goblet.currentWorkingLoad, loadAfterFirst, 'entrena con la carga que había ganado');
  assert.deepEqual(goblet.nextRecommendedLoad, loadAfterFirst, 'no sube sin llegar al techo del rango');
  assert.equal(goblet.lastReason, 'progress_reps');
  assert.ok(goblet.targetTotalReps > goblet.previousTotalReps, 'pide al menos una repetición más');
});

test('FLUJO — la sesión sobrevive a cerrar y reabrir la app a media serie', () => {
  const world = createWorld();
  const built = buildTodayPlan({
    workoutId: 'A', programState: world.program,
    equipment: world.equipment, exerciseStates: world.exerciseStates,
  });

  let active = createActiveWorkout({
    sessionId: 'live', workoutType: 'A', programWeek: 1, phase: 'learn', plan: built.plan,
  });
  active.loadOverrides = Object.fromEntries(built.plan.map((i) => [i.slotId, i.load]));
  active.calibration = Object.fromEntries(built.plan.map((i) => [i.slotId, { attempt: 1, done: !i.needsCalibration }]));

  // Ejercicio 3, serie 2, con una serie ya registrada.
  active.currentExerciseIndex = 2;
  active.currentSetIndex = 1;
  active = appendSet(active, mkSet(1, 11, { type: 'bodyweight' }, 3));
  active.restTimerEndTimestamp = 2_000_000;
  active.restTimerTotalSeconds = 120;

  // Cierre y reapertura.
  const restored = deserializeActiveWorkout(JSON.parse(JSON.stringify(serializeActiveWorkout(active))));

  assert.equal(restored.currentExerciseIndex, 2);
  assert.equal(restored.currentSetIndex, 1);
  assert.equal(restored.loggedExercises[2].sets[0].reps, 11);
  assert.equal(restored.restTimerEndTimestamp, 2_000_000, 'el temporizador se restaura por timestamp');
  assert.equal(restored.loadOverrides[built.plan[0].slotId] !== undefined, true, 'las cargas del día se conservan');
});

test('FLUJO — el bonus D no cuenta como entrenamiento principal', () => {
  const world = createWorld();
  runWorkout(world, 'A', { rir: 3 });
  runWorkout(world, 'B', { rir: 3 });
  runWorkout(world, 'C', { rir: 3 });

  const before = world.program.completedCoreWorkouts;
  runWorkout(world, 'D', { rir: 4 });

  assert.equal(world.program.completedCoreWorkouts, before, 'la sesión opcional no altera la adherencia');
  assert.equal(world.program.completedBonusWorkouts, 1);
  assert.equal(world.program.nextWorkout, 'A', 'la secuencia principal no se mueve');
  assert.equal(world.program.currentProgramWeek, 2);
});
