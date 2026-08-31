/**
 * FORMA — motor de progresión.
 *
 * Principio maestro: DOBLE PROGRESIÓN.
 *   Primero se ganan repeticiones dentro del rango. Después sube la carga.
 *
 * Nunca sube el peso porque pasó una semana del calendario ni porque cambió
 * la fase. La técnica y el dolor tienen prioridad sobre la progresión.
 *
 * Devuelve códigos de razón, no texto: el copy en español vive en config/copy.js
 * para que el motor sea testeable y traducible.
 */

import { getNextAvailableLoad, isMinimumLoad } from './loads.js';
import { getPhase } from '../config/program.js';

/** @param {import('../types.js').LoggedSet[]} sets */
export function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Métricas derivadas de las series efectivas de un ejercicio.
 * @param {import('../types.js').LoggedSet[]} sets
 * @param {number} repMin @param {number} repMax
 */
export function summarizeSets(sets, repMin, repMax) {
  const working = sets.filter((s) => !s.isCalibration);
  const effective = working.length ? working : sets;
  const reps = effective.map((s) => s.reps);
  const rirs = effective.map((s) => (s.rirIsFourPlus ? 4 : s.rir));

  return {
    setCount: effective.length,
    totalReps: reps.reduce((a, b) => a + b, 0),
    reps,
    medianRIR: median(rirs),
    minRIR: rirs.length ? Math.min(...rirs) : 4,
    painReported: effective.some((s) => s.technique === 'pain'),
    techniquePoor: effective.some((s) => s.technique === 'degraded'),
    techniqueGood: effective.length > 0 && effective.every((s) => s.technique === 'good'),
    setsBelowMinimum: reps.filter((r) => r < repMin).length,
    allSetsAtUpperRepLimit: effective.length > 0 && reps.every((r) => r >= repMax),
    allSetsAtOrAboveMinimum: effective.length > 0 && reps.every((r) => r >= repMin),
  };
}

/**
 * @typedef {Object} ProgressionInput
 * @property {import('../types.js').LoggedSet[]} sets series de la exposición recién terminada
 * @property {number} repMin
 * @property {number} repMax
 * @property {import('../types.js').LoadPrescription} currentLoad
 * @property {number} [previousTotalReps]
 * @property {import('../types.js').ProgramPhase} phase
 * @property {any} exercise
 * @property {import('../types.js').EquipmentProfile} equipment
 */

/**
 * @typedef {Object} ProgressionResult
 * @property {'stop_and_substitute'|'increase_load'|'decrease_load'|'progress_reps'|'maintain'} action
 * @property {import('../types.js').LoadPrescription} load carga para la PRÓXIMA exposición
 * @property {number} [targetTotalReps]
 * @property {boolean} increaseLoad
 * @property {boolean} [progressionDisabled]
 * @property {string} reason código de razón (ver config/copy.js)
 */

/**
 * Calcula la prescripción de la próxima exposición a partir del rendimiento real.
 * Función pura.
 * @param {ProgressionInput} input
 * @returns {ProgressionResult}
 */
