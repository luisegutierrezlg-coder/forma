/**
 * FORMA — prueba de integración del controlador.
 *
 * Arranca src/app.js DE VERDAD contra un DOM mínimo y lo maneja como lo haría
 * un dedo en la pantalla: toca botones reales, lee el HTML que se dibuja y
 * comprueba lo que aparece. El almacenamiento cae a memoria porque en Node no
 * hay IndexedDB, que es justo el camino de respaldo que queremos ejercitar.
 *
 * No sustituye probar en un iPhone, pero atrapa lo que suele romperse:
 * acciones sin manejador, imports mal escritos, estado inconsistente y
 * botones decorativos.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// ─────────────────────────────────────────────────────────────
// DOM mínimo
// ─────────────────────────────────────────────────────────────

function installDomShim() {
  const listeners = new Map();
  const appNode = {
    innerHTML: '',
    addEventListener(type, handler) { listeners.set(`app:${type}`, handler); },
    contains: () => true,
  };

  globalThis.document = {
    getElementById: (id) => (id === 'app' ? appNode : null),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute() {}, remove() {}, click() {}, appendChild() {} }),
    addEventListener(type, handler) { listeners.set(`doc:${type}`, handler); },
    body: { appendChild() {}, removeChild() {} },
    hidden: false,
    baseURI: 'http://localhost/',
  };
  globalThis.window = { addEventListener() {}, location: { href: 'http://localhost/' } };
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
  // Sin temporizadores reales: el proceso de pruebas no debe quedarse vivo.
  globalThis.setInterval = () => 0;
  globalThis.clearInterval = () => {};

  return { appNode, listeners };
}

const { appNode, listeners } = installDomShim();
const { app, ACTIONS } = await import('../src/app.js');
const onboarding = await import('../src/ui/onboarding.js');
const workoutUi = await import('../src/ui/workout.js');
const progressUi = await import('../src/ui/progress.js');
const settingsUi = await import('../src/ui/settings.js');
const repo = await import('../src/data/repositories.js');

const html = () => appNode.innerHTML;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Simula un toque en un botón con la acción indicada. */
async function click(action, dataset = {}) {
  const handler = listeners.get('app:click');
  assert.ok(handler, 'el controlador debe escuchar clics');
  const target = {
    dataset: { action, ...dataset },
    tagName: 'BUTTON',
    classList: { contains: () => false },
    closest: (selector) => (selector === '[data-action]' ? target : null),
  };
  handler({ target, preventDefault() {} });
  await settle();
  await settle();
}

/** Extrae los data-action realmente presentes en la pantalla dibujada. */
const renderedActions = () => [...new Set([...html().matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]))];

/** Completa el onboarding con el equipo por defecto. */
async function completeOnboarding() {
  for (let step = 0; step < 7; step++) await click('ob:next');
  await click('ob:finish');
}

/** Ejecuta un entrenamiento completo tocando botones. */
async function playWorkout({ rir = 3, technique = 'good', maxSteps = 400 } = {}) {
  let steps = 0;
  while (app.state.route === 'workout' && steps++ < maxSteps) {
    if (app.state.ui.modal) { await click('modal:close'); continue; }
    if (app.state.ui.workoutView === 'rest') { await click('rest:next'); continue; }

    if (app.state.ui.workoutView === 'log') {
      await click('log:rir', { value: String(rir) });
      await click('log:technique', { value: technique });
      await click('log:save');
      continue;
    }

    if (html().includes('data-action="workout:finish"')) { await click('workout:finish'); continue; }
    await click('set:begin');
  }
  assert.ok(steps < maxSteps, 'el entrenamiento debe terminar, no quedarse en bucle');
}

// ─────────────────────────────────────────────────────────────
// Arranque y onboarding
// ─────────────────────────────────────────────────────────────

test('Arranca en onboarding cuando no hay datos guardados', async () => {
  await settle();
  await settle();
  assert.ok(html().length > 0, 'debe dibujar algo al arrancar');
  assert.ok(html().includes('Tu programa. Sin tener que pensar qué toca.'));
  assert.ok(!html().includes('class="tabbar"'), 'sin navegación durante el onboarding');
});

test('El onboarding recorre sus pasos, guarda el equipo y aterriza en Inicio', async () => {
  await completeOnboarding();
  assert.ok(html().includes('Workout A'), 'tras el onboarding se ve el primer entrenamiento');
  assert.ok(html().includes('class="tabbar"'), 'la navegación aparece fuera del onboarding');
  assert.equal(app.state.program.onboardingCompleted, true);
  assert.ok(app.state.equipment.dumbbellWeightsLb.length > 0, 'quedó equipo guardado');
});

