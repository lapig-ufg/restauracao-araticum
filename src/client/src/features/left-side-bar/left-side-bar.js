import { t } from '../../shared/localization.js';
import { renderAnalysisPanel } from '../analysis/analysis-panel.js';
import araticumIcon from '../../assets/logos/icone.png';
import araticumLogo from '../../assets/logos/logo.png';
import institutionalMarks from '../../assets/logos/marcas.png';
import {
  downloadLayer,
} from '../../shared/api.js';

import { closeIcon, infoIcon } from '../../shared/panel-buttons.js';
import './left-side-bar.css';

const ICONS = {
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  options: '<path d="M4 5.5 9 3l6 2.5 5-2v15l-5 2-6-2.5-5 2Z"/><path d="M9 3v15M15 5.5v15"/>',
  statistics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20V7M2 20h22"/>',
  restoration: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  adaptation: '<path d="M12 22a7 7 0 0 0 7-7c0-5-7-13-7-13S5 10 5 15a7 7 0 0 0 7 7Z"/><path d="M9 16c2-1 4-3 5-6"/>',
  regeneration: '<path d="M12 21V10M12 13c-4 0-7-2-7-6 4 0 7 2 7 6ZM12 16c4 0 7-2 7-6-4 0-7 2-7 6Z"/>',
  reforestation: '<path d="m12 2 5 7h-3l4 6h-4v7h-4v-7H6l4-6H7l5-7Z"/>',
  special: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  declared: '<path d="M5 3h11l3 3v15H5Z"/><path d="M16 3v4h4M8 12h8M8 16h6"/>',
  infrastructure: '<path d="M4 19 9 5l6 14M7 13h10M12 5v14M3 19h18"/>',
  mosaic: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  settings: '<path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.09A1.7 1.7 0 0 0 9 19.36a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.09A1.7 1.7 0 0 0 4.64 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63 1.7 1.7 0 0 0 10 3.08V3h4v.09A1.7 1.7 0 0 0 15 4.64a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9 1.7 1.7 0 0 0 20.92 10H21v4h-.09A1.7 1.7 0 0 0 19.4 15Z"/>',
  chevronDown: '<path d="m7 10 5 5 5-5"/>',
  chevronUp: '<path d="m7 14 5-5 5 5"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  analysis:
    '<path d="M5 19 8 6l4 5 4-7 3 15Z"/>' +
    '<circle cx="8" cy="6" r="1.5"/>' +
    '<circle cx="12" cy="11" r="1.5"/>' +
    '<circle cx="16" cy="4" r="1.5"/>',
};

function svgIcon(name, className = 'ui-icon') {
  return `
    <svg class="${className}" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round"
      stroke-linejoin="round" aria-hidden="true">
      ${ICONS[name] || ICONS.layers}
    </svg>
  `;
}

function groupIcon(label) {
  const normalized = label.toLocaleLowerCase('pt-BR');

  if (normalized.includes('restaura')) return 'restoration';
  if (normalized.includes('adapta')) return 'adaptation';
  if (normalized.includes('regenera')) return 'regeneration';
  if (normalized.includes('refloresta')) return 'reforestation';
  if (normalized.includes('espec')) return 'special';
  if (normalized.includes('declar')) return 'declared';
  if (normalized.includes('infraestrutura')) return 'infrastructure';
  if (normalized.includes('mosaico')) return 'mosaic';

  return 'layers';
}

function toggleControl({ checked, label, dataset = {} }) {
  const wrapper = document.createElement('label');
  wrapper.className = 'toggle-row';
  Object.assign(wrapper.dataset, dataset);
  wrapper.innerHTML = `
    <input class="toggle-input" type="checkbox" ${checked ? 'checked' : ''}>
    <span class="toggle-track"><span class="toggle-thumb"></span></span>
    <span class="toggle-label"></span>
  `;
  wrapper.querySelector('.toggle-label').textContent = label;
  return wrapper;
}

function findSelectedFilter(
  selectedType,
  selectedValue
) {
  const availableFilters =
    selectedType?.filters || [];

  const selectedFilter =
    availableFilters.find(
      (filter) =>
        filter.valueFilter ===
        selectedValue
    );

  if (selectedFilter) {
    return {
      valueFilter:
        selectedFilter.valueFilter,

      viewValueFilter:
        selectedFilter
          .viewValueFilter,
    };
  }

  return {
    valueFilter:
      selectedValue ||
      selectedType
        ?.filterSelected ||
      '1=1',

    viewValueFilter:
      selectedValue === '1=1'
        ? 'Todos'
        : selectedValue ||
        'Todos',
  };
}


