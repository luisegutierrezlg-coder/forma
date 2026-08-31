/** FORMA — modo entrenamiento. Todo el estado vive en datos serializables. */

import { html, raw, toast, vibrate, formatClock, uid } from './dom.js';
import { COPY, PROGRESSION_MESSAGES, CALIBRATION_MESSAGES, RETURN_MESSAGES } from '../config/copy.js';
import { WORKOUTS, CARDIO_OPTIONS, getExercise } from '../config/program.js';
import { renderExerciseMedia } from './media.js';
import {
  formatLoad, formatLoadShort, calculateBarbellPlateSetup, buildWarmupSets,
  loadMagnitude, fmtLb,
} from '../engine/loads.js';
import { calculateNextPrescription, summarizeSets, suggestIntraSessionAdjustment, isPersonalBest } from '../engine/progression.js';
import { calculateCalibrationAdjustment, CALIBRATION_REPS, MAX_CALIBRATION_ATTEMPTS } from '../engine/calibration.js';
import { resolveSubstitutions, substitutionScope, SUBSTITUTION_REASONS } from '../engine/substitutions.js';
import { buildTodayPlan, targetRepsForSet } from '../engine/planner.js';
import {
  evaluateBarbellTransition, acceptBarbellTransition, declineBarbellTransition, HIP_THRUST_SLOT,
} from '../engine/barbellTransition.js';
import {
  createActiveWorkout, appendSet, undoLastSet, editSet, plannedSetCount,
  sideLabel, startRestTimer, addRestTime, clearRestTimer, restSecondsRemaining,
  sessionDurationSeconds, isWorkoutFinished,
} from '../engine/session.js';

// ─────────────────────────────────────────────────────────────
// PANTALLA PREVIA
// ─────────────────────────────────────────────────────────────

export function renderPre(state) {
  const c = COPY.pre;
  const { workoutId, quick, energy } = state.ui.pending;
  const workout = WORKOUTS[workoutId];
  const preview = buildTodayPlan({
    workoutId,
    programState: state.program,
    equipment: state.equipment,
    exerciseStates: state.exerciseStates,
    quick,
    recovery: state.program.recoveryMode && workoutId !== 'D',
  });
  state.ui.preview = preview;

  const cardio = CARDIO_OPTIONS.filter((o) => state.equipment[o.key]).map((o) => o.label).join(' · ');

  // Propuesta de cambio a barra: sólo en los días que incluyen el hip thrust,
  // sólo si hay un motivo práctico, y sólo una vez.
  const barbellOffer = preview.plan.some((i) => i.slotId === HIP_THRUST_SLOT)
    ? evaluateBarbellTransition({
        programState: state.program,
        exerciseStates: state.exerciseStates,
        equipment: state.equipment,
      })
    : { offer: false, reason: null };

  return html`
    <section class="screen screen--with-nav stack-lg">
      <button class="btn btn--ghost" data-action="go:home" style="align-self:flex-start">← Inicio</button>

      <header class="stack-sm">
        <h1>${workout.name}</h1>
        <p class="muted">${workout.subtitle}</p>
        <p class="muted">${c.duration(preview.estimatedMinutes)} · ${c.exercises(preview.plan.length)}
          ${workout.optional ? ' · OPCIONAL' : ''}</p>
      </header>

      ${barbellOffer.offer ? raw(html`
        <div class="card card--accent stack-sm">
          <p class="eyebrow">${c.barbellOfferTitle}</p>
          <p class="muted">${c.barbellOfferReason[barbellOffer.reason]}</p>
          <p class="tiny">${c.barbellOfferNote}</p>
          <div class="btn-row">
            <button class="btn btn--secondary" data-action="bb:decline">${c.barbellOfferDecline}</button>
            <button class="btn" data-action="bb:accept">${c.barbellOfferAccept}</button>
          </div>
        </div>`) : raw('')}

      <div class="card card--sunken stack-sm">
        <p class="eyebrow">${c.warmup}</p>
        <p class="muted">${c.warmupBody}</p>
        ${cardio ? raw(html`<p class="tiny">Disponible: ${cardio}</p>`) : raw('')}
      </div>

      <div class="stack">
        <p class="eyebrow">${c.energy}</p>
        <div class="scale">
          ${raw(['low', 'normal', 'high'].map((key) => html`
            <button class="scale__btn" style="font-size:15px" data-action="pre:energy" data-value="${key}"
                    aria-pressed="${energy === key ? 'true' : 'false'}">${c.energyOptions[key]}</button>`).join(''))}
        </div>
        <p class="tiny">${c.energyNote}</p>
      </div>

      ${workoutId === 'D' ? raw('') : raw(html`
        <button class="option" data-action="pre:quick" aria-pressed="${quick ? 'true' : 'false'}">
          <span>
            <span class="option__label">${c.quick}</span>
            <span class="option__hint">${quick ? c.quickOn : 'Conserva los ejercicios principales'}</span>
          </span>
          <span class="option__check">✓</span>
        </button>`)}

      <div class="stack-sm">
        <p class="eyebrow">${c.plan}</p>
        <div class="card card--flat">
          ${raw(preview.plan.map((item, i) => html`
            <div class="log-row">
              <span class="log-row__name">${i + 1}. ${item.exercise.shortName}</span>
              <span class="log-row__detail">${item.sets} × ${item.repMin}–${item.repMax}${item.exercise.perSide ? ' /lado' : ''}</span>
            </div>`).join(''))}
        </div>
        ${preview.removedSlots.length ? raw(html`<p class="tiny">Se recortó a lo esencial para caber en 30 minutos. Cuenta igual.</p>`) : raw('')}
      </div>

      ${workout.optional ? raw(html`
        <div class="card card--sunken">
          <p class="muted">Después: 10–15 min suaves en ${cardio || 'la máquina que prefieras'}. Sin exigirte.</p>
        </div>`) : raw('')}

      <button class="btn btn--block btn--lg" data-action="pre:start">${c.start}</button>
    </section>`;
}

