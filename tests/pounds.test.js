/**
 * FORMA — regresión del cambio a LIBRAS.
 *
 * Cubre los 12 casos exigidos, más una auditoría estática que clasifica cada
 * `kg` que quede en el proyecto: los que sobreviven porque son peso corporal
 * y los que desaparecieron porque eran cargas de entrenamiento.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  formatLoad, getNextAvailableLoad, getStartingLoad, calculateBarbellPlateSetup,
  loadMagnitude, getLoadableBarbellTotals, fmtLb,
} from '../src/engine/loads.js';
import { calculateCalibrationAdjustment } from '../src/engine/calibration.js';
import { calculateNextPrescription } from '../src/engine/progression.js';
import { getExercise, EXERCISES } from '../src/config/program.js';
import { defaultEquipment } from '../src/data/repositories.js';
import {
  isLegacyKgData, migrateKgToLb, migrateEquipment, invalidateExerciseState, tagLegacySession,
  POUNDS_SCHEMA_VERSION,
} from '../src/data/migrations.js';
import { SCHEMA_VERSION } from '../src/types.js';
import * as progressUi from '../src/ui/progress.js';
import * as workoutUi from '../src/ui/workout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const gym = (overrides = {}) => ({ ...defaultEquipment(), ...overrides });

// ═════════════════════════════════════════════════════════════
// 1 y 2. Progresión a pesos que existen de verdad
// ═════════════════════════════════════════════════════════════

test('LB 1 — con mancuernas 10/15/20/25, desde 20 el siguiente es 25 lb', () => {
  const equipment = gym({ dumbbellWeightsLb: [10, 15, 20, 25] });
  const exercise = getExercise('goblet_squat');

  const next = getNextAvailableLoad({ type: 'single_dumbbell', lb: 20 }, equipment, exercise, 'up');

  assert.equal(next.lb, 25, 'debe saltar al escalón real del rack');
  assert.equal(formatLoad(next), '25 lb');
});

test('LB 2 — nunca recomienda un peso intermedio que no existe', () => {
  const equipment = gym({ dumbbellWeightsLb: [10, 15, 20, 25] });
  const exercise = getExercise('goblet_squat');
  const available = equipment.dumbbellWeightsLb;

  // Recorremos el rack entero, hacia arriba y hacia abajo.
  for (const start of available) {
    for (const direction of ['up', 'down']) {
      const next = getNextAvailableLoad({ type: 'single_dumbbell', lb: start }, equipment, exercise, direction);
      if (next == null) continue;
      assert.ok(available.includes(next.lb),
        `desde ${start} lb hacia ${direction} propuso ${next.lb} lb, que no existe en el rack`);
    }
  }

  // Y en concreto: jamás 22, que es el intermedio tentador entre 20 y 25.
  const up = getNextAvailableLoad({ type: 'single_dumbbell', lb: 20 }, equipment, exercise, 'up');
  assert.notEqual(up.lb, 22);
  assert.notEqual(up.lb, 22.5);
});

test('LB 2b — la progresión completa sólo propone pesos del rack', () => {
  const equipment = gym({ dumbbellWeightsLb: [10, 15, 20, 25] });
  const exercise = getExercise('goblet_squat');
  const load = { type: 'single_dumbbell', lb: 20 };

  const result = calculateNextPrescription({
    sets: [12, 12, 12].map((reps, i) => ({
      setNumber: i + 1, reps, load, rir: 2, technique: 'good', completedAt: new Date().toISOString(),
    })),
    repMin: 8, repMax: 12, currentLoad: load, phase: 'build', exercise, equipment,
  });

  assert.equal(result.load.lb, 25, 'sube al siguiente peso disponible');
  assert.ok(equipment.dumbbellWeightsLb.includes(result.load.lb));
});

// ═════════════════════════════════════════════════════════════
// 3. Dos mancuernas se muestran por mancuerna
// ═════════════════════════════════════════════════════════════

test('LB 3 — dos mancuernas de 15 se muestran como "2 × 15 lb", nunca 30', () => {
  const load = { type: 'double_dumbbell', lbPerHand: 15 };

  assert.equal(formatLoad(load), '2 × 15 lb');
  assert.ok(!formatLoad(load).includes('30'), 'no se suman las dos mancuernas en la pantalla');

  // Internamente se conserva el total (30 lb), que es lo que el cuerpo mueve
  // y sirve para comparar cargas. Eso es correcto: lo que nunca debe pasar es
  // que ese 30 llegue a la pantalla.
  assert.equal(loadMagnitude(load), 30, 'la magnitud interna es el total levantado');
  assert.equal(formatLoad({ type: 'single_dumbbell', lb: 30 }), '30 lb',
    'y 30 lb en una sola mancuerna se muestra distinto: no son lo mismo');
});

// ═════════════════════════════════════════════════════════════
// 4 y 5. Calculadora de discos en libras
// ═════════════════════════════════════════════════════════════

test('LB 4 — barra 45 lb con objetivo 70 lb: 10 + 2.5 lb por lado', () => {
  const setup = calculateBarbellPlateSetup(70, 45, [2.5, 5, 10, 25, 35, 45]);

  assert.equal(setup.exact, true, '70 lb debe ser montable');
  assert.deepEqual(setup.perSide, [10, 2.5], 'por lado: un disco de 10 y uno de 2.5');
  assert.equal(setup.perSide.reduce((a, b) => a + b, 0) * 2 + 45, 70, 'la suma cuadra con el objetivo');
  assert.equal(setup.barLb, 45);
});

test('LB 5 — barra 45 lb con objetivo 95 lb: 25 lb por lado', () => {
  const setup = calculateBarbellPlateSetup(95, 45, [2.5, 5, 10, 25, 35, 45]);

  assert.equal(setup.exact, true);
  assert.deepEqual(setup.perSide, [25], 'un solo disco de 25 por lado');
  assert.equal(setup.achievableTotal, 95);
});

test('LB 5b — la pantalla muestra el total y el montaje por lado, ambos en lb', async () => {
  const equipment = gym({ barbellWeightLb: 45, availablePlateWeightsLb: [2.5, 5, 10, 25, 35, 45] });
  const state = {
    route: 'workout',
    equipment,
    program: {
      currentProgramWeek: 3, currentPhase: 'build', slotOverrides: { hip_thrust_main: 'hip_thrust_bb' },
      transitionOffers: {}, recoveryMode: false, nextWorkout: 'A', programCompleted: false,
    },
    settings: { optionalDayEnabled: true },
    exerciseStates: {
      hip_thrust_bb: {
        exerciseId: 'hip_thrust_bb', calibrated: true,
        currentWorkingLoad: { type: 'barbell', totalLb: 95 },
        nextRecommendedLoad: { type: 'barbell', totalLb: 95 },
      },
    },
    sessions: [], measurements: [], photos: [], active: null, plan: null,
    ui: { modal: null, workoutView: null, pending: null, draftSet: null },
  };

  const { buildTodayPlan } = await import('../src/engine/planner.js');
  const { createActiveWorkout } = await import('../src/engine/session.js');
  const built = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment, exerciseStates: state.exerciseStates,
  });
  state.plan = built.plan;
  state.active = createActiveWorkout({
    sessionId: 'x', workoutType: 'A', programWeek: 3, phase: 'build', plan: built.plan,
  });
  state.active.loadOverrides = Object.fromEntries(built.plan.map((i) => [i.slotId, i.load]));
  state.active.calibration = Object.fromEntries(built.plan.map((i) => [i.slotId, { attempt: 1, done: true }]));
  state.active.currentExerciseIndex = built.plan.findIndex((i) => i.exerciseId === 'hip_thrust_bb');

  const output = workoutUi.renderWorkout(state);

  assert.ok(output.includes('95 lb'), 'el total se muestra en libras');
  assert.ok(output.includes('45 lb'), 'el peso de la barra también');
  assert.ok(/por lado|Cada lado/i.test(output), 'y el montaje por lado');
  assert.ok(!/\d\s?kg/.test(output), `no puede aparecer ningún kg: ${(output.match(/\d+\s?kg/g) || []).join(', ')}`);
});

// ═════════════════════════════════════════════════════════════
// 6, 7 y 8. Historial, calibración y cable
// ═════════════════════════════════════════════════════════════

test('LB 6 — el historial de ejercicios se muestra en lb', () => {
  const state = {
    program: { currentProgramWeek: 2, currentPhase: 'learn', completedCoreWorkouts: 4,
               completedBonusWorkouts: 0, programCompleted: false },
    equipment: gym(), exerciseStates: {}, measurements: [], photos: [],
    settings: { optionalDayEnabled: true }, active: null, plan: null,
    ui: { modal: null, measurementDraft: null },
    sessions: [25, 20].map((lb, i) => ({
      id: `s${i}`, workoutType: 'A', programWeek: 1,
      completedAt: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
      completed: true, wasQuickWorkout: false,
      exercises: [{
        exerciseId: 'goblet_squat',
        sets: [10, 10, 10].map((reps, n) => ({
          setNumber: n + 1, reps, load: { type: 'single_dumbbell', lb }, rir: 2, technique: 'good',
        })),
      }],
    })),
  };

  const output = progressUi.render(state);

  assert.ok(output.includes('25 lb'), 'la carga actual sale en libras');
  assert.ok(output.includes('20 lb'), 'y la inicial también');
  assert.ok(!/\d\s?kg/.test(output), `no puede haber cargas en kg: ${(output.match(/\d+\s?kg/g) || []).join(', ')}`);
});

test('LB 7 — la calibración devuelve cargas en libras del rack real', () => {
  const equipment = gym({ dumbbellWeightsLb: [10, 15, 20, 25, 30] });
  const exercise = getExercise('goblet_squat');

  // Quedaban 4+ repeticiones: sube un escalón y repite la prueba.
  const easy = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 15 }, rir: 4, rirIsFourPlus: true,
    technique: 'good', repsCompleted: 10, attempt: 1, exercise, equipment,
  });
  assert.equal(easy.load.lb, 20, 'sube al siguiente peso real');
  assert.ok(equipment.dumbbellWeightsLb.includes(easy.load.lb));

  // No completó las repeticiones: baja dos escalones reales.
  const tooHeavy = calculateCalibrationAdjustment({
    load: { type: 'single_dumbbell', lb: 30 }, rir: 0,
    technique: 'good', repsCompleted: 5, attempt: 1, exercise, equipment,
  });
  assert.ok(loadMagnitude(tooHeavy.load) < 30, 'debe bajar');
  assert.ok(equipment.dumbbellWeightsLb.includes(loadMagnitude(tooHeavy.load)));
  assert.ok(formatLoad(tooHeavy.load).endsWith(' lb'));
});

test('LB 8 — un cable configurado en libras progresa en libras', () => {
  const equipment = gym({ cableMode: 'lb', cableValues: [10, 20, 30, 40, 50] });
  const exercise = getExercise('cable_hip_abduction');

  const start = getStartingLoad(exercise, equipment);
  assert.equal(start.type, 'cable_lb', 'el tipo de carga refleja las libras');
  assert.equal(start.lb, 10, 'empieza en el peso más bajo disponible');
  assert.equal(formatLoad(start), '10 lb');

  const next = getNextAvailableLoad(start, equipment, exercise, 'up');
  assert.equal(next.lb, 20, 'progresa al siguiente valor de la máquina');
  assert.ok(equipment.cableValues.includes(next.lb));
});

test('LB 8b — un cable por niveles sigue mostrando niveles, no libras', () => {
  const equipment = gym({ cableMode: 'level', cableValues: [1, 2, 3, 4, 5] });
  const exercise = getExercise('cable_hip_abduction');

  const start = getStartingLoad(exercise, equipment);
  assert.equal(start.type, 'cable_level');
  assert.equal(formatLoad(start), 'Nivel 1', 'un nivel no es un peso: no lleva unidad');
});

// ═════════════════════════════════════════════════════════════
// 9 y 10. El peso corporal sigue en kg; ninguna carga aparece en kg
// ═════════════════════════════════════════════════════════════

test('LB 9 — el peso corporal y las medidas siguen en kg y cm', async () => {
  const { COPY } = await import('../src/config/copy.js');

  assert.equal(COPY.progress.weight, 'Peso (kg)', 'el peso corporal NO se convierte a libras');
  assert.ok(COPY.progress.waist.includes('cm'), 'la cintura sigue en cm');
  assert.ok(COPY.progress.hips.includes('cm'));
  assert.ok(COPY.progress.thigh.includes('cm'));

  // Y el campo del perfil conserva su nombre en kg.
  const repo = await import('../src/data/repositories.js');
  await repo.eraseEverything();
  const profile = await repo.getProfile();
  assert.ok('startingWeightKg' in profile, 'el perfil guarda el peso corporal en kg');
  assert.ok('heightCm' in profile, 'y la altura en cm');
});

test('LB 9b — una medición corporal se muestra en kg dentro de Progreso', () => {
  const state = {
    program: { currentProgramWeek: 1, currentPhase: 'learn', completedCoreWorkouts: 0,
               completedBonusWorkouts: 0, programCompleted: false },
    equipment: gym(), exerciseStates: {}, sessions: [], photos: [],
    settings: { optionalDayEnabled: true }, active: null, plan: null,
    ui: { modal: null, measurementDraft: null },
    measurements: [{ id: 'm1', date: new Date().toISOString(), weightKg: 58, waistCm: 70 }],
  };

  const output = progressUi.render(state);
  assert.ok(output.includes('58 kg'), 'el peso corporal se muestra en kg, no convertido');
});

test('LB 10 — ninguna carga de entrenamiento visible aparece en kg', () => {
  // Barrido del texto de la interfaz: cualquier "kg" que quede debe ser
  // peso corporal o medidas, nunca una carga.
  const files = ['src/config/copy.js', 'src/ui/workout.js', 'src/ui/onboarding.js',
                 'src/ui/settings.js', 'src/ui/progress.js', 'src/ui/home.js', 'src/engine/loads.js'];

  const ALLOWED_BODY_WEIGHT = [
    "weight: 'Peso (kg)'",       // campo de peso corporal
    'kgBodyweight',              // etiqueta explícita de peso corporal
    'weightKg',                  // campo de datos corporales
    'startingWeightKg',
    'bodyWeightStaysKg',         // aviso de que el peso corporal sigue en kg
    'kg y cm',                   // texto del aviso de unidades
    'unit_change_kg_to_lb',      // identificador de la migración
    'kg_to_lb',
    'isLegacyKgData',
    'migrateKgToLb',
    'startingWeightKg',
    '15 kg o 15 lb',           // el aviso que explica por qué no se convirtió
    'legacyKgPill',            // etiqueta "histórico en kg" de sesiones antiguas
    'isCurrentUnitSession',    // filtro que impide mezclar escalas
    "loadUnit: 'kg'",          // marca de unidad del historial migrado
    'Comparar 12 kg con 25 lb', // comentario que explica el bug que se corrigió
    'la clave `kg`',
  ];

  const offenders = [];
  for (const file of files) {
    const contents = fs.readFileSync(path.join(ROOT, file), 'utf8');
    contents.split('\n').forEach((line, index) => {
      if (!/\bkg\b|Kg/.test(line)) return;
      if (ALLOWED_BODY_WEIGHT.some((allowed) => line.includes(allowed))) return;
      offenders.push(`${file}:${index + 1} ${line.trim().slice(0, 80)}`);
    });
  }

  assert.deepEqual(offenders, [],
    `quedan referencias a kg que no son peso corporal:\n${offenders.join('\n')}`);
});

test('LB 10b — todas las cargas de prueba del catálogo están en libras', () => {
  const offenders = [];
  for (const exercise of Object.values(EXERCISES)) {
    const load = exercise.startingLoad;
    if (!load || load.type === 'bodyweight') continue;
    if ('kg' in load || 'kgPerHand' in load || 'totalKg' in load) {
      offenders.push(exercise.id);
    }
    if (load.type === 'single_dumbbell') assert.ok(typeof load.lb === 'number', `${exercise.id}: falta lb`);
    if (load.type === 'double_dumbbell') assert.ok(typeof load.lbPerHand === 'number', `${exercise.id}: falta lbPerHand`);
  }
  assert.deepEqual(offenders, [], `cargas de prueba aún en kg: ${offenders.join(', ')}`);
});

test('LB 10c — las cargas de prueba coinciden con las acordadas', () => {
  const expected = {
    hip_thrust_db: '20 lb',
    goblet_squat: '15 lb',
    reverse_lunge: 'Peso corporal',
    db_rdl: '2 × 15 lb',
    one_arm_db_row: '15 lb',
    db_bench_press: '2 × 10 lb',
    db_shoulder_press: '2 × 5 lb',
    bulgarian_split_squat: 'Peso corporal',
    step_up: 'Peso corporal',
  };

  for (const [id, label] of Object.entries(expected)) {
    assert.equal(formatLoad(getExercise(id).startingLoad), label, `${id} debería arrancar en ${label}`);
  }
});

// ═════════════════════════════════════════════════════════════
// 11. Migración sin conversión silenciosa
// ═════════════════════════════════════════════════════════════

const legacyEquipment = () => ({
  dumbbellWeightsKg: [2, 4, 6, 8, 10, 12, 14],
  barbellWeightKg: 20,
  availablePlateWeightsKg: [1.25, 2.5, 5, 10],
  cableMode: 'kg',
  cableValues: [2.5, 5, 7.5, 10],
  hasBench: true, hasKettlebells: true, hasBike: false,
});

const legacyStates = () => ([
  { exerciseId: 'goblet_squat', calibrated: true, exposures: 6,
    currentWorkingLoad: { type: 'single_dumbbell', kg: 12 },
    nextRecommendedLoad: { type: 'single_dumbbell', kg: 14 },
    previousTotalReps: 33, lastExposureDate: '2026-02-01T00:00:00.000Z' },
  { exerciseId: 'hip_thrust_db', calibrated: true, exposures: 4,
    currentWorkingLoad: { type: 'single_dumbbell', kg: 15 },
    nextRecommendedLoad: { type: 'single_dumbbell', kg: 16 } },
]);

test('LB 11 — se detectan los datos de la versión en kilos', () => {
  assert.equal(SCHEMA_VERSION, POUNDS_SCHEMA_VERSION, 'el esquema actual es el de libras');
  assert.equal(isLegacyKgData({ schemaVersion: 1 }), true, 'por versión de esquema');
  assert.equal(isLegacyKgData({ equipment: legacyEquipment() }), true, 'por nombres de campo antiguos');
  assert.equal(isLegacyKgData({ exerciseStates: legacyStates() }), true, 'por la forma de las cargas');
  assert.equal(isLegacyKgData({ schemaVersion: 2, equipment: defaultEquipment() }), false,
    'los datos nuevos no se migran otra vez');
});

test('LB 11b — la migración NO convierte los números multiplicando por 2.2', () => {
  const result = migrateKgToLb({ equipment: legacyEquipment(), exerciseStates: legacyStates(), sessions: [] });
  const serialized = JSON.stringify(result);

  // 12 kg × 2.20462 = 26.46; 14 kg = 30.86; 20 kg = 44.09.
  for (const invented of ['26.4', '30.8', '44.0', '26.46', '30.86', '44.09']) {
    assert.ok(!serialized.includes(invented), `aparece ${invented}: alguien convirtió por 2.20462`);
  }

  // Y tampoco se reinterpretan los kilos como libras sin más.
  assert.deepEqual(result.equipment.dumbbellWeightsLb, [],
    'el rack se vacía: hay que declararlo en libras, no adivinarlo');
  assert.equal(result.equipment.barbellWeightLb, null, 'la barra se vuelve a preguntar');
  assert.deepEqual(result.equipment.availablePlateWeightsLb, []);
  assert.equal(result.needsEquipmentReview, true, 'y se marca que hay que revisar el equipo');
});

test('LB 11c — la migración invalida las calibraciones ambiguas', () => {
  const result = migrateKgToLb({ equipment: legacyEquipment(), exerciseStates: legacyStates(), sessions: [] });

  assert.equal(result.invalidatedExercises, 2);
  for (const state of result.exerciseStates) {
    assert.equal(state.calibrated, false, 'sin carga válida no hay calibración válida');
    assert.equal(state.currentWorkingLoad, undefined, 'la carga ambigua desaparece');
    assert.equal(state.nextRecommendedLoad, undefined, 'y la recomendación también');
    assert.equal(state.loadsInvalidatedBy, 'unit_change_kg_to_lb', 'queda constancia del motivo');
    // Lo que NO es ambiguo se conserva.
    assert.ok(state.exposures > 0, 'las exposiciones no son ambiguas: se conservan');
  }
  assert.equal(result.exerciseStates[0].lastExposureDate, '2026-02-01T00:00:00.000Z',
    'las fechas tampoco son ambiguas');
});

test('LB 11d — la migración conserva peso corporal, medidas y equipo sin unidad', () => {
  const profile = { experience: 'beginner', heightCm: 158, startingWeightKg: 58 };
  const measurements = [{ id: 'm1', weightKg: 58, waistCm: 70, date: '2026-02-01T00:00:00.000Z' }];

  const result = migrateKgToLb({
    equipment: legacyEquipment(), exerciseStates: [], sessions: [], profile, measurements,
  });

  assert.deepEqual(result.profile, profile, 'el perfil no se toca: su peso está en kg y ahí se queda');
  assert.deepEqual(result.measurements, measurements, 'las medidas corporales tampoco');
  assert.equal(result.equipment.hasBench, true, 'el banco no tiene unidad: sobrevive');
  assert.equal(result.equipment.hasBike, false, 'y los valores en falso también');
});

test('LB 11e — el historial se etiqueta con su unidad en vez de convertirse', () => {
  const sessions = [{ id: 's1', workoutType: 'A', completedAt: '2026-02-01T00:00:00.000Z',
    exercises: [{ exerciseId: 'goblet_squat', sets: [{ reps: 10, load: { type: 'single_dumbbell', kg: 12 } }] }] }];

  const result = migrateKgToLb({ equipment: legacyEquipment(), exerciseStates: [], sessions });
  const migrated = result.sessions[0];

  assert.equal(migrated.loadUnit, 'kg', 'la sesión declara en qué unidad se registró');
  assert.equal(migrated.preUnitChange, true, 'y que es anterior al cambio');
  assert.equal(migrated.exercises[0].sets[0].load.kg, 12,
    'el registro histórico no se altera: es un diario de lo que pasó');
  assert.equal(tagLegacySession(null), null, 'y aguanta datos vacíos sin romperse');
});

test('LB 11f — el aviso de cambio de unidades llega a la pantalla de Inicio', async () => {
  const home = await import('../src/ui/home.js');
  const { createInitialProgramState } = await import('../src/engine/program.js');

  const state = {
    route: 'home', equipment: gym(), program: { ...createInitialProgramState(), onboardingCompleted: true },
    settings: { optionalDayEnabled: true }, exerciseStates: {}, sessions: [], measurements: [], photos: [],
    active: null, plan: null, ui: { modal: null },
    unitNotice: { kind: 'unit_change_kg_to_lb', needsEquipmentReview: true,
                  invalidatedExercises: 3, acknowledged: false },
  };

  const output = home.render(state);
  assert.ok(output.includes('LIBRAS'), 'se anuncia el cambio');
  assert.ok(/no convert/i.test(output), 'y se explica por qué no se convirtió nada');
  assert.ok(output.includes('data-action="unit:review"'), 'con acceso directo a revisar el equipo');
  assert.ok(output.includes('data-action="unit:ack"'), 'y opción de darse por enterada');

  state.unitNotice.acknowledged = true;
  assert.ok(!home.render(state).includes('data-action="unit:ack"'), 'una vez leído, no vuelve a molestar');
});

test('LB 11g — migrateEquipment es idempotente sobre datos ya en libras', () => {
  const { equipment, needsEquipmentReview } = migrateEquipment(defaultEquipment());
  assert.equal(needsEquipmentReview, false, 'no hay nada que revisar');
  assert.deepEqual(equipment.dumbbellWeightsLb, defaultEquipment().dumbbellWeightsLb,
    'un equipo ya en libras no se vacía');
  assert.equal(invalidateExerciseState(null), null, 'y aguanta entradas vacías');
});

// ═════════════════════════════════════════════════════════════
// 12. Backup e importación con las unidades nuevas
// ═════════════════════════════════════════════════════════════

test('LB 12 — el backup declara libras y conserva las cargas tal cual', async () => {
  const repo = await import('../src/data/repositories.js');
  await repo.eraseEverything();
  await repo.saveEquipment(gym({ dumbbellWeightsLb: [10, 20, 30], barbellWeightLb: 45 }));
  await repo.saveExerciseState({
    exerciseId: 'goblet_squat', calibrated: true,
    currentWorkingLoad: { type: 'single_dumbbell', lb: 20 },
    nextRecommendedLoad: { type: 'single_dumbbell', lb: 30 },
  });

  const backup = await repo.exportBackup();

  assert.equal(backup.loadUnit, 'lb', 'el archivo declara su unidad de cargas');
  assert.equal(backup.schemaVersion, POUNDS_SCHEMA_VERSION);
  assert.equal(backup.equipment.barbellWeightLb, 45);
  assert.deepEqual(backup.equipment.dumbbellWeightsLb, [10, 20, 30]);
  assert.equal(backup.exerciseStates[0].currentWorkingLoad.lb, 20);
  assert.ok(!JSON.stringify(backup).includes('"kg"'), 'no queda ninguna clave kg en las cargas');

  // Ida y vuelta completa.
  await repo.eraseEverything();
  await repo.importBackup(JSON.parse(JSON.stringify(backup)));

  const equipment = await repo.getEquipment();
  const states = await repo.getAllExerciseStates();
  assert.equal(equipment.barbellWeightLb, 45, 'la barra vuelve en libras');
  assert.deepEqual(equipment.dumbbellWeightsLb, [10, 20, 30]);
  assert.equal(states[0].currentWorkingLoad.lb, 20, 'y las cargas también');
  assert.equal(states[0].calibrated, true, 'sin invalidar nada: este backup ya venía en libras');
});

test('LB 12b — importar un backup viejo en kilos pasa por la migración', async () => {
  const repo = await import('../src/data/repositories.js');
  await repo.eraseEverything();

  const legacyBackup = {
    format: 'forma-backup',
    schemaVersion: 1,
    loadUnit: 'kg',
    exportedAt: '2026-02-01T00:00:00.000Z',
    profile: { experience: 'beginner', heightCm: 158, startingWeightKg: 58 },
    equipment: legacyEquipment(),
    programState: { currentProgramWeek: 4, currentPhase: 'build', completedCoreWorkouts: 9,
                    completedBonusWorkouts: 0, nextWorkout: 'A', slotOverrides: {}, coreWorkoutsThisWeek: 0,
                    programStartDate: '2026-01-01T00:00:00.000Z', onboardingCompleted: true },
    settings: { optionalDayEnabled: true },
    sessions: [],
    exerciseStates: legacyStates(),
    measurements: [{ id: 'm1', weightKg: 58, waistCm: 70, date: '2026-02-01T00:00:00.000Z' }],
  };

  await repo.importBackup(legacyBackup);

  const equipment = await repo.getEquipment();
  const states = await repo.getAllExerciseStates();
  const measurements = await repo.getMeasurements();
  const program = await repo.getProgramState();
  const notice = await repo.getUnitNotice();

  assert.deepEqual(equipment.dumbbellWeightsLb, [], 'el rack en kilos no se reinterpreta como libras');
  assert.equal(equipment.barbellWeightLb, null);
  for (const state of states) {
    assert.equal(state.calibrated, false, 'las cargas ambiguas quedan invalidadas');
    assert.equal(state.currentWorkingLoad, undefined);
  }
  assert.equal(measurements[0].weightKg, 58, 'el peso corporal se conserva en kg');
  assert.equal(program.currentProgramWeek, 4, 'el avance del programa no se pierde');
  assert.ok(notice, 'y queda un aviso pendiente de leer');
  assert.equal(notice.needsEquipmentReview, true);
});

test('LB 12c — un backup en libras no dispara el aviso de migración', async () => {
  const repo = await import('../src/data/repositories.js');
  await repo.eraseEverything();
  await repo.saveEquipment(gym());
  const backup = await repo.exportBackup();

  await repo.eraseEverything();
  await repo.importBackup(JSON.parse(JSON.stringify(backup)));

  assert.equal(await repo.getUnitNotice(), null, 'no hay nada que migrar, así que no hay aviso');
});

// ═════════════════════════════════════════════════════════════
// Auditoría estática: clasificación de cada `kg` del proyecto
// ═════════════════════════════════════════════════════════════

test('AUDITORÍA — cada `kg` restante del proyecto está justificado', () => {
  const sourceFiles = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const relative = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(relative);
      else if (entry.name.endsWith('.js')) sourceFiles.push(relative);
    }
  })('src');

  // Motivos legítimos para que sobreviva un `kg`.
  const JUSTIFIED = [
    /weightKg/i,             // peso corporal (perfil y mediciones), incl. startingWeightKg
    /heightCm/,              // altura, va en la misma línea a veces
    /kgBodyweight/,          // etiqueta de unidad del peso corporal
    /bodyWeightStaysKg/,     // aviso: "tu peso corporal sigue en kg"
    /kg_to_lb/,              // identificador de la migración
    /KgData|migrateKgToLb/,  // funciones de migración
    /Peso \(kg\)/,           // campo visible de peso corporal
    /kg y cm/,               // texto del aviso
    /kilogramos/,            // comentarios que explican la versión anterior
    /en kg/,                 // comentarios explicativos
    /'kg'/,                  // etiquetas de unidad histórica en el historial
    /^\s*[*/]/,              // comentarios que explican el cambio de unidad
    /kg a libras|de kg|como kg|en kilos/,  // prosa explicativa
    /15 kg o 15 lb/,         // el aviso que explica por qué no se convirtió nada
  ];

  // migrations.js menciona los nombres antiguos por necesidad: es el módulo
  // que lee los datos de la versión en kilos.
  const EXEMPT_FILES = [path.join('src', 'data', 'migrations.js')];

  const unjustified = [];
  for (const file of sourceFiles) {
    if (EXEMPT_FILES.includes(file)) continue;
    fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').forEach((line, index) => {
      if (!/\bkg\b|Kg\b/.test(line)) return;
      if (JUSTIFIED.some((pattern) => pattern.test(line))) return;
      unjustified.push(`${file}:${index + 1} ${line.trim().slice(0, 90)}`);
    });
  }

  assert.deepEqual(unjustified, [],
    `estos \`kg\` no están justificados como peso corporal ni como migración:\n${unjustified.join('\n')}`);
});

