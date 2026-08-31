/**
 * FORMA — controlador de la aplicación.
 *
 * Mantiene el estado, enruta las pantallas y persiste después de cada acción
 * significativa. La lógica de ENTRENAMIENTO no vive aquí: vive en
 * src/engine/*, que es puro y testeable sin navegador.
 */

import { $, onAction, formatClock, vibrate, toast, html, raw } from './ui/dom.js';
import { COPY } from './config/copy.js';
import { getExercise } from './config/program.js';
import * as repo from './data/repositories.js';
import { advanceProgram } from './engine/program.js';
import { detectSessionFatigueSignal, shouldEnterRecoveryMode } from './engine/fatigue.js';
import { buildTodayPlan } from './engine/planner.js';
import { getStartingLoad } from './engine/loads.js';
import { needsCalibration } from './engine/calibration.js';
import { deserializeActiveWorkout, restSecondsRemaining } from './engine/session.js';

import * as onboarding from './ui/onboarding.js';
import * as home from './ui/home.js';
import * as workout from './ui/workout.js';
import * as progress from './ui/progress.js';
import * as settings from './ui/settings.js';

const root = document.getElementById('app');

const app = {
  state: {
    route: 'home',
    profile: null,
    equipment: null,
    program: null,
    settings: { optionalDayEnabled: true },
    exerciseStates: {},
    sessions: [],
    measurements: [],
    photos: [],
    unitNotice: null,
    active: null,
    plan: null,
    ui: { modal: null, workoutView: null, pending: null, draftSet: null },
  },
  timerHandle: null,
};

// ─────────────────────────────────────────────────────────────
// Carga y persistencia
// ─────────────────────────────────────────────────────────────

app.load = async function load() {
  // Antes de leer nada: migrar si los datos vienen de la versión en kilos.
  try {
    await repo.runPendingMigrations();
  } catch (error) {
    console.error('[FORMA] Falló la migración de unidades:', error);
  }

  const [profile, equipment, program, appSettings, exerciseStates, sessions, measurements, photos, activeRaw] =
    await Promise.all([
      repo.getProfile(), repo.getEquipment(), repo.getProgramState(), repo.getSettings(),
      repo.getExerciseStateMap(), repo.getSessions(), repo.getMeasurements(), repo.getPhotos(),
      repo.getActiveWorkout(),
    ]);

  app.state.unitNotice = await repo.getUnitNotice();

  Object.assign(app.state, {
    profile, equipment, program, settings: appSettings, exerciseStates, sessions, measurements, photos,
    active: deserializeActiveWorkout(activeRaw),
  });

  if (!program.onboardingCompleted || !equipment) {
    app.state.route = 'onboarding';
    app.state.ui.onboarding = onboarding.initOnboardingDraft();
  } else if (app.state.active) {
    await app.rebuildPlanForActive();
    app.state.route = 'home';
  }
};

app.reload = async function reload() {
  await app.load();
  app.render();
};

app.persistActive = () => repo.saveActiveWorkout(app.state.active);
app.clearActive = () => repo.clearActiveWorkout();
app.saveProgram = () => repo.saveProgramState(app.state.program);
app.saveEquipmentState = () => repo.saveEquipment(app.state.equipment);
app.saveSettingsState = () => repo.saveSettings(app.state.settings);

app.addMeasurement = async function addMeasurement(measurement) {
  await repo.saveMeasurement(measurement);
  app.state.measurements = await repo.getMeasurements();
};

// Las fotos van a su propio almacén, aparte de las mediciones y fuera del backup.
app.addPhoto = async function addPhoto(photo) {
  await repo.savePhoto(photo);
  app.state.photos = await repo.getPhotos();
};

app.removePhoto = async function removePhoto(id) {
  await repo.deletePhoto(id);
  app.state.photos = await repo.getPhotos();
};

