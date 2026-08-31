/**
 * FORMA — auditoría responsive.
 *
 * No hay navegador aquí, así que no podemos medir píxeles reales. Lo que SÍ
 * podemos hacer es comprobar las reglas que causan los fallos clásicos en
 * iPhone: texto que desborda, campos que disparan el zoom de Safari, áreas
 * táctiles pequeñas y contenido tapado por la barra inferior.
 *
 * Referencias de ancho: iPhone SE 320px, iPhone 13 mini 375px, iPhone 15 393px.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = fs.readFileSync(path.join(ROOT, 'css', 'app.css'), 'utf8');

const SMALLEST_PHONE = 320;

/** Ancho aproximado de un texto. Conservador: sobreestima, no subestima. */
const estimateWidth = (text, fontSizePx) => text.length * 0.58 * fontSizePx;

/** Resuelve clamp(min, preferido, max) para un ancho de pantalla dado. */
function resolveClamp(declaration, viewportWidth) {
  const match = declaration.match(/clamp\(\s*([\d.]+)px\s*,\s*([\d.]+)vw\s*,\s*([\d.]+)px\s*\)/);
  if (!match) {
    const fixed = declaration.match(/([\d.]+)px/);
    return fixed ? parseFloat(fixed[1]) : null;
  }
  const [, min, vw, max] = match.map(parseFloat);
  return Math.min(Math.max(min, (vw / 100) * viewportWidth), max);
}

const rule = (selector) => {
  const match = CSS.match(new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`));
  return match ? match[1] : null;
};

// ─────────────────────────────────────────────────────────────

test('Los campos de texto no disparan el zoom automático de Safari en iOS', () => {
  // Safari hace zoom al enfocar cualquier input con menos de 16px.
  const inputRule = CSS.match(/(?:^|\n)input,\s*select,\s*textarea\s*\{([^}]*)\}/);
  assert.ok(inputRule, 'debe existir una regla explícita de tamaño para los campos');
  const size = parseFloat(inputRule[1].match(/font-size:\s*([\d.]+)px/)?.[1] ?? 0);
  assert.ok(size >= 16, `los campos miden ${size}px; iOS hará zoom por debajo de 16px`);
});

test('El texto de la carga cabe en la pantalla más pequeña', () => {
  // Estos son los textos reales que produce formatLoad en el peor caso.
  const cases = [
    { text: 'Peso corporal', selector: '.load-display__load--sm' },
    { text: '2 × 47.5 lb', selector: '.load-display__load--sm' },
    { text: 'Nivel 12', selector: '.load-display__load--md' },
    { text: '32.5 lb', selector: '.load-display__load' },
  ];

  // Ancho útil: pantalla menos el padding lateral de .screen en móvil estrecho.
  const available = SMALLEST_PHONE - 24;

  for (const { text, selector } of cases) {
    const declaration = rule(selector);
    assert.ok(declaration, `falta la regla ${selector}`);
    const fontSize = resolveClamp(declaration.match(/font-size:[^;]+/)[0], SMALLEST_PHONE);
    const width = estimateWidth(text, fontSize);
    assert.ok(width <= available,
      `"${text}" ocuparía ~${Math.round(width)}px a ${Math.round(fontSize)}px, y sólo hay ${available}px`);
  }
});

test('Los tamaños grandes son fluidos, no fijos', () => {
  for (const selector of ['.load-display__load', '.timer__value']) {
    const declaration = rule(selector);
    assert.match(declaration, /clamp\(/, `${selector} usa un tamaño fijo y desbordará en pantallas pequeñas`);
  }
  assert.match(CSS, /h1\s*\{[^}]*clamp\(/, 'los títulos deben escalar con la pantalla');
});

test('Ningún elemento tiene un ancho fijo mayor que la pantalla', () => {
  const offenders = [];
  for (const match of CSS.matchAll(/(?<!min-)(?<!max-)width:\s*(\d+)px/g)) {
    if (Number(match[1]) >= SMALLEST_PHONE - 32) offenders.push(match[0]);
  }
  assert.deepEqual(offenders, [], `anchos fijos que desbordan: ${offenders.join(', ')}`);
});

test('Las áreas táctiles cumplen el mínimo de 44px de Apple', () => {
  const interactive = ['.btn', '.option', '.chip', '.scale__btn'];
  for (const selector of interactive) {
    const declaration = rule(selector);
    assert.ok(declaration, `falta la regla ${selector}`);
    const min = parseFloat(declaration.match(/min-height:\s*([\d.]+)px/)?.[1] ?? 0);
    assert.ok(min >= 44, `${selector} mide ${min}px de alto; el mínimo táctil es 44px`);
  }

  const stepper = rule('.stepper__btn');
  const size = parseFloat(stepper.match(/width:\s*([\d.]+)px/)?.[1] ?? 0);
  assert.ok(size >= 44, `los botones +/- miden ${size}px`);
});

test('Nada queda tapado por la muesca ni por la barra inferior', () => {
  assert.match(CSS, /padding:\s*calc\(env\(safe-area-inset-top\)/, 'la pantalla debe respetar la muesca');
  assert.match(rule('.screen--with-nav'), /env\(safe-area-inset-bottom\)/,
    'el contenido debe dejar hueco a la barra inferior y al indicador de inicio');
  assert.match(rule('.tabbar'), /env\(safe-area-inset-bottom\)/);
});

test('El texto largo rompe en vez de empujar el layout', () => {
  assert.match(CSS, /overflow-wrap:\s*break-word/, 'faltan reglas de corte de palabra');
});

test('Existe un ajuste explícito para pantallas estrechas', () => {
  assert.match(CSS, /@media\s*\(max-width:\s*360px\)/, 'falta el ajuste para iPhone SE');
});

test('Se respeta la preferencia de movimiento reducido', () => {
  assert.match(CSS, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('El contenedor está limitado para que no se estire en pantallas grandes', () => {
  assert.match(rule('#app'), /max-width:\s*\d+px/);
});