export function calculateNextPrescription(input) {
  const { repMin, repMax, currentLoad, phase, exercise, equipment } = input;
  const s = summarizeSets(input.sets, repMin, repMax);
  const previousTotalReps = input.previousTotalReps ?? 0;

  // 1. El dolor detiene todo. La app no diagnostica: detiene y ofrece alternativa.
  if (s.painReported) {
    return {
      action: 'stop_and_substitute',
      load: currentLoad,
      increaseLoad: false,
      progressionDisabled: true,
      reason: 'pain',
    };
  }

  const decrease = () => {
    const lower = getNextAvailableLoad(currentLoad, equipment, exercise, 'down');
    if (!lower) {
      return {
        action: /** @type {const} */ ('maintain'),
        load: currentLoad,
        increaseLoad: false,
        reason: 'at_minimum_load',
      };
    }
    return {
      action: /** @type {const} */ ('decrease_load'),
      load: lower,
      increaseLoad: false,
      reason: 'decrease_too_heavy',
    };
  };

  // 2. La técnica manda sobre la progresión.
  if (s.techniquePoor) {
    if (s.setsBelowMinimum >= 2 || s.medianRIR <= 0) {
      const result = decrease();
      return { ...result, reason: result.reason === 'at_minimum_load' ? 'at_minimum_load' : 'technique_decrease' };
    }
    return {
      action: 'maintain',
      load: currentLoad,
      increaseLoad: false,
      targetTotalReps: Math.max(s.totalReps, previousTotalReps),
      reason: 'technique_first',
    };
  }

  // 3. Dos o más series por debajo del mínimo del rango.
  if (s.setsBelowMinimum >= 2) {
    if (s.medianRIR <= 1) return decrease();
    return {
      action: 'maintain',
      load: currentLoad,
      increaseLoad: false,
      targetTotalReps: Math.max(s.totalReps + 1, previousTotalReps),
      reason: 'repeat_and_stabilize',
    };
  }

  // 4. Techo del rango en todas las series → subir un solo escalón real.
  if (s.allSetsAtUpperRepLimit) {
    const phaseConfig = getPhase(phase);
    const effortCompatibleWithPhase = s.medianRIR >= phaseConfig.rir[0];

    if (effortCompatibleWithPhase && s.techniqueGood) {
      const higher = getNextAvailableLoad(currentLoad, equipment, exercise, 'up');
      if (!higher) {
        // No existe un escalón mayor con el equipo configurado: no inventamos pesos.
        return {
          action: 'maintain',
          load: currentLoad,
          increaseLoad: false,
          targetTotalReps: s.totalReps + 1,
          reason: 'increase_unavailable',
        };
      }
      return {
        action: 'increase_load',
        load: higher,
        increaseLoad: true,
        reason: 'increase',
      };
    }

    return {
      action: 'maintain',
      load: currentLoad,
      increaseLoad: false,
      targetTotalReps: s.totalReps,
      reason: 'consolidate',
    };
  }

  // 5. Todas las series dentro del rango → progresión por repeticiones.
  if (s.allSetsAtOrAboveMinimum) {
    return {
      action: 'progress_reps',
      load: currentLoad,
      increaseLoad: false,
      targetTotalReps: Math.max(s.totalReps + 1, previousTotalReps + 1),
      reason: 'progress_reps',
    };
  }

  // 6. Caso restante: repetir la exposición tal cual.
  return {
    action: 'maintain',
    load: currentLoad,
    increaseLoad: false,
    targetTotalReps: Math.max(s.totalReps, previousTotalReps),
    reason: 'repeat',
  };
}

/**
 * Sugerencia DENTRO de la sesión cuando una serie sale claramente inapropiada.
 * Deliberadamente conservadora: durante series efectivas evitamos intervenir
 * demasiado. Solo se dispara con reps muy por debajo del mínimo Y esfuerzo máximo.
 *
 * @returns {{suggest:boolean, load?:import('../types.js').LoadPrescription, reason?:string}}
 */
export function suggestIntraSessionAdjustment({ set, repMin, currentLoad, exercise, equipment }) {
  const rir = set.rirIsFourPlus ? 4 : set.rir;
  const clearlyTooHeavy = set.reps < repMin - 1 && rir <= 0;
  const formBreaking = set.technique === 'degraded' && set.reps < repMin && rir <= 1;

  if (!clearlyTooHeavy && !formBreaking) return { suggest: false };
  if (isMinimumLoad(currentLoad, equipment, exercise)) return { suggest: false };

  const lower = getNextAvailableLoad(currentLoad, equipment, exercise, 'down');
  if (!lower) return { suggest: false };
  return { suggest: true, load: lower, reason: 'intra_session_reduce' };
}

/**
 * ¿Es una nueva mejor marca? Compara carga y, a igual carga, reps totales.
 * @param {import('../types.js').LoadPrescription} load
 * @param {number} totalReps
 * @param {{load:import('../types.js').LoadPrescription, totalReps:number}[]} history
 */
export function isPersonalBest(load, totalReps, history, magnitudeFn) {
  if (!history.length) return false;
  const magnitude = magnitudeFn(load);
  const bestMagnitude = Math.max(...history.map((h) => magnitudeFn(h.load)));
  if (magnitude > bestMagnitude) return true;
  if (magnitude < bestMagnitude) return false;
  const bestReps = Math.max(
    ...history.filter((h) => magnitudeFn(h.load) === magnitude).map((h) => h.totalReps)
  );
  return totalReps > bestReps;
}