function buildDownloadRegion() {
  return {
    type: 'country',
    text: 'Brasil',
    value: 'BRASIL',
  };
}


function setDownloadButtonLoading(
  button,
  loading,
  format
) {
  button.disabled = loading;

  button.classList.toggle(
    'is-loading',
    loading
  );

  button.setAttribute(
    'aria-busy',
    String(loading)
  );

  button.innerHTML = loading
    ? `
      <span
        class="download-spinner"
        aria-hidden="true"
      ></span>
      <span>${t('downloads.preparing_short')}</span>
    `
    : `
      ${svgIcon(
      'download',
      'download-icon'
    )}
      <span>
        ${format.toUpperCase()}
      </span>
    `;
}


function showDownloadMessage(
  container,
  message,
  type = 'error'
) {
  const previous =
    container.querySelector(
      '.download-message'
    );

  previous?.remove();

  const element =
    document.createElement('p');

  element.className =
    `download-message is-${type}`;

  element.textContent =
    message;

  container.append(element);

  if (type === 'success') {
    window.setTimeout(() => {
      element.remove();
    }, 4000);
  }
}

function renderLayer(layer, state, actions, animateDetails = false) {
  const selectedType =
    layer.types.find((type) => type.valueType === layer.selectedType) ||
    layer.types[0];
  const visible = state.visibleLayerIds.has(layer.idLayer);
  const card = document.createElement('article');
  card.className = `layer-card${visible ? ' is-visible' : ''}`;

  const toggle = toggleControl({
    checked: visible,
    label: layer.labelLayer,
    dataset: { layerId: layer.idLayer },
  });

  toggle
    .querySelector('input')
    .addEventListener(
      'change',
      (event) => {
        actions.setLayerVisibility(layer.idLayer, event.currentTarget.checked);
      }
    );
  card.append(toggle);

  const metadataButton = document.createElement('button');
  metadataButton.type = 'button';
  metadataButton.className = 'panel-icon-button layer-metadata-button';
  metadataButton.title = t('left_sidebar.layer.metadata');
  metadataButton.setAttribute('aria-label', t('left_sidebar.metadata_for', { layer: layer.labelLayer }));
  metadataButton.innerHTML = infoIcon;
  metadataButton.addEventListener('click', () => {
    window.dispatchEvent(
      new CustomEvent('araticum:metadata-open', { detail: layer })
    );
  });
  card.append(metadataButton);

  if (visible) {
    const details = document.createElement('div');
    details.className = `layer-details${animateDetails ? ' slide-open' : ''}`;

    if (
      Array.isArray(layer.types) &&
      layer.types.length > 1
    ) {
      const typeField =
        document.createElement(
          'label'
        );

      typeField.className =
        'field-label';

      typeField.textContent =
        selectedType?.typeLabel ||
        t('left_sidebar.type');

      const typeSelect =
        document.createElement(
          'select'
        );

      typeSelect.className =
        'field-select';

      typeSelect.setAttribute(
        'aria-label',
        t('left_sidebar.select_type', { layer: layer.labelLayer })
      );

      layer.types.forEach(
        (type) => {
          const option =
            document.createElement(
              'option'
            );

          option.value =
            type.valueType;

          option.textContent =
            type.viewValueType ||
            type.valueType;

          option.selected =
            type.valueType ===
            layer.selectedType;

          typeSelect.append(
            option
          );
        }
      );

      typeSelect.addEventListener(
        'change',
        (event) => {
          actions.setLayerType(
            layer.idLayer,
            event.target.value
          );
        }
      );

      typeField.append(
        typeSelect
      );

      details.append(
        typeField
      );
    }

    if (selectedType?.filters?.length) {
      const filterLabel = document.createElement('label');
      filterLabel.className = 'field-label';
      filterLabel.textContent = selectedType.filterLabel || t('left_sidebar.filter');
      const select = document.createElement('select');
      select.className = 'field-select';

      selectedType.filters.forEach((filter) => {
        const option = document.createElement('option');
        option.value = filter.valueFilter;
        option.textContent = filter.viewValueFilter;
        option.selected =
          state.selectedFilterByLayer.get(layer.idLayer) === filter.valueFilter;
        select.append(option);
      });

      select.addEventListener('change', (event) => {
        actions.setLayerFilter(layer.idLayer, event.target.value);
      });
      filterLabel.append(select);
      details.append(filterLabel);
    }

    const opacity = document.createElement('label');
    opacity.className = 'opacity-control';
    opacity.innerHTML = `
      <input type="range" min="0" max="1" step="0.05">
      <span>${t('left_sidebar.opacity')}</span>
    `;
    const range =
      opacity.querySelector('input');

    range.value =
      state.opacityByLayer.get(
        layer.idLayer
      ) ?? 1;


    range.addEventListener(
      'pointerdown',
      (event) => {
        range.dataset.dragging =
          'true';

        range.setPointerCapture?.(
          event.pointerId
        );
      }
    );


    range.addEventListener(
      'input',
      (event) => {
        actions.setLayerOpacity(
          layer.idLayer,
          Number(event.target.value)
        );
      }
    );


    function finishOpacityDrag() {
      delete range.dataset.dragging;

      actions.setLayerOpacity(
        layer.idLayer,
        Number(range.value)
      );
    }


    range.addEventListener(
      'pointerup',
      finishOpacityDrag
    );


    range.addEventListener(
      'pointercancel',
      finishOpacityDrag
    );
    details.append(opacity);

    if (selectedType?.download) {
      const downloads =
        document.createElement('div');

      downloads.className =
        'download-actions';

      const supportedFormats = [
        'shp',
        'gpkg',
        'csv',
        'raster',
        'geojson',
      ];

      supportedFormats.forEach(
        (format) => {
          if (
            !selectedType.download[
            format
            ]
          ) {
            return;
          }

          const downloadButton =
            document.createElement(
              'button'
            );

          downloadButton.type =
            'button';

          downloadButton.className =
            'download-button';

          downloadButton.title =
            t('downloads.download', { format: format.toUpperCase() });

          downloadButton.innerHTML = `
        ${svgIcon(
            'download',
            'download-icon'
          )}
        <span>
          ${format.toUpperCase()}
        </span>
      `;

          downloadButton
            .addEventListener(
              'click',
              async () => {
                const currentState =
                  actions.getState();

                const selectedFilterValue =
                  currentState
                    .selectedFilterByLayer
                    .get(layer.idLayer) ||
                  selectedType
                    .filterSelected ||
                  selectedType
                    .filters?.[0]
                    ?.valueFilter ||
                  '1=1';

                const filter =
                  findSelectedFilter(
                    selectedType,
                    selectedFilterValue
                  );

                const region =
                  buildDownloadRegion(
                    currentState
                      .descriptor
                  );

                const buttons = [
                  ...downloads
                    .querySelectorAll(
                      '.download-button'
                    ),
                ];

                buttons.forEach(
                  (button) => {
                    button.disabled =
                      true;
                  }
                );

                setDownloadButtonLoading(
                  downloadButton,
                  true,
                  format
                );

                showDownloadMessage(
                  downloads,
                  t('downloads.preparing'),
                  'loading'
                );

                try {
                  const result =
                    await downloadLayer({
                      layer:
                        selectedType,

                      filter,

                      region,

                      format,
                    });

                  showDownloadMessage(
                    downloads,
                    t('downloads.started', { filename: result.filename }),
                    'success'
                  );
                } catch (error) {
                  console.error(
                    'Erro ao baixar camada:',
                    error
                  );

                  showDownloadMessage(
                    downloads,

                    t('downloads.failed'),

                    'error'
                  );
                } finally {
                  buttons.forEach(
                    (button) => {
                      button.disabled =
                        false;
                    }
                  );

                  setDownloadButtonLoading(
                    downloadButton,
                    false,
                    format
                  );
                }
              }
            );

          downloads.append(
            downloadButton
          );
        }
      );
      if (
        downloads.querySelector(
          '.download-button'
        )
      ) {
        details.append(downloads);
      }
    }

    card.append(details);
  }

  return card;
}

