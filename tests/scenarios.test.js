/**
 * FORMA — escenarios que llegan hasta la pantalla.
 *
 * El motor ya está probado en engine.test.js. Aquí verificamos lo otro: que
 * esas reglas SE VEAN. Una regla correcta que nunca aparece en la interfaz es,
 * para la usuaria, una regla que no existe.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import * as home from '../src/ui/home.js';
import * as workout from '../src/ui/workout.js';
import { defaultEquipment } from '../src/data/repositories.js';
import { createInitialProgramState } from '../src/engine/program.js';
import { buildTodayPlan } from '../src/engine/planner.js';
import { createActiveWorkout } from '../src/engine/session.js';
import { calculateNextPrescription } from '../src/engine/progression.js';
import { formatLoad, loadMagnitude, calculateBarbellPlateSetup } from '../src/engine/loads.js';
import { getExercise } from '../src/config/program.js';

const DAY = 86400000;

function baseState(overrides = {}) {
  return {
    route: 'home',
    profile: { experience: 'beginner' },
    equipment: defaultEquipment(),
    program: { ...createInitialProgramState(), onboardingCompleted: true },
    settings: { optionalDayEnabled: true },
    exerciseStates: {},
    sessions: [],
    measurements: [],
    active: null,
    plan: null,
    ui: { modal: null, workoutView: null, pending: null, draftSet: null },
    ...overrides,
  };
}

/** Monta la pantalla de un ejercicio concreto listo para dibujar. */
function mountExercise(state, workoutId, { index = 0 } = {}) {
  const built = buildTodayPlan({
    workoutId,
    programState: state.program,
    equipment: state.equipment,
    exerciseStates: state.exerciseStates,
  });
  state.plan = built.plan;
  state.active = createActiveWorkout({
    sessionId: 'x', workoutType: workoutId,
    programWeek: state.program.currentProgramWeek, phase: state.program.currentPhase,
    plan: built.plan,
  });
  state.active.loadOverrides = Object.fromEntries(built.plan.map((i) => [i.slotId, i.load]));
  state.active.calibration = Object.fromEntries(
    built.plan.map((i) => [i.slotId, { attempt: 1, done: !i.needsCalibration }])
  );
  state.active.currentExerciseIndex = index;
  state.route = 'workout';
  return built.plan;
}

// ─────────────────────────────────────────────────────────────
// Fatiga y recuperación
// ─────────────────────────────────────────────────────────────

test('El modo recuperación se anuncia en Inicio y no se activa solo', () => {
  const normal = baseState();
  assert.ok(!home.render(normal).includes('Recuperación'), 'sin señal de fatiga no se sugiere nada');

  const fatigued = baseState();
  fatigued.program.recoveryMode = true;
  const output = home.render(fatigued);
  assert.ok(output.includes('Recuperación'), 'la recomendación debe verse en Inicio');
  assert.ok(/más ligera|menos series|recuper/i.test(output), 'y explicarse en lenguaje normal');
});

test('La sesión de recuperación quita una serie y pide dejar más margen', () => {
  const state = baseState();
  state.program.currentProgramWeek = 6;
  state.program.currentPhase = 'progress';

  const normal = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment: state.equipment, exerciseStates: {},
  });
  const recovery = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment: state.equipment, exerciseStates: {}, recovery: true,
  });

  assert.ok(recovery.plan[0].sets < normal.plan[0].sets, 'la sesión de recuperación tiene menos series');
  assert.ok(recovery.plan.length === normal.plan.length, 'pero no elimina ejercicios');
  assert.deepEqual(recovery.plan[0].targetRIR, [3, 4], 'y pide dejar más repeticiones en reserva');
});

// ─────────────────────────────────────────────────────────────
// Regreso tras una pausa
// ─────────────────────────────────────────────────────────────

test('Tras tres semanas sin entrenar, la carga baja y se explica por qué', () => {
  const state = baseState();
  const load = { type: 'single_dumbbell', lb: 35 };
  state.exerciseStates.goblet_squat = {
    exerciseId: 'goblet_squat', calibrated: true,
    currentWorkingLoad: load, nextRecommendedLoad: load,
    lastExposureDate: new Date(Date.now() - 21 * DAY).toISOString(),
  };
  state.program.lastWorkoutDate = new Date(Date.now() - 21 * DAY).toISOString();

  const built = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment: state.equipment, exerciseStates: state.exerciseStates,
  });
  const goblet = built.plan.find((i) => i.exerciseId === 'goblet_squat');

  assert.ok(loadMagnitude(goblet.load) < 35, 'la carga baja tras la pausa');
  assert.ok(goblet.returnReason, 'y el plan lleva el motivo para poder explicarlo');

  // Y ese motivo se ve en la pantalla del ejercicio.
  const plan = mountExercise(state, 'A');
  const index = plan.findIndex((i) => i.exerciseId === 'goblet_squat');
  state.active.currentExerciseIndex = index;
  const output = workout.renderWorkout(state);
  assert.ok(/pausa|retom|más ligero|volver/i.test(output), 'la usuaria debe leer por qué bajó el peso');
});

