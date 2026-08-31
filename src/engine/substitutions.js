/**
 * FORMA — sustituciones.
 *
 * Solo se ofrecen alternativas de la MISMA familia de movimiento y que el
 * equipo configurado permita realizar. No se sustituye un ejercicio por otro
 * solo porque entrene "la misma zona del cuerpo".
 */

import { EXERCISES, FAMILY_SUBSTITUTIONS, getExercise } from '../config/program.js';

/**
 * ¿El equipo configurado permite este ejercicio?
 * @param {any} exercise
 * @param {import('../types.js').EquipmentProfile} equipment
 */
export function isExerciseAvailable(exercise, equipment) {
  const needs = exercise.equipment || [];
  if (needs.includes('barbell') && !equipment.barbellWeightLb) return false;
  if (needs.includes('plates') && !(equipment.availablePlateWeightsLb || []).length) return false;
  if (needs.includes('bench') && equipment.hasBench === false) return false;
  if (needs.includes('kettlebell') && equipment.hasKettlebells === false) return false;
  if (needs.includes('dumbbell') && !(equipment.dumbbellWeightsLb || []).length) return false;
  return true;
}

/**
 * Alternativas válidas para un ejercicio.
 * @param {string} exerciseId
 * @param {import('../types.js').EquipmentProfile} equipment
 * @param {{excludeCable?:boolean}} [options] excludeCable: la polea está ocupada
 * @returns {any[]} definiciones de ejercicio
 */
export function resolveSubstitutions(exerciseId, equipment, options = {}) {
  const exercise = getExercise(exerciseId);
  const family = exercise.family;
  const candidates = FAMILY_SUBSTITUTIONS[family] || [];

  return candidates
    .filter((id) => id !== exerciseId)
    .map((id) => EXERCISES[id])
    .filter(Boolean)
    .filter((candidate) => isExerciseAvailable(candidate, equipment))
    .filter((candidate) => {
      if (!options.excludeCable) return true;
      return !(candidate.equipment || []).includes('cable');
    });
}

/**
 * Motivos por los que se puede cambiar un ejercicio y qué implica cada uno.
 * - equipment_busy: sustitución solo por hoy, el programa no cambia.
 * - dislike:        reemplazo permanente dentro de la misma familia.
 * - pain:           se detiene el ejercicio, se marca dolor y se ofrece alternativa.
 */
export const SUBSTITUTION_REASONS = [
  { id: 'equipment_busy', scope: 'session' },
  { id: 'dislike', scope: 'permanent' },
  { id: 'pain', scope: 'session' },
  { id: 'other', scope: 'session' },
];

/** @param {string} reasonId */
export function substitutionScope(reasonId) {
  const found = SUBSTITUTION_REASONS.find((r) => r.id === reasonId);
  return found ? found.scope : 'session';
}
