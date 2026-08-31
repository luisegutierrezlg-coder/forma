/** FORMA — utilidades mínimas de DOM. Sin framework, sin dependencias. */

/** Escapa texto que se inserta en HTML. */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Template literal que escapa los valores interpolados. Usa `raw()` para HTML ya seguro. */
export function html(strings, ...values) {
  return strings.reduce((out, str, i) => {
    const value = values[i - 1];
    const rendered = value && value.__raw
      ? value.value
      : Array.isArray(value)
        ? value.map((v) => (v && v.__raw ? v.value : esc(v))).join('')
        : esc(value);
    return out + rendered + str;
  });
}

/** Marca una cadena como HTML seguro ya construido. */
export const raw = (value) => ({ __raw: true, value: value ?? '' });

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Delegación de eventos por atributo data-action. */
export function onAction(root, event, handler) {
  root.addEventListener(event, (e) => {
    const target = e.target.closest('[data-action]');
    if (!target || !root.contains(target)) return;
    handler(target.dataset.action, target, e);
  });
}

/** Vibración corta si el dispositivo la soporta. Nunca es el único aviso. */
export function vibrate(pattern = [180, 90, 180]) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch { /* soporte variable entre navegadores: se ignora en silencio */ }
}

let toastTimer = null;
export function toast(message) {
  const existing = $('.toast');
  if (existing) existing.remove();
  const node = document.createElement('div');
  node.className = 'toast';
  node.setAttribute('role', 'status');
  node.textContent = message;
  document.body.appendChild(node);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.remove(), 3200);
}

/** Formatea segundos como m:ss */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Fecha relativa en lenguaje natural. */
export function relativeDate(iso) {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  if (days < 14) return 'hace una semana';
  if (days < 31) return `hace ${Math.floor(days / 7)} semanas`;
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