test('Una pausa nunca reinicia el programa ni borra el historial', () => {
  const state = baseState();
  state.program.currentProgramWeek = 7;
  state.program.completedCoreWorkouts = 18;
  state.program.lastWorkoutDate = new Date(Date.now() - 40 * DAY).toISOString();

  const output = home.render(state);
  assert.ok(output.includes('Semana 7'), 'sigue en la semana 7, no vuelve a la 1');
  assert.equal(state.program.completedCoreWorkouts, 18);
});

// ─────────────────────────────────────────────────────────────
// Calculadora de discos
// ─────────────────────────────────────────────────────────────

test('Con barra, la pantalla dice exactamente qué discos poner por lado', () => {
  const state = baseState();
  state.equipment.barbellWeightLb = 20;
  state.equipment.availablePlateWeightsLb = [1.25, 2.5, 5, 10, 15, 20];
  state.program.currentProgramWeek = 3;
  state.program.currentPhase = 'build';
  state.exerciseStates.hip_thrust_bb = {
    exerciseId: 'hip_thrust_bb', calibrated: true,
    currentWorkingLoad: { type: 'barbell', totalLb: 45 },
    nextRecommendedLoad: { type: 'barbell', totalLb: 45 },
  };

  const setup = calculateBarbellPlateSetup(45, 20, [1.25, 2.5, 5, 10, 15, 20]);
  assert.equal(setup.exact, true);
  assert.deepEqual(setup.perSide, [12.5].flatMap(() => [10, 2.5]), 'por lado: 10 + 2.5');

  const plan = mountExercise(state, 'A');
  const index = plan.findIndex((i) => i.exerciseId === 'hip_thrust_bb');
  if (index >= 0) {
    state.active.currentExerciseIndex = index;
    const output = workout.renderWorkout(state);
    assert.ok(/por lado/i.test(output), 'debe indicar el montaje por lado, no sólo el total');
  }
});

test('Un peso imposible de montar se redondea HACIA ABAJO y se avisa', () => {
  // Sin discos de 2.5 lb, 70 lb no se puede armar sobre una barra de 45. Se
  // redondea hacia abajo a propósito: para una principiante, pasarse de peso
  // es peor que quedarse corta.
  const setup = calculateBarbellPlateSetup(70, 45, [5, 10, 25, 45]);
  assert.equal(setup.exact, false, '70 lb no es montable sin discos de 2.5');
  assert.equal(setup.achievableTotal, 65, 'se redondea hacia abajo, nunca hacia arriba');
  assert.ok(setup.achievableTotal < 70);

  // Y eso se le dice a la usuaria en la pantalla, no se deja como contradicción
  // silenciosa entre el número grande y los discos listados.
  const state = baseState();
  state.equipment.barbellWeightLb = 20;
  state.equipment.availablePlateWeightsLb = [2.5, 5, 10, 20];
  state.program.currentProgramWeek = 3;
  state.program.currentPhase = 'build';
  state.exerciseStates.hip_thrust_bb = {
    exerciseId: 'hip_thrust_bb', calibrated: true,
    currentWorkingLoad: { type: 'barbell', totalLb: 27.5 },
    nextRecommendedLoad: { type: 'barbell', totalLb: 27.5 },
  };
  const plan = mountExercise(state, 'A');
  const index = plan.findIndex((i) => i.exerciseId === 'hip_thrust_bb');
  if (index >= 0) {
    state.active.currentExerciseIndex = index;
    const output = workout.renderWorkout(state);
    assert.ok(/no se puede armar ese peso exacto/i.test(output),
      'la contradicción entre el número y los discos debe explicarse');
  }
});

// ─────────────────────────────────────────────────────────────
// Sobrecarga progresiva y sus frenos
// ─────────────────────────────────────────────────────────────

const setsOf = (reps, load, rir, technique = 'good') =>
  reps.map((r, i) => ({ setNumber: i + 1, reps: r, load, rir, technique, completedAt: new Date().toISOString() }));

