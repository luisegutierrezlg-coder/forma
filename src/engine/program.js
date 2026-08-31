/**
 * FORMA — secuencia del programa.
 *
 * Una SEMANA DE PROGRAMA NO es una semana de calendario. No hay entrenamientos
 * atados a lunes/miércoles/viernes. La semana avanza cuando se completan
 * A, B y C en secuencia, sin importar cuántos días pasen entre ellos.
 *
 * El entrenamiento opcional D nunca afecta la adherencia.
 */

import { CORE_SEQUENCE, PROGRAM_WEEKS, CORE_WORKOUTS_PER_WEEK, getPhaseForWeek } from '../config/program.js';

/** @returns {import('../types.js').ProgramState} */
export function createInitialProgramState(nowIso = new Date().toISOString()) {
  return {
    programStartDate: nowIso,
    currentProgramWeek: 1,
    currentPhase: 'learn',
    nextWorkout: 'A',
    coreWorkoutsThisWeek: 0,
    completedCoreWorkouts: 0,
    completedBonusWorkouts: 0,
    recoveryMode: false,
    weekJustCompleted: false,
    onboardingCompleted: false,
    slotOverrides: {},
    transitionOffers: {},
    programCompleted: false,
  };
}

/**
 * Avanza el estado del programa tras completar un entrenamiento.
 * Función pura: devuelve un estado nuevo.
 *
 * @param {import('../types.js').ProgramState} state
 * @param {import('../types.js').WorkoutId} workoutType
 * @returns {{state:import('../types.js').ProgramState, weekCompleted:boolean, programJustCompleted:boolean}}
 */
export function advanceProgram(state, workoutType) {
  // El bonus D suma, pero no mueve la secuencia ni cuenta para la adherencia.
  if (workoutType === 'D') {
    return {
      state: { ...state, completedBonusWorkouts: state.completedBonusWorkouts + 1 },
      weekCompleted: false,
      programJustCompleted: false,
    };
  }

  // El programa terminado es terminado. Una sesión principal más no puede
  // empujar el contador a 37 ni arrancar un segundo programa por su cuenta:
  // para volver a entrenar hay que reiniciar explícitamente desde Ajustes.
  if (state.programCompleted) {
    return { state, weekCompleted: false, programJustCompleted: false, blocked: true };
  }

  const index = CORE_SEQUENCE.indexOf(workoutType);
  const isLastOfWeek = index === CORE_SEQUENCE.length - 1;

  const next = {
    ...state,
    completedCoreWorkouts: state.completedCoreWorkouts + 1,
    coreWorkoutsThisWeek: Math.min(CORE_WORKOUTS_PER_WEEK, state.coreWorkoutsThisWeek + 1),
    recoveryMode: false, // la recuperación dura una sola sesión
  };

  if (!isLastOfWeek) {
    next.nextWorkout = CORE_SEQUENCE[index + 1];
    next.weekJustCompleted = false;
    return { state: next, weekCompleted: false, programJustCompleted: false };
  }

  // Semana completada: A, B y C hechos.
  next.nextWorkout = 'A';
  next.coreWorkoutsThisWeek = 0;
  // La pantalla de inicio necesita saber que la semana ACABA de cerrarse para
  // mostrar "3 / 3" y ofrecer la sesión opcional. Se limpia al empezar la siguiente.
  next.weekJustCompleted = true;

  const programJustCompleted = state.currentProgramWeek >= PROGRAM_WEEKS && !state.programCompleted;
  if (programJustCompleted) {
    next.programCompleted = true;
    // Sin siguiente entrenamiento: nada que ofrecer hasta que ella decida.
    next.nextWorkout = null;
  } else if (state.currentProgramWeek < PROGRAM_WEEKS) {
    next.currentProgramWeek = state.currentProgramWeek + 1;
    next.currentPhase = getPhaseForWeek(next.currentProgramWeek);
  }

  return { state: next, weekCompleted: true, programJustCompleted };
}

/** Progreso dentro de la semana de programa actual. */
export function getWeekProgress(state) {
  return {
    completed: state.coreWorkoutsThisWeek,
    total: CORE_WORKOUTS_PER_WEEK,
    weekComplete: state.coreWorkoutsThisWeek >= CORE_WORKOUTS_PER_WEEK,
    ratio: state.coreWorkoutsThisWeek / CORE_WORKOUTS_PER_WEEK,
  };
}

/**
 * Avance real del programa. NO mide calendario.
 *
 * Una semana del programa se completa al hacer A + B + C, tarde 7 días o 12.
 * Medir contra semanas de calendario inventaba "entrenamientos perdidos" y
 * mostraba 50% a alguien que había hecho A+B+C perfectos en 10 días. Eso es
 * exactamente el tipo de castigo que este producto no debe repartir.
 *
 * Devuelve información neutral: lo hecho sobre lo que tiene el programa.
 */
export function computeProgramProgress(state) {
  const completed = state.completedCoreWorkouts;
  const weeksCompleted = Math.floor(completed / CORE_WORKOUTS_PER_WEEK);
  return {
    completed,
    total: TOTAL_CORE_WORKOUTS,
    weeksCompleted,
    totalWeeks: PROGRAM_WEEKS,
    percent: Math.min(100, Math.round((completed / TOTAL_CORE_WORKOUTS) * 100)),
    bonus: state.completedBonusWorkouts || 0,
  };
}

/** Total de entrenamientos principales del programa completo. */
export const TOTAL_CORE_WORKOUTS = PROGRAM_WEEKS * CORE_WORKOUTS_PER_WEEK;
