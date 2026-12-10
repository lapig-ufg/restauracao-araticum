import { fetchClimateGeometry } from '../../shared/api.js';
import { t } from '../../shared/localization.js';
import { closeIcon, infoIcon } from '../../shared/panel-buttons.js';
import { createClimateColorPicker } from './climate-color-picker.js';
import {
  climateClasses,
  climateClassLabel,
  climateOverride,
  defaultClimateStyles,
  visibleClimateLayers,
} from '../map/layers/climate-style.js';

function createSpeciesCard(layer, store, picker) {
  const card = document.createElement('article');
  card.className = 'layer-card is-visible climate-species-card';
  card.innerHTML = `
    <h3 class="climate-species-heading">
      <button type="button" class="climate-species-title" aria-expanded="true"></button>
    </h3>
    <button type="button" class="panel-icon-button layer-metadata-button">${infoIcon}</button>
    <div class="layer-details">
      <div data-controls></div>
      <p data-status role="status" hidden></p>
      <div class="download-actions climate-actions">
        <button type="button">${t('climate_styles.reset')}</button>
      </div>
    </div>
  `;
  const heading = card.querySelector('.climate-species-title');
  const details = card.querySelector('.layer-details');
  details.id = `climate-details-${layer.idLayer}`;
  heading.setAttribute('aria-controls', details.id);
  heading.textContent = layer.labelLayer;
  heading.addEventListener('click', () => {
    details.hidden = !details.hidden;
    heading.setAttribute('aria-expanded', String(!details.hidden));
  });
  const info = card.querySelector('.layer-metadata-button');
  info.setAttribute('aria-label', t('left_sidebar.metadata_for', { layer: layer.labelLayer }));
  info.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('araticum:metadata-open', { detail: layer }));
  });

  const controls = card.querySelector('[data-controls]');
  const status = card.querySelector('[data-status]');
  const reset = card.querySelector('.climate-actions button');
  const defaults = defaultClimateStyles(layer.selectedType);
  const fields = new Map();
  let override = climateOverride(store.getState(), layer);
  let styles = override?.styles || defaults;
  let pending = null;

  function setStatus(message = '') {
    status.textContent = message;
    status.hidden = !message;
  }

  function save(value) {
    const climateStyles = new Map(store.getState().climateStyles);
    if (value) climateStyles.set(layer.idLayer, value);
    else climateStyles.delete(layer.idLayer);
    store.setState({ climateStyles });
  }

  function syncInputs() {
    for (const [id, { color, opacity, value }] of fields) {
      color.style.backgroundColor = styles[id].color;
      opacity.value = String(Math.round(styles[id].opacity * 100));
      value.textContent = `${opacity.value}%`;
    }
  }

  async function update(id, patch) {
    styles = { ...styles, [id]: { ...styles[id], ...patch } };
    reset.disabled = false;

    if (override) {
      override = { ...override, styles };
      save(override);
      return;
    }
    if (pending) return;

    const request = new AbortController();
    pending = request;
    setStatus(t('climate_styles.loading'));
    try {
      const data = await fetchClimateGeometry(layer.selectedType, request.signal);
      if (request.signal.aborted) return;
      override = { valueType: layer.selectedType, data, styles };
      save(override);
      setStatus();
    } catch {
      if (request.signal.aborted) return;
      styles = defaults;
      syncInputs();
      reset.disabled = true;
      setStatus(t('climate_styles.error'));
    } finally {
      if (pending === request) pending = null;
    }
  }

  for (const id of climateClasses) {
    const row = document.createElement('fieldset');
    row.className = 'climate-style-row';
    row.innerHTML = `
      <legend>${climateClassLabel(id)}</legend>
      <div class="climate-color-control">${t('climate_styles.color')}
        <button type="button" class="climate-color-swatch"></button>
      </div>
      <label class="opacity-control">
        <input type="range" min="0" max="100">
        <span>${t('climate_styles.opacity')} · <output></output></span>
      </label>
    `;
    const color = row.querySelector('.climate-color-swatch');
    const opacity = row.querySelector('input[type="range"]');
    const value = row.querySelector('output');
    opacity.setAttribute('aria-label', t('climate_styles.opacity'));
    color.setAttribute('aria-label', `${t('climate_styles.color')} · ${climateClassLabel(id)}`);
    color.addEventListener('click', () => {
      picker.open(styles[id].color, (next) => {
        color.style.backgroundColor = next;
        update(id, { color: next });
      });
    });
    opacity.addEventListener('input', () => {
      value.textContent = `${opacity.value}%`;
      update(id, { opacity: Number(opacity.value) / 100 });
    });
    fields.set(id, { color, opacity, value });
    controls.append(row);
  }
  syncInputs();
  reset.disabled = !override;

  reset.addEventListener('click', () => {
    pending?.abort();
    pending = null;
    override = null;
    styles = defaults;
    syncInputs();
    setStatus();
    reset.disabled = true;
    save(null);
  });

  return {
    element: card,
    layer,
    destroy() {
      pending?.abort();
      card.remove();
    },
  };
}

export function createClimateStylesPanel({ root, mapTarget, store }) {
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'climate-sidebar-handle';
  handle.setAttribute('aria-controls', 'climate-styles-panel');
  handle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>';

  const panel = document.createElement('aside');
  panel.id = 'climate-styles-panel';
  panel.className = 'right-panel map-swipe-panel climate-styles-panel';
  panel.setAttribute('aria-labelledby', 'climate-styles-title');
  panel.innerHTML = `
    <header class="map-swipe-header">
      <h2 id="climate-styles-title">${t('climate_styles.title')}</h2>
      <button type="button" class="panel-icon-button panel-icon-button--close"
        aria-label="${t('climate_styles.close')}">${closeIcon}</button>
    </header>
    <div class="climate-styles-content">
      <p data-empty role="status">${t('climate_styles.empty')}</p>
      <div class="climate-species-list"></div>
    </div>
  `;
  handle.hidden = true;
  mapTarget.append(handle);
  root.append(panel);
  const picker = createClimateColorPicker(root);

  const list = panel.querySelector('.climate-species-list');
  const cards = new Map();
  function render(state) {
    const layers = visibleClimateLayers(state);
    const open = state.climatePanelOpen && layers.length > 0;
    handle.hidden = !layers.length || state.swipePanelOpen || state.rightPanelOpen;
    panel.hidden = !open;
    handle.setAttribute('aria-expanded', String(open));
    const label = t(open ? 'climate_styles.close' : 'climate_styles.open');
    handle.setAttribute('aria-label', label);
    handle.title = label;
    const byId = new Map(layers.map((layer) => [layer.idLayer, layer]));
    for (const [id, card] of cards) {
      if (byId.get(id) !== card.layer) {
        card.destroy();
        cards.delete(id);
      }
    }
    for (const layer of layers) {
      if (cards.has(layer.idLayer)) continue;
      const card = createSpeciesCard(layer, store, picker);
      cards.set(layer.idLayer, card);
      list.append(card.element);
    }
    panel.querySelector('[data-empty]').hidden = Boolean(layers.length);
  }

  handle.addEventListener('click', () => {
    store.setState({ climatePanelOpen: !store.getState().climatePanelOpen });
  });
  panel.querySelector('button').addEventListener('click', () => {
    store.setState({ climatePanelOpen: false });
    handle.focus();
  });

  const unsubscribe = store.subscribe(render);
  render(store.getState());

  return {
    destroy() {
      unsubscribe();
      for (const card of cards.values()) card.destroy();
      picker.destroy();
      handle.remove();
      panel.remove();
    },
  };
}