test('AUDITORÍA — no queda ningún identificador interno de cargas en kg', () => {
  const forbidden = ['dumbbellWeightsKg', 'barbellWeightKg', 'availablePlateWeightsKg',
                     'kgPerHand', 'totalKg', 'barKg', 'fmtKg', 'CABLE_KG_OPTIONS'];
  const offenders = [];

  (function walk(dir) {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const relative = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(relative); continue; }
      if (!entry.name.endsWith('.js')) continue;
      const contents = fs.readFileSync(path.join(ROOT, relative), 'utf8');
      for (const name of forbidden) {
        // migrations.js los menciona a propósito: es quien lee los datos viejos.
        if (relative.includes('migrations.js')) continue;
        if (new RegExp('\\b' + name + '\\b').test(contents)) offenders.push(`${relative}: ${name}`);
      }
    }
  })('src');

  assert.deepEqual(offenders, [],
    `identificadores de kg fuera de la migración:\n${offenders.join('\n')}`);
});

test('AUDITORÍA — fmtLb existe y fmtKg ya no', async () => {
  const loads = await import('../src/engine/loads.js');
  assert.equal(typeof fmtLb, 'function', 'el formateador de libras existe');
  assert.equal(loads.fmtKg, undefined, 'el de kilos desapareció');
  assert.equal(fmtLb(47.5), '47.5');
  assert.equal(fmtLb(30), '30');
  assert.equal(fmtLb(NaN), '—', 'sigue siendo defensivo con datos corruptos');
});