function renderLayersPanel(
  container,
  state,
  actions,
  newlyExpandedGroupIds,
  newlyVisibleLayerIds
) {
  state.descriptor.groups.forEach((group) => {
    const section = document.createElement('section');
    section.className = 'sidebar-section';
    const expanded = state.expandedGroupIds.has(group.idGroup);
    const header = document.createElement('button');
    header.type = 'button';
    header.className = `section-header${expanded ? ' is-expanded' : ''}`;
    header.setAttribute('aria-expanded', String(expanded));
    header.innerHTML = `
  <span class="section-title">
    <strong></strong>
  </span>

  <span class="section-toggle-icon">
    ${svgIcon(
      expanded
        ? 'chevronUp'
        : 'chevronDown',
      'chevron-icon'
    )}
  </span>
`;
    header.querySelector('strong').textContent = group.labelGroup;
    header.addEventListener('click', () => actions.toggleGroup(group.idGroup));
    section.append(header);

    if (expanded) {
      const content = document.createElement('div');
      content.className = `section-content${newlyExpandedGroupIds.has(group.idGroup) ? ' slide-open' : ''
        }`;
      group.layers.forEach((layer) => {
        content.append(
          renderLayer(
            layer,
            state,
            actions,
            newlyVisibleLayerIds.has(layer.idLayer)
          )
        );
      });
      section.append(content);
    }

    container.append(section);
  });
}