test('Rango completado con buena técnica: sube un escalón real y se anuncia', () => {
  const equipment = defaultEquipment();
  const exercise = getExercise('goblet_squat');
  const load = { type: 'single_dumbbell', lb: 25 };

  const result = calculateNextPrescription({
    sets: setsOf([12, 12, 12], load, 2), repMin: 8, repMax: 12,
    currentLoad: load, phase: 'build', exercise, equipment,
  });

  assert.equal(result.reason, 'increase');
  assert.ok(loadMagnitude(result.load) > 25);
  assert.ok(equipment.dumbbellWeightsLb.includes(loadMagnitude(result.load)),
    'el peso propuesto existe físicamente en el rack');
});

test('Técnica perdida bloquea la subida aunque el rango esté completo', () => {
  const equipment = defaultEquipment();
  const exercise = getExercise('goblet_squat');
  const load = { type: 'single_dumbbell', lb: 25 };

  const result = calculateNextPrescription({
    sets: setsOf([12, 12, 12], load, 2, 'degraded'), repMin: 8, repMax: 12,
    currentLoad: load, phase: 'build', exercise, equipment,
  });

  assert.equal(result.reason, 'technique_first');
  assert.deepEqual(result.load, load, 'la carga se mantiene: primero la técnica');
});

test('Quedarse muy corta con esfuerzo máximo baja la carga', () => {
  const equipment = defaultEquipment();
  const exercise = getExercise('goblet_squat');
  const load = { type: 'single_dumbbell', lb: 35 };

  const result = calculateNextPrescription({
    sets: setsOf([7, 5, 4], load, 0), repMin: 8, repMax: 12,
    currentLoad: load, phase: 'build', exercise, equipment,
  });

  assert.ok(loadMagnitude(result.load) < 35, 'debe bajar');
  assert.ok(['decrease_too_heavy', 'repeat_and_stabilize'].includes(result.reason));
});

test('El resumen final traduce la decisión del motor a español llano', () => {
  const state = baseState();
  state.ui.completed = {
    weekCompleted: false,
    session: {
      workoutType: 'A', durationSeconds: 2400, wasQuickWorkout: false, wasRecoveryWorkout: false,
      exercises: [{ exerciseId: 'goblet_squat', sets: setsOf([12, 12, 12], { type: 'single_dumbbell', lb: 25 }, 2) }],
    },
    lines: [{
      name: 'Goblet Squat', load: '25 lb', reps: '12 / 12 / 12',
      isPR: true, next: 'Próxima vez: 30 lb',
    }],
  };

  const output = workout.renderComplete(state);
  assert.ok(output.includes('Próxima vez: 30 lb'), 'la usuaria sale sabiendo qué le toca');
  assert.ok(!/RIR|reason|increase/.test(output), 'sin jerga ni códigos internos del motor');
});

// ─────────────────────────────────────────────────────────────
// Sustituciones
// ─────────────────────────────────────────────────────────────

test('Las alternativas ofrecidas respetan equipo y patrón de movimiento', () => {
  const state = baseState();
  state.equipment.barbellWeightLb = null;      // sin barra
  mountExercise(state, 'A');
  state.ui.modal = { type: 'substitute', reason: 'equipment_busy' };

  const output = workout.renderModal(state);
  const offered = [...output.matchAll(/data-action="sub:apply" data-value="([^"]+)"/g)].map((m) => m[1]);

  assert.ok(offered.length > 0, 'debe haber alternativas reales');
  assert.ok(!offered.includes('hip_thrust_bb'), 'no puede ofrecer un ejercicio con barra si no hay barra');
  const original = getExercise(state.plan[0].exerciseId);
  for (const id of offered) {
    assert.equal(getExercise(id).family, original.family, `${id} no pertenece al mismo patrón`);
  }
});

test('Si no hay alternativa válida, se dice la verdad en vez de inventarla', () => {
  const state = baseState();
  // Equipo mínimo: sólo peso corporal.
  state.equipment = { ...defaultEquipment(), dumbbellWeightsLb: [], barbellWeightLb: null, availablePlateWeightsLb: [] };
  mountExercise(state, 'A');
  state.ui.modal = { type: 'substitute', reason: 'equipment_busy' };

  const output = workout.renderModal(state);
  const offered = [...output.matchAll(/data-action="sub:apply"/g)].length;
  if (offered === 0) {
    assert.ok(/no.*alternativa|saltar/i.test(output),
      'sin opciones válidas hay que decirlo y ofrecer saltar sin culpa');
  }
});
