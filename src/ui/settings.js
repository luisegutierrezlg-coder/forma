/** FORMA — ajustes: equipo, datos, privacidad. Todo funcional, nada decorativo. */

import { html, raw, toast } from './dom.js';
import { COPY } from '../config/copy.js';
import { isUsingFallbackStorage } from '../data/db.js';
import { exportBackup, validateBackup, importBackup } from '../data/repositories.js';

// Mancuernas habituales en libras. La usuaria marca las que existen de verdad.
const DUMBBELL_OPTIONS = [2.5, 5, 7.5, 10, 12, 15, 17.5, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
// Discos habituales en libras.
const PLATE_OPTIONS = [1.25, 2.5, 5, 10, 25, 35, 45];
// Pesos habituales de polea cuando la máquina marca libras en vez de niveles.
const CABLE_LB_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80];

const chips = (options, selected, action, suffix = '') => raw(options.map((value) => html`
  <button class="chip" type="button" aria-pressed="${selected.includes(value) ? 'true' : 'false'}"
          data-action="${action}" data-value="${value}">${value}${suffix}</button>`).join(''));

export function render(state) {
  const c = COPY.settings;
  const eq = state.equipment;
  const confirming = state.ui.resetConfirm;

  return html`
    <section class="screen screen--with-nav stack-lg">
      <h1>${c.title}</h1>

      ${isUsingFallbackStorage() ? raw(html`
        <div class="card card--warning"><p class="muted">${c.storageFallback}</p></div>`) : raw('')}

      <div class="stack">
        <p class="eyebrow">${c.equipment}</p>

        <div class="card stack-sm">
          <label class="tiny">${c.dumbbells}</label>
          <div class="chips">${chips(DUMBBELL_OPTIONS, eq.dumbbellWeightsLb, 'set:dumbbell')}</div>
        </div>

        <div class="card stack-sm">
          <div class="field">
            <label for="s-bar">${c.barbell}</label>
            <input id="s-bar" type="number" inputmode="decimal" step="0.5" min="0"
                   value="${eq.barbellWeightLb ?? ''}" placeholder="Sin barra" data-action="set:barWeight">
          </div>
          <label class="tiny">${c.plates}</label>
          <div class="chips">${chips(PLATE_OPTIONS, eq.availablePlateWeightsLb, 'set:plate')}</div>
        </div>

        <div class="card stack-sm">
          <label class="tiny">${c.cable}</label>
          <div class="btn-row">
            <button class="btn ${eq.cableMode === 'lb' ? '' : 'btn--secondary'}" data-action="set:cableMode" data-value="lb">Libras</button>
            <button class="btn ${eq.cableMode === 'level' ? '' : 'btn--secondary'}" data-action="set:cableMode" data-value="level">Niveles</button>
          </div>
          <p class="tiny">${eq.cableMode === 'level'
            ? `Niveles 1 a ${Math.max(...eq.cableValues)}`
            : `Valores: ${eq.cableValues.join(', ')} lb`}</p>
        </div>

        <button class="option" data-action="set:optionalDay"
                aria-pressed="${state.settings.optionalDayEnabled !== false ? 'true' : 'false'}">
          <span class="option__label">${c.optionalDay}</span><span class="option__check">✓</span>
        </button>
      </div>

      <div class="stack">
        <p class="eyebrow">${c.data}</p>
        <div class="card stack-sm">
          <button class="btn btn--secondary btn--block" data-action="data:export">${c.export}</button>
          <p class="tiny">${c.exportNote}</p>
          <label class="btn btn--secondary btn--block" for="import-file" style="cursor:pointer">${c.import}</label>
          <input id="import-file" type="file" accept="application/json,.json" class="sr-only" data-action="data:import">
          <p class="tiny">${c.importNote}</p>
        </div>
      </div>

      <div class="stack">
        <p class="eyebrow">${c.reset}</p>
        <div class="card stack-sm">
          <button class="btn btn--quiet btn--block" data-action="reset:program">${c.resetKeep}</button>
          ${confirming ? raw(html`
            <div class="stack-sm">
              <div class="field">
                <label for="reset-confirm">${c.resetConfirm}</label>
                <input id="reset-confirm" type="text" autocapitalize="characters" data-action="reset:text"
                       value="${state.ui.resetText || ''}">
              </div>
              <div class="btn-row">
                <button class="btn btn--secondary" data-action="reset:cancel">${COPY.common.cancel}</button>
                <button class="btn btn--danger" data-action="reset:eraseConfirm"
                        ${state.ui.resetText === 'BORRAR' ? '' : 'disabled'}>${c.resetAll}</button>
              </div>
            </div>`) : raw(html`
            <button class="btn btn--danger btn--block" data-action="reset:erase">${c.resetAll}</button>`)}
        </div>
      </div>

      <div class="stack">
        <p class="eyebrow">${c.privacy}</p>
        <div class="card card--sunken stack-sm">
          <h3>${c.privacyTitle}</h3>
          <p class="muted">${c.privacyBody}</p>
        </div>
      </div>

      <div class="stack">
        <p class="eyebrow">${COPY.about.title}</p>
        <div class="card card--flat stack-sm">
          ${raw(COPY.about.body.map((p) => html`<p class="muted">${p}</p>`).join(''))}
          <p class="tiny">${COPY.about.disclaimer}</p>
        </div>
      </div>

      <p class="tiny center">FORMA · v1 · esquema de datos 1</p>
    </section>`;
}

