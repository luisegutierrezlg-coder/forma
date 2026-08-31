/** FORMA — pantalla de inicio. La usuaria nunca debe preguntarse qué toca. */

import { html, raw, relativeDate } from './dom.js';
import { COPY } from '../config/copy.js';
import { WORKOUTS, getPhase, PROGRAM_WEEKS } from '../config/program.js';
import { getWeekProgress } from '../engine/program.js';
import { buildTodayPlan } from '../engine/planner.js';

export function render(state) {
  const { program, sessions, equipment, exerciseStates } = state;
  const c = COPY.home;
  const phase = getPhase(program.currentPhase);
  const progress = getWeekProgress(program);
  const weekDone = Boolean(program.weekJustCompleted);
  const lastSession = sessions[0];

  // Con el programa terminado ya no hay "siguiente entrenamiento" que previsualizar.
  const preview = program.nextWorkout ? buildTodayPlan({
    workoutId: program.nextWorkout,
    programState: program,
    equipment,
    exerciseStates,
    recovery: program.recoveryMode,
  }) : null;
  const workout = program.nextWorkout ? WORKOUTS[program.nextWorkout] : null;

  return html`
    <section class="screen screen--with-nav stack-lg">

      <header class="stack-sm">
        <p class="eyebrow">${program.programCompleted
          ? `Programa completado · ${PROGRAM_WEEKS} semanas`
          : `Semana ${program.currentProgramWeek} · ${phase.label}`}</p>
        <h1>${program.programCompleted
          ? c.programDone
          : (weekDone ? c.weekComplete : `${progress.completed} de ${progress.total} entrenamientos completados`)}</h1>
        <div class="progress-track" role="progressbar" aria-valuenow="${weekDone ? 3 : progress.completed}"
             aria-valuemin="0" aria-valuemax="3">
          <div class="progress-fill" style="width:${weekDone ? 100 : Math.round(progress.ratio * 100)}%"></div>
        </div>
      </header>

      ${state.unitNotice && !state.unitNotice.acknowledged ? raw(unitChangeCard(state)) : raw('')}

      ${state.active ? raw(resumeCard(state, c)) : raw('')}

      ${program.recoveryMode && !state.active ? raw(html`
        <div class="card card--warning stack-sm">
          <p class="eyebrow" style="color:var(--warning)">${c.recoveryTitle}</p>
          <p class="muted">${c.recoveryBody}</p>
        </div>`) : raw('')}

      ${program.programCompleted ? raw(programCompleteBlock(state, c)) : raw('')}

      ${!program.programCompleted && weekDone && !state.active
        ? raw(weekCompleteBlock(state, preview, workout, c)) : raw('')}

      ${!program.programCompleted && !weekDone && !state.active && workout
        ? raw(nextWorkoutCard(preview, workout, c, program)) : raw('')}

      <div class="stack">
        <div class="card card--flat stack-sm">
          <p class="eyebrow">${c.lastWorkout}</p>
          ${lastSession ? raw(html`
            <div class="card-header">
              <h3>${WORKOUTS[lastSession.workoutType].name}</h3>
              <span class="muted">${relativeDate(lastSession.completedAt)}</span>
            </div>
            <p class="tiny">${lastSession.exercises.filter((e) => e.sets.length).length} ejercicios ·
              ${lastSession.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.isCalibration).length, 0)} series
              ${lastSession.wasQuickWorkout ? '· versión de 30 min' : ''}</p>`)
            : raw(html`<p class="muted">${c.noHistory}</p>`)}
        </div>

        <div class="card card--flat stack-sm">
          <p class="eyebrow">${c.nextGoal}</p>
          <p class="muted">${program.programCompleted
            ? 'Programa completado. Puedes seguir entrenando o reiniciar desde Ajustes.'
            : c.completeWeek(program.currentProgramWeek)} · ${program.currentProgramWeek} de ${PROGRAM_WEEKS}</p>
        </div>
      </div>
    </section>`;
}

/**
 * Aviso del cambio de kilos a libras. Aparece una vez, arriba de todo, y
 * explica QUÉ se conservó y QUÉ hay que volver a hacer. No se convierte nada
 * en silencio, así que hay que decirlo con claridad.
 */
