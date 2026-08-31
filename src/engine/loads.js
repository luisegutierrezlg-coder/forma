/**
 * FORMA — motor de cargas.
 *
 * Responsabilidad única: la app NUNCA debe prescribir una carga que no exista
 * físicamente en el gimnasio configurado. Todo incremento pasa por aquí.
 *
 * Funciones puras: sin estado, sin IndexedDB, sin React.
 */

const MAX_PLATES_PER_SIDE = 8;

/** @param {number} n */
function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Formatea libras sin decimales innecesarios: 47.5 → "47.5", 30.0 → "30" */
export function fmtLb(n) {
  // Un dato corrupto (backup editado a mano, esquema viejo) no puede acabar
  // como "NaN" en letras de 60px delante de la usuaria.
  if (!Number.isFinite(n)) return '—';
  return String(round2(n)).replace(/\.0$/, '');
}

// ─────────────────────────────────────────────────────────────
// Presentación
// ─────────────────────────────────────────────────────────────

/**
 * Texto de carga para la UI de entrenamiento.
 * Nunca mostramos "30 lb" cuando son dos mancuernas de 15.
 * @param {import('../types.js').LoadPrescription|null|undefined} load
 */
export function formatLoad(load) {
  if (!load) return '—';
  switch (load.type) {
    case 'bodyweight': return 'Peso corporal';
    case 'single_dumbbell': return `${fmtLb(load.lb)} lb`;
    case 'double_dumbbell': return `2 × ${fmtLb(load.lbPerHand)} lb`;
    case 'barbell': return `${fmtLb(load.totalLb)} lb`;
    case 'cable_lb': return `${fmtLb(load.lb)} lb`;
    case 'cable_level': return `Nivel ${load.level}`;
    default: return '—';
  }
}

/** Etiqueta corta para historiales y gráficas. */
export function formatLoadShort(load) {
  if (!load) return '—';
  if (load.type === 'bodyweight') return 'PC';
  return formatLoad(load);
}

/**
 * Magnitud numérica comparable de una carga (para gráficas y tendencias).
 * NO convierte niveles de polea a libras: los niveles se comparan entre sí.
 */
export function loadMagnitude(load) {
  if (!load) return 0;
  switch (load.type) {
    case 'bodyweight': return 0;
    case 'single_dumbbell': return load.lb;
    case 'double_dumbbell': return load.lbPerHand * 2;
    case 'barbell': return load.totalLb;
    case 'cable_lb': return load.lb;
    case 'cable_level': return load.level;
    default: return 0;
  }
}

/** Valor que se grafica: por mano en mancuernas dobles, total en el resto. */
export function loadChartValue(load) {
  if (!load) return 0;
  if (load.type === 'double_dumbbell') return load.lbPerHand;
  return loadMagnitude(load);
}

export function loadEquals(a, b) {
  if (!a || !b) return a === b;
  if (a.type !== b.type) return false;
  return loadMagnitude(a) === loadMagnitude(b);
}

// ─────────────────────────────────────────────────────────────
// Barra y discos
// ─────────────────────────────────────────────────────────────

/**
 * Todos los totales de barra realmente montables con los discos disponibles.
 * @param {number} barLb
 * @param {number[]} plates discos disponibles (se usan por pares)
 * @returns {number[]} totales ordenados ascendente, incluye la barra sola
 */
export function getLoadableBarbellTotals(barLb, plates) {
  const usable = [...new Set(plates)].filter((p) => p > 0).sort((a, b) => a - b);
  /** @type {Set<number>} */
  const perSide = new Set([0]);
  for (const plate of usable) {
    const snapshot = [...perSide];
    for (const base of snapshot) {
      for (let n = 1; n <= MAX_PLATES_PER_SIDE; n++) {
        const value = round2(base + plate * n);
        if (value > 200) break;
        perSide.add(value);
      }
    }
  }
  return [...perSide].map((s) => round2(barLb + s * 2)).sort((a, b) => a - b);
}