function optionSection(title) {
  const section =
    document.createElement('section');

  section.className =
    'sidebar-section';

  const header =
    document.createElement('div');

  header.className =
    'section-header static';

  header.innerHTML = `
    <span class="section-title">
      <strong></strong>
    </span>
  `;

  header
    .querySelector('strong')
    .textContent = title;

  section.append(header);

  return section;
}

function renderOptionsPanel(container, state, actions) {
  const limits = optionSection(t('options.boundaries'), 'special');
  const limitsContent = document.createElement('div');
  limitsContent.className = 'section-content option-list';
  state.descriptor.limits.forEach((limit) => {
    const toggle = toggleControl({
      checked: state.visibleLimitIds.has(limit.valueType),
      label: limit.viewValueType,
    });
    toggle.querySelector('input').addEventListener('change', (event) => {
      actions.setLimitVisibility(limit.valueType, event.target.checked);
    });
    limitsContent.append(toggle);
  });
  limits.append(limitsContent);
  container.append(limits);

  const basemaps = optionSection(t('options.basemaps'), 'mosaic');
  const basemapContent = document.createElement('div');
  basemapContent.className = 'section-content option-list';
  state.descriptor.basemaps.forEach((basemap) => {
    const toggle = toggleControl({
      checked: state.selectedBasemapId === basemap.valueType,
      label: basemap.viewValueType,
    });
    toggle.querySelector('input').addEventListener('change', () => {
      actions.setState({ selectedBasemapId: basemap.valueType });
    });
    basemapContent.append(toggle);
  });
  basemaps.append(basemapContent);
  container.append(basemaps);

  const coordinateGridConfig =
    state.descriptor
      .coordinateGrid;

  if (coordinateGridConfig) {
    const otherOptions =
      optionSection(
        coordinateGridConfig
          .sectionLabel ||
        t('options.other')
      );

    const otherOptionsContent =
      document.createElement('div');

    otherOptionsContent.className =
      'section-content option-list';

    const coordinateGridToggle =
      toggleControl({
        checked:
          state
            .coordinateGridVisible,

        label:
          coordinateGridConfig.label ||
          t('options.coordinate_grid'),
      });

    const coordinateGridInput =
      coordinateGridToggle
        .querySelector('input');

    coordinateGridInput
      ?.addEventListener(
        'change',
        (event) => {
          actions.setState({
            coordinateGridVisible:
              event.currentTarget
                .checked,
          });
        }
      );

    otherOptionsContent.append(
      coordinateGridToggle
    );

    otherOptions.append(
      otherOptionsContent
    );

    container.append(
      otherOptions
    );
  }
}

function navigationButton(panel, label, iconName, activePanel) {
  const active = panel === activePanel ? ' active' : '';
  return `
    <button class="module-button${active}" data-panel="${panel}" title="${label}"
      aria-label="${label}" aria-pressed="${panel === activePanel}">
      ${svgIcon(iconName, 'navigation-icon')}
      <span>${label}</span>
    </button>
  `;
}

