/**
 * FORMA — pruebas de regresión de la auditoría.
 *
 * Cada bloque corresponde a un problema encontrado en la auditoría independiente
 * del ZIP. Están juntas y etiquetadas a propósito: si alguna vuelve a fallar,
 * se sabe exactamente qué regresión ocurrió y por qué importaba.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createInitialProgramState, advanceProgram, computeProgramProgress, TOTAL_CORE_WORKOUTS,
} from '../src/engine/program.js';
import {
  evaluateBarbellTransition, acceptBarbellTransition, declineBarbellTransition,
  canUseBarbellHipThrust, HIP_THRUST_SLOT, MIN_EXPOSURES_FOR_MASTERY,
} from '../src/engine/barbellTransition.js';
import { buildTodayPlan } from '../src/engine/planner.js';
import { resolveSlotExerciseId, WORKOUTS, PROGRAM_WEEKS } from '../src/config/program.js';
import { defaultEquipment, stripPhotoData } from '../src/data/repositories.js';
import * as home from '../src/ui/home.js';
import * as progressUi from '../src/ui/progress.js';

// `toast` escribe en el DOM. Aquí no hay navegador, así que basta un doble
// mínimo para que las acciones puedan ejecutarse.
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute() {}, remove() {}, click() {}, appendChild() {} }),
    addEventListener() {},
    body: { appendChild() {}, removeChild() {} },
  };
}

/** Completa las 36 sesiones principales del programa. */
function completeWholeProgram() {
  let state = { ...createInitialProgramState('2026-01-01T09:00:00.000Z'), onboardingCompleted: true };
  const weeks = [];
  for (let week = 1; week <= PROGRAM_WEEKS; week++) {
    for (const type of ['A', 'B', 'C']) {
      const result = advanceProgram(state, type);
      state = result.state;
      if (result.programJustCompleted) weeks.push(week);
    }
  }
  return { state, completedAtWeek: weeks[0] };
}

function baseUiState(program) {
  return {
    route: 'home',
    profile: { experience: 'beginner' },
    equipment: defaultEquipment(),
    program,
    settings: { optionalDayEnabled: true },
    exerciseStates: {},
    sessions: [],
    measurements: [],
    photos: [],
    active: null,
    plan: null,
    ui: { modal: null, workoutView: null, pending: null, draftSet: null },
  };
}

// ═════════════════════════════════════════════════════════════
// 1. FIN DE PROGRAMA
// ═════════════════════════════════════════════════════════════

test('REGRESIÓN 1 — el programa se cierra exactamente en 36 sesiones', () => {
  const { state, completedAtWeek } = completeWholeProgram();

  assert.equal(state.completedCoreWorkouts, TOTAL_CORE_WORKOUTS, 'deben ser 36 sesiones exactas');
  assert.equal(state.completedCoreWorkouts, 36);
  assert.equal(state.programCompleted, true);
  assert.equal(completedAtWeek, PROGRAM_WEEKS, 'se completa al cerrar la semana 12');
  assert.equal(state.currentProgramWeek, PROGRAM_WEEKS, 'no existe una semana 13');
  assert.equal(state.nextWorkout, null, 'no queda ningún entrenamiento pendiente que ofrecer');
});

test('REGRESIÓN 1 — una sesión principal más NO avanza el contador a 37', () => {
  const { state } = completeWholeProgram();

  for (const type of ['A', 'B', 'C']) {
    const result = advanceProgram(state, type);
    assert.equal(result.blocked, true, `${type} debe quedar bloqueado`);
    assert.equal(result.state.completedCoreWorkouts, 36, `${type} no puede llevar el contador a 37`);
    assert.equal(result.state.currentProgramWeek, PROGRAM_WEEKS, 'no puede avanzar de semana');
    assert.equal(result.weekCompleted, false);
    assert.equal(result.programJustCompleted, false, 'no se vuelve a "completar" el programa');
  }
});

test('REGRESIÓN 1 — no se genera automáticamente un segundo programa', () => {
  const { state } = completeWholeProgram();
  const after = advanceProgram(state, 'A').state;

  assert.equal(after.currentProgramWeek, PROGRAM_WEEKS, 'no reinicia en la semana 1');
  assert.equal(after.programCompleted, true, 'sigue marcado como completado');
  assert.equal(after.nextWorkout, null, 'y sin siguiente entrenamiento');
  assert.deepEqual(after, state, 'el estado no cambia en absoluto');
});

