/** FORMA — progreso. Todo sale de sesiones reales: nunca hay datos de ejemplo. */

import { html, raw, relativeDate, uid, toast } from './dom.js';
import { COPY } from '../config/copy.js';
import { PROGRAM_WEEKS, TRACKED_EXERCISE_IDS, getExercise, WORKOUTS } from '../config/program.js';
import { computeProgramProgress, TOTAL_CORE_WORKOUTS } from '../engine/program.js';
import { formatLoad, loadChartValue } from '../engine/loads.js';

export function render(state) {
  const c = COPY.progress;
  const { program, sessions } = state;
  const advance = computeProgramProgress(program);
  const series = buildSeries(sessions);
  const tracked = TRACKED_EXERCISE_IDS.filter((id) => (series[id]?.length || 0) >= 1);

  return html`
    <section class="screen screen--with-nav stack-lg">
      <h1>${c.title}</h1>

      <div class="card stack-sm">
        <h2>${c.weekOf(program.currentProgramWeek, PROGRAM_WEEKS)}</h2>
        <p class="muted">${c.workoutsDone(program.completedCoreWorkouts, TOTAL_CORE_WORKOUTS)}</p>
        ${program.completedCoreWorkouts >= 3 ? raw(html`
          <div class="log-row">
            <span class="log-row__name">${c.programProgress}</span>
            <span class="log-row__detail">${advance.percent}%</span>
          </div>
          <p class="tiny">${c.weeksDone(advance.weeksCompleted)}</p>`) : raw('')}
        ${program.completedBonusWorkouts > 0 ? raw(html`
          <p class="tiny">+ ${program.completedBonusWorkouts} ${program.completedBonusWorkouts === 1 ? 'sesión opcional' : 'sesiones opcionales'}</p>`) : raw('')}
      </div>

      ${program.programCompleted ? raw(programSummary(state, series, advance)) : raw('')}

      <div class="stack">
        <p class="eyebrow">${c.trends}</p>
        ${tracked.length ? raw(tracked.map((id) => exerciseCard(id, series[id])).join('')) : raw(html`
          <div class="card card--sunken"><p class="muted">${c.noData}</p></div>`)}
      </div>

      <div class="stack">
        <p class="eyebrow">Sesiones</p>
        ${sessions.length ? raw(html`
          <div class="card card--flat">
            ${raw(sessions.slice(0, 12).map((s) => html`
              <div class="log-row">
                <span class="log-row__name">${WORKOUTS[s.workoutType].name}
                  ${s.wasQuickWorkout ? raw('<span class="pill pill--quick">30 min</span>') : raw('')}
                  ${s.workoutType === 'D' ? raw('<span class="pill pill--optional">Opcional</span>') : raw('')}
                  ${!isCurrentUnitSession(s) ? raw(html`<span class="pill">${c.legacyKgPill}</span>`) : raw('')}</span>
                <span class="log-row__detail">Sem. ${s.programWeek} · ${relativeDate(s.completedAt)}</span>
              </div>`).join(''))}
          </div>`) : raw(html`<div class="card card--sunken"><p class="muted">${c.noSessions}</p></div>`)}
      </div>

      ${raw(bodySection(state))}
    </section>`;
}

/**
 * ¿Esta sesión se registró en la unidad actual (libras)?
 *
 * Las sesiones anteriores al cambio de unidad quedan marcadas por la migración
 * con `loadUnit: 'kg'` y `preUnitChange: true`. Comparar 12 kg con 25 lb como
 * si fueran la misma escala no da una gráfica engañosa: da coordenadas NaN,
 * porque las cargas viejas usan la clave `kg` que el motor en libras ya no lee.
 *
 * Se quedan guardadas —son el diario de lo que pasó— pero no entran en ninguna
 * gráfica, tendencia ni comparación de carga.
 */
function isCurrentUnitSession(session) {
  if (!session) return false;
  if (session.preUnitChange === true) return false;
  // Sin marca de unidad se asume la actual: las sesiones nuevas no la necesitan.
  return session.loadUnit === undefined || session.loadUnit === 'lb';
}

/** Serie temporal por ejercicio a partir del historial real. */
function buildSeries(sessions) {
  /** @type {Record<string, {date:string, value:number, load:any, totalReps:number}[]>} */
  const series = {};
  const ordered = [...sessions]
    .filter(isCurrentUnitSession)
    .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));

  for (const session of ordered) {
    for (const entry of session.exercises || []) {
      const working = (entry.sets || []).filter((s) => !s.isCalibration);
      if (!working.length) continue;
      const load = working[working.length - 1].load;
      (series[entry.exerciseId] ||= []).push({
        date: session.completedAt,
        value: loadChartValue(load),
        load,
        totalReps: working.reduce((sum, s) => sum + s.reps, 0),
      });
    }
  }
  return series;
}