// ─────────────────────────────────────────────────────────────
// MODO ENTRENAMIENTO
// ─────────────────────────────────────────────────────────────

export function renderWorkout(state) {
  const { active, plan } = state;
  if (!active || !plan) return html`<section class="screen"><p>${COPY.errors.generic}</p></section>`;

  if (isWorkoutFinished(active, plan)) return renderFinishPrompt(state);

  const view = state.ui.workoutView;
  if (view === 'rest') return renderRest(state);
  if (view === 'log') return renderLog(state);
  return renderExercise(state);
}

function currentItem(state) {
  return state.plan[state.active.currentExerciseIndex];
}

function currentLogged(state) {
  return state.active.loggedExercises[state.active.currentExerciseIndex];
}

/** Carga vigente del ejercicio actual (puede haber cambiado durante la sesión). */
function currentLoad(state) {
  const item = currentItem(state);
  return state.active.loadOverrides?.[item.slotId] || item.load;
}

function calibrationState(state) {
  const item = currentItem(state);
  return state.active.calibration?.[item.slotId] || { attempt: 1, done: !item.needsCalibration };
}

function workingSetsDone(state) {
  return currentLogged(state).sets.filter((s) => !s.isCalibration).length;
}

const exitBar = (title) => html`
  <div class="card-header" style="align-items:center">
    <button class="btn btn--ghost" data-action="workout:exit" style="margin-left:-12px">← ${COPY.workout.exit}</button>
    <span class="tiny">${title}</span>
  </div>`;

// ── Pantalla de ejercicio ───────────────────────────────────

/**
 * El número de la carga es el elemento más grande de la pantalla, pero
 * "Peso corporal" o "2 × 47.5 lb" no caben a 60px en un iPhone SE. Bajamos
 * un escalón de tamaño según lo largo que sea el texto.
 */
function loadSizeClass(text) {
  if (text.length > 10) return 'load-display__load load-display__load--sm';
  if (text.length > 7) return 'load-display__load load-display__load--md';
  return 'load-display__load';
}

function renderExercise(state) {
  const c = COPY.workout;
  const { active, plan } = state;
  const item = currentItem(state);
  const exercise = item.exercise;
  const logged = currentLogged(state);
  const load = currentLoad(state);
  const calibration = calibrationState(state);
  const isCalibrating = !calibration.done;
  const totalSets = plannedSetCount(item);
  const doneSets = logged.sets.filter((s) => !s.isCalibration).length;
  const setNumber = Math.min(totalSets, doneSets + 1);
  const side = sideLabel(item, doneSets);

  const barbellSetup = load.type === 'barbell'
    ? calculateBarbellPlateSetup(load.totalLb, state.equipment.barbellWeightLb, state.equipment.availablePlateWeightsLb)
    : null;

  const isFirstExerciseFirstSet = active.currentExerciseIndex === 0 && logged.sets.length === 0;
  const warmups = isFirstExerciseFirstSet && !isCalibrating ? buildWarmupSets(load, state.equipment, exercise) : [];

  const coachMessage = logged.sets.length === 0 ? coachLine(state, item) : null;

  return html`
    <section class="screen stack">
      ${raw(exitBar(c.exerciseOf(active.currentExerciseIndex + 1, plan.length)))}

      <div class="dots">
        ${raw(plan.map((_, i) => `<span class="dot ${i < active.currentExerciseIndex ? 'is-done' : i === active.currentExerciseIndex ? 'is-current' : ''}"></span>`).join(''))}
      </div>

      <h1>${exercise.name}</h1>
      ${raw(renderExerciseMedia(exercise))}

      ${isCalibrating ? raw(html`
        <div class="card card--accent stack-sm">
          <p class="eyebrow">${c.calibrationTitle}</p>
          <p class="muted">${c.calibrationBody}</p>
          <p class="tiny">${c.calibrationSet(calibration.attempt)}</p>
        </div>`) : raw('')}

      ${coachMessage ? raw(html`<div class="card card--sunken"><p class="muted">${coachMessage}</p></div>`) : raw('')}

      <div class="load-display">
        <p class="eyebrow">${isCalibrating ? 'Serie de prueba' : c.setOf(setNumber, totalSets)}</p>
        <div class="${loadSizeClass(formatLoad(load))}">${formatLoad(load)}</div>
        <div class="load-display__reps">${isCalibrating
          ? `~${CALIBRATION_REPS} reps`
          : (exercise.perSide ? c.repsPerSide(item.repMin, item.repMax) : c.reps(item.repMin, item.repMax))}</div>
        ${side ? raw(html`<span class="load-display__side">${side}</span>`) : raw('')}
      </div>

      ${barbellSetup ? raw(html`
        <div class="card card--sunken stack-sm">
          <p class="eyebrow">${c.plateSetup}</p>
          <div class="log-row"><span class="log-row__name">${c.barLabel}</span>
            <span class="log-row__detail">${fmtLb(barbellSetup.barLb)} lb</span></div>
          <div class="log-row"><span class="log-row__name">${c.perSideLabel}</span>
            <span class="log-row__detail">${barbellSetup.perSide.length
              ? barbellSetup.perSide.map((p) => `${fmtLb(p)}`).join(' + ') + ' lb'
              : 'sin discos'}</span></div>
          ${!barbellSetup.exact ? raw(html`
            <p class="tiny">${c.plateInexact(fmtLb(barbellSetup.achievableTotal))}</p>`) : raw('')}
        </div>`) : raw('')}

      ${warmups.length ? raw(html`
        <div class="card card--flat stack-sm">
          <p class="eyebrow">${c.warmupSets}</p>
          ${raw(warmups.map((w) => html`
            <div class="log-row"><span class="log-row__name">${formatLoad(w.load)}</span>
              <span class="log-row__detail">× ${w.reps}</span></div>`).join(''))}
          <p class="tiny">${c.warmupNote}</p>
        </div>`) : raw('')}

      <div class="card card--flat stack-sm">
        ${raw(exercise.cues.slice(0, 3).map((cue) => html`<p class="muted">· ${cue}</p>`).join(''))}
      </div>

      <div class="btn-row">
        <button class="btn btn--secondary" data-action="modal:howto">${c.howTo}</button>
        <button class="btn btn--secondary" data-action="modal:substitute">${c.change}</button>
      </div>

      <button class="btn btn--block btn--lg" data-action="set:begin">${c.done}</button>

      ${logged.sets.length ? raw(loggedSetsBlock(logged, c)) : raw('')}

      <button class="btn btn--ghost btn--block" data-action="exercise:skip">${c.skip}</button>
    </section>`;
}