test('Tras recargar, el onboarding NO se repite y el estado persiste', async () => {
  await app.reload();
  assert.ok(!html().includes('Tu programa. Sin tener que pensar'), 'el onboarding quedó completado');
  assert.ok(html().includes('Semana 1'));
});

test('Las cuatro pestañas dibujan su pantalla sin errores', async () => {
  await click('go:progress');
  assert.ok(html().includes('Semana 1 de 12'));
  await click('go:settings');
  assert.ok(html().includes('EXPORTAR BACKUP'));
  await click('go:pre');
  assert.ok(html().includes('EMPEZAR ENTRENAMIENTO'));
  await click('go:home');
  assert.ok(html().includes('EMPEZAR'));
});

// ─────────────────────────────────────────────────────────────
// Entrenamiento
// ─────────────────────────────────────────────────────────────

test('Empezar Workout A lleva a calibración en modo inmersivo', async () => {
  await click('workout:open', { workout: 'A' });
  assert.ok(html().includes('EMPEZAR ENTRENAMIENTO'));
  assert.ok(html().includes('Tengo sólo 30 minutos'));

  await click('pre:start');
  assert.ok(html().includes('CALIBRACIÓN'), 'el primer ejercicio se calibra');
  assert.ok(html().includes('Hip Thrust'));
  assert.ok(!html().includes('class="tabbar"'), 'modo inmersivo sin navegación inferior');
  assert.ok(app.state.active, 'quedó una sesión activa persistida');
});

test('Guardar una serie exige responder esfuerzo y técnica', async () => {
  await click('set:begin');
  assert.ok(html().includes('Repeticiones realizadas'));
  assert.match(html(), /data-action="log:save"[^>]*disabled/, 'no se guarda sin responder');

  await click('log:rir', { value: '3' });
  await click('log:technique', { value: 'good' });
  assert.doesNotMatch(html(), /data-action="log:save"[^>]*disabled/);

  await click('log:save');
  assert.ok(html().includes('data-timer-value'), 'tras guardar arranca el descanso');
  assert.ok(html().includes('+30 seg'));
});

test('El temporizador de descanso vive en un timestamp, no en un contador', async () => {
  const before = app.state.active.restTimerEndTimestamp;
  assert.ok(typeof before === 'number' && before > Date.now(), 'guarda un instante futuro');
  await click('rest:add');
  assert.equal(app.state.active.restTimerEndTimestamp - before, 30000, '+30 s reales');
  await click('rest:next');
  assert.equal(app.state.active.restTimerEndTimestamp, null, 'saltar el descanso lo limpia');
});

test('Una sesión a medias se recupera intacta tras cerrar la app', async () => {
  const snapshot = {
    exercise: app.state.active.currentExerciseIndex,
    set: app.state.active.currentSetIndex,
    sets: app.state.active.loggedExercises[0].sets.length,
  };
  await app.reload();               // simula cerrar y reabrir
  assert.ok(html().includes('CONTINUAR ENTRENAMIENTO'), 'Inicio ofrece retomar');

  await click('workout:resume');
  assert.equal(app.state.active.currentExerciseIndex, snapshot.exercise);
  assert.equal(app.state.active.currentSetIndex, snapshot.set);
  assert.equal(app.state.active.loggedExercises[0].sets.length, snapshot.sets);
  assert.ok(app.state.plan, 'el plan se reconstruye al retomar');
});

test('Workout A completo: se registra, avanza la secuencia y toca B', async () => {
  await playWorkout({ rir: 3 });
  assert.ok(html().includes('ENTRENAMIENTO COMPLETADO'));
  assert.ok(!/calor[ií]a/i.test(html()), 'nunca se muestran calorías');

  await click('go:home');
  assert.equal(app.state.sessions.length, 1);
  assert.equal(app.state.program.nextWorkout, 'B');
  assert.equal(app.state.active, null, 'la sesión activa se limpió');
  assert.ok(html().includes('Workout B'));
});

