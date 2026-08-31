/**
 * FORMA — versión express ("Tengo sólo 30 minutos").
 *
 * No inventa un entrenamiento nuevo: recorta EL MISMO entrenamiento por
 * prioridad. Prioridad 1 se conserva siempre que sea posible, prioridad 3 cae
 * primero. Cuenta como entrenamiento completado y no rompe la progresión.
 */

import {
  getSlotPrescription, getExercise, WARMUP_MINUTES, SECONDS_PER_SET_EXECUTION,
} from '../config/program.js';

export const QUICK_WORKOUT_MINUTES = 30;
const MIN_SETS_PRIORITY_1 = 2;

/** Minutos estimados de una lista de slots con sus series planificadas. */
export function estimateMinutes(plan, includeWarmup = true) {
  let seconds = includeWarmup ? WARMUP_MINUTES * 60 : 0;
  for (const item of plan) {
    const exercise = getExercise(item.exerciseId);
    const totalSets = item.sets * (exercise.perSide ? 2 : 1);
    seconds += totalSets * SECONDS_PER_SET_EXECUTION + Math.max(0, totalSets - 1) * exercise.restSeconds;
  }
  return Math.round(seconds / 60);
}

/**
 * @param {any[]} slots slots del entrenamiento, en orden
 * @param {number} week
 * @param {(slot:any)=>string} resolveExerciseId
 * @param {number} [maxMinutes]
 * @returns {{plan:{slotId:string, exerciseId:string, sets:number, repMin:number, repMax:number, priority:number}[], estimatedMinutes:number, removed:string[]}}
 */
export function buildQuickWorkout(slots, week, resolveExerciseId, maxMinutes = QUICK_WORKOUT_MINUTES) {
  /** @type {any[]} */
  let plan = slots.map((slot) => {
    const p = getSlotPrescription(slot, week);
    return {
      slotId: slot.slotId,
      exerciseId: resolveExerciseId(slot),
      sets: p.sets,
      repMin: p.repMin,
      repMax: p.repMax,
      priority: slot.priority,
    };
  });

  /** @type {string[]} */
  const removed = [];

  // 1. Fuera prioridad 3.
  const priority3 = plan.filter((i) => i.priority === 3);
  if (priority3.length) {
    plan = plan.filter((i) => i.priority !== 3);
    removed.push(...priority3.map((i) => i.slotId));
  }

  // 2. Si aún no cabe, retiramos prioridad 2 empezando por el final.
  while (estimateMinutes(plan) > maxMinutes && plan.some((i) => i.priority === 2)) {
    for (let i = plan.length - 1; i >= 0; i--) {
      if (plan[i].priority === 2) {
        removed.push(plan[i].slotId);
        plan.splice(i, 1);
        break;
      }
    }
  }

  // 3. Último recurso: recortar una serie a los ejercicios de prioridad 1,
  //    empezando por el final, nunca por debajo de 2 series.
  let guard = 0;
  while (estimateMinutes(plan) > maxMinutes && guard < 20) {
    let trimmed = false;
    for (let i = plan.length - 1; i >= 0; i--) {
      if (plan[i].sets > MIN_SETS_PRIORITY_1) {
        plan[i] = { ...plan[i], sets: plan[i].sets - 1 };
        trimmed = true;
        break;
      }
    }
    if (!trimmed) break;
    guard++;
  }

  return { plan, estimatedMinutes: estimateMinutes(plan), removed };
}

/** Plan completo (no express) con la misma forma de datos. */
export function buildFullWorkout(slots, week, resolveExerciseId) {
  const plan = slots.map((slot) => {
    const p = getSlotPrescription(slot, week);
    return {
      slotId: slot.slotId,
      exerciseId: resolveExerciseId(slot),
      sets: p.sets,
      repMin: p.repMin,
      repMax: p.repMax,
      priority: slot.priority,
    };
  });
  return { plan, estimatedMinutes: estimateMinutes(plan), removed: [] };
}
