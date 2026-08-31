/** FORMA — onboarding (2–3 minutos). Captura el equipo REAL del gimnasio. */

import { html, raw, toast } from './dom.js';
import { COPY } from '../config/copy.js';
import { defaultEquipment } from '../data/repositories.js';

// Mancuernas habituales en libras. La usuaria marca las que existen de verdad.
const DUMBBELL_OPTIONS = [2.5, 5, 7.5, 10, 12, 15, 17.5, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
// Discos habituales en libras.
const PLATE_OPTIONS = [1.25, 2.5, 5, 10, 25, 35, 45];
const CABLE_LB_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80];
const TOTAL_STEPS = 8;

export function initOnboardingDraft() {
  return { step: 0, equipment: defaultEquipment(), barbellChoice: '45 lb', cableLevels: 12 };
}

const chips = (options, selected, action, suffix = '') => raw(options.map((value) => html`
  <button class="chip" type="button" role="button" aria-pressed="${selected.includes(value) ? 'true' : 'false'}"
          data-action="${action}" data-value="${value}">${value}${suffix}</button>`).join(''));

export function render(state) {
  const draft = state.ui.onboarding;
  const c = COPY.onboarding;
  const step = draft.step;

  const dots = raw(Array.from({ length: TOTAL_STEPS }, (_, i) =>
    `<span class="dot ${i < step ? 'is-done' : i === step ? 'is-current' : ''}"></span>`).join(''));

  return html`
    <section class="screen stack-lg">
      <div class="dots" aria-label="Paso ${step + 1} de ${TOTAL_STEPS}">${dots}</div>
      ${raw(STEPS[step](draft, c))}
    </section>`;
}

const STEPS = [
  // 1 — Bienvenida
  (draft, c) => html`
    <div class="stack-lg" style="padding-top:10vh">
      <h1>${c.s1Title}</h1>
      <ul class="stack-sm" style="list-style:none;padding:0;margin:0">
        ${raw(c.s1Points.map((p) => html`<li class="muted">· ${p}</li>`).join(''))}
      </ul>
      <button class="btn btn--block btn--lg" data-action="ob:next">${c.s1Cta}</button>
    </div>`,

  // 2 — Objetivos
  (draft, c) => html`
    <div class="stack-lg">
      <h1>${c.s2Title}</h1>
      <div class="card stack">
        ${raw(c.goals.map((g) => html`<div class="log-row"><span class="log-row__name">${g}</span><span class="option__check" style="opacity:1">✓</span></div>`).join(''))}
      </div>
      <p class="muted">${c.s2Note}</p>
      ${raw(navButtons(c))}
    </div>`,

  // 3 — Frecuencia
  (draft, c) => html`
    <div class="stack-lg">
      <h1>${c.s3Title}</h1>
      <div class="card stack">
        <h2>${c.s3Main}</h2>
        <p class="muted">${c.s3Optional}</p>
      </div>
      <div class="card card--accent">
        <p>${c.s3Note}</p>
      </div>
      ${raw(navButtons(c))}
    </div>`,

  // 4 — Mancuernas
  (draft, c) => html`
    <div class="stack-lg">
      <h1>${c.s4Title}</h1>
      <p class="muted">${c.s4Note}</p>
      <div class="chips">${chips(DUMBBELL_OPTIONS, draft.equipment.dumbbellWeightsLb, 'ob:dumbbell')}</div>
      ${raw(navButtons(c))}
    </div>`,

  // 5 — Barra
  (draft, c) => html`
    <div class="stack-lg">
      <h1>${c.s5Title}</h1>
      <div class="stack-sm">
        ${raw(c.s5Options.map((label) => html`
          <button class="option" type="button" aria-pressed="${draft.barbellChoice === label ? 'true' : 'false'}"
                  data-action="ob:barbell" data-value="${label}">
            <span class="option__label">${label}</span><span class="option__check">✓</span>
          </button>`).join(''))}
      </div>
      ${draft.barbellChoice === 'Otro' ? raw(html`
        <div class="field">
          <label for="ob-bar">Peso de la barra en libras</label>
          <input id="ob-bar" type="number" inputmode="decimal" min="5" max="40" step="0.5"
                 value="${draft.equipment.barbellWeightLb || 20}" data-action="ob:barWeight">
        </div>`) : raw('')}
      <p class="tiny">${c.s5Note}</p>
      ${raw(navButtons(c))}
    </div>`,

  // 6 — Discos
  (draft, c) => html`
    <div class="stack-lg">
      <h1>${c.s6Title}</h1>
      <p class="muted">${c.s6Note}</p>
      <div class="chips">${chips(PLATE_OPTIONS, draft.equipment.availablePlateWeightsLb, 'ob:plate')}</div>
      ${raw(navButtons(c))}
    </div>`,

  // 7 — Polea
  (draft, c) => html`
    <div class="stack-lg">
      <h1>${c.s7Title}</h1>
      <p class="muted">${c.s7Question}</p>
      <div class="stack-sm">
        <button class="option" type="button" aria-pressed="${draft.equipment.cableMode === 'lb' ? 'true' : 'false'}"
                data-action="ob:cableMode" data-value="lb">
          <span class="option__label">${c.s7Lb}</span><span class="option__check">✓</span>
        </button>
        <button class="option" type="button" aria-pressed="${draft.equipment.cableMode === 'level' ? 'true' : 'false'}"
                data-action="ob:cableMode" data-value="level">
          <span class="option__label">${c.s7Level}</span><span class="option__check">✓</span>
        </button>
      </div>
      ${draft.equipment.cableMode === 'level' ? raw(html`
        <div class="field">
          <label for="ob-levels">¿Cuántos niveles tiene?</label>
          <input id="ob-levels" type="number" inputmode="numeric" min="4" max="30" step="1"
                 value="${draft.cableLevels}" data-action="ob:cableLevels">
        </div>`) : raw(html`
        <div class="chips">${chips(CABLE_LB_OPTIONS, draft.equipment.cableValues, 'ob:cableLb')}</div>`)}
      <p class="tiny">${c.s7Note}</p>
      ${raw(navButtons(c))}
    </div>`,

  // 8 — Listo
  (draft, c) => html`
    <div class="stack-lg" style="padding-top:8vh">
      <h1>${c.s8Title}</h1>
      <p class="muted">12 semanas · 3 entrenamientos por semana · progresión automática.</p>
      <button class="btn btn--block btn--lg" data-action="ob:finish">${c.s8Cta}</button>
      <button class="btn btn--ghost btn--block" data-action="ob:back">${c.back}</button>
    </div>`,
];