test('AUDITORÍA — los totales montables se calculan sobre la barra en libras', () => {
  const totals = getLoadableBarbellTotals(45, [2.5, 5, 10, 25, 35, 45]);
  assert.equal(totals[0], 45, 'el primer total es la barra sola');
  assert.ok(totals.includes(70), '70 lb debe ser alcanzable');
  assert.ok(totals.includes(95), 'y 95 lb también');
  assert.ok(!totals.some((t) => t < 45), 'ningún total puede pesar menos que la barra');
});

// ═════════════════════════════════════════════════════════════
// El historial en kg NO se mezcla con las gráficas en libras
// ═════════════════════════════════════════════════════════════

/** Estado de Progreso con las sesiones dadas. */
function progressState(sessions, program = {}) {
  return {
    route: 'progress',
    equipment: gym(),
    program: {
      currentProgramWeek: 3, currentPhase: 'build', completedCoreWorkouts: sessions.length,
      completedBonusWorkouts: 0, programCompleted: false, ...program,
    },
    settings: { optionalDayEnabled: true },
    exerciseStates: {}, measurements: [], photos: [], active: null, plan: null,
    ui: { modal: null, measurementDraft: null },
    sessions,
  };
}

/** Sesión con una carga concreta. `unit` marca cómo se registró. */
function sessionWith(id, load, { unit, legacy = false, daysAgo = 1, reps = [10, 10, 10] } = {}) {
  return {
    id, workoutType: 'A', programWeek: 1,
    completedAt: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    completed: true, wasQuickWorkout: false,
    ...(unit ? { loadUnit: unit } : {}),
    ...(legacy ? { preUnitChange: true } : {}),
    exercises: [{
      exerciseId: 'goblet_squat',
      sets: reps.map((r, i) => ({ setNumber: i + 1, reps: r, load, rir: 2, technique: 'good' })),
    }],
  };
}

