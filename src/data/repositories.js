/**
 * FORMA — repositorios de dominio.
 *
 * Única API de datos que consume la UI. Si mañana cambia IndexedDB por otra
 * cosa, solo cambia db.js.
 */

import { dbGet, dbGetAll, dbPut, dbDelete, dbClear, dbClearAll, STORES } from './db.js';
import { SCHEMA_VERSION } from '../types.js';
import { isLegacyKgData, migrateKgToLb } from './migrations.js';
import { createInitialProgramState } from '../engine/program.js';

const KEYS = {
  profile: 'profile',
  equipment: 'equipment',
  programState: 'programState',
  activeWorkout: 'activeWorkout',
  settings: 'settings',
  unitNotice: 'unitNotice',
};

async function getKv(key, fallback = null) {
  const record = await dbGet(STORES.kv, key);
  return record ? record.value : fallback;
}

async function setKv(key, value) {
  await dbPut(STORES.kv, { key, value, schemaVersion: SCHEMA_VERSION });
  return value;
}

// ── Migraciones ─────────────────────────────────────────────

/**
 * Migra los datos guardados si vienen de una versión anterior.
 *
 * Hoy sólo existe una: kilogramos → libras. NO convierte números (ver
 * migrations.js para el razonamiento) sino que invalida las cargas ambiguas
 * y deja un aviso para que la usuaria vuelva a declarar su equipo.
 *
 * Es idempotente: si no hay nada que migrar, no toca nada.
 *
 * @returns {Promise<{migrated: boolean, notice?: Object}>}
 */
export async function runPendingMigrations() {
  const equipmentRecord = await dbGet(STORES.kv, KEYS.equipment);
  const equipment = equipmentRecord?.value || null;
  const storedVersion = equipmentRecord?.schemaVersion;
  const exerciseStates = await getAllExerciseStates();

  const legacy = isLegacyKgData({
    schemaVersion: equipment ? storedVersion : undefined,
    equipment,
    exerciseStates,
  });
  if (!legacy) return { migrated: false };

  const sessions = await dbGetAll(STORES.sessions);
  const result = migrateKgToLb({ equipment, exerciseStates, sessions, profile: await getProfile() });

  await setKv(KEYS.equipment, result.equipment);
  for (const state of result.exerciseStates) await dbPut(STORES.exerciseStates, state);
  for (const session of result.sessions) await dbPut(STORES.sessions, session);

  const notice = {
    kind: 'unit_change_kg_to_lb',
    needsEquipmentReview: result.needsEquipmentReview,
    invalidatedExercises: result.invalidatedExercises,
    taggedSessions: result.taggedSessions,
    acknowledged: false,
    at: new Date().toISOString(),
  };
  await setKv(KEYS.unitNotice, notice);

  return { migrated: true, notice };
}

export const getUnitNotice = () => getKv(KEYS.unitNotice, null);

export async function acknowledgeUnitNotice() {
  const notice = await getUnitNotice();
  if (!notice) return null;
  return setKv(KEYS.unitNotice, { ...notice, acknowledged: true });
}

// ── Perfil ──────────────────────────────────────────────────

/** @returns {Promise<import('../types.js').UserProfile>} */
export async function getProfile() {
  return getKv(KEYS.profile, {
    heightCm: null,
    startingWeightKg: null,
    experience: 'beginner',
    knownInjuries: [],
    coreTrainingDays: 3,
    optionalDayEnabled: true,
    maxSessionMinutes: 60,
  });
}

export const saveProfile = (profile) => setKv(KEYS.profile, profile);

// ── Equipo ──────────────────────────────────────────────────

/** @returns {Promise<import('../types.js').EquipmentProfile|null>} */
export const getEquipment = () => getKv(KEYS.equipment, null);
export const saveEquipment = (equipment) => setKv(KEYS.equipment, equipment);

/** Equipo por defecto: gimnasio con pesos libres y polea, sin máquinas selectorizadas. */
export function defaultEquipment() {
  return {
    // TODAS las cargas de entrenamiento en LIBRAS (lb).
    // El peso corporal y las medidas siguen en kg y cm: son otra cosa.
    dumbbellWeightsLb: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50],
    barbellWeightLb: 45,
    availablePlateWeightsLb: [2.5, 5, 10, 25, 35, 45],
    cableMode: 'level',
    cableValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    hasBench: true,
    hasKettlebells: true,
    hasRowErg: true,
    hasSkiErg: true,
    hasBike: true,
    hasTreadmill: true,
  };
}

