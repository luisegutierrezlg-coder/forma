/**
 * FORMA — estado de la sesión activa.
 *
 * Todo el estado del entrenamiento en curso vive aquí como datos planos y
 * serializables, NO dentro de componentes de UI. Por eso se puede restaurar
 * exactamente igual tras un refresh, un bloqueo de pantalla o cerrar Safari.
 *
 * El temporizador se guarda como TIMESTAMP DE FIN, no como contador que baja.
 * Un contador se rompe cuando el navegador suspende la pestaña; un timestamp no.
 */

import { getExercise } from '../config/program.js';

/** Número de series registrables de un ítem del plan (los unilaterales van por lado). */
export function plannedSetCount(item) {
  const exercise = getExercise(item.exerciseId);
  return item.sets * (exercise.perSide ? 2 : 1);
}

/** Etiqueta del lado para ejercicios unilaterales. */
export function sideLabel(item, setIndex) {
  const exercise = getExercise(item.exerciseId);
  if (!exercise.perSide) return null;
  return setIndex % 2 === 0 ? 'Lado derecho' : 'Lado izquierdo';
}

/**
 * @returns {import('../types.js').ActiveWorkoutState}
 */
export function createActiveWorkout({
  sessionId, workoutType, programWeek, phase, plan,
  energyBeforeWorkout = 'normal', quickWorkout = false, recoveryWorkout = false,
  startedAt = new Date().toISOString(),
}) {
  /** @type {Record<string,number>} */
  const setsPlanned = {};
  for (const item of plan) setsPlanned[item.slotId] = item.sets;

  return {
    sessionId,
    workoutType,
    programWeek,
    phase,
    currentExerciseIndex: 0,
    currentSetIndex: 0,
    slotIds: plan.map((i) => i.slotId),
    loggedExercises: plan.map((item) => ({
      slotId: item.slotId,
      exerciseId: item.exerciseId,
      exerciseName: getExercise(item.exerciseId).name,
      // El rango prescrito viaja con el registro: al analizar fatiga meses
      // después sabemos contra qué rango se evaluó cada serie.
      repMin: item.repMin,
      repMax: item.repMax,
      sets: [],
    })),
    startedAt,
    energyBeforeWorkout,
    quickWorkout,
    recoveryWorkout,
    setsPlanned,
    sessionSubstitutions: {},
  };
}

/**
 * Registra una serie y devuelve un estado NUEVO (sin mutar el anterior).
 * @param {import('../types.js').ActiveWorkoutState} active
 * @param {import('../types.js').LoggedSet} set
 */
export function appendSet(active, set) {
  const loggedExercises = active.loggedExercises.map((entry, index) =>
    index === active.currentExerciseIndex
      ? { ...entry, sets: [...entry.sets, set] }
      : entry
  );
  return { ...active, loggedExercises };
}

/** Deshacer la última serie registrada del ejercicio actual. */
export function undoLastSet(active) {
  const current = active.loggedExercises[active.currentExerciseIndex];
  if (!current || !current.sets.length) return active;
  const loggedExercises = active.loggedExercises.map((entry, index) =>
    index === active.currentExerciseIndex
      ? { ...entry, sets: entry.sets.slice(0, -1) }
      : entry
  );
  return {
    ...active,
    loggedExercises,
    currentSetIndex: Math.max(0, active.currentSetIndex - 1),
    restTimerEndTimestamp: undefined,
  };
}

/** Corrige una serie ya registrada (p. ej. escribió 22 en lugar de 12). */
export function editSet(active, exerciseIndex, setIndex, patch) {
  const loggedExercises = active.loggedExercises.map((entry, index) => {
    if (index !== exerciseIndex) return entry;
    const sets = entry.sets.map((s, i) => (i === setIndex ? { ...s, ...patch } : s));
    return { ...entry, sets };
  });
  return { ...active, loggedExercises };
}

/** Avanza el puntero de serie / ejercicio. */
export function advancePointer(active, plan) {
  const item = plan[active.currentExerciseIndex];
  if (!item) return active;
  const total = plannedSetCount(item);
  const nextSetIndex = active.currentSetIndex + 1;

  if (nextSetIndex < total) {
    return { ...active, currentSetIndex: nextSetIndex };
  }
  return {
    ...active,
    currentExerciseIndex: Math.min(plan.length, active.currentExerciseIndex + 1),
    currentSetIndex: 0,
  };
}

/** ¿Ya se recorrieron todos los ejercicios del plan? */
export function isWorkoutFinished(active, plan) {
  return active.currentExerciseIndex >= plan.length;
}

// ─────────────────────────────────────────────────────────────
// Temporizador de descanso
// ─────────────────────────────────────────────────────────────

/** @param {number} seconds */
export function startRestTimer(active, seconds, now = Date.now()) {
  return {
    ...active,
    restTimerEndTimestamp: now + seconds * 1000,
    restTimerTotalSeconds: seconds,
  };
}

export function addRestTime(active, seconds) {
  if (!active.restTimerEndTimestamp) return active;
  return {
    ...active,
    restTimerEndTimestamp: active.restTimerEndTimestamp + seconds * 1000,
    restTimerTotalSeconds: (active.restTimerTotalSeconds || 0) + seconds,
  };
}

export function clearRestTimer(active) {
  // `null` y no `undefined`: JSON.stringify borra las claves undefined, así
  // que el objeto tendría una forma distinta antes y después de guardarse.
  return { ...active, restTimerEndTimestamp: null, restTimerTotalSeconds: null };
}

/**
 * Segundos restantes calculados SIEMPRE desde el timestamp de fin.
 * Correcto tras bloquear la pantalla, refrescar o mandar la app al fondo.
 */
export function restSecondsRemaining(active, now = Date.now()) {
  if (!active.restTimerEndTimestamp) return 0;
  return Math.max(0, Math.ceil((active.restTimerEndTimestamp - now) / 1000));
}

/** Duración total de la sesión en segundos. */
export function sessionDurationSeconds(active, endIso = new Date().toISOString()) {
  const start = new Date(active.startedAt).getTime();
  const end = new Date(endIso).getTime();
  return Math.max(0, Math.round((end - start) / 1000));
}

/** Serialización explícita: lo que se guarda es exactamente lo que se restaura. */
export function serializeActiveWorkout(active) {
  return JSON.parse(JSON.stringify(active));
}

/** @returns {import('../types.js').ActiveWorkoutState|null} */
export function deserializeActiveWorkout(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.sessionId || !raw.workoutType || !Array.isArray(raw.loggedExercises)) return null;
  return {
    currentExerciseIndex: 0,
    currentSetIndex: 0,
    quickWorkout: false,
    recoveryWorkout: false,
    energyBeforeWorkout: 'normal',
    sessionSubstitutions: {},
    setsPlanned: {},
    slotIds: [],
    ...raw,
  };
}