/**
 * Discos por lado para un total pedido. Greedy de mayor a menor.
 * @param {number} totalLb @param {number} barLb @param {number[]} plates
 * @returns {{perSide:number[], exact:boolean, achievableTotal:number, barLb:number}}
 */
export function calculateBarbellPlateSetup(totalLb, barLb, plates) {
  const usable = [...new Set(plates)].filter((p) => p > 0).sort((a, b) => b - a);
  let remainingPerSide = round2((totalLb - barLb) / 2);
  /** @type {number[]} */
  const perSide = [];
  if (remainingPerSide < 0) {
    return { perSide: [], exact: false, achievableTotal: barLb, barLb };
  }
  for (const plate of usable) {
    let guard = 0;
    while (remainingPerSide >= plate - 1e-9 && perSide.length < MAX_PLATES_PER_SIDE && guard < 50) {
      perSide.push(plate);
      remainingPerSide = round2(remainingPerSide - plate);
      guard++;
    }
  }
  const loadedPerSide = perSide.reduce((a, b) => a + b, 0);
  return {
    perSide,
    exact: Math.abs(remainingPerSide) < 1e-9,
    achievableTotal: round2(barLb + loadedPerSide * 2),
    barLb,
  };
}

// ─────────────────────────────────────────────────────────────
// Cargas disponibles
// ─────────────────────────────────────────────────────────────

/** @param {import('../types.js').EquipmentProfile} equipment */
function dumbbells(equipment) {
  return [...new Set(equipment.dumbbellWeightsLb || [])].sort((a, b) => a - b);
}

/** @param {import('../types.js').EquipmentProfile} equipment */
function cableSteps(equipment) {
  const values = [...new Set(equipment.cableValues || [])].sort((a, b) => a - b);
  return values.length ? values : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
}

/** Carga de polea mínima según el modo configurado. */
export function lowestCableLoad(equipment) {
  const steps = cableSteps(equipment);
  return equipment.cableMode === 'level'
    ? { type: 'cable_level', level: steps[0] }
    : { type: 'cable_lb', lb: steps[0] };
}

/**
 * Carga inicial de calibración para un ejercicio con el equipo configurado.
 * Las cargas iniciales son cargas de PRUEBA, no una predicción de fuerza.
 * @returns {import('../types.js').LoadPrescription}
 */
export function getStartingLoad(exercise, equipment) {
  const dbs = dumbbells(equipment);

  if (exercise.loadType === 'cable') return lowestCableLoad(equipment);

  if (exercise.loadType === 'barbell') {
    const bar = equipment.barbellWeightLb;
    if (!bar) return { type: 'bodyweight' };
    const totals = getLoadableBarbellTotals(bar, equipment.availablePlateWeightsLb || []);
    // Empezamos con la barra sola: es lo honesto para una principiante.
    return { type: 'barbell', totalLb: totals[0] ?? bar };
  }

  const suggested = exercise.startingLoad;
  if (!suggested || suggested.type === 'bodyweight') return { type: 'bodyweight' };

  if (suggested.type === 'single_dumbbell') {
    const lb = closestAvailable(dbs, suggested.lb);
    return lb == null ? { type: 'bodyweight' } : { type: 'single_dumbbell', lb };
  }
  if (suggested.type === 'double_dumbbell') {
    const lb = closestAvailable(dbs, suggested.lbPerHand);
    return lb == null ? { type: 'bodyweight' } : { type: 'double_dumbbell', lbPerHand: lb };
  }
  return { type: 'bodyweight' };
}

/** Mancuerna disponible más cercana por debajo (o la más ligera que exista). */
function closestAvailable(list, target) {
  if (!list.length) return null;
  const notHeavier = list.filter((w) => w <= target);
  return notHeavier.length ? notHeavier[notHeavier.length - 1] : list[0];
}

/**
 * Siguiente carga real disponible, arriba o abajo. Devuelve null si no existe
 * un siguiente escalón (p. ej. ya está en la mancuerna más pesada).
 *
 * @param {import('../types.js').LoadPrescription} load
 * @param {import('../types.js').EquipmentProfile} equipment
 * @param {any} exercise
 * @param {'up'|'down'} direction
 * @returns {import('../types.js').LoadPrescription|null}
 */
