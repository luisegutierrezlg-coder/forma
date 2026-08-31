/**
 * FORMA — sistema de medios de ejercicio.
 *
 * Diseñado para ser REEMPLAZABLE: si mañana grabas vídeos propios, basta con
 * poner `demoAsset: 'assets/hip-thrust.mp4'` en la definición del ejercicio y
 * la lógica de entrenamiento no cambia ni una línea.
 *
 * Mientras tanto, se muestran esquemas de posición dibujados localmente.
 * Son ESQUEMAS: indican posición y recorrido, no pretenden ser anatómicamente
 * exactos, y así se etiquetan en la interfaz.
 *
 * Sin CDN externos. Sin vídeo de pago. Sin hotlink a material con derechos.
 */

import { html, raw } from './dom.js';

const FIGURE = 'demo__figure';
const GHOST = 'demo__ghost';

/** Esquemas por patrón de movimiento. viewBox estable 0 0 320 170. */
export const DIAGRAMS = {
  hip_thrust: `
    <rect x="14" y="60" width="78" height="10" rx="4" class="demo__prop"/>
    <rect x="20" y="70" width="8" height="52" rx="3" class="demo__prop"/>
    <line x1="30" y1="66" x2="132" y2="66" class="${FIGURE}"/>
    <circle cx="26" cy="55" r="12" class="${FIGURE}"/>
    <line x1="132" y1="66" x2="176" y2="120" class="${FIGURE}"/>
    <line x1="176" y1="120" x2="176" y2="150" class="${FIGURE}"/>
    <rect x="112" y="46" width="46" height="14" rx="6" class="demo__load"/>
    <path d="M30 104 L128 104 L172 122" class="${GHOST}"/>
    <path d="M196 118 q26 -34 0 -62" class="${GHOST}"/>
    <path d="M196 56 l-9 4 l9 6 z" fill="var(--border-strong)"/>
  `,
  squat: `
    <circle cx="150" cy="34" r="13" class="${FIGURE}"/>
    <line x1="150" y1="47" x2="150" y2="92" class="${FIGURE}"/>
    <line x1="150" y1="92" x2="126" y2="120" class="${FIGURE}"/>
    <line x1="126" y1="120" x2="132" y2="152" class="${FIGURE}"/>
    <line x1="150" y1="92" x2="174" y2="120" class="${FIGURE}"/>
    <line x1="174" y1="120" x2="168" y2="152" class="${FIGURE}"/>
    <rect x="136" y="52" width="28" height="26" rx="7" class="demo__load"/>
    <path d="M150 47 L150 78 L132 96 L138 128" class="${GHOST}"/>
    <line x1="112" y1="152" x2="188" y2="152" class="demo__baseline" stroke="var(--border-strong)" stroke-width="2"/>
  `,
  lunge: `
    <circle cx="140" cy="34" r="13" class="${FIGURE}"/>
    <line x1="140" y1="47" x2="142" y2="94" class="${FIGURE}"/>
    <line x1="142" y1="94" x2="112" y2="120" class="${FIGURE}"/>
    <line x1="112" y1="120" x2="110" y2="152" class="${FIGURE}"/>
    <line x1="142" y1="94" x2="186" y2="124" class="${FIGURE}"/>
    <line x1="186" y1="124" x2="204" y2="150" class="${FIGURE}"/>
    <rect x="98" y="70" width="16" height="26" rx="6" class="demo__load"/>
    <rect x="170" y="70" width="16" height="26" rx="6" class="demo__load"/>
    <line x1="90" y1="152" x2="230" y2="152" stroke="var(--border-strong)" stroke-width="2"/>
    <path d="M196 148 q10 -14 0 -26" class="${GHOST}"/>
  `,
  hinge: `
    <circle cx="82" cy="60" r="13" class="${FIGURE}"/>
    <line x1="95" y1="64" x2="164" y2="80" class="${FIGURE}"/>
    <line x1="164" y1="80" x2="172" y2="118" class="${FIGURE}"/>
    <line x1="172" y1="118" x2="168" y2="150" class="${FIGURE}"/>
    <line x1="118" y1="70" x2="118" y2="118" class="${FIGURE}"/>
    <rect x="104" y="118" width="30" height="14" rx="6" class="demo__load"/>
    <path d="M92 44 L164 44 L172 84" class="${GHOST}"/>
    <line x1="140" y1="152" x2="210" y2="152" stroke="var(--border-strong)" stroke-width="2"/>
    <path d="M196 74 q22 26 0 48" class="${GHOST}"/>
  `,
  pull: `
    <rect x="150" y="96" width="110" height="9" rx="4" class="demo__prop"/>
    <rect x="238" y="105" width="8" height="46" rx="3" class="demo__prop"/>
    <circle cx="76" cy="66" r="13" class="${FIGURE}"/>
    <line x1="89" y1="70" x2="176" y2="84" class="${FIGURE}"/>
    <line x1="176" y1="84" x2="182" y2="120" class="${FIGURE}"/>
    <line x1="182" y1="120" x2="178" y2="152" class="${FIGURE}"/>
    <line x1="120" y1="76" x2="120" y2="112" class="${FIGURE}"/>
    <rect x="108" y="112" width="26" height="13" rx="5" class="demo__load"/>
    <path d="M120 112 L120 82" class="${GHOST}"/>
    <path d="M138 100 l6 -12 l-13 3 z" fill="var(--border-strong)"/>
  `,
  push: `
    <rect x="60" y="104" width="200" height="10" rx="5" class="demo__prop"/>
    <rect x="84" y="114" width="8" height="38" rx="3" class="demo__prop"/>
    <circle cx="86" cy="90" r="13" class="${FIGURE}"/>
    <line x1="99" y1="96" x2="196" y2="100" class="${FIGURE}"/>
    <line x1="140" y1="98" x2="140" y2="58" class="${FIGURE}"/>
    <line x1="176" y1="99" x2="176" y2="58" class="${FIGURE}"/>
    <rect x="126" y="42" width="28" height="14" rx="6" class="demo__load"/>
    <rect x="162" y="42" width="28" height="14" rx="6" class="demo__load"/>
    <path d="M140 98 L120 74 M176 99 L196 74" class="${GHOST}"/>
  `,
  overhead: `
    <circle cx="152" cy="76" r="13" class="${FIGURE}"/>
    <line x1="152" y1="89" x2="152" y2="126" class="${FIGURE}"/>
    <line x1="152" y1="126" x2="136" y2="152" class="${FIGURE}"/>
    <line x1="152" y1="126" x2="168" y2="152" class="${FIGURE}"/>
    <line x1="152" y1="96" x2="120" y2="66" class="${FIGURE}"/>
    <line x1="152" y1="96" x2="184" y2="66" class="${FIGURE}"/>
    <rect x="104" y="52" width="28" height="14" rx="6" class="demo__load"/>
    <rect x="172" y="52" width="28" height="14" rx="6" class="demo__load"/>
    <path d="M118 66 L122 30 M186 66 L182 30" class="${GHOST}"/>
    <path d="M122 34 l-6 8 l12 0 z" fill="var(--border-strong)"/>
    <path d="M182 34 l-6 8 l12 0 z" fill="var(--border-strong)"/>
  `,
  cable_leg: `
    <rect x="34" y="24" width="10" height="128" rx="4" class="demo__prop"/>
    <line x1="44" y1="126" x2="120" y2="126" class="${GHOST}"/>
    <circle cx="176" cy="40" r="13" class="${FIGURE}"/>
    <line x1="176" y1="53" x2="176" y2="100" class="${FIGURE}"/>
    <line x1="176" y1="100" x2="184" y2="152" class="${FIGURE}"/>
    <line x1="176" y1="100" x2="124" y2="126" class="${FIGURE}"/>
    <path d="M176 100 L150 150" class="${GHOST}"/>
    <circle cx="124" cy="126" r="6" class="demo__load"/>
    <path d="M148 140 q-14 -12 -22 -16" class="${GHOST}"/>
  `,
  cable_core: `
    <rect x="34" y="24" width="10" height="128" rx="4" class="demo__prop"/>
    <line x1="44" y1="52" x2="122" y2="60" class="${GHOST}"/>
    <circle cx="176" cy="46" r="13" class="${FIGURE}"/>
    <line x1="176" y1="59" x2="178" y2="106" class="${FIGURE}"/>
    <line x1="178" y1="106" x2="164" y2="152" class="${FIGURE}"/>
    <line x1="178" y1="106" x2="194" y2="152" class="${FIGURE}"/>
    <line x1="176" y1="70" x2="126" y2="62" class="${FIGURE}"/>
    <circle cx="122" cy="61" r="6" class="demo__load"/>
    <path d="M176 70 L146 84" class="${GHOST}"/>
  `,
  floor_core: `
    <line x1="52" y1="130" x2="268" y2="130" stroke="var(--border-strong)" stroke-width="2"/>
    <circle cx="86" cy="112" r="13" class="${FIGURE}"/>
    <line x1="99" y1="116" x2="172" y2="120" class="${FIGURE}"/>
    <line x1="172" y1="120" x2="188" y2="82" class="${FIGURE}"/>
    <line x1="188" y1="82" x2="220" y2="94" class="${FIGURE}"/>
    <path d="M172 120 L206 118 L228 96" class="${GHOST}"/>
    <line x1="104" y1="108" x2="128" y2="86" class="${FIGURE}"/>
  `,
  lateral_raise: `
    <circle cx="160" cy="46" r="13" class="${FIGURE}"/>
    <line x1="160" y1="59" x2="160" y2="112" class="${FIGURE}"/>
    <line x1="160" y1="112" x2="146" y2="152" class="${FIGURE}"/>
    <line x1="160" y1="112" x2="174" y2="152" class="${FIGURE}"/>
    <line x1="160" y1="70" x2="106" y2="72" class="${FIGURE}"/>
    <line x1="160" y1="70" x2="214" y2="72" class="${FIGURE}"/>
    <rect x="84" y="66" width="24" height="12" rx="5" class="demo__load"/>
    <rect x="212" y="66" width="24" height="12" rx="5" class="demo__load"/>
    <path d="M160 70 L120 110 M160 70 L200 110" class="${GHOST}"/>
  `,
};

