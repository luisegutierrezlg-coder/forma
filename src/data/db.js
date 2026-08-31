/**
 * FORMA — acceso a IndexedDB.
 *
 * Capa cruda: abrir, migrar, leer, escribir. Ningún componente de UI habla
 * directamente con IndexedDB; todo pasa por repositories.js.
 *
 * Si IndexedDB no está disponible (modo privado, iframe con permisos
 * restringidos, navegador raro), la app NO se rompe: cae a un almacén en
 * memoria y avisa a la usuaria de que lo registrado no sobrevivirá al cierre.
 */

import { SCHEMA_VERSION } from '../types.js';

const DB_NAME = 'forma';
export const STORES = {
  kv: 'kv',
  sessions: 'sessions',
  exerciseStates: 'exerciseStates',
  measurements: 'measurements',
  photos: 'photos',
};

let dbPromise = null;
let usingFallback = false;

/** Almacén en memoria con la misma forma que los object stores. */
const memory = {
  kv: new Map(),
  sessions: new Map(),
  exerciseStates: new Map(),
  measurements: new Map(),
  photos: new Map(),
};

export function isUsingFallbackStorage() {
  return usingFallback;
}

/**
 * Migraciones. Cada versión nueva añade su bloque aquí y NO destruye datos.
 * @param {IDBDatabase} db @param {number} oldVersion
 */
function migrate(db, oldVersion) {
  if (oldVersion < 1) {
    db.createObjectStore(STORES.kv, { keyPath: 'key' });
    const sessions = db.createObjectStore(STORES.sessions, { keyPath: 'id' });
    sessions.createIndex('completedAt', 'completedAt');
    db.createObjectStore(STORES.exerciseStates, { keyPath: 'exerciseId' });
    db.createObjectStore(STORES.measurements, { keyPath: 'id' });
    db.createObjectStore(STORES.photos, { keyPath: 'id' });
  }
  if (oldVersion === 1) {
    // El cambio de kg a libras NO altera la forma de los almacenes, así que
    // aquí no hay nada que reestructurar. La conversión de datos ocurre al
    // leerlos (ver repositories.js → runPendingMigrations), donde sí se puede
    // razonar sobre el contenido y avisar a la usuaria.
    // No se borra ningún almacén: los datos corporales y el historial siguen.
  }
}

function openDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    let request;
    try {
      if (typeof indexedDB === 'undefined') throw new Error('IndexedDB no disponible');
      request = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    } catch (error) {
      console.warn('[FORMA] IndexedDB no disponible, usando memoria:', error);
      usingFallback = true;
      resolve(null);
      return;
    }

    request.onupgradeneeded = (event) => migrate(request.result, event.oldVersion);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      console.warn('[FORMA] No se pudo abrir IndexedDB, usando memoria:', request.error);
      usingFallback = true;
      resolve(null);
    };
    request.onblocked = () => {
      usingFallback = true;
      resolve(null);
    };
  });

  return dbPromise;
}

/** @param {string} storeName */
function tx(db, storeName, mode) {
  return db.transaction(storeName, mode).objectStore(storeName);
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Lee un registro por clave. */
export async function dbGet(storeName, key) {
  const db = await openDatabase();
  if (!db) return memory[storeName].get(key) ?? undefined;
  try {
    return await wrap(tx(db, storeName, 'readonly').get(key));
  } catch (error) {
    console.warn('[FORMA] dbGet falló:', error);
    return undefined;
  }
}

/** Lee todos los registros de un almacén. */
export async function dbGetAll(storeName) {
  const db = await openDatabase();
  if (!db) return [...memory[storeName].values()];
  try {
    return (await wrap(tx(db, storeName, 'readonly').getAll())) || [];
  } catch (error) {
    console.warn('[FORMA] dbGetAll falló:', error);
    return [];
  }
}

/** Escribe un registro. */
export async function dbPut(storeName, value, key) {
  const db = await openDatabase();
  if (!db) {
    const id = key ?? value.key ?? value.id ?? value.exerciseId;
    memory[storeName].set(id, value);
    return value;
  }
  try {
    await wrap(tx(db, storeName, 'readwrite').put(value));
    return value;
  } catch (error) {
    console.warn('[FORMA] dbPut falló:', error);
    return value;
  }
}

/** Borra un registro. */
export async function dbDelete(storeName, key) {
  const db = await openDatabase();
  if (!db) {
    memory[storeName].delete(key);
    return;
  }
  try {
    await wrap(tx(db, storeName, 'readwrite').delete(key));
  } catch (error) {
    console.warn('[FORMA] dbDelete falló:', error);
  }
}

/** Vacía un almacén completo. */
export async function dbClear(storeName) {
  const db = await openDatabase();
  if (!db) {
    memory[storeName].clear();
    return;
  }
  try {
    await wrap(tx(db, storeName, 'readwrite').clear());
  } catch (error) {
    console.warn('[FORMA] dbClear falló:', error);
  }
}

/** Borra absolutamente todo. */
export async function dbClearAll() {
  for (const store of Object.values(STORES)) await dbClear(store);
}