function loggedSetsBlock(logged, c) {
  return html`
    <div class="card card--flat stack-sm">
      <p class="eyebrow">${c.loggedSets}</p>
      ${raw(logged.sets.map((s, i) => html`
        <div class="log-row">
          <span class="log-row__name">${s.isCalibration ? 'Prueba' : `Serie ${i + 1}`}</span>
          <span class="log-row__detail">${formatLoadShort(s.load)} · ${s.reps} reps
            <button class="btn btn--ghost" style="min-height:32px;padding:0 8px"
                    data-action="set:edit" data-index="${i}">${c.edit}</button></span>
        </div>`).join(''))}
    </div>`;
}

/** Línea de la entrenadora al empezar un ejercicio. */
function coachLine(state, item) {
  const messages = [];
  if (item.returnReason && RETURN_MESSAGES[item.returnReason]) {
    messages.push(RETURN_MESSAGES[item.returnReason]());
  }
  const stateForExercise = state.exerciseStates[item.exerciseId];
  if (stateForExercise?.lastReason && PROGRESSION_MESSAGES[stateForExercise.lastReason]) {
    messages.push(PROGRESSION_MESSAGES[stateForExercise.lastReason]({
      load: formatLoad(item.load),
      reps: item.targetTotalReps,
    }));
  }
  if (state.active.recoveryWorkout) messages.push('Sesión de recuperación: hoy no buscamos marcas.');
  return messages.join(' ');
}

// ── Registro de la serie ────────────────────────────────────

function renderLog(state) {
  const c = COPY.workout;
  const item = currentItem(state);
  const draft = state.ui.draftSet;
  const calibration = calibrationState(state);
  const isCalibrating = !calibration.done;
  const showRirHelp = ['learn', 'build'].includes(state.program.currentPhase);

  return html`
    <section class="screen stack-lg">
      ${raw(exitBar(item.exercise.name))}

      <div class="stack">
        <p class="eyebrow">${c.repsQuestion}</p>
        <div class="stepper">
          <button class="stepper__btn" data-action="log:reps" data-delta="-1" aria-label="Una repetición menos">−</button>
          <input class="stepper__value" type="number" inputmode="numeric" min="0" max="99"
                 value="${draft.reps}" data-action="log:repsInput" aria-label="${c.repsQuestion}">
          <button class="stepper__btn" data-action="log:reps" data-delta="1" aria-label="Una repetición más">+</button>
        </div>
      </div>

      <div class="stack">
        <p class="eyebrow">${isCalibrating ? c.calibrationRepsQuestion : c.rirQuestion}</p>
        <div class="scale">
          ${raw([0, 1, 2, 3, 4].map((value) => html`
            <button class="scale__btn" data-action="log:rir" data-value="${value}"
                    aria-pressed="${draft.rir === value ? 'true' : 'false'}">${value === 4 ? '4+' : value}</button>`).join(''))}
        </div>
        ${showRirHelp && draft.rir != null ? raw(html`<p class="tiny">${COPY.rirHelp[draft.rir]}</p>`) : raw('')}
      </div>

      <div class="stack">
        <p class="eyebrow">${c.techniqueQuestion}</p>
        <div class="stack-sm">
          ${raw(['good', 'degraded', 'pain'].map((value) => html`
            <button class="option" data-action="log:technique" data-value="${value}"
                    aria-pressed="${draft.technique === value ? 'true' : 'false'}">
              <span class="option__label">${COPY.technique[value]}</span><span class="option__check">✓</span>
            </button>`).join(''))}
        </div>
      </div>

      <button class="btn btn--block btn--lg" data-action="log:save"
              ${draft.rir == null || !draft.technique ? 'disabled' : ''}>${c.save}</button>
      <button class="btn btn--ghost btn--block" data-action="log:cancel">${COPY.common.cancel}</button>
    </section>`;
}

