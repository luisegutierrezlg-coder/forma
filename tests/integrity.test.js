/**
 * FORMA — auditoría estática del proyecto.
 *
 * Comprueba propiedades que no se ven ejecutando la app pero que la rompen en
 * producción: imports que no resuelven, archivos que el service worker promete
 * cachear pero no existen, dependencias externas coladas, y —sobre todo— restos
 * de andamiaje: placeholders, datos de ejemplo y funciones simuladas.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const exists = (relative) => fs.existsSync(path.join(ROOT, relative));

/** Todos los .js de src/ recursivamente. */
function sourceFiles(dir = 'src', found = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const relative = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(relative, found);
    else if (entry.name.endsWith('.js')) found.push(relative);
  }
  return found;
}

const SOURCES = sourceFiles();

// ─────────────────────────────────────────────────────────────
// Integridad de módulos
// ─────────────────────────────────────────────────────────────

test('Todos los imports relativos resuelven a un archivo real', () => {
  const broken = [];
  for (const file of SOURCES) {
    const contents = read(file);
    for (const match of contents.matchAll(/from\s+'(\.[^']+)'/g)) {
      const target = path.join(path.dirname(file), match[1]);
      if (!exists(target)) broken.push(`${file} → ${match[1]}`);
    }
  }
  assert.deepEqual(broken, [], `imports rotos:\n${broken.join('\n')}`);
});

test('El proyecto no depende de NADA externo: sin CDN, sin fuentes de Google', () => {
  const offenders = [];
  const files = [...SOURCES, 'index.html', 'css/app.css', 'sw.js', 'manifest.webmanifest'];
  for (const file of files) {
    const contents = read(file);
    for (const match of contents.matchAll(/https?:\/\/[^\s"'`)]+/g)) {
      const url = match[0];
      // Las URLs en comentarios explicativos y en el esquema JSON-LD no cuentan.
      if (url.includes('localhost') || url.includes('w3.org')) continue;
      offenders.push(`${file}: ${url}`);
    }
  }
  assert.deepEqual(offenders, [], `dependencias externas encontradas:\n${offenders.join('\n')}`);
});

test('No se usa localStorage ni sessionStorage en ninguna parte', () => {
  const offenders = SOURCES.filter((file) => /\b(localStorage|sessionStorage)\b/.test(read(file)));
  assert.deepEqual(offenders, [], `almacenamiento no permitido en: ${offenders.join(', ')}`);
});

test('package.json no declara dependencias', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined, 'sin dependencias de producción');
  assert.equal(pkg.devDependencies, undefined, 'sin dependencias de desarrollo');
  assert.equal(pkg.type, 'module');
});

// ─────────────────────────────────────────────────────────────
// Sin andamiaje ni datos de ejemplo
// ─────────────────────────────────────────────────────────────

test('No quedan placeholders, TODOs ni funciones simuladas', () => {
  const forbidden = [
    /\bTODO\b/, /\bFIXME\b/, /\bXXX\b/,
    /lorem ipsum/i, /placeholder text/i,
    /\bcoming soon\b/i, /pr[óo]ximamente/i,
    /\bnot implemented\b/i, /no implementado/i,
    /\bmockData\b/, /\bdummyData\b/, /\bfakeData\b/, /\bsampleData\b/,
  ];
  const offenders = [];
  for (const file of SOURCES) {
    const contents = read(file);
    contents.split('\n').forEach((line, index) => {
      for (const pattern of forbidden) {
        if (pattern.test(line)) offenders.push(`${file}:${index + 1} ${line.trim().slice(0, 70)}`);
      }
    });
  }
  assert.deepEqual(offenders, [], `restos de andamiaje:\n${offenders.join('\n')}`);
});

test('Ninguna función del motor devuelve un valor fijo de relleno', () => {
  // El motor debe calcular. Si un módulo del motor no usa sus parámetros,
  // probablemente sea un esbozo que quedó a medias.
  const engineFiles = SOURCES.filter((file) => file.startsWith(path.join('src', 'engine')));
  assert.ok(engineFiles.length >= 9, 'el motor debe tener sus módulos');
  for (const file of engineFiles) {
    const contents = read(file);
    assert.ok(!/return\s+(true|false|0|null);\s*\/\/\s*(por ahora|temporal|de momento)/i.test(contents),
      `${file} contiene un retorno temporal`);
    assert.ok(!/document\.|window\./.test(contents),
      `${file} toca el DOM: el motor debe seguir siendo puro y testeable`);
  }
});

test('La interfaz no contiene texto en inglés sin traducir en lo visible', () => {
  // Los identificadores están en inglés a propósito; el texto de la usuaria no.
  const copy = read(path.join('src', 'config', 'copy.js'));
  const englishLeftovers = ['Loading...', 'Coming soon', 'Click here', 'Submit', 'Next Workout'];
  for (const phrase of englishLeftovers) {
    assert.ok(!copy.includes(phrase), `texto sin traducir: ${phrase}`);
  }
});

// ─────────────────────────────────────────────────────────────
// Catálogo de ejercicios
// ─────────────────────────────────────────────────────────────