// ── Estado del programa ─────────────────────────────────────

/** @returns {Promise<import('../types.js').ProgramState>} */
export async function getProgramState() {
  const stored = await getKv(KEYS.programState, null);
  return stored ? { ...createInitialProgramState(stored.programStartDate), ...stored } : createInitialProgramState();
}

export const saveProgramState = (state) => setKv(KEYS.programState, state);

// ── Estado por ejercicio ────────────────────────────────────

/** @returns {Promise<import('../types.js').ExercisePerformanceState|undefined>} */
export const getExerciseState = (exerciseId) => dbGet(STORES.exerciseStates, exerciseId);

export const getAllExerciseStates = () => dbGetAll(STORES.exerciseStates);

export const saveExerciseState = (state) => dbPut(STORES.exerciseStates, state);

/** @returns {Promise<Record<string, import('../types.js').ExercisePerformanceState>>} */
export async function getExerciseStateMap() {
  const all = await getAllExerciseStates();
  return Object.fromEntries(all.map((s) => [s.exerciseId, s]));
}

// ── Sesiones ────────────────────────────────────────────────

/** @returns {Promise<import('../types.js').WorkoutSession[]>} más reciente primero */
export async function getSessions() {
  const all = await dbGetAll(STORES.sessions);
  return all
    .filter((s) => s.completed)
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
}

export const saveSession = (session) => dbPut(STORES.sessions, session);

/** Exposiciones previas de un ejercicio, más reciente primero. */
export async function getExerciseHistory(exerciseId) {
  const sessions = await getSessions();
  /** @type {{date:string, sets:import('../types.js').LoggedSet[], sessionId:string, workoutType:string}[]} */
  const history = [];
  for (const session of sessions) {
    for (const exercise of session.exercises || []) {
      if (exercise.exerciseId === exerciseId && exercise.sets?.length) {
        history.push({
          date: session.completedAt,
          sets: exercise.sets,
          sessionId: session.id,
          workoutType: session.workoutType,
        });
      }
    }
  }
  return history;
}

// ── Entrenamiento activo ────────────────────────────────────

export const getActiveWorkout = () => getKv(KEYS.activeWorkout, null);
export const saveActiveWorkout = (active) => setKv(KEYS.activeWorkout, active);
export const clearActiveWorkout = () => dbDelete(STORES.kv, KEYS.activeWorkout);

// ── Ajustes ─────────────────────────────────────────────────

export async function getSettings() {
  return getKv(KEYS.settings, { optionalDayEnabled: true, vibration: true });
}
export const saveSettings = (settings) => setKv(KEYS.settings, settings);

// ── Medidas y fotos (opcionales) ────────────────────────────

export const getMeasurements = async () => {
  const all = await dbGetAll(STORES.measurements);
  return all.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
};
export const saveMeasurement = (m) => dbPut(STORES.measurements, m);
export const deleteMeasurement = (id) => dbDelete(STORES.measurements, id);

export const getPhotos = () => dbGetAll(STORES.photos);
export const savePhoto = (photo) => dbPut(STORES.photos, photo);
export const deletePhoto = (id) => dbDelete(STORES.photos, id);

// ── Backup ──────────────────────────────────────────────────

/**
 * Exporta todo lo que hace falta para reconstruir el programa.
 * Las fotos van aparte (son binarias y pesan): ver exportPhotos().
 */
export async function exportBackup() {
  const [profile, equipment, programState, settings, sessions, exerciseStates, measurements] =
    await Promise.all([
      getProfile(), getEquipment(), getProgramState(), getSettings(),
      dbGetAll(STORES.sessions), getAllExerciseStates(), getMeasurements(),
    ]);

  return {
    format: 'forma-backup',
    schemaVersion: SCHEMA_VERSION,
    // Unidad de TODAS las cargas de entrenamiento del archivo. El peso
    // corporal y las medidas van en kg y cm, y eso no depende de este campo.
    loadUnit: 'lb',
    exportedAt: new Date().toISOString(),
    profile,
    equipment,
    programState,
    settings,
    sessions,
    exerciseStates,
    // Las mediciones salen SIN imagen. Las fotos viven en su propio almacén y
    // nunca entran al JSON: harían el archivo enorme y el backup se comparte
    // por correo o por la nube. Aquí también se limpia cualquier imagen que
    // hubiera quedado incrustada por una versión anterior.
    measurements: measurements.map(stripPhotoData),
  };
}