export function createLeftSideBar({ root, store, onStatistics, analysisController }) {
  let previousExpandedGroupIds = new Set();
  let previousVisibleLayerIds = new Set();
  let initialized = false;

  function render(state) {
    const draggingOpacity =
      root.querySelector(
        '.opacity-control ' +
        'input[data-dragging="true"]'
      );

    if (draggingOpacity) {
      return;
    }
    const newlyExpandedGroupIds = new Set(
      [...state.expandedGroupIds].filter(
        (groupId) => !previousExpandedGroupIds.has(groupId)
      )
    );
    const newlyVisibleLayerIds = new Set(
      [...state.visibleLayerIds].filter(
        (layerId) => !previousVisibleLayerIds.has(layerId)
      )
    );

    if (!initialized) {
      newlyExpandedGroupIds.clear();
      newlyVisibleLayerIds.clear();
    }
    const panelTitles = {
      layers: t('menu.layers'),
      options: t('menu.options'),
      analysis: t('menu.analysis'),
    };

    const panelTitle =
      panelTitles[
      state.activeLeftPanel
      ] || t('menu.layers');

    root.innerHTML = `
      <nav class="module-navigation" aria-label="${t('menu.navigation')}">
        <div class="brand-mark" aria-label="Araticum">
          <img src="${araticumIcon}" alt="Araticum">
        </div>
        ${navigationButton('layers', t('menu.layers'), 'layers', state.activeLeftPanel)}
        ${navigationButton('statistics', t('menu.statistics'), 'statistics', state.activeLeftPanel)}
        ${navigationButton('analysis', t('menu.analysis'), 'analysis', state.activeLeftPanel)}
        ${navigationButton('options', t('menu.options'), 'options', state.activeLeftPanel)}
        <div class="language-switcher">
          <button data-language="pt" class="${state.language === 'pt' ? 'active' : ''}">PT</button>
          <button data-language="en" class="${state.language === 'en' ? 'active' : ''}">EN</button>
        </div>
      </nav>
      <aside class="left-panel">
        <header class="panel-header">
          <img class="panel-logo" src="${araticumLogo}" alt="Araticum">
          <button class="close-panel panel-icon-button panel-icon-button--close" type="button" aria-label="${t('menu.close')}">${closeIcon}</button>
        </header>
        <h2>${panelTitle}</h2>
        <div class="panel-content"></div>
        <footer class="institutional-footer">
          <img src="${institutionalMarks}" alt="${t('menu.partner_logos')}">
          <small>Build: ${import.meta.env.VITE_APP_BUILD || t('app.development')}</small>
        </footer>
      </aside>
    `;

    const panel = root.querySelector('.left-panel');
    const content = root.querySelector('.panel-content');

    if (!state.activeLeftPanel) {
      panel.hidden = true;
    } else if (
      state.activeLeftPanel === 'options'
    ) {
      renderOptionsPanel(
        content,
        state,
        store
      );
    } else if (
      state.activeLeftPanel === 'analysis'
    ) {
      if (!analysisController) {
        content.innerHTML = `
      <p class="application-error">
        ${t('analysis.unavailable')}
      </p>
    `;

        console.error(
          'analysisController não foi ' +
          'informado à sidebar.'
        );
      } else {
        renderAnalysisPanel({
          container: content,
          controller:
            analysisController,
        });
      }
    } else {
      renderLayersPanel(
        content,
        state,
        store,
        newlyExpandedGroupIds,
        newlyVisibleLayerIds
      );
    }

    previousExpandedGroupIds = new Set(state.expandedGroupIds);
    previousVisibleLayerIds = new Set(state.visibleLayerIds);
    initialized = true;

    root.querySelectorAll('[data-panel]').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.dataset.panel === 'statistics') {
          onStatistics();
          return;
        }

        store.setState({
          activeLeftPanel:
            state.activeLeftPanel === button.dataset.panel
              ? null
              : button.dataset.panel,
        });
      });
    });

    root.querySelector('.close-panel').addEventListener('click', () => {
      store.setState({ activeLeftPanel: null });
    });

    root.querySelectorAll('[data-language]').forEach((button) => {
      button.addEventListener('click', () => {
        window.dispatchEvent(
          new CustomEvent('araticum:language-change', {
            detail: button.dataset.language,
          })
        );
      });
    });
  }

  render(store.getState());
  return store.subscribe(render);
}