test('Cada ejercicio del programa está definido y completo', async () => {
  const { EXERCISES, WORKOUTS, FAMILY_SUBSTITUTIONS } = await import('../src/config/program.js');

  for (const [id, exercise] of Object.entries(EXERCISES)) {
    assert.equal(exercise.id, id, `${id}: el id interno no coincide con la clave`);
    assert.ok(exercise.name?.length > 2, `${id}: sin nombre`);
    assert.ok(exercise.shortName?.length > 2, `${id}: sin nombre corto`);
    assert.ok(exercise.family, `${id}: sin familia de movimiento`);
    assert.ok(exercise.restSeconds > 0, `${id}: sin descanso definido`);
    assert.equal(exercise.cues?.length, 3, `${id}: deben ser exactamente 3 claves de técnica`);
    exercise.cues.forEach((cue) => assert.ok(cue.length > 5, `${id}: clave de técnica vacía`));
    assert.ok(exercise.howTo?.prep?.length > 10, `${id}: falta la preparación`);
    assert.ok(exercise.howTo?.movement?.length > 10, `${id}: falta la descripción del movimiento`);
    assert.ok(exercise.howTo?.avoid?.length >= 1, `${id}: falta qué evitar`);
  }

  // Cada hueco de cada entrenamiento apunta a un ejercicio que existe.
  for (const [workoutId, workout] of Object.entries(WORKOUTS)) {
    for (const slot of workout.slots) {
      assert.ok(EXERCISES[slot.defaultExerciseId],
        `${workoutId}/${slot.slotId} apunta a un ejercicio inexistente: ${slot.defaultExerciseId}`);
    }
  }

  // Cada sustitución apunta a un ejercicio que existe.
  for (const [family, ids] of Object.entries(FAMILY_SUBSTITUTIONS)) {
    for (const id of ids) {
      assert.ok(EXERCISES[id], `la familia ${family} ofrece un ejercicio inexistente: ${id}`);
    }
  }
});

test('TODOS los ejercicios tienen apoyo visual: ninguno queda con un hueco vacío', async () => {
  const { EXERCISES } = await import('../src/config/program.js');
  const { getExerciseMedia, renderExerciseMedia } = await import('../src/ui/media.js');

  const empty = [];
  for (const exercise of Object.values(EXERCISES)) {
    const media = getExerciseMedia(exercise);
    const rendered = renderExerciseMedia(exercise);
    if (!media || !rendered || !rendered.includes('<svg') && !rendered.includes('<video') && !rendered.includes('<img')) {
      empty.push(exercise.id);
    }
    // El esquema debe tener trazos de verdad, no un rectángulo vacío.
    if (media.kind === 'schematic' && (media.svg.match(/<(path|circle|line|rect|ellipse|polyline)/g) || []).length < 3) {
      empty.push(`${exercise.id} (esquema demasiado pobre)`);
    }
  }
  assert.deepEqual(empty, [], `ejercicios sin apoyo visual: ${empty.join(', ')}`);
});

// ─────────────────────────────────────────────────────────────
// PWA
// ─────────────────────────────────────────────────────────────

test('El service worker promete cachear exactamente los archivos que existen', () => {
  const sw = read('sw.js');
  const shell = [...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);

  const missing = shell.filter((relative) => !exists(relative));
  assert.deepEqual(missing, [], `el service worker cachea archivos inexistentes: ${missing.join(', ')}`);

  // Y al revés: todo módulo de src/ debe estar en la lista, o la app no
  // arrancará sin conexión.
  const uncached = SOURCES.filter((file) => !shell.includes(file.split(path.sep).join('/')));
  assert.deepEqual(uncached, [], `módulos que faltan en el caché offline: ${uncached.join(', ')}`);
});

test('El manifest es válido y sus iconos existen de verdad', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone', 'debe abrirse como app, no como pestaña');
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.lang, 'es-MX');
  assert.ok(manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    assert.ok(exists(icon.src), `icono declarado pero inexistente: ${icon.src}`);
    const size = fs.statSync(path.join(ROOT, icon.src)).size;
    assert.ok(size > 300, `${icon.src} parece vacío (${size} bytes)`);
  }
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'), 'falta el icono maskable de iOS/Android');
});

test('index.html referencia archivos que existen y lleva las etiquetas de iOS', () => {
  const index = read('index.html');
  for (const match of index.matchAll(/(?:href|src)="([^"#:]+)"/g)) {
    assert.ok(exists(match[1]), `index.html referencia un archivo inexistente: ${match[1]}`);
  }
  assert.ok(index.includes('apple-mobile-web-app-capable'), 'falta la etiqueta de pantalla completa en iOS');
  assert.ok(index.includes('apple-touch-icon'), 'falta el icono de la pantalla de inicio de iPhone');
  assert.ok(index.includes('viewport-fit=cover'), 'falta el ajuste para la muesca del iPhone');
  assert.ok(index.includes('type="module"'), 'la app se carga como módulo ES');
  assert.ok(index.includes('lang="es-MX"'));
});

test('Ninguna familia de movimiento se queda sin su propio esquema', async () => {
  const { EXERCISES } = await import('../src/config/program.js');
  const { FAMILY_TO_DIAGRAM, DIAGRAMS } = await import('../src/ui/media.js');

  const families = [...new Set(Object.values(EXERCISES).map((e) => e.family))];
  const unmapped = families.filter((family) => !FAMILY_TO_DIAGRAM[family]);
  assert.deepEqual(unmapped, [],
    `estas familias caerían a un dibujo genérico equivocado: ${unmapped.join(', ')}`);

  for (const [family, diagram] of Object.entries(FAMILY_TO_DIAGRAM)) {
    assert.ok(DIAGRAMS[diagram], `la familia ${family} apunta a un esquema inexistente: ${diagram}`);
  }
});