/** Familia de ejercicio → esquema. Exportado para que las pruebas
 *  detecten cualquier familia nueva que se quede sin dibujo propio. */
export const FAMILY_TO_DIAGRAM = {
  hip_thrust: 'hip_thrust',
  squat: 'squat',
  unilateral_knee_dominant: 'lunge',
  unilateral_knee_dominant_secondary: 'lunge',
  hip_hinge: 'hinge',
  horizontal_pull: 'pull',
  horizontal_push: 'push',
  vertical_push: 'overhead',
  hip_abduction: 'cable_leg',
  hip_extension_isolation: 'cable_leg',
  core_flexion: 'cable_core',
  anti_rotation_core: 'cable_core',
  anti_extension_core: 'floor_core',
  lateral_delt: 'lateral_raise',
};

/**
 * Resuelve el medio a mostrar para un ejercicio.
 * @returns {{kind:'video'|'image'|'diagram', src?:string, poster?:string, svg?:string}}
 */
export function getExerciseMedia(exercise) {
  const asset = exercise.demoAsset;
  if (asset) {
    const isVideo = /\.(mp4|webm)$/i.test(asset);
    return { kind: isVideo ? 'video' : 'image', src: asset, poster: exercise.posterAsset };
  }
  const key = exercise.fallbackDiagram || FAMILY_TO_DIAGRAM[exercise.family] || 'squat';
  return { kind: 'diagram', svg: DIAGRAMS[key] || DIAGRAMS.squat };
}

/** Bloque HTML del medio, listo para insertar. */
export function renderExerciseMedia(exercise) {
  const media = getExerciseMedia(exercise);

  if (media.kind === 'video') {
    return html`
      <div class="demo">
        <video src="${media.src}" poster="${media.poster || ''}" muted loop autoplay playsinline
               aria-label="Demostración de ${exercise.name}"></video>
      </div>`;
  }
  if (media.kind === 'image') {
    return html`<div class="demo"><img src="${media.src}" alt="Demostración de ${exercise.name}"></div>`;
  }

  return html`
    <figure class="demo" style="margin:0">
      <svg viewBox="0 0 320 170" role="img" aria-label="Esquema de posición de ${exercise.name}">
        ${raw(media.svg)}
      </svg>
    </figure>
    <p class="tiny center" style="margin-top:6px">Esquema de posición · consulta “¿Cómo lo hago?” para el detalle</p>`;
}
