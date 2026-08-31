/**
 * FORMA — pruebas de render.
 *
 * No prueban estética: prueban que cada pantalla se dibuja sin lanzar errores
 * y que muestra los datos reales del estado. Atrapan referencias rotas,
 * plantillas mal cerradas y campos inexistentes antes de abrir el navegador.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import * as onboarding from '../src/ui/onboarding.js';
import * as home from '../src/ui/home.js';
import * as workout from '../src/ui/workout.js';
import * as progress from '../src/ui/progress.js';
import * as settings from '../src/ui/settings.js';
import { defaultEquipment } from '../src/data/repositories.js';
import { createInitialProgramState } from '../src/engine/program.js';
import { buildTodayPlan } from '../src/engine/planner.js';
import { createActiveWorkout } from '../src/engine/session.js';

function baseState(overrides = {}) {
  const program = { ...createInitialProgramState(), onboardingCompleted: true };
  return {
    route: 'home',
    profile: { experience: 'beginner', optionalDayEnabled: true },
    equipment: defaultEquipment(),
    program,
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

test('Onboarding — los 8 pasos se dibujan sin errores', () => {
  const state = baseState();
  state.ui.onboarding = onboarding.initOnboardingDraft();
  for (let step = 0; step < 8; step++) {
    state.ui.onboarding.step = step;
    const output = onboarding.render(state);
    assert.ok(output.includes('<section class="screen'), `paso ${step} no dibujó pantalla`);
  }
  state.ui.onboarding.step = 0;
  assert.ok(onboarding.render(state).includes('COMENZAR'));
});

test('Inicio — muestra la semana, la fase y el próximo entrenamiento', () => {
  const output = home.render(baseState());
  assert.ok(output.includes('Semana 1'));
  assert.ok(output.includes('APRENDER'));
  assert.ok(output.includes('Workout A'));
  assert.ok(output.includes('EMPEZAR'));
});

test('Inicio — tras completar la semana ofrece la sesión opcional sin culpa', () => {
  const state = baseState();
  state.program.weekJustCompleted = true;
  state.program.currentProgramWeek = 2;
  const output = home.render(state);
  assert.ok(output.includes('SEMANA COMPLETADA'));
  assert.ok(output.includes('OPCIONAL'));
  assert.ok(output.includes('Tu semana ya está completa'));
});

test('Inicio — con entrenamiento en curso ofrece continuar', () => {
  const state = baseState();
  const built = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment: state.equipment, exerciseStates: {},
  });
  state.active = createActiveWorkout({
    sessionId: 'x', workoutType: 'A', programWeek: 1, phase: 'learn', plan: built.plan,
  });
  const output = home.render(state);
  assert.ok(output.includes('CONTINUAR ENTRENAMIENTO'));
});

test('Pantalla previa — plan, energía y opción de 30 minutos', () => {
  const state = baseState();
  state.ui.pending = { workoutId: 'A', quick: false, energy: 'normal' };
  const output = workout.renderPre(state);
  assert.ok(output.includes('Glúteos + Cuádriceps'));
  assert.ok(output.includes('Tengo sólo 30 minutos'));
  assert.ok(output.includes('¿Cómo te sientes hoy?'));
  assert.ok(output.includes('Hip Thrust'));
});

test('Pantalla de ejercicio — calibración, carga grande y claves de técnica', () => {
  const state = baseState();
  const built = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment: state.equipment, exerciseStates: {},
  });
  state.plan = built.plan;
  state.active = createActiveWorkout({
    sessionId: 'x', workoutType: 'A', programWeek: 1, phase: 'learn', plan: built.plan,
  });
  state.active.calibration = Object.fromEntries(
    built.plan.map((i) => [i.slotId, { attempt: 1, done: !i.needsCalibration }])
  );
  state.active.loadOverrides = Object.fromEntries(built.plan.map((i) => [i.slotId, i.load]));
  state.route = 'workout';

  const output = workout.renderWorkout(state);
  assert.ok(output.includes('CALIBRACIÓN'));
  assert.ok(output.includes('no es una prueba máxima'));
  assert.ok(output.includes('Espalda alta apoyada'));
  assert.ok(output.includes('Ejercicio 1 de 5'));
});

test('Registro de serie — pregunta reps, esfuerzo y técnica sin jerga', () => {
  const state = baseState();
  const built = buildTodayPlan({
    workoutId: 'B', programState: state.program,
    equipment: state.equipment, exerciseStates: {},
  });
  state.plan = built.plan;
  state.active = createActiveWorkout({
    sessionId: 'x', workoutType: 'B', programWeek: 1, phase: 'learn', plan: built.plan,
  });
  state.active.calibration = { [built.plan[0].slotId]: { attempt: 1, done: true } };
  state.active.loadOverrides = Object.fromEntries(built.plan.map((i) => [i.slotId, i.load]));
  state.ui.workoutView = 'log';
  state.ui.draftSet = { reps: 10, rir: 2, technique: 'good' };

  const output = workout.renderWorkout(state);
  assert.ok(output.includes('¿Cuántas más podrías haber hecho?'));
  assert.ok(output.includes('Perdí un poco la técnica'));
  assert.ok(!output.includes('RIR'), 'la UI no debe usar la jerga "RIR"');
  assert.ok(output.includes('Difícil, pero todavía controlado'), 'ayuda contextual en fase inicial');
});

test('Descanso — muestra temporizador y permite deshacer', () => {
  const state = baseState();
  const built = buildTodayPlan({
    workoutId: 'A', programState: state.program,
    equipment: state.equipment, exerciseStates: {},
  });
  state.plan = built.plan;
  state.active = createActiveWorkout({
    sessionId: 'x', workoutType: 'A', programWeek: 1, phase: 'learn', plan: built.plan,
  });
  state.active.calibration = Object.fromEntries(built.plan.map((i) => [i.slotId, { attempt: 1, done: true }]));
  state.active.loadOverrides = Object.fromEntries(built.plan.map((i) => [i.slotId, i.load]));
  state.active.restTimerEndTimestamp = Date.now() + 90000;
  state.active.restTimerTotalSeconds = 150;
  state.ui.workoutView = 'rest';

  const output = workout.renderWorkout(state);
  assert.ok(output.includes('data-timer-value'));
  assert.ok(output.includes('+30 seg'));
  assert.ok(output.includes('Deshacer última serie'));
});

test('Fin de entrenamiento — resumen sin calorías ni gamificación juvenil', () => {
  const state = baseState();
  state.ui.completed = {
    weekCompleted: false,
    session: {
      workoutType: 'A', durationSeconds: 2880, wasQuickWorkout: false, wasRecoveryWorkout: false,
      exercises: [{
        exerciseId: 'goblet_squat',
        sets: [
          { reps: 10, load: { type: 'single_dumbbell', lb: 20 }, rir: 2, technique: 'good' },
          { reps: 10, load: { type: 'single_dumbbell', lb: 20 }, rir: 2, technique: 'good' },
        ],
      }],
    },
    lines: [{ name: 'Goblet Squat', load: '20 lb', reps: '10 / 10', isPR: true, next: 'Próxima vez: 25 lb' }],
  };
  const output = workout.renderComplete(state);
  assert.ok(output.includes('ENTRENAMIENTO COMPLETADO'));
  assert.ok(output.includes('NUEVA MEJOR MARCA'));
  assert.ok(output.includes('48 min'));
  assert.ok(!/calor[ií]a/i.test(output), 'nunca se muestran calorías quemadas');
});

test('Progreso — sin datos no inventa gráficas', () => {
  const output = progress.render(baseState());
  assert.ok(output.includes('Semana 1 de 12'));
  assert.ok(output.includes('Las gráficas aparecen cuando'));
  assert.ok(!output.includes('<path class="chart__line"'), 'no debe dibujar líneas sin datos reales');
});

test('Progreso — con historial real dibuja la tendencia', () => {
  const state = baseState();
  const mkSession = (id, lb, reps, day) => ({
    id, workoutType: 'A', programWeek: 1, completedAt: new Date(Date.now() - day * 86400000).toISOString(),
    completed: true, wasQuickWorkout: false,
    exercises: [{
      exerciseId: 'goblet_squat',
      sets: reps.map((r) => ({ reps: r, load: { type: 'single_dumbbell', lb }, rir: 2, technique: 'good' })),
    }],
  });
  state.sessions = [mkSession('s2', 10, [10, 10, 9], 1), mkSession('s1', 8, [12, 12, 12], 5)];
  state.program.completedCoreWorkouts = 4;

  const output = progress.render(state);
  assert.ok(output.includes('chart__line'), 'con dos sesiones debe haber gráfica');
  assert.ok(output.includes('Goblet Squat'));
  assert.ok(output.includes('Avance del programa'));
});

test('Ajustes — equipo editable, backup y privacidad explícita', () => {
  const output = settings.render(baseState());
  assert.ok(output.includes('EXPORTAR BACKUP'));
  assert.ok(output.includes('IMPORTAR BACKUP'));
  assert.ok(output.includes('Tus datos se guardan en este dispositivo'));
  assert.ok(output.includes('Reiniciar programa y conservar historial'));
  assert.ok(output.includes('Borrar todos los datos'));
});

test('Ningún botón visible carece de acción', () => {
  const state = baseState();
  state.ui.pending = { workoutId: 'A', quick: false, energy: 'normal' };
  const screens = [home.render(state), workout.renderPre(state), progress.render(state), settings.render(state)];

  for (const output of screens) {
    const buttons = output.match(/<button[^>]*>/g) || [];
    for (const button of buttons) {
      assert.ok(
        button.includes('data-action='),
        `botón sin acción asociada: ${button.slice(0, 90)}`
      );
    }
  }
});
