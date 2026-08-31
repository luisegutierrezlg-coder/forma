/**
 * FORMA — fatiga y modo recuperación.
 *
 * Regla de diseño: NO sobre-reaccionar. Un mal entrenamiento no modifica el
 * programa. Solo una tendencia (dos sesiones consecutivas con señal) recomienda
 * recuperación, y la recuperación dura una sola sesión.
 */

import { summarizeSets } from './progression.js';
import { loadMagnitude } from './loads.js';

/** Caída de repeticiones que consideramos significativa (10%). */
export const MEANINGFUL_DROP = 0.9;

/**
 * ¿Esta sesión produce señal de fatiga?
 * Requiere que AL MENOS DOS ejercicios ya calibrados muestren, a la vez:
 *   - caída significativa de repeticiones respecto a la exposición previa
 *     con carga igual o mayor, y
 *   - esfuerzo peor de lo esperado (RIR menor que la vez anterior).
 *
 * @param {{exercises:import('../types.js').CompletedExercise[]}} session
 * @param {Record<string,{totalReps:number, medianRIR:number, loadMagnitude:number}>} previousByExercise
 * @param {Record<string,{repMin:number, repMax:number}>} rangesByExercise
 * @returns {{signal:boolean, decliningExercises:string[]}}
 */
export function detectSessionFatigueSignal(session, previousByExercise, rangesByExercise = {}) {
  /** @type {string[]} */
  const declining = [];

  for (const completed of session.exercises || []) {
    if (completed.skipped || !completed.sets?.length) continue;
    const previous = previousByExercise[completed.exerciseId];
    if (!previous) continue; // sin exposición previa no hay comparación posible

    const range = rangesByExercise[completed.exerciseId] || { repMin: 8, repMax: 12 };
    const current = summarizeSets(completed.sets, range.repMin, range.repMax);
    const currentLoad = loadMagnitude(completed.sets[completed.sets.length - 1].load);

    const loadNotLower = currentLoad >= previous.loadMagnitude;
    const repsDropped = current.totalReps < previous.totalReps * MEANINGFUL_DROP;
    const effortWorse = current.medianRIR < previous.medianRIR;

    if (loadNotLower && repsDropped && effortWorse) declining.push(completed.exerciseId);
  }

  return { signal: declining.length >= 2, decliningExercises: declining };
}

/**
 * ¿Recomendar recuperación? Solo con dos sesiones principales consecutivas
 * con señal. Una sola sesión mala se registra y no hace nada más.
 * @param {import('../types.js').WorkoutSession[]} recentCoreSessions más reciente primero
 */
export function shouldEnterRecoveryMode(recentCoreSessions) {
  const core = recentCoreSessions.filter((s) => s.workoutType !== 'D' && s.completed);
  if (core.length < 2) return false;
  return Boolean(core[0].fatigueSignal) && Boolean(core[1].fatigueSignal);
}

/**
 * Ajusta la prescripción de una sesión en modo recuperación:
 * mismos ejercicios, una serie menos donde sea práctico, esfuerzo RIR 3–4,
 * y la carga se mantiene (no se persiguen marcas).
 * @param {{sets:number, repMin:number, repMax:number}} prescription
 */
export function applyRecoveryAdjustment(prescription) {
  return {
    ...prescription,
    sets: prescription.sets > 1 ? prescription.sets - 1 : prescription.sets,
    targetRIR: [3, 4],
    recovery: true,
  };
}