test('B y C cierran la semana 1 y abren la 2 con el progreso recordado', async () => {
  await click('workout:open', { workout: 'B' });
  await click('pre:start');
  await playWorkout({ rir: 3 });
  await click('go:home');

  await click('workout:open', { workout: 'C' });
  await click('pre:start');
  await playWorkout({ rir: 3 });
  await click('go:home');

  assert.equal(app.state.program.currentProgramWeek, 2);
  assert.equal(app.state.program.completedCoreWorkouts, 3);
  assert.equal(app.state.program.nextWorkout, 'A');
  assert.ok(html().includes('SEMANA COMPLETADA'), 'Inicio reconoce la semana cerrada');
  assert.ok(html().includes('OPCIONAL'), 'y ofrece el día extra sin obligarlo');

  const hipThrust = app.state.exerciseStates.hip_thrust_db;
  assert.ok(hipThrust?.calibrated, 'el hip thrust quedó calibrado');
  assert.ok(hipThrust.nextRecommendedLoad, 'y con una recomendación para la próxima vez');
});

test('El Workout D opcional no altera la adherencia ni la secuencia', async () => {
  const before = {
    core: app.state.program.completedCoreWorkouts,
    next: app.state.program.nextWorkout,
    week: app.state.program.currentProgramWeek,
  };

  await click('workout:open', { workout: 'D' });
  await click('pre:start');
  await playWorkout({ rir: 3 });
  await click('go:home');

  assert.equal(app.state.program.completedCoreWorkouts, before.core, 'no cuenta como entrenamiento principal');
  assert.equal(app.state.program.completedBonusWorkouts, 1);
  assert.equal(app.state.program.nextWorkout, before.next, 'la secuencia principal no se mueve');
  assert.equal(app.state.program.currentProgramWeek, before.week);
});

test('La versión de 30 minutos recorta ejercicios, no series esenciales', async () => {
  await click('workout:open', { workout: 'A' });
  const fullCount = (html().match(/class="log-row"/g) || []).length;

  await click('pre:quick');
  const quickCount = (html().match(/class="log-row"/g) || []).length;
  assert.ok(quickCount < fullCount, 'la versión corta lista menos ejercicios');

  await click('pre:start');
  assert.equal(app.state.active.quickWorkout, true);
  assert.ok(app.state.plan.some((i) => i.priority === 1), 'conserva los ejercicios principales');
  assert.ok(!app.state.plan.some((i) => i.priority === 3), 'elimina los accesorios');

  await click('workout:exit');
  await click('workout:discard');
});