function exerciseCard(exerciseId, points) {
  const c = COPY.progress;
  const exercise = getExercise(exerciseId);
  const first = points[0];
  const last = points[points.length - 1];

  return html`
    <div class="card stack-sm">
      <div class="card-header">
        <h3>${exercise.shortName}</h3>
        <span class="tiny">${points.length} ${points.length === 1 ? 'sesión' : 'sesiones'}</span>
      </div>
      <div class="card-header">
        <div><p class="tiny">${c.start}</p><p class="log-row__detail">${formatLoad(first.load)}</p></div>
        <div style="text-align:right"><p class="tiny">${c.current}</p>
          <p class="log-row__detail">${formatLoad(last.load)}</p></div>
      </div>
      ${points.length >= 2 ? raw(sparkline(points)) : raw('')}
      <details>
        <summary class="tiny" style="cursor:pointer">${c.history}</summary>
        <div style="margin-top:8px">
          ${raw([...points].reverse().slice(0, 6).map((p, i) => html`
            <div class="log-row">
              <span class="log-row__name">${i === 0 ? c.today : relativeDate(p.date)}</span>
              <span class="log-row__detail">${formatLoad(p.load)} · ${p.totalReps} reps</span>
            </div>`).join(''))}
        </div>
      </details>
    </div>`;
}

/** Gráfica de línea con datos reales. Sin librerías. */
function sparkline(points) {
  const width = 300;
  const height = 110;
  const padding = 8;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const coords = points.map((p, i) => {
    const x = padding + (i / Math.max(1, points.length - 1)) * (width - padding * 2);
    const y = height - padding - ((p.value - min) / span) * (height - padding * 2);
    return [x, y];
  });

  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${coords[coords.length - 1][0].toFixed(1)} ${height - padding} L${coords[0][0].toFixed(1)} ${height - padding} Z`;
  const dots = coords.map(([x, y]) => `<circle class="chart__dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`).join('');

  return html`
    <svg class="chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"
         role="img" aria-label="Evolución de la carga a lo largo de las sesiones">
      <path class="chart__area" d="${area}"/>
      <path class="chart__line" d="${line}"/>
      ${raw(dots)}
    </svg>`;
}

function programSummary(state, series, advance) {
  const c = COPY.progress;
  const improvements = TRACKED_EXERCISE_IDS
    .map((id) => {
      const points = series[id];
      if (!points || points.length < 2) return null;
      const first = points[0];
      const last = points[points.length - 1];
      return { id, first, last, delta: last.value - first.value };
    })
    .filter(Boolean)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);

  return html`
    <div class="card card--accent stack">
      <h2>${c.summaryTitle}</h2>
      <p class="muted">${state.program.completedCoreWorkouts} / ${TOTAL_CORE_WORKOUTS} · ${c.weeksDone(advance.weeksCompleted)}</p>
      ${improvements.length ? raw(html`
        <div class="stack-sm">
          <p class="eyebrow">${c.bestImprovements}</p>
          ${raw(improvements.map((i) => html`
            <div class="log-row">
              <span class="log-row__name">${getExercise(i.id).shortName}</span>
              <span class="log-row__detail">${formatLoad(i.first.load)} → ${formatLoad(i.last.load)}</span>
            </div>`).join(''))}
        </div>`) : raw('')}
    </div>`;
}