app.saveExerciseCalibration = async function saveExerciseCalibration(exerciseId, load) {
  const previous = app.state.exerciseStates[exerciseId] || {};
  const next = {
    ...previous,
    exerciseId,
    calibrated: true,
    currentWorkingLoad: load,
    nextRecommendedLoad: load,
    startingLoad: previous.startingLoad || load,
  };
  await repo.saveExerciseState(next);
  app.state.exerciseStates[exerciseId] = next;
};

app.saveExerciseProgression = async function saveExerciseProgression(exerciseId, next) {
  const merged = { ...app.state.exerciseStates[exerciseId], ...next };
  await repo.saveExerciseState(merged);
  app.state.exerciseStates[exerciseId] = merged;
};

// ─────────────────────────────────────────────────────────────
// Plan
// ─────────────────────────────────────────────────────────────

app.rebuildPlanForActive = async function rebuildPlanForActive() {
  const active = app.state.active;
  if (!active) return;
  const built = buildTodayPlan({
    workoutId: active.workoutType,
    programState: { ...app.state.program, currentProgramWeek: active.programWeek, currentPhase: active.phase },
    equipment: app.state.equipment,
    exerciseStates: app.state.exerciseStates,
    quick: active.quickWorkout,
    recovery: active.recoveryWorkout,
    sessionSubstitutions: active.sessionSubstitutions || {},
  });

  // El plan debe seguir la forma exacta de loggedExercises: si hubo una
  // sustitución con series ya registradas, hay una entrada de más.
  app.state.plan = active.loggedExercises.map((entry, index) => {
    const match = built.plan.find((p) => p.exerciseId === entry.exerciseId)
      || built.plan[Math.min(index, built.plan.length - 1)];
    const exercise = getExercise(entry.exerciseId);
    const state = app.state.exerciseStates[entry.exerciseId];
    return {
      ...match,
      slotId: entry.slotId,
      exerciseId: entry.exerciseId,
      exercise,
      repMin: entry.repMin ?? match.repMin,
      repMax: entry.repMax ?? match.repMax,
      sets: active.setsPlanned?.[entry.slotId] ?? match.sets,
      load: active.loadOverrides?.[entry.slotId]
        || state?.nextRecommendedLoad || state?.currentWorkingLoad
        || getStartingLoad(exercise, app.state.equipment),
      needsCalibration: !(active.calibration?.[entry.slotId]?.done ?? true),
      previousTotalReps: state?.previousTotalReps,
      targetTotalReps: state?.targetTotalReps,
    };
  });
};

app.rebuildPlanItem = async function rebuildPlanItem(index, exerciseId) {
  const item = app.state.plan[index];
  const exercise = getExercise(exerciseId);
  const state = app.state.exerciseStates[exerciseId];
  return {
    ...item,
    exerciseId,
    exercise,
    load: state?.nextRecommendedLoad || state?.currentWorkingLoad || getStartingLoad(exercise, app.state.equipment),
    needsCalibration: needsCalibration(state, exercise),
    previousTotalReps: state?.previousTotalReps,
    targetTotalReps: state?.targetTotalReps,
    returnReason: null,
  };
};

// ─────────────────────────────────────────────────────────────
// Ciclo de vida de la sesión
// ─────────────────────────────────────────────────────────────

app.completeOnboarding = async function completeOnboarding(equipment) {
  await repo.saveEquipment(equipment);
  const program = { ...app.state.program, onboardingCompleted: true, programStartDate: new Date().toISOString() };
  await repo.saveProgramState(program);
  app.state.equipment = equipment;
  app.state.program = program;
  app.state.route = 'home';
  app.render();
};

