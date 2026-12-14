import { t } from '../../shared/localization.js';
import './legend.css';
import { climateClasses, climateClassLabel, climateOverride } from '../map/layers/climate-style.js';

function getSelectedType(layer) {
  return (
    layer.types.find((type) => type.valueType === layer.selectedType) ||
    layer.types[0]
  );
}

function buildLegendUrl(serviceUrl, valueType) {
  const baseUrl = serviceUrl.replace(/\/$/, '');
  const owsUrl = baseUrl.endsWith('/ows') ? baseUrl : `${baseUrl}/ows`;
  const query = new URLSearchParams({
    SERVICE: 'WMS',
    VERSION: '1.1.1',
    REQUEST: 'GetLegendGraphic',
    FORMAT: 'image/png',
    TRANSPARENT: 'true',
    LAYER: valueType,
  });

  return `${owsUrl}?${query.toString()}`;
}

function getVisibleLayers(state) {
  const result = [];

  state.descriptor.groups.forEach((group) => {
    group.layers.forEach((layer) => {
      if (!state.visibleLayerIds.has(layer.idLayer)) return;
      const type = getSelectedType(layer);
      if (!type) return;
      result.push({ layer, type });
    });
  });

  return result;
}

export function createLegendPanel({ root, store }) {
  let collapsed = false;

  function render(state) {
    const visibleLayers = getVisibleLayers(state);
    root.innerHTML = '';

    if (!visibleLayers.length) return;

    const panel = document.createElement('aside');
    panel.className = `legend-panel${collapsed ? ' is-collapsed' : ''}`;
    panel.innerHTML = `
      <header class="legend-header">
        <h2>${t('legend.legend')}</h2>
        <button type="button" aria-label="${collapsed ? t('legend.expand') : t('legend.collapse')}">
          ${collapsed ? '+' : '−'}
        </button>
      </header>
      <div class="legend-content"></div>
    `;

    panel.querySelector('.legend-header button').addEventListener('click', () => {
      collapsed = !collapsed;
      render(store.getState());
    });

    if (!collapsed) {
      const content = panel.querySelector('.legend-content');
      const serviceUrl = state.descriptor.owsServiceUrl;

      visibleLayers.forEach(({ layer, type }) => {
        const item = document.createElement('section');
        item.className = 'legend-item';

        const title = document.createElement('h3');
        title.textContent = layer.labelLayer;
        item.append(title);

        const override = climateOverride(state, layer, type.valueType);
        if (override) {
          const classes = document.createElement('ul');
          classes.className = 'legend-climate-classes';
          for (const id of climateClasses) {
            const entry = document.createElement('li');
            const swatch = document.createElement('span');
            swatch.style.backgroundColor = override.styles[id].color;
            swatch.style.opacity = override.styles[id].opacity;
            entry.append(swatch, climateClassLabel(id));
            classes.append(entry);
          }
          item.append(classes);
        } else if (type.valueType === 'regeneration_potential_moesm2') {
          const scale = document.createElement('div');
          scale.className = 'legend-regeneration-scale';
          scale.innerHTML = `
            <div class="legend-regeneration-gradient" aria-hidden="true"></div>
            <div class="legend-regeneration-endpoints"><span>0</span><span>81</span></div>
          `;
          item.append(scale);
        } else if (!serviceUrl) {
          const error = document.createElement('p');
          error.className = 'legend-message';
          error.textContent = t('legend.unconfigured');
          item.append(error);
        } else {
          const image = document.createElement('img');
          image.src = buildLegendUrl(serviceUrl, type.valueType);
          image.alt = t('legend.layer', { layer: layer.labelLayer });
          image.loading = 'lazy';
          image.addEventListener('error', () => {
            image.hidden = true;
            const error = document.createElement('p');
            error.className = 'legend-message';
            error.textContent = t('legend.unavailable');
            item.append(error);
          });
          item.append(image);
        }

        content.append(item);
      });
    }

    root.append(panel);
  }

  render(store.getState());
  return store.subscribe(render);
}
