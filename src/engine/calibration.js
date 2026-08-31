/**
 * FORMA — motor de calibración.
 *
 * Un ejercicio nuevo no tiene carga de trabajo: la buscamos con series de
 * ~10 repeticiones. NO es una prueba de fuerza máxima y nunca se presenta así.
 * Máximo 3 intentos para no acumular fatiga innecesaria.
 */

import { getNextAvailableLoad, isMinimumLoad, shiftLoad } from './loads.js';

export const CALIBRATION_REPS = 10;
export const MAX_CALIBRATION_ATTEMPTS = 3;

/**
 * @typedef {Object} CalibrationInput
 * @property {import('../types.js').LoadPrescription} load carga usada en el intento
 * @property {0|1|2|3|4} rir
 * @property {boolean} [rirIsFourPlus]
 * @property {import('../types.js').TechniqueStatus} technique
 * @property {number} repsCompleted
 * @property {number} [targetReps]
 * @property {number} attempt intento actual, empezando en 1
 * @property {any} exercise
 * @property {import('../types.js').EquipmentProfile} equipment
 */

/**
 * @typedef {Object} CalibrationResult
 * @property {'accept'|'retry'|'stop_and_substitute'} action
 * @property {import('../types.js').LoadPrescription} load carga aceptada o del siguiente intento
 * @property {boolean} countsAsWorkingSet la serie ya hecha vale como serie efectiva
 * @property {string} reason
 */

/**
 * Decide qué hacer tras una serie de calibración. Función pura.
 * @param {CalibrationInput} input
 * @returns {CalibrationResult}
 */
export function calculateCalibrationAdjustment(input) {
  const {
    load, technique, repsCompleted, attempt, exercise, equipment,
  } = input;
  const targetReps = input.targetReps ?? CALIBRATION_REPS;
  const rir = input.rirIsFourPlus ? 4 : input.rir;
  const lastAttempt = attempt >= MAX_CALIBRATION_ATTEMPTS;

  // Dolor: se detiene el ejercicio y se ofrece una alternativa. Sin diagnóstico.
  if (technique === 'pain') {
    return { action: 'stop_and_substitute', load, countsAsWorkingSet: false, reason: 'pain' };
  }

  // Técnica perdida: nunca subimos carga.
  if (technique === 'degraded') {
    if (repsCompleted < targetReps || rir <= 1) {
      const lower = getNextAvailableLoad(load, equipment, exercise, 'down');
      return {
        action: 'accept',
        load: lower || load,
        countsAsWorkingSet: false,
        reason: lower ? 'technique_reduce' : 'technique_at_minimum',
      };
    }
    return { action: 'accept', load, countsAsWorkingSet: false, reason: 'technique_hold' };
  }

  // Quedaban 4 o más: la carga es claramente ligera, subimos un escalón y repetimos.
  if (rir >= 4) {
    const higher = getNextAvailableLoad(load, equipment, exercise, 'up');
    if (!higher) {
      return { action: 'accept', load, countsAsWorkingSet: true, reason: 'accept_max_available' };
    }
    if (lastAttempt) {
      // Aceptamos el escalón superior sin gastar otra serie de prueba.
      return { action: 'accept', load: higher, countsAsWorkingSet: false, reason: 'accept_last_attempt' };
    }
    return { action: 'retry', load: higher, countsAsWorkingSet: false, reason: 'too_light' };
  }

  // Quedaban ~3: es exactamente la zona que buscamos. La serie ya cuenta.
  if (rir === 3) {
    return { action: 'accept', load, countsAsWorkingSet: true, reason: 'accept_good' };
  }

  // Quedaban 1–2: un poco pesado para empezar. Bajamos un escalón.
  if (rir >= 1) {
    if (isMinimumLoad(load, equipment, exercise)) {
      return { action: 'accept', load, countsAsWorkingSet: true, reason: 'accept_at_minimum' };
    }
    const lower = getNextAvailableLoad(load, equipment, exercise, 'down');
    return { action: 'accept', load: lower || load, countsAsWorkingSet: false, reason: 'slightly_heavy' };
  }

  // rir === 0, o no completó las repeticiones objetivo: demasiado pesado.
  const stepsDown = repsCompleted < targetReps - 2 ? 2 : 1;
  const lower = shiftLoad(load, equipment, exercise, 'down', stepsDown);
  return {
    action: 'accept',
    load: lower,
    countsAsWorkingSet: false,
    reason: lower === load ? 'accept_at_minimum' : 'too_heavy',
  };
}

/**
 * ¿Este ejercicio necesita calibración antes de su primera exposición útil?
 * @param {import('../types.js').ExercisePerformanceState|undefined} state
 * @param {any} exercise
 */
export function needsCalibration(state, exercise) {
  // El peso corporal puro no se calibra: se progresa por repeticiones.
  if (exercise.loadType === 'bodyweight' && !exercise.loadedVariant) return false;
  if (!state) return true;
  return !state.calibrated;
}
