/**
 * FORMA — regreso tras una pausa.
 *
 * Faltar NO rompe el programa y NUNCA borra historial ni reinicia a la semana 1.
 * La secuencia A → B → C continúa donde se quedó; lo único que se ajusta es la
 * carga de reentrada.
 */

/** @param {string|undefined} isoDate @param {Date} [now] */
export function daysSince(isoDate, now = new Date()) {
  if (!isoDate) return null;
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) return null;
  return Math.floor((now.getTime() - then) / 86400000);
}

/**
 * @typedef {Object} ReturnAdjustment
 * @property {'normal'|'short_gap'|'medium_gap'|'long_gap'} band
 * @property {number} loadStepsDown escalones de carga a bajar en la reentrada
 * @property {boolean} reduceVolume quitar una serie en la primera sesión de vuelta
 * @property {boolean} recalibrate volver a calibrar los ejercicios cargados principales
 * @property {[number,number]} targetRIR
 * @property {string} reason
 */

/**
 * @param {number|null} days días desde la última exposición
 * @param {boolean} [lastExposureWasHard] la exposición previa ya fue muy dura
 * @returns {ReturnAdjustment}
 */
export function calculateReturnAdjustment(days, lastExposureWasHard = false) {
  if (days == null || days <= 7) {
    return {
      band: 'normal', loadStepsDown: 0, reduceVolume: false, recalibrate: false,
      targetRIR: [1, 3], reason: 'return_normal',
    };
  }

  if (days <= 14) {
    return {
      band: 'short_gap',
      loadStepsDown: lastExposureWasHard ? 1 : 0,
      reduceVolume: false,
      recalibrate: false,
      targetRIR: [3, 3],
      reason: 'return_short_gap',
    };
  }

  if (days <= 28) {
    return {
      band: 'medium_gap', loadStepsDown: 1, reduceVolume: true, recalibrate: false,
      targetRIR: [3, 4], reason: 'return_medium_gap',
    };
  }

  return {
    band: 'long_gap', loadStepsDown: 0, reduceVolume: true, recalibrate: true,
    targetRIR: [3, 4], reason: 'return_long_gap',
  };
}

/**
 * ¿Qué ejercicios deben recalibrarse tras una pausa larga?
 * Solo los cargados de prioridad 1: recalibrar aislamientos es innecesario.
 * @param {{exerciseId:string, priority:number, loadType:string}[]} items
 */
export function exercisesNeedingRecalibration(items) {
  return items
    .filter((i) => i.priority === 1 && i.loadType !== 'bodyweight')
    .map((i) => i.exerciseId);
}