const toggle = (list, value) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value].sort((a, b) => a - b);

export const actions = {
  'set:dumbbell': async (app, target) => {
    app.state.equipment.dumbbellWeightsLb = toggle(app.state.equipment.dumbbellWeightsLb, Number(target.dataset.value));
    await app.saveEquipmentState();
    app.render();
  },

  'set:plate': async (app, target) => {
    app.state.equipment.availablePlateWeightsLb = toggle(app.state.equipment.availablePlateWeightsLb, Number(target.dataset.value));
    await app.saveEquipmentState();
    app.render();
  },

  'set:cableMode': async (app, target) => {
    const mode = target.dataset.value;
    app.state.equipment.cableMode = mode;
    app.state.equipment.cableValues = mode === 'level'
      ? Array.from({ length: 12 }, (_, i) => i + 1)
      : [...CABLE_LB_OPTIONS];
    await app.saveEquipmentState();
    app.render();
  },

  'set:optionalDay': async (app) => {
    app.state.settings.optionalDayEnabled = app.state.settings.optionalDayEnabled === false;
    await app.saveSettingsState();
    app.render();
  },

  'data:export': async (app) => {
    try {
      const backup = await exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `forma-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast('Backup descargado.');
    } catch {
      toast(COPY.errors.generic);
    }
  },

  'reset:program': async (app) => {
    await app.resetProgram();
    toast('Programa reiniciado. Tu historial se conserva.');
  },

  'reset:erase': (app) => {
    app.state.ui.resetConfirm = true;
    app.state.ui.resetText = '';
    app.render();
  },

  'reset:cancel': (app) => {
    app.state.ui.resetConfirm = false;
    app.state.ui.resetText = '';
    app.render();
  },

  'reset:eraseConfirm': async (app) => {
    if (app.state.ui.resetText !== 'BORRAR') return;
    await app.eraseAll();
  },
};

export function handleInput(app, target) {
  const action = target.dataset.action;

  if (action === 'set:barWeight') {
    const value = parseFloat(target.value);
    app.state.equipment.barbellWeightLb = Number.isFinite(value) && value > 0 ? value : null;
    app.saveEquipmentState();
    return true;
  }

  if (action === 'reset:text') {
    app.state.ui.resetText = target.value.trim().toUpperCase();
    const button = document.querySelector('[data-action="reset:eraseConfirm"]');
    if (button) button.disabled = app.state.ui.resetText !== 'BORRAR';
    return true;
  }

  if (action === 'data:import') {
    const file = target.files?.[0];
    if (!file) return true;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const { valid, errors } = validateBackup(parsed);
        if (!valid) {
          toast(`${COPY.settings.importInvalid} (${errors[0]})`);
          return;
        }
        await importBackup(parsed);
        await app.reload();
        toast(COPY.settings.importOk);
      } catch {
        toast(COPY.settings.importInvalid);
      }
    };
    reader.onerror = () => toast(COPY.settings.importInvalid);
    reader.readAsText(file);
    return true;
  }

  return false;
}