test('MIX 1 — kg histórico + lb nuevo: sin NaN, sin "— lb", sin mezcla de escalas', () => {
  // Este es el caso exacto que rompía la pantalla: la sesión vieja usa la clave
  // `kg`, que el motor en libras no lee, así que loadChartValue devolvía NaN y
  // las coordenadas del SVG salían "M8.0 NaN".
  const legacy = sessionWith('vieja', { type: 'single_dumbbell', kg: 12 },
    { unit: 'kg', legacy: true, daysAgo: 40 });
  const current = sessionWith('nueva', { type: 'single_dumbbell', lb: 25 }, { unit: 'lb', daysAgo: 2 });

  const output = progressUi.render(progressState([current, legacy]));

  assert.ok(!/NaN/.test(output),
    `ninguna coordenada puede ser NaN: ${(output.match(/[MLC][\d.]* NaN|NaN/g) || []).slice(0, 4).join(', ')}`);
  assert.ok(!output.includes('— lb'), 'una carga histórica nunca puede rendirse como "— lb"');
  assert.ok(!output.includes('12 kg'), 'la carga vieja no entra en la tarjeta de tendencia');
  assert.ok(output.includes('25 lb'), 'la carga nueva sí');
});

test('MIX 2 — la gráfica se construye SOLO con sesiones en libras', () => {
  const sessions = [
    sessionWith('lb2', { type: 'single_dumbbell', lb: 30 }, { unit: 'lb', daysAgo: 2 }),
    sessionWith('lb1', { type: 'single_dumbbell', lb: 25 }, { unit: 'lb', daysAgo: 9 }),
    sessionWith('kg2', { type: 'single_dumbbell', kg: 14 }, { unit: 'kg', legacy: true, daysAgo: 40 }),
    sessionWith('kg1', { type: 'single_dumbbell', kg: 12 }, { unit: 'kg', legacy: true, daysAgo: 47 }),
  ];

  const output = progressUi.render(progressState(sessions));

  // Dos sesiones en libras → dos puntos. Si entraran las de kg habría cuatro.
  const dots = (output.match(/class="chart__dot"/g) || []).length;
  assert.equal(dots, 2, `la gráfica debe tener 2 puntos (sólo lb), tiene ${dots}`);

  // Inicio → Actual sale del rango en libras, no del histórico.
  assert.ok(output.includes('25 lb'), 'el inicio de la serie es la primera sesión en lb');
  assert.ok(output.includes('30 lb'), 'y la actual es la última en lb');
  assert.ok(!/\d+\s?kg/.test(output.slice(0, output.indexOf('Sesiones'))),
    'ninguna carga en kg puede aparecer en la zona de tendencias');
});

