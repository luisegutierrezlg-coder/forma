/**
 * FORMA — planificador de la sesión de hoy.
 *
 * Junta todas las piezas del motor y responde a una sola pregunta:
 * "¿Qué toca hacer ahora mismo, con qué peso y por qué?"
 *
 * La usuaria nunca debe tener que decidir nada de esto.
 */

import { WORKOUTS, resolveSlotExerciseId, getExercise } from '../config/program.js';
import { buildQuickWorkout, buildFullWorkout } from './quickWorkout.js';
import { getStartingLoad, shiftLoad } from './loads.js';
import { needsCalibration } from './calibration.js';
import { applyRecoveryAdjustment } from './fatigue.js';
import { daysSince, calculateReturnAdjustment } from './missedWorkouts.js';

/**
 * @param {Object} args
 * @param {import('../types.js').WorkoutId} args.workoutId
 * @param {import('../types.js').ProgramState} args.programState
 * @param {import('../types.js').EquipmentProfile} args.equipment
 * @param {Record<string, import('../types.js').ExercisePerformanceState>} args.exerciseStates
 * @param {boolean} [args.quick]
 * @param {boolean} [args.recovery]
 * @param {Record<string,string>} [args.sessionSubstitutions]
 * @param {Date} [args.now]
 */
export function buildTodayPlan({
  workoutId, programState, equipment, exerciseStates,
  quick = false, recovery = false, sessionSubstitutions = {}, now = new Date(),
}) {
  const workout = WORKOUTS[workoutId];
  const week = programState.currentProgramWeek;
  const resolve = (slot) => resolveSlotExerciseId(slot, programState.slotOverrides, sessionSubstitutions);

  const built = quick
    ? buildQuickWorkout(workout.slots, week, resolve)
    : buildFullWorkout(workout.slots, week, resolve);

  const plan = built.plan.map((item) => {
    const exercise = getExercise(item.exerciseId);
    const state = exerciseStates[item.exerciseId];
    let prescription = { sets: item.sets, repMin: item.repMin, repMax: item.repMax };

    if (recovery) prescription = applyRecoveryAdjustment(prescription);

    // Carga: la guardada, o la de calibración inicial si nunca se ha hecho.
    let load = state?.nextRecommendedLoad || state?.currentWorkingLoad || getStartingLoad(exercise, equipment);

    // Ajuste de reentrada tras una pausa.
    const gap = daysSince(state?.lastExposureDate, now);
    const lastWasHard = state?.lastTechniqueStatus === 'degraded';
    const returnAdjustment = calculateReturnAdjustment(gap, lastWasHard);

    let mustCalibrate = needsCalibration(state, exercise);

    if (returnAdjustment.recalibrate && item.priority === 1 && exercise.loadType !== 'bodyweight') {
      mustCalibrate = true;
    }
    if (returnAdjustment.loadStepsDown > 0 && !mustCalibrate) {
      load = shiftLoad(load, equipment, exercise, 'down', returnAdjustment.loadStepsDown);
    }
    if (returnAdjustment.reduceVolume && prescription.sets > 1) {
      prescription = { ...prescription, sets: prescription.sets - 1 };
    }

    return {
      ...item,
      ...prescription,
      exercise,
      load,
      needsCalibration: mustCalibrate,
      targetTotalReps: state?.targetTotalReps,
      previousTotalReps: state?.previousTotalReps,
      progressionDisabled: state?.progressionDisabled || false,
      returnReason: returnAdjustment.band === 'normal' ? null : returnAdjustment.reason,
    };
  });

  return {
    workoutId,
    workout,
    plan,
    estimatedMinutes: built.estimatedMinutes,
    removedSlots: built.removed,
    quick,
    recovery,
  };
}

/**
 * Repeticiones objetivo para la siguiente serie.
 * Reparte el objetivo total restante entre las series que faltan, dentro del rango.
 */
export function targetRepsForSet({ item, loggedSets }) {
  const { repMin, repMax, sets } = item;
  const working = loggedSets.filter((s) => !s.isCalibration);
  const totalSets = sets * (item.exercise.perSide ? 2 : 1);
  const setsLeft = Math.max(1, totalSets - working.length);

  if (!item.targetTotalReps) return repMax;

  const done = working.reduce((sum, s) => sum + s.reps, 0);
  const remaining = Math.max(0, item.targetTotalReps - done);
  const perSet = Math.ceil(remaining / setsLeft);
  return Math.min(repMax, Math.max(repMin, perSet));
}