test('REGRESIÓN 1 — la sesión opcional D sigue disponible tras terminar', () => {
  const { state } = completeWholeProgram();
  const result = advanceProgram(state, 'D');

  assert.notEqual(result.blocked, true, 'la opcional no forma parte de las 36: no se bloquea');
  assert.equal(result.state.completedBonusWorkouts, 1);
  assert.equal(result.state.completedCoreWorkouts, 36, 'y no toca el contador principal');
});

test('REGRESIÓN 1 — Inicio muestra el resumen, no "Empezar semana 12"', () => {
  const { state } = completeWholeProgram();
  const output = home.render(baseUiState(state));

  assert.ok(output.includes('12 SEMANAS COMPLETADAS'), 'debe anunciar el programa terminado');
  assert.ok(output.includes('36 / 36'));
  assert.ok(!output.includes('Empezar semana'), 'no puede ofrecer empezar otra semana');

  // Ningún botón que arranque una sesión principal.
  const launches = [...output.matchAll(/data-action="workout:open" data-workout="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(launches.filter((id) => ['A', 'B', 'C'].includes(id)), [],
    'no puede haber botones para empezar A, B o C');
  assert.ok(output.includes('data-action="go:progress"'), 'ofrece ver el resumen');
});

test('REGRESIÓN 1 — Inicio en la semana 12 sin terminar sí ofrece entrenar', () => {
  // Control: el bloqueo no debe adelantarse al final real del programa.
  let state = { ...createInitialProgramState('2026-01-01T09:00:00.000Z'), onboardingCompleted: true };
  for (let week = 1; week <= 11; week++) {
    for (const type of ['A', 'B', 'C']) state = advanceProgram(state, type).state;
  }
  state = advanceProgram(state, 'A').state; // semana 12, sólo A hecho

  assert.equal(state.programCompleted, false);
  assert.equal(state.nextWorkout, 'B');
  const output = home.render(baseUiState(state));
  assert.ok(output.includes('data-action="workout:open" data-workout="B"'), 'la semana 12 se entrena normal');
});

// ═════════════════════════════════════════════════════════════
// 2. ADHERENCIA SIN CALENDARIO
// ═════════════════════════════════════════════════════════════

test('REGRESIÓN 2 — A+B+C en 10 días NO genera penalización de adherencia', () => {
  let state = createInitialProgramState('2026-01-01T09:00:00.000Z');
  for (const type of ['A', 'B', 'C']) state = advanceProgram(state, type).state;

  // Diez días después de empezar: una semana de programa completada.
  const advance = computeProgramProgress(state);

  assert.equal(advance.completed, 3, 'hizo los tres entrenamientos');
  assert.equal(advance.weeksCompleted, 1, 'eso es una semana de programa completada');
  assert.equal(advance.percent, Math.round((3 / 36) * 100), 'el porcentaje mide avance del programa, no calendario');
  assert.ok(advance.percent > 0);

  // La métrica no acepta ni usa una fecha: es imposible que penalice por tiempo.
  assert.equal(computeProgramProgress.length, 1, 'computeProgramProgress no recibe fecha alguna');
  const tenDaysLater = computeProgramProgress(state, new Date('2026-01-11T09:00:00.000Z'));
  assert.deepEqual(tenDaysLater, advance, 'pasar una fecha no cambia nada');
});

test('REGRESIÓN 2 — tardar el doble de tiempo da el mismo resultado', () => {
  let fast = createInitialProgramState('2026-01-01T00:00:00.000Z');
  let slow = createInitialProgramState('2026-01-01T00:00:00.000Z');
  for (let week = 1; week <= 4; week++) {
    for (const type of ['A', 'B', 'C']) {
      fast = advanceProgram(fast, type).state;
      slow = advanceProgram(slow, type).state;
    }
  }
  // `slow` tardó el doble en el calendario; el estado del programa es idéntico.
  slow.programStartDate = '2025-10-01T00:00:00.000Z';

  assert.deepEqual(computeProgramProgress(slow), computeProgramProgress(fast),
    'el ritmo en el calendario no puede cambiar la medida de avance');
});

test('REGRESIÓN 2 — la app ya no habla de "Constancia" ni inventa faltas', async () => {
  const engine = await import('../src/engine/program.js');
  assert.equal(engine.computeConsistency, undefined, 'la métrica de calendario debe estar eliminada');

  const copy = (await import('../src/config/copy.js')).COPY;
  assert.equal(copy.progress.consistency, undefined, 'y su texto también');
  assert.ok(copy.progress.programProgress, 'sustituida por avance del programa');

  let state = createInitialProgramState('2026-01-01T09:00:00.000Z');
  for (const type of ['A', 'B', 'C']) state = advanceProgram(state, type).state;
  const output = progressUi.render(baseUiState(state));

  assert.ok(!/constancia/i.test(output), 'la pantalla no puede mostrar constancia');
  assert.ok(!/perdid|faltaste|te saltaste/i.test(output), 'ni inventar entrenamientos perdidos');
  assert.ok(output.includes('Avance del programa'));
  assert.ok(output.includes('1 semana completada'));
});

// ═════════════════════════════════════════════════════════════
// 3. FOTOS DE PROGRESO
// ═════════════════════════════════════════════════════════════

test('REGRESIÓN 3 — una foto NUNCA aparece dentro de exportBackup()', async () => {
  const repo = await import('../src/data/repositories.js');
  await repo.eraseEverything();
  await repo.saveEquipment(defaultEquipment());

  // Imagen mínima real (PNG de 1 píxel) para que la prueba sea honesta.
  const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';

  await repo.saveMeasurement({ id: 'm1', date: '2026-03-01T10:00:00.000Z', weightKg: 58, photoId: 'p1' });
  await repo.savePhoto({ id: 'p1', measurementId: 'm1', date: '2026-03-01T10:00:00.000Z', dataUrl });

  const backup = await repo.exportBackup();
  const json = JSON.stringify(backup);

  assert.ok(!json.includes('data:image'), 'el JSON no puede contener ninguna imagen');
  assert.ok(!json.includes(dataUrl.slice(30, 60)), 'ni un fragmento de sus bytes');
  assert.equal(backup.photos, undefined, 'no hay sección de fotos en el backup');
  assert.equal(backup.measurements[0].photoDataUrl, undefined, 'la medición sale sin imagen');
  assert.equal(backup.measurements[0].weightKg, 58, 'pero conserva los números');

  // La foto sigue existiendo en su almacén: no se exporta, no se pierde.
  const photos = await repo.getPhotos();
  assert.equal(photos.length, 1);
  assert.equal(photos[0].dataUrl, dataUrl);
});

test('REGRESIÓN 3 — un backup antiguo con imagen incrustada se limpia al importarlo', async () => {
  const repo = await import('../src/data/repositories.js');

  assert.deepEqual(
    stripPhotoData({ id: 'm1', weightKg: 58, photoDataUrl: 'data:image/png;base64,AAA' }),
    { id: 'm1', weightKg: 58 },
    'stripPhotoData deja sólo números y metadatos'
  );

  const legacy = await repo.exportBackup();
  legacy.measurements = [{ id: 'old', date: '2026-01-01T00:00:00.000Z', weightKg: 60, photoDataUrl: 'data:image/png;base64,AAAA' }];

  await repo.importBackup(legacy);
  const measurements = await repo.getMeasurements();
  const restored = measurements.find((m) => m.id === 'old');

  assert.ok(restored, 'la medición se importa');
  assert.equal(restored.weightKg, 60, 'con sus números');
  assert.equal(restored.photoDataUrl, undefined, 'pero sin la imagen incrustada');
});

test('REGRESIÓN 3 — borrar todos los datos también borra las fotos', async () => {
  const repo = await import('../src/data/repositories.js');
  await repo.savePhoto({ id: 'p9', date: '2026-03-01T00:00:00.000Z', dataUrl: 'data:image/png;base64,AAAA' });
  assert.ok((await repo.getPhotos()).length > 0);

  await repo.eraseEverything();
  assert.deepEqual(await repo.getPhotos(), [], 'no puede quedar ninguna foto');
  assert.deepEqual(await repo.getMeasurements(), []);
});

test('REGRESIÓN 3 — las fotos guardadas se pueden ver en Progreso', () => {
  const state = baseUiState(createInitialProgramState());
  const empty = progressUi.render(state);
  assert.ok(empty.includes('Todavía no has guardado fotos.'), 'sin fotos lo dice, no deja un hueco');

  state.photos = [
    { id: 'p1', date: '2026-03-01T10:00:00.000Z', dataUrl: 'data:image/png;base64,AAAA' },
    { id: 'p2', date: '2026-03-15T10:00:00.000Z', dataUrl: 'data:image/png;base64,BBBB' },
  ];
  const output = progressUi.render(state);

  assert.ok(output.includes('Fotos de progreso'));
  assert.equal((output.match(/<img src="data:image/g) || []).length, 2, 'se muestran las dos fotos');
  assert.ok(output.includes('data-action="photo:delete" data-id="p1"'), 'y se pueden borrar');
  assert.ok(/no se incluyen en el backup/i.test(output), 'se avisa de que no entran al backup');
});

test('REGRESIÓN 3 — la acción de guardar separa imagen y medición', () => {
  // El manejador debe existir y la medición no debe llevar la imagen dentro.
  assert.ok(progressUi.actions['m:save'], 'debe existir la acción de guardar');
  assert.ok(progressUi.actions['photo:delete'], 'y la de borrar una foto');

  const saved = { measurement: null, photo: null };
  const fakeApp = {
    state: {
      ui: { measurementDraft: { date: '2026-03-01T00:00:00.000Z', weightKg: 58, photoDataUrl: 'data:image/png;base64,AAAA' } },
    },
    addMeasurement: async (m) => { saved.measurement = m; },
    addPhoto: async (p) => { saved.photo = p; },
    render: () => {},
  };

  return progressUi.actions['m:save'](fakeApp).then(() => {
    assert.ok(saved.photo, 'la imagen va al almacén de fotos');
    assert.equal(saved.photo.dataUrl, 'data:image/png;base64,AAAA');
    assert.equal(saved.measurement.photoDataUrl, undefined, 'la medición NO lleva la imagen');
    assert.equal(saved.measurement.weightKg, 58, 'sí lleva los números');
    assert.equal(saved.measurement.photoId, saved.photo.id, 'quedan enlazadas por id');
  });
});

// ═════════════════════════════════════════════════════════════
// 4. HIP THRUST: MANCUERNA → BARRA
// ═════════════════════════════════════════════════════════════

const withBarbell = () => ({
  ...defaultEquipment(),
  barbellWeightLb: 45,
  availablePlateWeightsLb: [2.5, 5, 10, 25, 45],
  hasBench: true,
});

// Carga intermedia a propósito: 50 lb es la mancuerna más pesada del rack por
// defecto, y ahí el motivo que gana es el techo, no el dominio del movimiento.
const masteredState = (extra = {}) => ({
  hip_thrust_db: {
    exerciseId: 'hip_thrust_db',
    calibrated: true,
    currentWorkingLoad: { type: 'single_dumbbell', lb: 35 },
    nextRecommendedLoad: { type: 'single_dumbbell', lb: 40 },
    lastTechniqueStatus: 'good',
    exposures: MIN_EXPOSURES_FOR_MASTERY,
    lastReason: 'increase',
    ...extra,
  },
});

test('REGRESIÓN 4 — sin barra, discos o banco NUNCA se propone el cambio', () => {
  const program = { ...createInitialProgramState(), currentPhase: 'build', currentProgramWeek: 4 };
  const states = masteredState();

  // Nota: defaultEquipment() incluye barra, discos y banco, así que el caso
  // "sin barra" hay que construirlo a propósito.
  assert.equal(canUseBarbellHipThrust(withBarbell()), true, 'con el equipo completo sí se puede');

  const noBar = { ...withBarbell(), barbellWeightLb: null };
  const noPlates = { ...withBarbell(), availablePlateWeightsLb: [] };
  const noBench = { ...withBarbell(), hasBench: false };

  for (const [label, equipment] of [['sin barra', noBar], ['sin discos', noPlates], ['sin banco', noBench]]) {
    assert.equal(canUseBarbellHipThrust(equipment), false, label);
    assert.equal(
      evaluateBarbellTransition({ programState: program, exerciseStates: states, equipment }).offer,
      false,
      `no debe proponerse ${label}`
    );
  }
});

test('REGRESIÓN 4 — no hay cambio automático sólo porque llegue la semana 3', () => {
  const equipment = withBarbell();
  const program = { ...createInitialProgramState(), currentProgramWeek: 3, currentPhase: 'build' };

  // Sin exposiciones suficientes ni techo de mancuerna: no se propone nada.
  const fresh = {
    hip_thrust_db: {
      exerciseId: 'hip_thrust_db', calibrated: true,
      currentWorkingLoad: { type: 'single_dumbbell', lb: 30 },
      lastTechniqueStatus: 'good', exposures: 1, lastReason: 'progress_reps',
    },
  };
  assert.equal(evaluateBarbellTransition({ programState: program, exerciseStates: fresh, equipment }).offer, false);

  // Y el hueco sigue resuelto a la mancuerna: nada cambió por su cuenta.
  const slot = WORKOUTS.A.slots.find((s) => s.slotId === HIP_THRUST_SLOT);
  assert.equal(resolveSlotExerciseId(slot, program.slotOverrides), 'hip_thrust_db');
});

test('REGRESIÓN 4 — en la fase de aprendizaje no se propone la barra', () => {
  const equipment = withBarbell();
  const program = { ...createInitialProgramState(), currentProgramWeek: 2, currentPhase: 'learn' };
  const result = evaluateBarbellTransition({ programState: program, exerciseStates: masteredState({ lastReason: 'progress_reps' }), equipment });
  assert.equal(result.offer, false, 'la barra no entra mientras se aprende el movimiento');
});

test('REGRESIÓN 4 — techo de mancuerna con la progresión pidiendo más: se propone', () => {
  const equipment = withBarbell();
  const maxDumbbell = Math.max(...equipment.dumbbellWeightsLb);
  const program = { ...createInitialProgramState(), currentProgramWeek: 5, currentPhase: 'build' };

  const atCeiling = {
    hip_thrust_db: {
      exerciseId: 'hip_thrust_db', calibrated: true,
      currentWorkingLoad: { type: 'single_dumbbell', lb: maxDumbbell },
      lastTechniqueStatus: 'good', exposures: 2,
      lastReason: 'increase_unavailable',
    },
  };

  const result = evaluateBarbellTransition({ programState: program, exerciseStates: atCeiling, equipment });
  assert.equal(result.offer, true, 'seguir con mancuerna sería un callejón sin salida');
  assert.equal(result.reason, 'dumbbell_ceiling');
});

test('REGRESIÓN 4 — movimiento dominado fuera de la fase de aprendizaje: se propone', () => {
  const equipment = withBarbell();
  const program = { ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress' };
  const result = evaluateBarbellTransition({ programState: program, exerciseStates: masteredState(), equipment });

  assert.equal(result.offer, true);
  assert.equal(result.reason, 'mastery');
});

test('REGRESIÓN 4 — con técnica perdida o dolor no se propone meter una barra', () => {
  const equipment = withBarbell();
  const program = { ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress' };

  for (const status of ['degraded', 'pain']) {
    const result = evaluateBarbellTransition({
      programState: program, exerciseStates: masteredState({ lastTechniqueStatus: status }), equipment,
    });
    assert.equal(result.offer, false, `con técnica "${status}" no se propone`);
  }

  const disabled = evaluateBarbellTransition({
    programState: program, exerciseStates: masteredState({ progressionDisabled: true }), equipment,
  });
  assert.equal(disabled.offer, false, 'con la progresión desactivada tampoco');
});

test('REGRESIÓN 4 — aceptar cambia el hueco compartido A y C, y calibra la barra', () => {
  const equipment = withBarbell();
  let program = { ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress' };
  const exerciseStates = masteredState();

  assert.equal(evaluateBarbellTransition({ programState: program, exerciseStates, equipment }).offer, true);
  program = acceptBarbellTransition(program);

  assert.equal(program.slotOverrides[HIP_THRUST_SLOT], 'hip_thrust_bb');
  assert.equal(program.transitionOffers[HIP_THRUST_SLOT], 'accepted');

  // El hueco es compartido: cambia en A y en C a la vez.
  for (const workoutId of ['A', 'C']) {
    const plan = buildTodayPlan({ workoutId, programState: program, equipment, exerciseStates }).plan;
    const item = plan.find((i) => i.slotId === HIP_THRUST_SLOT);
    assert.ok(item, `${workoutId} debe seguir incluyendo el hip thrust`);
    assert.equal(item.exerciseId, 'hip_thrust_bb', `en ${workoutId} el hueco pasa a la barra`);
    assert.equal(item.needsCalibration, true, 'la barra se calibra desde cero');
    assert.equal(item.load.type, 'barbell');
    assert.equal(item.load.totalLb, 45, 'empieza con la barra sola');
  }
});

test('REGRESIÓN 4 — aceptar CONSERVA todo el historial con mancuerna', () => {
  const equipment = withBarbell();
  const exerciseStates = masteredState();
  const before = JSON.parse(JSON.stringify(exerciseStates.hip_thrust_db));

  const program = acceptBarbellTransition({
    ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress',
  });

  assert.deepEqual(exerciseStates.hip_thrust_db, before, 'el estado de la mancuerna queda intacto');

  // Y la barra tiene su PROPIO estado, independiente.
  const plan = buildTodayPlan({ workoutId: 'A', programState: program, equipment, exerciseStates }).plan;
  const item = plan.find((i) => i.slotId === HIP_THRUST_SLOT);
  assert.equal(exerciseStates.hip_thrust_bb, undefined, 'la barra arranca sin estado propio');
  assert.notDeepEqual(item.load, exerciseStates.hip_thrust_db.currentWorkingLoad,
    'la carga de barra no hereda la de mancuerna');
});

test('REGRESIÓN 4 — rechazar no vuelve a molestar en cada sesión', () => {
  const equipment = withBarbell();
  const exerciseStates = masteredState();
  let program = { ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress' };

  assert.equal(evaluateBarbellTransition({ programState: program, exerciseStates, equipment }).offer, true);
  program = declineBarbellTransition(program);

  assert.equal(program.transitionOffers[HIP_THRUST_SLOT], 'declined');
  assert.equal(program.slotOverrides[HIP_THRUST_SLOT], undefined, 'el hueco sigue en mancuerna');

  // Ni ahora, ni varias semanas después, ni al alcanzar el techo de mancuerna.
  for (const week of [6, 7, 9, 12]) {
    const later = { ...program, currentProgramWeek: week, currentPhase: 'progress' };
    assert.equal(
      evaluateBarbellTransition({ programState: later, exerciseStates, equipment }).offer,
      false,
      `no debe volver a preguntar en la semana ${week}`
    );
  }
  const ceiling = masteredState({
    currentWorkingLoad: { type: 'single_dumbbell', lb: Math.max(...equipment.dumbbellWeightsLb) },
    lastReason: 'increase_unavailable',
  });
  assert.equal(evaluateBarbellTransition({ programState: program, exerciseStates: ceiling, equipment }).offer, false);
});

test('REGRESIÓN 4 — aceptar tampoco se vuelve a preguntar', () => {
  const equipment = withBarbell();
  const program = acceptBarbellTransition({
    ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress',
  });
  assert.equal(
    evaluateBarbellTransition({ programState: program, exerciseStates: masteredState(), equipment }).offer,
    false,
    'ya se cambió: no hay nada que proponer'
  );
});

test('REGRESIÓN 4 — la propuesta aparece en pantalla con sus dos opciones', async () => {
  const workoutUi = await import('../src/ui/workout.js');
  const equipment = withBarbell();
  const state = baseUiState({ ...createInitialProgramState(), currentProgramWeek: 6, currentPhase: 'progress' });
  state.equipment = equipment;
  state.exerciseStates = masteredState();
  state.ui.pending = { workoutId: 'A', quick: false, energy: 'normal' };

  const output = workoutUi.renderPre(state);

  assert.ok(output.includes('¿Pasamos el hip thrust a la barra?'), 'se propone, no se impone');
  assert.ok(output.includes('data-action="bb:accept"'), 'opción de probar con barra');
  assert.ok(output.includes('data-action="bb:decline"'), 'opción de seguir con mancuerna');
  assert.ok(/historial con mancuerna se conserva/i.test(output), 'se explica que no se pierde nada');
  assert.ok(workoutUi.actions['bb:accept'] && workoutUi.actions['bb:decline'], 'ambos botones tienen manejador');

  // En un día sin hip thrust (B) no se propone nada.
  state.ui.pending = { workoutId: 'B', quick: false, energy: 'normal' };
  assert.ok(!workoutUi.renderPre(state).includes('bb:accept'),
    'no se propone en un día que no incluye el hip thrust');
});

test('REGRESIÓN 1 — la pestaña Entrenar no revienta con el programa terminado', async () => {
  // `nextWorkout` en null haría fallar buildTodayPlan si algo lo usara a ciegas.
  const { state } = completeWholeProgram();
  const ui = baseUiState(state);

  assert.doesNotThrow(() => home.render(ui), 'Inicio debe dibujarse sin siguiente entrenamiento');
  assert.doesNotThrow(() => progressUi.render(ui), 'Progreso también');

  const workoutUi = await import('../src/ui/workout.js');
  ui.ui.pending = { workoutId: 'D', quick: false, energy: 'normal' };
  assert.doesNotThrow(() => workoutUi.renderPre(ui), 'la sesión opcional sigue preparándose bien');
});