app.completeSession = async function completeSession(session, previousSnapshot) {
  // Evita registrar dos veces la misma sesión (doble toque, doble pestaña).
  if (app.state.sessions.some((s) => s.id === session.id)) {
    toast(COPY.errors.duplicateComplete);
    return { weekCompleted: false };
  }

  // Última línea de defensa: si el programa ya terminó, una sesión principal
  // no se registra ni mueve el contador. La opcional D sí puede registrarse.
  if (app.state.program.programCompleted && session.workoutType !== 'D') {
    toast(COPY.home.programDoneBody);
    await repo.clearActiveWorkout();
    return { weekCompleted: false, blocked: true };
  }

  const ranges = Object.fromEntries(
    session.exercises.map((e) => [e.exerciseId, { repMin: e.repMin ?? 8, repMax: e.repMax ?? 12 }])
  );
  const { signal } = detectSessionFatigueSignal(session, previousSnapshot, ranges);
  session.fatigueSignal = signal;

  await repo.saveSession(session);
  app.state.sessions = await repo.getSessions();

  const { state: nextProgram, weekCompleted } = advanceProgram(app.state.program, session.workoutType);
  nextProgram.recoveryMode = session.workoutType === 'D'
    ? nextProgram.recoveryMode
    : shouldEnterRecoveryMode(app.state.sessions);

  app.state.program = nextProgram;
  await repo.saveProgramState(nextProgram);
  await repo.clearActiveWorkout();
  app.state.exerciseStates = await repo.getExerciseStateMap();

  return { weekCompleted };
};

app.resetProgram = async function resetProgram() {
  await repo.resetProgramKeepHistory();
  await app.reload();
};

app.eraseAll = async function eraseAll() {
  await repo.eraseEverything();
  app.state.ui.resetConfirm = false;
  await app.reload();
};

// ─────────────────────────────────────────────────────────────
// Render
// ─────────────────────────────────────────────────────────────

const SCREENS = {
  onboarding: onboarding.render,
  home: home.render,
  pre: workout.renderPre,
  workout: workout.renderWorkout,
  complete: workout.renderComplete,
  progress: progress.render,
  settings: settings.render,
};