// ── Descanso ────────────────────────────────────────────────

function renderRest(state) {
  const c = COPY.workout;
  const { active } = state;
  const remaining = restSecondsRemaining(active);
  const total = active.restTimerTotalSeconds || 1;
  const item = currentItem(state);
  const finished = isWorkoutFinished(active, state.plan);
  const nextItem = finished ? null : currentItem(state);
  const logged = finished ? null : currentLogged(state);
  const doneSets = logged ? logged.sets.filter((s) => !s.isCalibration).length : 0;
  const totalSets = nextItem ? plannedSetCount(nextItem) : 0;

  return html`
    <section class="screen stack-lg">
      ${raw(exitBar(item ? item.exercise.name : ''))}

      <div class="timer">
        <p class="timer__label">${remaining > 0 ? c.rest : c.restDone}</p>
        <div class="timer__value" data-timer-value>${formatClock(remaining)}</div>
        <div class="timer__ring"><span data-timer-bar style="width:${Math.round((remaining / total) * 100)}%"></span></div>
      </div>

      <div class="btn-row">
        <button class="btn btn--secondary" data-action="rest:add">${c.addTime}</button>
        <button class="btn btn--secondary" data-action="rest:skip">${c.skipRest}</button>
      </div>

      ${nextItem ? raw(html`
        <div class="card card--sunken stack-sm">
          <p class="eyebrow">Sigue</p>
          <h3>${nextItem.exercise.shortName}</h3>
          <p class="muted">${doneSets >= totalSets ? 'Siguiente ejercicio' : `Serie ${doneSets + 1} de ${totalSets}`} ·
            ${formatLoad(currentLoad(state))}</p>
        </div>`) : raw('')}

      <button class="btn btn--block btn--lg" data-action="rest:next">
        ${finished ? c.finish : c.nextExercise}
      </button>
      <button class="btn btn--ghost btn--block" data-action="set:undo">${c.undo}</button>
    </section>`;
}

function renderFinishPrompt(state) {
  return html`
    <section class="screen stack-lg" style="padding-top:12vh">
      <h1>Último paso</h1>
      <p class="muted">Terminaste todos los ejercicios de hoy.</p>
      <button class="btn btn--block btn--lg" data-action="workout:finish">${COPY.workout.finish}</button>
    </section>`;
}

// ── Pantalla de fin ─────────────────────────────────────────

export function renderComplete(state) {
  const c = COPY.complete;
  const result = state.ui.completed;
  if (!result) return html`<section class="screen"><p>${COPY.errors.generic}</p></section>`;

  const { session, lines, weekCompleted } = result;
  const minutes = Math.max(1, Math.round((session.durationSeconds || 0) / 60));
  const effectiveSets = session.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.isCalibration).length, 0);
  const exerciseCount = session.exercises.filter((e) => e.sets.length).length;

  return html`
    <section class="screen screen--with-nav stack-lg">
      <div class="stack-sm" style="padding-top:6vh">
        <h1>${c.title} ✓</h1>
        <p class="muted">${c.minutes(minutes)} · ${c.summary(exerciseCount, effectiveSets)}</p>
        ${session.wasQuickWorkout ? raw(html`<span class="pill pill--quick">${c.quickNote}</span>`) : raw('')}
        ${session.wasRecoveryWorkout ? raw(html`<span class="pill">${c.recoveryNote}</span>`) : raw('')}
        ${weekCompleted ? raw(html`<p class="muted">${c.weekDone}</p>`) : raw('')}
      </div>

      <div class="card stack-sm">
        <p class="eyebrow">${c.today}</p>
        ${raw(lines.map((line) => html`
          <div class="stack-sm" style="padding:8px 0;border-top:1px solid var(--border)">
            <div class="card-header">
              <span class="log-row__name">${line.name}</span>
              ${line.isPR ? raw(html`<span class="pill pill--pr">${c.pr}</span>`) : raw('')}
            </div>
            <p class="log-row__detail">${line.load} · ${line.reps}</p>
            ${line.next ? raw(html`<p class="tiny">${line.next}</p>`) : raw('')}
          </div>`).join(''))}
      </div>

      <button class="btn btn--block btn--lg" data-action="go:home">${c.backHome}</button>
    </section>`;
}

// ─────────────────────────────────────────────────────────────
// MODALES
// ─────────────────────────────────────────────────────────────

export function renderModal(state) {
  const modal = state.ui.modal;
  if (!modal) return '';
  const body = MODALS[modal.type] ? MODALS[modal.type](state, modal) : '';
  return html`
    <div class="modal-backdrop" data-action="modal:close">
      <div class="modal stack" role="dialog" aria-modal="true" onclick="event.stopPropagation()">
        <div class="modal__handle"></div>
        ${raw(body)}
      </div>
    </div>`;
}

