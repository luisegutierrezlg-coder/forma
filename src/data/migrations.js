/**
 * FORMA — migración de esquema 1 → 2: el cambio a libras.
 *
 * La versión 1 guardaba las cargas de entrenamiento en kilogramos. La 2 las
 * guarda en libras.
 *
 * NO se convierte automáticamente multiplicando por 2.20462, y la razón es
 * importante: los números guardados son AMBIGUOS. Alguien pudo haber tecleado
 * "15" mirando una mancuerna de 15 lb aunque la app la etiquetara como kg.
 * Convertir ese 15 a 33 lb inventaría un peso que nunca se levantó, y el motor
 * seguiría progresando desde una mentira.
 *
 * Estamos en fase de prueba, así que se prioriza integridad sobre conservar
 * datos experimentales:
 *
 *   - Se CONSERVA lo que no es ambiguo: peso corporal (kg), altura (cm),
 *     medidas (cm), fotos, ajustes, y el historial de sesiones como registro
 *     histórico (marcado con la unidad en que se registró).
 *   - Se INVALIDAN las calibraciones y cargas recomendadas: son justo lo que
 *     el motor usaría para prescribir, y prescribir un peso equivocado es
 *     peor que pedir una calibración nueva.
 *   - Se PIDE revisar el equipo, porque las listas de mancuernas, barra y
 *     discos estaban en kg y ahora tienen que declararse en libras.
 *
 * Módulo puro: recibe datos y devuelve datos. No toca IndexedDB ni el DOM.
 */

/** Versión de esquema que introdujo las libras. */
export const POUNDS_SCHEMA_VERSION = 2;

/** Campos de equipo de la versión en kilogramos. */
const LEGACY_EQUIPMENT_KEYS = ['dumbbellWeightsKg', 'barbellWeightKg', 'availablePlateWeightsKg'];

/**
 * ¿Estos datos vienen de la versión en kilogramos?
 * Se detecta por la versión de esquema o por los nombres de campo antiguos.
 */
export function isLegacyKgData({ schemaVersion, equipment, exerciseStates } = {}) {
  if (typeof schemaVersion === 'number' && schemaVersion < POUNDS_SCHEMA_VERSION) return true;
  if (equipment && LEGACY_EQUIPMENT_KEYS.some((key) => key in equipment)) return true;
  if (Array.isArray(exerciseStates)) {
    return exerciseStates.some((state) => hasLegacyLoad(state?.currentWorkingLoad)
      || hasLegacyLoad(state?.nextRecommendedLoad));
  }
  return false;
}

/** Una carga en kg se reconoce por sus claves antiguas. */
function hasLegacyLoad(load) {
  if (!load || typeof load !== 'object') return false;
  return 'kg' in load || 'kgPerHand' in load || 'totalKg' in load || load.type === 'cable_kg';
}

/**
 * Convierte el perfil de equipo antiguo en uno nuevo SIN traducir números.
 *
 * Las listas de pesos se vacían a propósito: un rack "de 10 kg" no es un rack
 * de 10 lb, y adivinar sería peor que preguntar. Lo que no depende de la
 * unidad (banco, máquinas de cardio, modo del cable) se conserva.
 *
 * @returns {{equipment: Object, needsEquipmentReview: boolean}}
 */
export function migrateEquipment(legacy = {}) {
  const {
    dumbbellWeightsKg, barbellWeightKg, availablePlateWeightsKg,
    cableMode, cableValues, ...rest
  } = legacy;

  const hadKgLoads = LEGACY_EQUIPMENT_KEYS.some((key) => key in legacy);
  const cableWasInKg = cableMode === 'kg';

  // Si no hay nada de la versión antigua, no hay nada que migrar. Sin esta
  // salida, un equipo ya declarado en libras se vaciaría al pasar por aquí.
  if (!hadKgLoads && !cableWasInKg) {
    return { equipment: legacy, needsEquipmentReview: false };
  }

  return {
    equipment: {
      ...rest,
      // Vacías a propósito: hay que declararlas de nuevo en libras.
      dumbbellWeightsLb: [],
      barbellWeightLb: null,
      availablePlateWeightsLb: [],
      // Los niveles de polea no tienen unidad, así que sobreviven.
      // Si el cable estaba en kg, vuelve a niveles hasta que se reconfigure.
      cableMode: cableWasInKg ? 'level' : (cableMode || 'level'),
      cableValues: cableWasInKg || !Array.isArray(cableValues) || !cableValues.length
        ? Array.from({ length: 12 }, (_, i) => i + 1)
        : cableValues,
    },
    needsEquipmentReview: hadKgLoads || cableWasInKg,
  };
}

/**
 * Invalida la calibración de un ejercicio conservando lo que sigue siendo
 * cierto: que existió, cuándo se entrenó y cuántas veces.
 *
 * No se borra el registro entero porque las exposiciones y las fechas no son
 * ambiguas: sólo los PESOS lo son.
 */
export function invalidateExerciseState(state) {
  if (!state) return state;
  const {
    currentWorkingLoad, nextRecommendedLoad, startingLoad,
    previousTotalReps, previousMedianRIR, targetTotalReps,
    ...rest
  } = state;

  return {
    ...rest,
    // Sin carga válida no hay progresión válida: se calibra de nuevo.
    calibrated: false,
    calibrationAttempts: 0,
    // Marca de por qué se perdió la carga, para poder explicarlo si hace falta.
    loadsInvalidatedBy: 'unit_change_kg_to_lb',
  };
}

/**
 * Marca una sesión histórica con la unidad en la que se registró.
 *
 * Las sesiones NO se convierten ni se borran: son un diario de lo que pasó.
 * Pero quedan etiquetadas para que las gráficas no mezclen kilos con libras
 * en la misma línea como si fueran la misma escala.
 */
export function tagLegacySession(session) {
  if (!session) return session;
  return { ...session, loadUnit: session.loadUnit || 'kg', preUnitChange: true };
}

/**
 * Migración completa de kg a lb.
 *
 * @param {Object} data
 * @returns {{equipment: Object, exerciseStates: Array, sessions: Array, measurements: Array,
 *            profile: Object, needsEquipmentReview: boolean, invalidatedExercises: number,
 *            taggedSessions: number, notice: string}}
 */
export function migrateKgToLb(data = {}) {
  const { equipment, needsEquipmentReview } = migrateEquipment(data.equipment || {});
  const exerciseStates = (data.exerciseStates || []).map(invalidateExerciseState);
  const sessions = (data.sessions || []).map(tagLegacySession);

  return {
    // El peso corporal y las medidas NO se tocan: siguen en kg y cm.
    profile: data.profile || null,
    measurements: data.measurements || [],
    equipment,
    exerciseStates,
    sessions,
    needsEquipmentReview,
    invalidatedExercises: exerciseStates.length,
    taggedSessions: sessions.length,
    notice: 'unit_change_kg_to_lb',
  };
}