/** Deja una medición con números y metadatos, nunca con la imagen dentro. */
export function stripPhotoData(measurement) {
  const { photoDataUrl, photo, imageDataUrl, ...rest } = measurement || {};
  return rest;
}

/**
 * Valida ANTES de tocar nada. Nunca sobrescribimos datos con un archivo dudoso.
 * @returns {{valid:boolean, errors:string[]}}
 */
export function validateBackup(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['El archivo no contiene datos legibles.'] };
  }
  if (data.format !== 'forma-backup') errors.push('No parece un backup de FORMA.');
  if (typeof data.schemaVersion !== 'number') errors.push('Falta la versión del esquema.');
  if (data.schemaVersion > SCHEMA_VERSION) errors.push('El backup viene de una versión más nueva de la app.');
  if (!data.programState || typeof data.programState.currentProgramWeek !== 'number') {
    errors.push('El estado del programa está incompleto.');
  }
  if (!Array.isArray(data.sessions)) errors.push('El historial de sesiones no es válido.');
  if (!Array.isArray(data.exerciseStates)) errors.push('El estado de los ejercicios no es válido.');
  return { valid: errors.length === 0, errors };
}

/** Reemplaza los datos locales con los del backup ya validado. */
export async function importBackup(data) {
  const { valid, errors } = validateBackup(data);
  if (!valid) throw new Error(errors.join(' '));

  await Promise.all([
    dbClear(STORES.sessions),
    dbClear(STORES.exerciseStates),
    dbClear(STORES.measurements),
  ]);

  await saveProfile(data.profile);
  await saveEquipment(data.equipment);
  await saveProgramState(data.programState);
  await saveSettings(data.settings || { optionalDayEnabled: true, vibration: true });
  // Un backup de la versión en kilos no se importa como si fuera en libras:
  // pasa por la misma migración que los datos locales.
  const legacyBackup = isLegacyKgData({ schemaVersion: data.schemaVersion, equipment: data.equipment })
    || data.loadUnit === 'kg';

  if (legacyBackup) {
    const migrated = migrateKgToLb({
      equipment: data.equipment,
      exerciseStates: data.exerciseStates,
      sessions: data.sessions,
      profile: data.profile,
    });
    await saveEquipment(migrated.equipment);
    for (const session of migrated.sessions) await saveSession(session);
    for (const state of migrated.exerciseStates) await saveExerciseState(state);
    for (const measurement of data.measurements || []) await saveMeasurement(stripPhotoData(measurement));
    await setKv(KEYS.unitNotice, {
      kind: 'unit_change_kg_to_lb',
      needsEquipmentReview: true,
      invalidatedExercises: migrated.invalidatedExercises,
      taggedSessions: migrated.taggedSessions,
      acknowledged: false,
      at: new Date().toISOString(),
    });
    await clearActiveWorkout();
    return;
  }

  for (const session of data.sessions) await saveSession(session);
  for (const state of data.exerciseStates) await saveExerciseState(state);
  // Si el archivo viene de una versión anterior con la imagen incrustada,
  // se descarta la imagen en vez de reinsertarla en las mediciones.
  for (const measurement of data.measurements || []) await saveMeasurement(stripPhotoData(measurement));
  await clearActiveWorkout();
}

// ── Reinicio ────────────────────────────────────────────────

/** Reinicia el programa a la semana 1 pero conserva el historial y el equipo. */
export async function resetProgramKeepHistory() {
  const equipment = await getEquipment();
  const fresh = createInitialProgramState();
  fresh.onboardingCompleted = true;
  await saveProgramState(fresh);
  await dbClear(STORES.exerciseStates);
  await clearActiveWorkout();
  return { equipment };
}

/** Borra absolutamente todo. Requiere confirmación explícita en la UI. */
export async function eraseEverything() {
  await dbClearAll();
}