const MODALS = {
  howto: (state) => {
    const exercise = currentItem(state).exercise;
    const c = COPY.howTo;
    return html`
      <h2>${exercise.name}</h2>
      <div class="stack">
        <div class="stack-sm"><p class="eyebrow">${c.prep}</p><p class="muted">${exercise.howTo.prep}</p></div>
        <div class="stack-sm"><p class="eyebrow">${c.movement}</p><p class="muted">${exercise.howTo.movement}</p></div>
        <div class="stack-sm"><p class="eyebrow">${c.rom}</p><p class="muted">${exercise.howTo.rom}</p></div>
        <div class="stack-sm"><p class="eyebrow">${c.avoid}</p>
          ${raw(exercise.howTo.avoid.slice(0, 4).map((m) => html`<p class="muted">· ${m}</p>`).join(''))}</div>
      </div>
      <button class="btn btn--block" data-action="modal:close">${c.close}</button>`;
  },

  substitute: (state, modal) => {
    const c = COPY.substitution;
    const item = currentItem(state);
    if (!modal.reason) {
      return html`
        <h2>${c.title}</h2>
        <p class="eyebrow">${c.why}</p>
        <div class="stack-sm">
          ${raw(SUBSTITUTION_REASONS.map((r) => html`
            <button class="option" data-action="sub:reason" data-value="${r.id}">
              <span class="option__label">${c.reasons[r.id]}</span><span>›</span>
            </button>`).join(''))}
        </div>
        <button class="btn btn--ghost btn--block" data-action="modal:close">${COPY.common.cancel}</button>`;
    }

    const options = resolveSubstitutions(item.exerciseId, state.equipment, {
      excludeCable: modal.reason === 'equipment_busy' && (item.exercise.equipment || []).includes('cable'),
    });
    const scope = substitutionScope(modal.reason);

    return html`
      <h2>${c.choose}</h2>
      ${modal.reason === 'pain' ? raw(html`<div class="card card--warning"><p class="muted">${c.painNote}</p></div>`) : raw('')}
      <p class="tiny">${scope === 'permanent' ? c.permanentNote : c.sessionNote}</p>
      ${options.length ? raw(html`
        <div class="stack-sm">
          ${raw(options.map((option) => html`
            <button class="option" data-action="sub:apply" data-value="${option.id}">
              <span>
                <span class="option__label">${option.name}</span>
                <span class="option__hint">${option.primaryMuscles.join(' · ')}</span>
              </span>
              <span>›</span>
            </button>`).join(''))}
        </div>
        <p class="tiny">${c.recalibrateNote}</p>`) : raw(html`
        <div class="card card--sunken"><p class="muted">${c.none}</p></div>
        <button class="btn btn--secondary btn--block" data-action="exercise:skip">${COPY.workout.skip}</button>`)}
      <button class="btn btn--ghost btn--block" data-action="modal:close">${COPY.common.cancel}</button>`;
  },

  editSet: (state, modal) => {
    const logged = currentLogged(state);
    const set = logged.sets[modal.index];
    if (!set) return html`<p>${COPY.errors.generic}</p>`;
    return html`
      <h2>Corregir serie ${modal.index + 1}</h2>
      <div class="field">
        <label for="edit-reps">Repeticiones</label>
        <input id="edit-reps" type="number" inputmode="numeric" min="0" max="99" value="${set.reps}"
               data-action="editset:reps">
      </div>
      <div class="btn-row">
        <button class="btn btn--secondary" data-action="modal:close">${COPY.common.cancel}</button>
        <button class="btn" data-action="editset:save" data-index="${modal.index}">Guardar</button>
      </div>`;
  },

  exitConfirm: () => html`
    <h2>${COPY.workout.exitConfirm}</h2>
    <div class="btn-row">
      <button class="btn btn--secondary" data-action="modal:close">${COPY.common.cancel}</button>
      <button class="btn" data-action="workout:confirmExit">${COPY.workout.exit}</button>
    </div>`,
};

// ─────────────────────────────────────────────────────────────
// ACCIONES
// ─────────────────────────────────────────────────────────────