test('MIX 3 — las sesiones históricas siguen almacenadas y visibles como históricas', async () => {
  const repo = await import('../src/data/repositories.js');
  await repo.eraseEverything();
  await repo.saveEquipment(gym());

  const legacy = sessionWith('vieja', { type: 'single_dumbbell', kg: 12 },
    { unit: 'kg', legacy: true, daysAgo: 40 });
  const current = sessionWith('nueva', { type: 'single_dumbbell', lb: 25 }, { unit: 'lb', daysAgo: 2 });
  await repo.saveSession(legacy);
  await repo.saveSession(current);

  // No se borra nada: siguen las dos en el almacén.
  const stored = await repo.getSessions();
  assert.equal(stored.length, 2, 'la sesión antigua NO se borra');
  const storedLegacy = stored.find((s) => s.id === 'vieja');
  assert.equal(storedLegacy.loadUnit, 'kg', 'y conserva su marca de unidad');
  assert.equal(storedLegacy.preUnitChange, true);
  assert.equal(storedLegacy.exercises[0].sets[0].load.kg, 12, 'con su carga original intacta');

  // Y en la lista de sesiones aparecen las dos, la vieja identificada.
  const output = progressUi.render(progressState(stored));
  assert.ok(output.includes('histórico en kg'), 'la sesión antigua se marca como histórica');
  const rows = (output.match(/class="log-row"/g) || []).length;
  assert.ok(rows >= 2, 'ambas sesiones se listan');
});