test('Reportar dolor abre sustitución y cambia el ejercicio sin perder lo registrado', async () => {
  await click('workout:open', { workout: 'A' });
  await click('pre:start');

  await click('set:begin');
  await click('log:rir', { value: '3' });
  await click('log:technique', { value: 'good' });
  await click('log:save');
  await click('rest:next');

  const original = app.state.plan[0].exerciseId;
  await click('set:begin');
  await click('log:rir', { value: '2' });
  await click('log:technique', { value: 'pain' });
  await click('log:save');

  assert.equal(app.state.ui.modal?.type, 'substitute');
  assert.equal(app.state.ui.modal.reason, 'pain');

  const alternatives = [...html().matchAll(/data-action="sub:apply" data-value="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(alternatives.length > 0, 'debe ofrecer alternativas reales del mismo patrón');
  assert.ok(!alternatives.includes(original), 'no puede ofrecer el mismo ejercicio que duele');

  await click('sub:apply', { value: alternatives[0] });
  assert.equal(app.state.plan[app.state.active.currentExerciseIndex].exerciseId, alternatives[0]);
  assert.ok(
    app.state.active.loggedExercises.some((e) => e.exerciseId === original && e.sets.length > 0),
    'las series ya hechas del ejercicio original se conservan'
  );

  await click('workout:exit');
  await click('workout:discard');
  assert.equal(app.state.active, null);
});

// ─────────────────────────────────────────────────────────────
// Progreso, datos y ajustes
// ─────────────────────────────────────────────────────────────

test('Progreso dibuja gráficas solo con datos reales ya registrados', async () => {
  await click('go:progress');
  assert.ok(html().includes('Avance del programa'), 'con 3+ sesiones muestra el avance real');
  assert.ok(!html().includes('Constancia'), 'ya no existe la métrica de constancia por calendario');
  assert.ok(html().includes('chart__line'), 'y traza la tendencia real');
  const points = (html().match(/class="chart__dot"/g) || []).length;
  assert.ok(points >= 2, 'los puntos vienen de sesiones reales, no de datos de ejemplo');
});

test('Backup: exporta, valida e importa restaurando el estado', async () => {
  const backup = await repo.exportBackup();
  assert.equal(backup.format, 'forma-backup');
  assert.ok(backup.sessions.length >= 3, 'el backup lleva el historial real');
  assert.equal(repo.validateBackup(backup).valid, true);
  assert.equal(repo.validateBackup({ nope: true }).valid, false, 'un archivo ajeno se rechaza');
  assert.equal(repo.validateBackup(null).valid, false);

  const week = backup.programState.currentProgramWeek;
  const sessions = backup.sessions.length;

  await repo.eraseEverything();
  await app.reload();
  assert.equal(app.state.sessions.length, 0, 'tras borrar no queda historial');

  await repo.importBackup(JSON.parse(JSON.stringify(backup)));
  await app.reload();
  assert.equal(app.state.sessions.length, sessions, 'el historial vuelve completo');
  assert.equal(app.state.program.currentProgramWeek, week, 'y el programa retoma su semana');
});

test('Reiniciar programa conserva el historial; borrar todo lo elimina', async () => {
  const sessionsBefore = app.state.sessions.length;

  await app.resetProgram();
  assert.equal(app.state.program.currentProgramWeek, 1, 'el programa vuelve a la semana 1');
  assert.equal(app.state.sessions.length, sessionsBefore, 'el historial se conserva');
  assert.equal(app.state.program.onboardingCompleted, true, 'no obliga a repetir el onboarding');

  await click('go:settings');
  await click('reset:erase');
  assert.match(html(), /data-action="reset:eraseConfirm"[^>]*disabled/, 'el botón nace bloqueado');

  await click('reset:eraseConfirm'); // sin escribir la palabra: no debe hacer nada
  assert.equal(app.state.sessions.length, sessionsBefore, 'no borra sin confirmación explícita');

  app.state.ui.resetText = 'BORRAR';
  await click('reset:eraseConfirm');
  assert.equal(app.state.sessions.length, 0, 'confirmado: se borra todo');
  assert.ok(html().includes('Tu programa. Sin tener que pensar'), 'vuelve al onboarding');
});

// ─────────────────────────────────────────────────────────────
// Garantía de "ningún botón decorativo"
// ─────────────────────────────────────────────────────────────

test('Cada data-action dibujado tiene un manejador real', async () => {
  const inputHandlers = [onboarding.handleInput, workoutUi.handleInput, progressUi.handleInput, settingsUi.handleInput];

  const handledAsInput = (action) => {
    const target = { dataset: { action }, value: '10', files: [], type: 'number' };
    return inputHandlers.some((handler) => {
      try { return handler(app, target) === true; } catch { return false; }
    });
  };

  const screens = new Set();
  const collect = () => renderedActions().forEach((a) => screens.add(a));

  await completeOnboarding();
  collect();
  await click('go:progress'); collect();
  app.state.ui.measurementDraft = { date: new Date().toISOString() };
  app.render(); collect();
  app.state.ui.measurementDraft = null;
  await click('go:settings'); collect();
  await click('reset:erase'); collect();
  await click('reset:cancel');
  await click('go:pre'); collect();
  await click('pre:start'); collect();
  await click('modal:howto'); collect();
  await click('modal:close');
  await click('modal:substitute'); collect();
  await click('sub:reason', { value: 'dislike' }); collect();
  await click('modal:close');
  await click('set:begin'); collect();
  await click('log:rir', { value: '3' });
  await click('log:technique', { value: 'good' });
  await click('log:save'); collect();
  await click('rest:next');
  await click('go:home'); collect();

  assert.ok(screens.size > 25, `esperaba muchas acciones distintas, hubo ${screens.size}`);

  const orphans = [...screens].filter((action) => !ACTIONS[action] && !handledAsInput(action));
  assert.deepEqual(orphans, [], `acciones sin manejador: ${orphans.join(', ')}`);
});

test('Ningún botón se dibuja sin acción asociada', async () => {
  const inert = [];
  const check = () => {
    for (const button of html().match(/<button[^>]*>/g) || []) {
      if (!button.includes('data-action=')) inert.push(button.slice(0, 80));
    }
  };
  await click('workout:exit'); await click('workout:discard');
  await click('go:home'); check();
  await click('go:progress'); check();
  await click('go:settings'); check();
  await click('go:pre'); check();
  assert.deepEqual(inert, [], `botones inertes encontrados: ${inert.join(' | ')}`);
});