export const actions = {
  'workout:open': (app, target) => {
    const workoutId = target.dataset.workout;
    // El programa terminado no admite más sesiones principales. La sesión
    // opcional D sí sigue disponible: no forma parte de las 36.
    if (app.state.program.programCompleted && workoutId !== 'D') {
      toast(COPY.home.programDoneBody);
      return;
    }
    app.state.ui.pending = { workoutId, quick: false, energy: 'normal' };
    app.state.route = 'pre';
    app.render();
  },

  'bb:accept': async (app) => {
    app.state.program = acceptBarbellTransition(app.state.program);
    await app.saveProgram();
    toast(COPY.pre.barbellOfferAccepted);
    app.render();
  },

  'bb:decline': async (app) => {
    app.state.program = declineBarbellTransition(app.state.program);
    await app.saveProgram();
    toast(COPY.pre.barbellOfferDeclined);
    app.render();
  },

  'pre:energy': (app, target) => {
    app.state.ui.pending.energy = target.dataset.value;
    app.render();
  },

  'pre:quick': (app) => {
    app.state.ui.pending.quick = !app.state.ui.pending.quick;
    app.render();
  },

  'pre:start': async (app) => {
    const { workoutId, quick, energy } = app.state.ui.pending;
    const recovery = app.state.program.recoveryMode && workoutId !== 'D';
    const built = buildTodayPlan({
      workoutId,
      programState: app.state.program,
      equipment: app.state.equipment,
      exerciseStates: app.state.exerciseStates,
      quick,
      recovery,
    });

    const active = createActiveWorkout({
      sessionId: uid(),
      workoutType: workoutId,
      programWeek: app.state.program.currentProgramWeek,
      phase: app.state.program.currentPhase,
      plan: built.plan,
      energyBeforeWorkout: energy,
      quickWorkout: quick,
      recoveryWorkout: recovery,
    });

    // Instantánea del rendimiento previo: permite detectar fatiga al terminar
    // aunque la sesión se interrumpa y se retome días después.
    active.previousSnapshot = buildPreviousSnapshot(app.state, built.plan);
    active.calibration = {};
    active.loadOverrides = {};
    for (const item of built.plan) {
      active.calibration[item.slotId] = { attempt: 1, done: !item.needsCalibration };
      active.loadOverrides[item.slotId] = item.load;
    }

    app.state.active = active;
    app.state.plan = built.plan;
    app.state.route = 'workout';
    app.state.ui.workoutView = null;
    await app.persistActive();
    app.render();
  },

  'workout:resume': async (app) => {
    await app.rebuildPlanForActive();
    app.state.route = 'workout';
    app.state.ui.workoutView = app.state.active.restTimerEndTimestamp
      && restSecondsRemaining(app.state.active) > 0 ? 'rest' : null;
    app.render();
  },

  'workout:discard': async (app) => {
    app.state.active = null;
    app.state.plan = null;
    await app.clearActive();
    app.render();
  },

  'workout:exit': (app) => {
    app.state.ui.modal = { type: 'exitConfirm' };
    app.render();
  },

  'workout:confirmExit': async (app) => {
    app.state.ui.modal = null;
    await app.persistActive();
    app.state.route = 'home';
    app.render();
  },

  'exercise:skip': async (app) => {
    const logged = currentLogged(app.state);
    logged.skipped = logged.sets.length === 0;
    app.state.ui.modal = null;
    await nextExercise(app);
  },

  // ── Registro ──────────────────────────────────────────────

  'set:begin': (app) => {
    const item = currentItem(app.state);
    const logged = currentLogged(app.state);
    const calibrating = !calibrationState(app.state).done;
    app.state.ui.draftSet = {
      reps: calibrating ? CALIBRATION_REPS : targetRepsForSet({ item, loggedSets: logged.sets }),
      rir: null,
      technique: null,
    };
    app.state.ui.workoutView = 'log';
    app.render();
  },

  'log:cancel': (app) => {
    app.state.ui.workoutView = null;
    app.render();
  },

  'log:reps': (app, target) => {
    const draft = app.state.ui.draftSet;
    draft.reps = Math.max(0, Math.min(99, draft.reps + Number(target.dataset.delta)));
    app.render();
  },

  'log:rir': (app, target) => {
    app.state.ui.draftSet.rir = Number(target.dataset.value);
    app.render();
  },

  'log:technique': (app, target) => {
    app.state.ui.draftSet.technique = target.dataset.value;
    app.render();
  },

  'log:save': async (app) => {
    const draft = app.state.ui.draftSet;
    if (draft.rir == null || !draft.technique) return;
    await saveSet(app, draft);
  },

  'set:undo': async (app) => {
    app.state.active = undoLastSet(app.state.active);
    app.state.ui.workoutView = null;
    await app.persistActive();
    app.render();
  },

  'set:edit': (app, target) => {
    app.state.ui.modal = { type: 'editSet', index: Number(target.dataset.index), reps: null };
    app.render();
  },

  'editset:save': async (app, target) => {
    const modal = app.state.ui.modal;
    const index = Number(target.dataset.index);
    const reps = modal.reps;
    if (reps != null) {
      app.state.active = editSet(app.state.active, app.state.active.currentExerciseIndex, index, { reps });
      await app.persistActive();
    }
    app.state.ui.modal = null;
    app.render();
  },

  // ── Descanso ──────────────────────────────────────────────

  'rest:add': async (app) => {
    app.state.active = addRestTime(app.state.active, 30);
    await app.persistActive();
    app.render();
  },

  'rest:skip': async (app) => {
    app.state.active = clearRestTimer(app.state.active);
    await app.persistActive();
    app.render();
  },

  'rest:next': async (app) => {
    app.state.active = clearRestTimer(app.state.active);
    app.state.ui.workoutView = null;
    await app.persistActive();
    app.render();
  },

  'workout:finish': async (app) => {
    await finishWorkout(app);
  },

  // ── Modales ───────────────────────────────────────────────

  'modal:howto': (app) => { app.state.ui.modal = { type: 'howto' }; app.render(); },
  'modal:substitute': (app) => { app.state.ui.modal = { type: 'substitute', reason: null }; app.render(); },
  'modal:close': (app) => { app.state.ui.modal = null; app.render(); },

  'sub:reason': (app, target) => {
    app.state.ui.modal = { type: 'substitute', reason: target.dataset.value };
    app.render();
  },

  'sub:apply': async (app, target) => {
    await applySubstitution(app, target.dataset.value, app.state.ui.modal.reason);
  },
};

/** Entradas numéricas dentro del modo entrenamiento. */
export function handleInput(app, target) {
  if (target.dataset.action === 'log:repsInput') {
    const value = parseInt(target.value, 10);
    app.state.ui.draftSet.reps = Number.isFinite(value) ? Math.max(0, Math.min(99, value)) : 0;
    return true;
  }
  if (target.dataset.action === 'editset:reps') {
    const value = parseInt(target.value, 10);
    app.state.ui.modal.reps = Number.isFinite(value) ? Math.max(0, Math.min(99, value)) : 0;
    return true;
  }
  return false;
}

// ─────────────────────────────────────────────────────────────
// LÓGICA DE SESIÓN
// ─────────────────────────────────────────────────────────────