test('MIX 4 — el histórico en kg no altera el cálculo de avance en libras', async () => {
  const { computeProgramProgress, createInitialProgramState, advanceProgram } =
    await import('../src/engine/program.js');

  // El avance se mide por sesiones completadas del programa, no por cargas, así
  // que una sesión histórica no puede moverlo ni en un sentido ni en otro.
  let program = createInitialProgramState('2026-01-01T00:00:00.000Z');
  for (const type of ['A', 'B', 'C']) program = advanceProgram(program, type).state;
  const baseline = computeProgramProgress(program);

  const withLegacy = progressState(
    [
      sessionWith('lb1', { type: 'single_dumbbell', lb: 25 }, { unit: 'lb', daysAgo: 2 }),
      sessionWith('kg1', { type: 'single_dumbbell', kg: 12 }, { unit: 'kg', legacy: true, daysAgo: 40 }),
    ],
    program
  );
  const withoutLegacy = progressState(
    [sessionWith('lb1', { type: 'single_dumbbell', lb: 25 }, { unit: 'lb', daysAgo: 2 })],
    program
  );

  assert.deepEqual(computeProgramProgress(withLegacy.program), baseline);
  assert.deepEqual(computeProgramProgress(withoutLegacy.program), baseline);

  // Y el porcentaje mostrado es el mismo con o sin historial en kg.
  const percent = (state) => (progressUi.render(state).match(/(\d+)%/) || [])[1];
  assert.equal(percent(withLegacy), percent(withoutLegacy),
    'el avance mostrado no cambia por tener sesiones viejas guardadas');
});