function bodySection(state) {
  const c = COPY.progress;
  const measurements = state.measurements || [];
  const draft = state.ui.measurementDraft;

  return html`
    <div class="stack">
      <p class="eyebrow">${c.body}</p>
      <div class="card card--flat stack-sm">
        <p class="tiny">${c.bodyOptional}</p>
        ${measurements.length ? raw(measurements.slice(-4).reverse().map((m) => html`
          <div class="log-row">
            <span class="log-row__name">${relativeDate(m.date)}</span>
            <span class="log-row__detail">${[
              m.weightKg ? `${m.weightKg} kg` : null,
              m.waistCm ? `cintura ${m.waistCm}` : null,
              m.hipsCm ? `cadera ${m.hipsCm}` : null,
              m.thighCm ? `muslo ${m.thighCm}` : null,
            ].filter(Boolean).join(' · ') || 'Foto guardada'}</span>
          </div>`).join('')) : raw('')}

        ${draft?.photoDataUrl ? raw(html`
          <p class="tiny">${c.photoReady}</p>`) : raw('')}

        ${draft ? raw(html`
          <div class="stack-sm">
            <div class="field"><label for="m-weight">${c.weight}</label>
              <input id="m-weight" type="number" inputmode="decimal" step="0.1" data-action="m:weightKg" value="${draft.weightKg ?? ''}"></div>
            <div class="field"><label for="m-waist">${c.waist}</label>
              <input id="m-waist" type="number" inputmode="decimal" step="0.5" data-action="m:waistCm" value="${draft.waistCm ?? ''}"></div>
            <div class="field"><label for="m-hips">${c.hips}</label>
              <input id="m-hips" type="number" inputmode="decimal" step="0.5" data-action="m:hipsCm" value="${draft.hipsCm ?? ''}"></div>
            <div class="field"><label for="m-thigh">${c.thigh}</label>
              <input id="m-thigh" type="number" inputmode="decimal" step="0.5" data-action="m:thighCm" value="${draft.thighCm ?? ''}"></div>
            <div class="field"><label for="m-photo">${c.photo}</label>
              <input id="m-photo" type="file" accept="image/*" data-action="m:photo"></div>
            <div class="btn-row">
              <button class="btn btn--secondary" data-action="m:cancel">${COPY.common.cancel}</button>
              <button class="btn" data-action="m:save">${c.save}</button>
            </div>
          </div>`) : raw(html`
          <button class="btn btn--secondary btn--block" data-action="m:open">${c.bodyAdd}</button>`)}
      </div>

      ${raw(photosSection(state))}
    </div>`;
}

/**
 * Galería local de fotos de progreso. Viven en el almacén `photos` de
 * IndexedDB, nunca dentro de las mediciones ni del backup.
 */
function photosSection(state) {
  const c = COPY.progress;
  const photos = [...(state.photos || [])].sort((a, b) => new Date(b.date) - new Date(a.date));

  return html`
    <div class="card card--flat stack-sm">
      <p class="eyebrow">${c.photosTitle}</p>
      <p class="tiny">${c.photosNote}</p>
      ${photos.length ? raw(html`
        <div class="photo-grid">
          ${raw(photos.map((photo) => html`
            <figure class="photo-grid__item">
              <img src="${photo.dataUrl}" alt="Foto de progreso del ${relativeDate(photo.date)}" loading="lazy">
              <figcaption class="tiny">${relativeDate(photo.date)}</figcaption>
              <button class="btn btn--ghost" data-action="photo:delete" data-id="${photo.id}">
                ${c.photoDelete}
              </button>
            </figure>`).join(''))}
        </div>`) : raw(html`<p class="muted">${c.noPhotos}</p>`)}
    </div>`;
}

export const actions = {
  'm:open': (app) => { app.state.ui.measurementDraft = { date: new Date().toISOString() }; app.render(); },
  'm:cancel': (app) => { app.state.ui.measurementDraft = null; app.render(); },
  'm:save': async (app) => {
    const draft = app.state.ui.measurementDraft;
    if (!draft) return;

    // La imagen NO se guarda dentro de la medición: va a su propio almacén.
    // Así el backup queda ligero y la medición conserva sólo números.
    const { photoDataUrl, ...measurement } = draft;
    const id = uid();
    let photoId;

    if (photoDataUrl) {
      photoId = uid();
      await app.addPhoto({ id: photoId, measurementId: id, date: draft.date, dataUrl: photoDataUrl });
    }

    await app.addMeasurement({ id, ...measurement, ...(photoId ? { photoId } : {}) });
    app.state.ui.measurementDraft = null;
    toast('Guardado en este dispositivo.');
    app.render();
  },

  'photo:delete': async (app, target) => {
    await app.removePhoto(target.dataset.id);
    toast('Foto borrada.');
    app.render();
  },
};

export function handleInput(app, target) {
  const action = target.dataset.action;
  if (!action?.startsWith('m:')) return false;
  // Si por lo que sea no hay borrador abierto, lo creamos: escribir en un
  // campo visible nunca debe perderse en silencio.
  const draft = (app.state.ui.measurementDraft ||= { date: new Date().toISOString() });

  if (action === 'm:photo') {
    const file = target.files?.[0];
    if (!file) return true;
    if (!file.type.startsWith('image/')) {
      toast(COPY.errors.photoUnsupported);
      return true;
    }
    const reader = new FileReader();
    reader.onload = () => { draft.photoDataUrl = reader.result; toast(COPY.progress.photoReady); };
    reader.onerror = () => toast(COPY.errors.photoUnsupported);
    reader.readAsDataURL(file);
    return true;
  }

  const field = action.slice(2);
  const value = parseFloat(target.value);
  draft[field] = Number.isFinite(value) ? value : undefined;
  return true;
}