const navButtons = (c) => html`
  <div class="btn-row">
    <button class="btn btn--secondary" data-action="ob:back">${c.back}</button>
    <button class="btn" data-action="ob:next">${c.next}</button>
  </div>`;

const toggle = (list, value) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value].sort((a, b) => a - b);

export const actions = {
  'ob:next': (app) => {
    const draft = app.state.ui.onboarding;
    if (draft.step === 3 && !draft.equipment.dumbbellWeightsLb.length) {
      toast('Marca al menos una mancuerna para poder proponerte pesos reales.');
      return;
    }
    draft.step = Math.min(TOTAL_STEPS - 1, draft.step + 1);
    app.render();
  },

  'ob:back': (app) => {
    const draft = app.state.ui.onboarding;
    draft.step = Math.max(0, draft.step - 1);
    app.render();
  },

  'ob:dumbbell': (app, target) => {
    const draft = app.state.ui.onboarding;
    draft.equipment.dumbbellWeightsLb = toggle(draft.equipment.dumbbellWeightsLb, Number(target.dataset.value));
    app.render();
  },

  'ob:plate': (app, target) => {
    const draft = app.state.ui.onboarding;
    draft.equipment.availablePlateWeightsLb = toggle(draft.equipment.availablePlateWeightsLb, Number(target.dataset.value));
    app.render();
  },

  'ob:cableLb': (app, target) => {
    const draft = app.state.ui.onboarding;
    draft.equipment.cableValues = toggle(draft.equipment.cableValues, Number(target.dataset.value));
    app.render();
  },

  'ob:barbell': (app, target) => {
    const draft = app.state.ui.onboarding;
    const choice = target.dataset.value;
    draft.barbellChoice = choice;
    if (choice === 'No sé todavía') draft.equipment.barbellWeightLb = null;
    // Las etiquetas son "45 lb", "35 lb"…: parseFloat toma el número y descarta la unidad.
    else if (choice !== 'Otro') draft.equipment.barbellWeightLb = parseFloat(choice);
    app.render();
  },

  'ob:cableMode': (app, target) => {
    const draft = app.state.ui.onboarding;
    draft.equipment.cableMode = target.dataset.value;
    draft.equipment.cableValues = draft.equipment.cableMode === 'level'
      ? Array.from({ length: draft.cableLevels }, (_, i) => i + 1)
      : [...CABLE_LB_OPTIONS];
    app.render();
  },

  'ob:finish': async (app) => {
    const draft = app.state.ui.onboarding;
    if (draft.equipment.cableMode === 'level') {
      draft.equipment.cableValues = Array.from({ length: draft.cableLevels }, (_, i) => i + 1);
    }
    await app.completeOnboarding(draft.equipment);
  },
};

/** Cambios en inputs numéricos del onboarding. */
export function handleInput(app, target) {
  const draft = app.state.ui.onboarding;
  if (!draft) return false;
  if (target.dataset.action === 'ob:barWeight') {
    draft.equipment.barbellWeightLb = parseFloat(target.value) || null;
    return true;
  }
  if (target.dataset.action === 'ob:cableLevels') {
    draft.cableLevels = Math.max(4, Math.min(30, parseInt(target.value, 10) || 12));
    draft.equipment.cableValues = Array.from({ length: draft.cableLevels }, (_, i) => i + 1);
    return true;
  }
  return false;
}