const TABS = [
  { route: 'home', label: COPY.nav.home, icon: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z' },
  { route: 'pre', label: COPY.nav.train, icon: 'M4 9v6M20 9v6M7 6v12M17 6v12M7 12h10' },
  { route: 'progress', label: COPY.nav.progress, icon: 'M4 19h16M7 16V9M12 16V5M17 16v-4' },
  { route: 'settings', label: COPY.nav.settings, icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 12h2m12 0h2M12 4v2m0 12v2' },
];

function renderTabs(state) {
  if (['onboarding', 'workout'].includes(state.route)) return '';
  return html`
    <nav class="tabbar" aria-label="Navegación principal">
      ${raw(TABS.map((tab) => html`
        <button class="tabbar__item ${state.route === tab.route ? 'is-active' : ''}"
                data-action="go:${tab.route}" aria-current="${state.route === tab.route ? 'page' : 'false'}">
          <svg class="tabbar__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="${tab.icon}"/>
          </svg>
          <span>${tab.label}</span>
        </button>`).join(''))}
    </nav>`;
}

app.render = function render() {
  const state = app.state;
  try {
    const screen = SCREENS[state.route] || SCREENS.home;
    root.innerHTML = screen(state) + renderTabs(state) + workout.renderModal(state);
  } catch (error) {
    console.error('[FORMA] Error al dibujar la pantalla:', error);
    root.innerHTML = html`
      <section class="screen stack">
        <h1>${COPY.errors.genericTitle}</h1>
        <p class="muted">${COPY.errors.generic}</p>
        <button class="btn btn--block" data-action="go:home">Volver al inicio</button>
      </section>`;
  }

  if (state.route === 'workout' && state.ui.workoutView === 'rest') app.startTimerLoop();
  else app.stopTimerLoop();
};

// ─────────────────────────────────────────────────────────────
// Temporizador
// ─────────────────────────────────────────────────────────────

app.startTimerLoop = function startTimerLoop() {
  if (app.timerHandle) return;
  let alerted = false;

  app.timerHandle = setInterval(() => {
    const active = app.state.active;
    if (!active || app.state.ui.workoutView !== 'rest') return app.stopTimerLoop();

    const remaining = restSecondsRemaining(active);
    const valueNode = $('[data-timer-value]');
    const barNode = $('[data-timer-bar]');
    if (valueNode) valueNode.textContent = formatClock(remaining);
    if (barNode) {
      const total = active.restTimerTotalSeconds || 1;
      barNode.style.width = `${Math.max(0, Math.round((remaining / total) * 100))}%`;
    }

    if (remaining <= 0 && !alerted) {
      alerted = true;
      vibrate();
      app.render(); // cambia la etiqueta a "Descanso terminado"
    }
  }, 1000);
};

app.stopTimerLoop = function stopTimerLoop() {
  if (app.timerHandle) {
    clearInterval(app.timerHandle);
    app.timerHandle = null;
  }
};

// ─────────────────────────────────────────────────────────────
// Acciones
// ─────────────────────────────────────────────────────────────

const ACTIONS = {
  ...onboarding.actions,
  ...workout.actions,
  ...progress.actions,
  ...settings.actions,

  'unit:ack': async (a) => {
    await repo.acknowledgeUnitNotice();
    a.state.unitNotice = await repo.getUnitNotice();
    a.render();
  },

  'unit:review': async (a) => {
    await repo.acknowledgeUnitNotice();
    a.state.unitNotice = await repo.getUnitNotice();
    a.state.route = 'settings';
    a.render();
  },

  'go:home': (a) => { a.state.route = 'home'; a.state.ui.modal = null; a.render(); },
  'go:progress': (a) => { a.state.route = 'progress'; a.render(); },
  'go:settings': (a) => { a.state.route = 'settings'; a.render(); },
  'go:pre': (a) => {
    if (a.state.active) return ACTIONS['workout:resume'](a);
    // Programa terminado: no hay siguiente entrenamiento que preparar.
    // La pestaña lleva al resumen en vez de romperse con un plan vacío.
    if (a.state.program.programCompleted || !a.state.program.nextWorkout) {
      a.state.route = 'home';
      a.render();
      return;
    }
    a.state.ui.pending = { workoutId: a.state.program.nextWorkout, quick: false, energy: 'normal' };
    a.state.route = 'pre';
    a.render();
  },
};

onAction(root, 'click', (action, target, event) => {
  const handler = ACTIONS[action];
  if (!handler) return;
  if (target.tagName === 'BUTTON' || target.classList.contains('option')) event.preventDefault();
  Promise.resolve(handler(app, target, event)).catch((error) => {
    console.error('[FORMA] Error en la acción', action, error);
    toast(COPY.errors.generic);
  });
});

const INPUT_HANDLERS = [onboarding.handleInput, workout.handleInput, progress.handleInput, settings.handleInput];

for (const eventName of ['input', 'change']) {
  root.addEventListener(eventName, (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    for (const handler of INPUT_HANDLERS) {
      try {
        if (handler(app, target)) return;
      } catch (error) {
        console.error('[FORMA] Error leyendo un campo:', error);
      }
    }
  });
}

// Al volver a primer plano, el temporizador puede haber vencido: repintamos.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && app.state.route === 'workout') app.render();
});

// ─────────────────────────────────────────────────────────────
// Arranque
// ─────────────────────────────────────────────────────────────

(async function start() {
  try {
    await app.load();
  } catch (error) {
    console.error('[FORMA] No se pudo cargar el estado:', error);
    app.state.route = 'home';
  }
  app.render();

  if ('serviceWorker' in navigator) {
    // Ruta relativa a la página: funciona igual en la raíz que en un
    // subdirectorio de GitHub Pages (usuario.github.io/forma/).
    navigator.serviceWorker
      .register(new URL('sw.js', document.baseURI))
      .catch((error) => console.warn('[FORMA] Service worker no registrado:', error));
  }
})();

window.addEventListener('error', (event) => console.error('[FORMA]', event.error));
window.addEventListener('unhandledrejection', (event) => console.error('[FORMA]', event.reason));

// Exportado únicamente para las pruebas de integración: permite verificar que
// cada `data-action` que se dibuja en pantalla tiene un manejador real, que es
// la garantía de "ningún botón decorativo" de la especificación.
export { app, ACTIONS };