test('MIX 5 — el resumen de 12 semanas no compara kg contra lb', () => {
  const sessions = [
    sessionWith('lb2', { type: 'single_dumbbell', lb: 40 }, { unit: 'lb', daysAgo: 2 }),
    sessionWith('lb1', { type: 'single_dumbbell', lb: 25 }, { unit: 'lb', daysAgo: 30 }),
    sessionWith('kg1', { type: 'single_dumbbell', kg: 12 }, { unit: 'kg', legacy: true, daysAgo: 90 }),
  ];
  const output = progressUi.render(progressState(sessions, { programCompleted: true, completedCoreWorkouts: 36 }));

  assert.ok(!/NaN/.test(output), 'el resumen final tampoco puede producir NaN');
  assert.ok(output.includes('25 lb') && output.includes('40 lb'),
    'la mejor mejora se calcula entre cargas en libras');
  assert.ok(!output.includes('12 kg → '), 'nunca se dibuja una mejora que arranque en kg');
});

test('MIX 6 — una sesión sin marca de unidad se trata como actual', () => {
  // Las sesiones nuevas no llevan `loadUnit`: no hay que obligarlas a llevarlo.
  const output = progressUi.render(progressState([
    sessionWith('sin_marca', { type: 'single_dumbbell', lb: 30 }, { daysAgo: 2 }),
    sessionWith('sin_marca2', { type: 'single_dumbbell', lb: 25 }, { daysAgo: 9 }),
  ]));

  assert.ok(output.includes('chart__line'), 'deben graficarse igual');
  assert.ok(!/NaN/.test(output));
  assert.ok(!output.includes('histórico en kg'), 'y no se marcan como históricas');
});