function buildPreviousSnapshot(state, plan) {
  /** @type {Record<string, any>} */
  const snapshot = {};
  for (const item of plan) {
    const previous = state.exerciseStates[item.exerciseId];
    if (previous?.previousTotalReps != null) {
      snapshot[item.exerciseId] = {
        totalReps: previous.previousTotalReps,
        medianRIR: previous.previousMedianRIR ?? 2,
        loadMagnitude: loadMagnitude(previous.currentWorkingLoad || item.load),
      };
    }
  }
  return snapshot;
}

async function saveSet(app, draft) {
  const state = app.state;
  const item = currentItem(state);
  const load = currentLoad(state);
  const calibration = calibrationState(state);
  const calibrating = !calibration.done;

  /** @type {import('../types.js').LoggedSet} */
  const set = {
    setNumber: currentLogged(state).sets.length + 1,
    reps: draft.reps,
    load,
    rir: draft.rir,
    rirIsFourPlus: draft.rir === 4,
    technique: draft.technique,
    completedAt: new Date().toISOString(),
    isCalibration: calibrating,
  };

  // ── Calibración ──
  if (calibrating) {
    const result = calculateCalibrationAdjustment({
      load, rir: draft.rir, rirIsFourPlus: draft.rir === 4,
      technique: draft.technique, repsCompleted: draft.reps,
      attempt: calibration.attempt, exercise: item.exercise, equipment: state.equipment,
    });

    set.isCalibration = !result.countsAsWorkingSet;
    state.active = appendSet(state.active, set);
    state.active.loadOverrides[item.slotId] = result.load;

    const message = CALIBRATION_MESSAGES[result.reason];
    if (message) toast(message({ load: formatLoad(result.load) }));

    if (result.action === 'stop_and_substitute') {
      state.active.calibration[item.slotId] = { attempt: calibration.attempt, done: true };
      currentLogged(state).painReported = true;
      state.ui.modal = { type: 'substitute', reason: 'pain' };
      state.ui.workoutView = null;
      await app.persistActive();
      app.render();
      return;
    }

    if (result.action === 'retry' && calibration.attempt < MAX_CALIBRATION_ATTEMPTS) {
      state.active.calibration[item.slotId] = { attempt: calibration.attempt + 1, done: false };
      state.ui.workoutView = null;
      await app.persistActive();
      await startRest(app, Math.min(item.exercise.restSeconds, 90));
      return;
    }

    // Aceptada: a partir de aquí son series efectivas.
    state.active.calibration[item.slotId] = { attempt: calibration.attempt, done: true };
    await app.saveExerciseCalibration(item.exerciseId, result.load);
    await app.persistActive();
    await afterSetSaved(app, item, set);
    return;
  }

  // ── Serie efectiva ──
  state.active = appendSet(state.active, set);

  if (draft.technique === 'pain') {
    currentLogged(state).painReported = true;
    state.ui.modal = { type: 'substitute', reason: 'pain' };
    state.ui.workoutView = null;
    await app.persistActive();
    app.render();
    return;
  }

  const suggestion = suggestIntraSessionAdjustment({
    set, repMin: item.repMin, currentLoad: load, exercise: item.exercise, equipment: state.equipment,
  });
  if (suggestion.suggest) {
    state.active.loadOverrides[item.slotId] = suggestion.load;
    toast(PROGRESSION_MESSAGES.intra_session_reduce({ load: formatLoad(suggestion.load) }));
  }

  await afterSetSaved(app, item, set);
}

/** Tras guardar una serie: descanso o siguiente ejercicio. */
async function afterSetSaved(app, item, set) {
  const state = app.state;
  const logged = currentLogged(state);
  const done = logged.sets.filter((s) => !s.isCalibration).length;
  const total = plannedSetCount(item);

  if (done >= total) {
    // El ejercicio terminó: consolidamos su progresión AHORA (no al final de
    // la sesión) para que un entrenamiento interrumpido no pierda el avance.
    await applyProgressionForExercise(app, item, logged);
    // Y saltamos al inicio del siguiente ejercicio. No usamos advancePointer
    // aquí: el número de series efectivas puede no coincidir con el puntero
    // (una calibración aceptada cuenta como serie, una sustitución arrastra
    // series previas), así que el criterio válido es `done`, no el índice.
    state.active = {
      ...state.active,
      currentExerciseIndex: Math.min(state.plan.length, state.active.currentExerciseIndex + 1),
      currentSetIndex: 0,
    };
  } else {
    state.active.currentSetIndex = done;
  }

  await app.persistActive();
  await startRest(app, item.exercise.restSeconds);
}

async function startRest(app, seconds) {
  app.state.active = startRestTimer(app.state.active, seconds);
  app.state.ui.workoutView = 'rest';
  await app.persistActive();
  app.render();
  app.startTimerLoop();
}

async function nextExercise(app) {
  const state = app.state;
  state.active.currentExerciseIndex = Math.min(state.plan.length, state.active.currentExerciseIndex + 1);
  state.active.currentSetIndex = 0;
  state.ui.workoutView = null;
  await app.persistActive();
  app.render();
}

