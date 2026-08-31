/**
 * FORMA — transición guiada de hip thrust: mancuerna → barra.
 *
 * El problema que resuelve: con banco, barra y discos disponibles, el hip
 * thrust con mancuerna puede quedarse atascado para siempre en la mancuerna
 * más pesada del rack. Pero cambiar automáticamente al llegar la semana 3
 * sería peor: la barra sobre la cadera es incómoda y requiere técnica.
 *
 * La solución es una PROPUESTA, una sola vez, cuando hay un motivo práctico:
 *   1. Techo de mancuerna: ya está en el peso máximo disponible y la
 *      progresión pide subir. Seguir con mancuerna es un callejón sin salida.
 *   2. Movimiento dominado: fuera de la fase de aprendizaje, con el ejercicio
 *      calibrado, buena técnica y suficientes exposiciones.
 *
 * Si ella dice no, no se vuelve a preguntar. Si dice sí, la barra se calibra
 * desde cero y el historial con mancuerna se conserva intacto (los estados
 * están indexados por exerciseId, no por hueco).
 *
 * Módulo puro: sin DOM, sin almacenamiento.
 */

import { EXERCISES } from '../config/program.js';
import { loadMagnitude } from './loads.js';

export const HIP_THRUST_SLOT = 'hip_thrust_main';
export const DUMBBELL_VARIANT = 'hip_thrust_db';
export const BARBELL_VARIANT = 'hip_thrust_bb';

/** Exposiciones mínimas antes de considerar el movimiento dominado. */
export const MIN_EXPOSURES_FOR_MASTERY = 4;

/**
 * ¿El equipo permite hip thrust con barra?
 * Hacen falta las tres cosas: barra, discos y banco.
 * @param {import('../types.js').EquipmentProfile} equipment
 */
export function canUseBarbellHipThrust(equipment) {
  if (!equipment) return false;
  const hasBar = Boolean(equipment.barbellWeightLb);
  const hasPlates = (equipment.availablePlateWeightsLb || []).length > 0;
  const hasBench = equipment.hasBench !== false;
  return hasBar && hasPlates && hasBench;
}

/**
 * ¿Está la mancuerna en su techo?
 * @param {import('../types.js').LoadPrescription} load
 * @param {import('../types.js').EquipmentProfile} equipment
 */
function isAtDumbbellCeiling(load, equipment) {
  if (!load || load.type !== 'single_dumbbell') return false;
  const available = (equipment.dumbbellWeightsLb || []).filter((lb) => lb > 0);
  if (!available.length) return false;
  return loadMagnitude(load) >= Math.max(...available);
}

/**
 * Decide si proponer el cambio a barra.
 *
 * @param {Object} input
 * @param {import('../types.js').ProgramState} input.programState
 * @param {Record<string, import('../types.js').ExercisePerformanceState>} input.exerciseStates
 * @param {import('../types.js').EquipmentProfile} input.equipment
 * @returns {{offer: boolean, reason: 'dumbbell_ceiling'|'mastery'|null}}
 */
export function evaluateBarbellTransition({ programState, exerciseStates = {}, equipment }) {
  const no = { offer: false, reason: null };

  if (!programState || !canUseBarbellHipThrust(equipment)) return no;
  if (!EXERCISES[BARBELL_VARIANT]) return no;

  // Ya se decidió antes: respetamos la respuesta y no volvemos a preguntar.
  const decision = programState.transitionOffers?.[HIP_THRUST_SLOT];
  if (decision) return no;

  // Si el hueco ya no es el hip thrust con mancuerna, no hay nada que ofrecer.
  const current = programState.slotOverrides?.[HIP_THRUST_SLOT] || DUMBBELL_VARIANT;
  if (current !== DUMBBELL_VARIANT) return no;

  const state = exerciseStates[DUMBBELL_VARIANT];
  if (!state?.calibrated) return no;

  // La técnica manda: si la última sesión fue con técnica perdida, no es
  // momento de meter una barra sobre la cadera.
  if (state.lastTechniqueStatus === 'degraded' || state.lastTechniqueStatus === 'pain') return no;
  if (state.progressionDisabled) return no;

  // Motivo 1: techo de mancuerna con la progresión pidiendo más.
  const wantsMore = state.lastReason === 'increase' || state.lastReason === 'increase_unavailable';
  if (wantsMore && isAtDumbbellCeiling(state.currentWorkingLoad, equipment)) {
    return { offer: true, reason: 'dumbbell_ceiling' };
  }

  // Motivo 2: movimiento dominado fuera de la fase de aprendizaje.
  const exposures = state.exposures || 0;
  if (programState.currentPhase !== 'learn' && exposures >= MIN_EXPOSURES_FOR_MASTERY) {
    return { offer: true, reason: 'mastery' };
  }

  return no;
}

/**
 * Aplica la aceptación: el hueco compartido A/C pasa a barra.
 *
 * No toca el estado del hip thrust con mancuerna: su historial y sus cargas
 * siguen ahí. La barra arranca sin estado, así que se calibrará sola.
 *
 * @param {import('../types.js').ProgramState} programState
 * @returns {import('../types.js').ProgramState}
 */
export function acceptBarbellTransition(programState) {
  return {
    ...programState,
    slotOverrides: { ...programState.slotOverrides, [HIP_THRUST_SLOT]: BARBELL_VARIANT },
    transitionOffers: { ...programState.transitionOffers, [HIP_THRUST_SLOT]: 'accepted' },
  };
}

/**
 * Aplica el rechazo: seguimos con mancuerna y no se vuelve a preguntar.
 * @param {import('../types.js').ProgramState} programState
 * @returns {import('../types.js').ProgramState}
 */
export function declineBarbellTransition(programState) {
  return {
    ...programState,
    transitionOffers: { ...programState.transitionOffers, [HIP_THRUST_SLOT]: 'declined' },
  };
}