function unitChangeCard(state) {
  const c = COPY.unitChange;
  const notice = state.unitNotice;

  return html`
    <div class="card card--warning stack-sm">
      <p class="eyebrow" style="color:var(--warning)">${c.title}</p>
      <p class="muted">${c.body}</p>
      <p class="tiny">${c.whyNoConversion}</p>
      <p class="tiny">${c.whatKept}</p>
      ${notice.invalidatedExercises > 0 ? raw(html`<p class="tiny">${c.whatReset}</p>`) : raw('')}
      <p class="tiny">${c.bodyWeightStaysKg}</p>
      <div class="btn-row">
        <button class="btn btn--secondary" data-action="unit:ack">${c.acknowledge}</button>
        ${notice.needsEquipmentReview ? raw(html`
          <button class="btn" data-action="unit:review">${c.reviewEquipment}</button>`) : raw('')}
      </div>
    </div>`;
}

function resumeCard(state, c) {
  const workout = WORKOUTS[state.active.workoutType];
  return html`
    <div class="card card--accent stack">
      <div class="card-header">
        <div>
          <p class="eyebrow">${c.resumeTitle}</p>
          <h2>${workout.name}</h2>
        </div>
        <span class="pill">${workout.subtitle}</span>
      </div>
      <button class="btn btn--block btn--lg" data-action="workout:resume">${c.resume}</button>
      <button class="btn btn--ghost btn--block" data-action="workout:discard">${c.discard}</button>
    </div>`;
}

function nextWorkoutCard(preview, workout, c, program) {
  return html`
    <div class="card stack">
      <p class="eyebrow">${COPY.home.nextLabel}</p>
      <div class="card-header">
        <div>
          <h2>${workout.name}</h2>
          <p class="muted">${workout.subtitle}</p>
        </div>
        ${program.recoveryMode ? raw('<span class="pill pill--quick">Recuperación</span>') : raw('')}
      </div>
      <p class="muted">${COPY.pre.duration(preview.estimatedMinutes)} · ${COPY.pre.exercises(preview.plan.length)}</p>
      <button class="btn btn--block btn--lg" data-action="workout:open" data-workout="${workout.id}">${c.start}</button>
    </div>`;
}

/**
 * Programa terminado. Aquí NO se ofrece ninguna sesión principal: el programa
 * son 36 sesiones y ya están hechas. Para volver a empezar hay que reiniciar
 * a mano desde Ajustes; la app no arranca un segundo programa por su cuenta.
 */
function programCompleteBlock(state, c) {
  const showBonus = state.settings.optionalDayEnabled !== false;

  return html`
    <div class="card card--accent stack">
      <div class="card-header">
        <h2>${c.programDone} ✓</h2>
        <span class="pill">36 / 36</span>
      </div>
      <p class="muted">${c.programDoneBody}</p>
      <button class="btn btn--block btn--lg" data-action="go:progress">${c.seeSummary}</button>
      <button class="btn btn--ghost btn--block" data-action="go:settings">Reiniciar programa</button>
    </div>

    ${showBonus ? raw(html`
      <div class="card card--flat stack-sm">
        <p class="eyebrow">${c.somethingElse}</p>
        <p class="tiny">${c.programDoneOptional}</p>
        <button class="btn btn--secondary btn--block" data-action="workout:open" data-workout="D">
          Hacer sesión opcional
        </button>
      </div>`) : raw('')}`;
}

function weekCompleteBlock(state, preview, workout, c) {
  const showBonus = state.settings.optionalDayEnabled !== false;
  const bonus = WORKOUTS.D;

  return html`
    <div class="card card--accent stack">
      <div class="card-header">
        <h2>${c.weekComplete} ✓</h2>
        <span class="pill">${c.weekCompleteRatio}</span>
      </div>
      <button class="btn btn--block btn--lg" data-action="workout:open" data-workout="A">
        Empezar semana ${state.program.currentProgramWeek}
      </button>
    </div>

    ${showBonus ? raw(html`
      <div class="card stack">
        <p class="eyebrow">${c.somethingElse}</p>
        <div class="card-header">
          <div>
            <h3>${bonus.name}</h3>
            <p class="muted">30–40 min · ${bonus.slots.length} ejercicios + cardio suave</p>
          </div>
          <span class="pill pill--optional">${c.optional}</span>
        </div>
        <p class="tiny">${c.optionalNote}</p>
        <button class="btn btn--secondary btn--block" data-action="workout:open" data-workout="D">Hacer sesión opcional</button>
      </div>`) : raw('')}`;
}