/** Calcula y guarda la progresión de un ejercicio terminado. */
async function applyProgressionForExercise(app, item, logged) {
  const state = app.state;
  const workingSets = logged.sets.filter((s) => !s.isCalibration);
  if (!workingSets.length) return;

  const load = currentLoad(state);
  const result = calculateNextPrescription({
    sets: workingSets,
    repMin: item.repMin,
    repMax: item.repMax,
    currentLoad: load,
    previousTotalReps: item.previousTotalReps,
    phase: state.program.currentPhase,
    exercise: item.exercise,
    equipment: state.equipment,
  });

  const summary = summarizeSets(workingSets, item.repMin, item.repMax);

  await app.saveExerciseProgression(item.exerciseId, {
    exerciseId: item.exerciseId,
    calibrated: true,
    calibrationAttempts: 0,
    currentWorkingLoad: load,
    nextRecommendedLoad: result.load,
    previousTotalReps: summary.totalReps,
    previousMedianRIR: summary.medianRIR,
    targetTotalReps: result.targetTotalReps,
    lastTechniqueStatus: summary.painReported ? 'pain' : summary.techniquePoor ? 'degraded' : 'good',
    lastExposureDate: new Date().toISOString(),
    // Cuántas veces se ha entrenado este ejercicio. Lo usa la propuesta de
    // cambio a barra para saber si el movimiento ya está dominado.
    exposures: (state.exerciseStates[item.exerciseId]?.exposures || 0) + 1,
    progressionDisabled: Boolean(result.progressionDisabled),
    lastReason: result.reason,
    startingLoad: state.exerciseStates[item.exerciseId]?.startingLoad || load,
  });
}

/** Aplica una sustitución (temporal o permanente). Nunca borra historial. */
async function applySubstitution(app, newExerciseId, reason) {
  const state = app.state;
  const index = state.active.currentExerciseIndex;
  const item = state.plan[index];
  const scope = substitutionScope(reason);
  const newExercise = getExercise(newExerciseId);

  if (scope === 'permanent') {
    state.program.slotOverrides = { ...state.program.slotOverrides, [item.slotId]: newExerciseId };
    await app.saveProgram();
  }
  state.active.sessionSubstitutions = { ...state.active.sessionSubstitutions, [item.slotId]: newExerciseId };

  // Si ya había series registradas del ejercicio anterior, se conservan como
  // una entrada propia: el historial de ese ejercicio no se pierde nunca.
  const previousLogged = state.active.loggedExercises[index];
  const keepPrevious = previousLogged.sets.length > 0;

  const replacement = {
    slotId: item.slotId,
    exerciseId: newExerciseId,
    exerciseName: newExercise.name,
    sets: [],
    substitutedFrom: item.exerciseId,
  };

  const newState = await app.rebuildPlanItem(index, newExerciseId);
  state.plan[index] = newState;

  if (keepPrevious) {
    state.active.loggedExercises.splice(index + 1, 0, replacement);
    state.plan.splice(index + 1, 0, newState);
    state.active.currentExerciseIndex = index + 1;
  } else {
    state.active.loggedExercises[index] = replacement;
  }
  state.active.currentSetIndex = 0;
  state.active.loadOverrides[item.slotId] = newState.load;
  state.active.calibration[item.slotId] = { attempt: 1, done: !newState.needsCalibration };

  state.ui.modal = null;
  state.ui.workoutView = null;
  await app.persistActive();
  app.render();
}

/** Cierra la sesión: guarda historial, avanza el programa, calcula fatiga. */
async function finishWorkout(app) {
  const state = app.state;
  const active = state.active;
  const completedAt = new Date().toISOString();

  const exercises = active.loggedExercises.filter((e) => e.sets.length > 0 || e.skipped);

  /** @type {import('../types.js').WorkoutSession} */
  const session = {
    id: active.sessionId,
    workoutType: active.workoutType,
    programWeek: active.programWeek,
    phase: active.phase,
    startedAt: active.startedAt,
    completedAt,
    durationSeconds: sessionDurationSeconds(active, completedAt),
    energyBeforeWorkout: active.energyBeforeWorkout,
    exercises,
    completed: true,
    wasQuickWorkout: Boolean(active.quickWorkout),
    wasRecoveryWorkout: Boolean(active.recoveryWorkout),
  };

  const lines = buildCompletionLines(state, session);
  const outcome = await app.completeSession(session, active.previousSnapshot || {});

  state.ui.completed = { session, lines, weekCompleted: outcome.weekCompleted };
  state.route = 'complete';
  state.ui.workoutView = null;
  state.active = null;
  state.plan = null;
  app.render();
}

function buildCompletionLines(state, session) {
  return session.exercises
    .filter((e) => e.sets.filter((s) => !s.isCalibration).length > 0)
    .map((entry) => {
      const working = entry.sets.filter((s) => !s.isCalibration);
      const load = working[working.length - 1].load;
      const totalReps = working.reduce((sum, s) => sum + s.reps, 0);
      const history = historyFor(state, entry.exerciseId);
      const nextState = state.exerciseStates[entry.exerciseId];
      const nextLoad = nextState?.nextRecommendedLoad;

      return {
        name: getExercise(entry.exerciseId).shortName,
        load: formatLoad(load),
        reps: working.map((s) => s.reps).join(' / '),
        isPR: isPersonalBest(load, totalReps, history, loadMagnitude),
        next: nextLoad && loadMagnitude(nextLoad) > loadMagnitude(load)
          ? COPY.complete.nextTime(formatLoad(nextLoad))
          : null,
      };
    });
}

function historyFor(state, exerciseId) {
  /** @type {{load:any, totalReps:number}[]} */
  const history = [];
  for (const session of state.sessions) {
    for (const entry of session.exercises || []) {
      if (entry.exerciseId !== exerciseId) continue;
      const working = entry.sets.filter((s) => !s.isCalibration);
      if (!working.length) continue;
      history.push({
        load: working[working.length - 1].load,
        totalReps: working.reduce((sum, s) => sum + s.reps, 0),
      });
    }
  }
  return history;
}