export function getNextAvailableLoad(load, equipment, exercise, direction = 'up') {
  const up = direction === 'up';
  const dbs = dumbbells(equipment);

  switch (load.type) {
    case 'bodyweight': {
      if (!up) return null;
      const variant = exercise.loadedVariant;
      if (!variant || !dbs.length) return null;
      return variant === 'single_dumbbell'
        ? { type: 'single_dumbbell', lb: dbs[0] }
        : { type: 'double_dumbbell', lbPerHand: dbs[0] };
    }

    case 'single_dumbbell': {
      const next = step(dbs, load.lb, up);
      if (next != null) return { type: 'single_dumbbell', lb: next };
      // Bajar por debajo de la mancuerna más ligera solo es válido si el
      // ejercicio admite peso corporal.
      if (!up && exercise.loadType === 'bodyweight') return { type: 'bodyweight' };
      return null;
    }

    case 'double_dumbbell': {
      const next = step(dbs, load.lbPerHand, up);
      if (next != null) return { type: 'double_dumbbell', lbPerHand: next };
      if (!up && exercise.loadType === 'bodyweight') return { type: 'bodyweight' };
      return null;
    }

    case 'barbell': {
      const bar = equipment.barbellWeightLb;
      if (!bar) return null;
      const totals = getLoadableBarbellTotals(bar, equipment.availablePlateWeightsLb || []);
      const next = step(totals, load.totalLb, up);
      return next == null ? null : { type: 'barbell', totalLb: next };
    }

    case 'cable_lb': {
      const next = step(cableSteps(equipment), load.lb, up);
      return next == null ? null : { type: 'cable_lb', lb: next };
    }

    case 'cable_level': {
      const next = step(cableSteps(equipment), load.level, up);
      return next == null ? null : { type: 'cable_level', level: next };
    }

    default:
      return null;
  }
}

/** Siguiente valor estrictamente mayor/menor dentro de una lista ordenada. */
function step(sorted, current, up) {
  if (!sorted.length) return null;
  if (up) {
    const found = sorted.find((v) => v > current + 1e-9);
    return found == null ? null : found;
  }
  const lower = sorted.filter((v) => v < current - 1e-9);
  return lower.length ? lower[lower.length - 1] : null;
}

/**
 * Aplica N incrementos consecutivos. Se detiene si se acaban los escalones.
 * Devuelve la carga original si no hay ningún escalón disponible.
 */
export function shiftLoad(load, equipment, exercise, direction, steps = 1) {
  let current = load;
  for (let i = 0; i < steps; i++) {
    const next = getNextAvailableLoad(current, equipment, exercise, direction);
    if (!next) break;
    current = next;
  }
  return current;
}

/** ¿Ya estamos en el escalón más bajo posible? */
export function isMinimumLoad(load, equipment, exercise) {
  return getNextAvailableLoad(load, equipment, exercise, 'down') === null;
}

/**
 * Series de aproximación para el primer movimiento pesado de la sesión.
 * No son series efectivas y no deben generar fatiga.
 * @returns {{load:import('../types.js').LoadPrescription, reps:number}[]}
 */
export function buildWarmupSets(workingLoad, equipment, exercise) {
  if (!workingLoad || workingLoad.type === 'bodyweight') return [];
  const magnitude = loadMagnitude(workingLoad);
  if (magnitude <= 0) return [];

  const light = shiftLoad(workingLoad, equipment, exercise, 'down', 2);
  const medium = shiftLoad(workingLoad, equipment, exercise, 'down', 1);
  /** @type {any[]} */
  const sets = [];
  if (!loadEquals(light, workingLoad)) sets.push({ load: light, reps: 8 });
  if (!loadEquals(medium, workingLoad) && !loadEquals(medium, light)) sets.push({ load: medium, reps: 5 });
  return sets;
}
