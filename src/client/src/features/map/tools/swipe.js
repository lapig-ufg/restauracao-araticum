import { t } from '../../../shared/localization.js';
import { unByKey } from 'ol/Observable.js';
import { getRenderPixel } from 'ol/render.js';
import { closeIcon, infoIcon } from '../../../shared/panel-buttons.js';
import { createMapLayerController } from '../layers/createMapLayerController.js';
import '../../metadata/metadata-modal.css';

function swipeLayers(map) {
  return map
    .getLayers()
    .getArray()
    .filter((layer) => {
      const layerType =
        layer.get('type');

      const layerKey =
        layer.get('key');

      const isOwsLayer =
        layerType === 'ows-layer';

      const isLimitLayer =
        typeof layerKey === 'string' &&
        layerKey.startsWith('limit:');

      return (
        layer.getVisible() &&
        isOwsLayer &&
        !isLimitLayer
      );
    });
}

export function createLayerSwipe({
  map,
  store,
  rightRoot,
}) {
  const control =
    document.createElement('div');

  control.className = 'map-swipe';
  control.hidden = true;
  control.style.setProperty(
    '--swipe-position',
    '50%'
  );

  control.innerHTML = `
    <div
      class="map-swipe-divider"
      aria-hidden="true"
    >
      <span class="map-swipe-handle">
        <span></span>
        <span></span>
        <span></span>
      </span>
    </div>

    <input
      class="map-swipe-range"
      type="range"
      min="0"
      max="100"
      value="50"
      step="0.1"
      aria-label="${t('swipe.position')}"
    >
  `;
  map.getOverlayContainer().append(control);

  const panel = document.createElement('aside');
  panel.className = 'right-panel map-swipe-panel';
  panel.setAttribute('aria-labelledby', 'map-swipe-title');
  panel.hidden = true;
  panel.innerHTML = `
      <header class="map-swipe-header">
        <h2 id="map-swipe-title">Swipe</h2>
        <button type="button" class="panel-icon-button" data-swipe-help aria-label="${t('swipe.help')}">${infoIcon}</button>
        <button type="button" class="panel-icon-button panel-icon-button--close" data-swipe-close aria-label="${t('swipe.close')}">${closeIcon}</button>
      </header>

      <div class="map-swipe-sections">
        <section class="layer-card is-visible" aria-labelledby="map-swipe-query-title">
          <h3 id="map-swipe-query-title">${t('swipe.query')}</h3>
          <div class="layer-details">
            <div class="map-swipe-query-list"></div>
            <p class="map-swipe-empty" data-swipe-query-empty role="status">${t('swipe.empty_query')}</p>
          </div>
        </section>
        <section class="layer-card is-visible" data-swipe-side="left" aria-labelledby="map-swipe-left-title">
          <h3 id="map-swipe-left-title">${t('swipe.left')}</h3>
          <div class="layer-details">
          <div class="map-swipe-layer-list"></div>
          <p class="map-swipe-empty" role="status">${t('swipe.empty_left')}</p>
          </div>
        </section>
        <section class="layer-card is-visible" data-swipe-side="right" aria-labelledby="map-swipe-right-title">
          <h3 id="map-swipe-right-title">${t('swipe.right')}</h3>
          <div class="layer-details">
          <input class="field-select map-swipe-search" data-swipe-search="right" type="search" aria-label="${t('swipe.search_right')}"
            placeholder="${t('swipe.search')}">
          <ul class="map-swipe-results" data-swipe-results="right" aria-label="${t('swipe.results')}" hidden></ul>
          <p class="map-swipe-no-results" data-swipe-empty="right" role="status" hidden>${t('swipe.no_results')}</p>
          <ul class="map-swipe-selection" data-swipe-list="right" aria-label="${t('swipe.layers_right')}"></ul>
          </div>
        </section>
        <section class="layer-card is-visible" data-swipe-side="both" aria-labelledby="map-swipe-both-title">
          <h3 id="map-swipe-both-title">${t('swipe.both')}</h3>
          <div class="layer-details">
          <input class="field-select map-swipe-search" data-swipe-search="both" type="search"
            aria-label="${t('swipe.search_both')}" placeholder="${t('swipe.search')}">
          <ul class="map-swipe-results" data-swipe-results="both" aria-label="${t('swipe.results')}" hidden></ul>
          <p class="map-swipe-no-results" data-swipe-empty="both" role="status" hidden>${t('swipe.no_results')}</p>
          <ul class="map-swipe-selection" data-swipe-list="both" aria-label="${t('swipe.layers_both')}"></ul>
          </div>
        </section>
      </div>
    <dialog class="metadata-modal map-swipe-help" aria-labelledby="map-swipe-help-title">
      <header class="metadata-header">
        <div>
          <span class="metadata-eyebrow">${t('swipe.eyebrow')}</span>
          <h2 id="map-swipe-help-title">${t('swipe.help')}</h2>
        </div>
        <form method="dialog">
          <button type="submit" class="metadata-close map-swipe-help-close" aria-label="${t('swipe.close_help')}">${closeIcon}</button>
        </form>
      </header>
      <div class="metadata-content">
        <section class="metadata-entry">
          <h3>${t('swipe.divider')}</h3>
          <p>${t('swipe.help_divider')}</p>
        </section>
        <section class="metadata-entry">
          <h3>${t('swipe.query')}</h3>
          <p>${t('swipe.help_query')}</p>
        </section>
        <section class="metadata-entry">
          <h3>${t('swipe.left')}</h3>
          <p>${t('swipe.help_left')}</p>
        </section>
        <section class="metadata-entry">
          <h3>${t('swipe.right')}</h3>
          <p>${t('swipe.help_right')}</p>
        </section>
        <section class="metadata-entry">
          <h3>${t('swipe.both')}</h3>
          <p>${t('swipe.help_both')}</p>
        </section>
        <section class="metadata-entry">
          <h3>${t('swipe.move')}</h3>
          <p>${t('swipe.help_move')}</p>
        </section>
      </div>
    </dialog>
  `;

  rightRoot.append(panel);

  const input =
    control.querySelector('.map-swipe-range');

  // Keep slider gestures out of the map interactions.
  input.addEventListener('pointerdown', (event) => event.stopPropagation());
  input.addEventListener('keydown', (event) => event.stopPropagation());

  const list = panel.querySelector('.map-swipe-layer-list');
  const empty = panel.querySelector('.map-swipe-empty');
  const uncheckedKeys = new Set();
  const hiddenKeys = new Set();
  const rightKeys = new Set();
  const leftKeys = new Set();
  const bothKeys = new Set();
  const comparisonLayers = createMapLayerController({ map });
  const searchableSections = ['right', 'both'].map((side) => ({
    side,
    search: panel.querySelector('[data-swipe-search="' + side + '"]'),
    results: panel.querySelector('[data-swipe-results="' + side + '"]'),
    empty: panel.querySelector('[data-swipe-empty="' + side + '"]'),
    list: panel.querySelector('[data-swipe-list="' + side + '"]'),
  }));
  const help = panel.querySelector('.map-swipe-help');
  const queryList = panel.querySelector('.map-swipe-query-list');
  const queryEmpty = panel.querySelector('[data-swipe-query-empty]');
  const queryDisabledKeys = new Set();
  const eventKeys = [];
  const visibilityListeners = new Set();
  let active = false;

  function notifyVisibilityChange() {
    visibilityListeners.forEach((listener) => listener());
  }

  function layerSide(key) {
    if (hiddenKeys.has(key) || uncheckedKeys.has(key)) return 'hidden';
    if (bothKeys.has(key)) return 'both';
    return rightKeys.has(key) ? 'right' : 'left';
  }

  function queryableLayerIdsAt(pixel, state) {
    if (!active) return state.visibleLayerIds;

    const size = map.getSize();
    if (!size) return new Set();

    const position = Number(input.value);
    const side = position === 100 || pixel[0] < size[0] * position / 100 ? 'left' : 'right';
    return new Set(swipeLayers(map)
      .filter((layer) => {
        const key = layer.get('key');
        const placement = layerSide(key);
        return !queryDisabledKeys.has(key) && (placement === 'both' || placement === side) &&
          layer.getOpacity() > 0 && layer.isVisible(map.getView());
      })
      .map((layer) => layer.get('key').slice('layer:'.length)));
  }

  function updatePosition() {
    control.style.setProperty(
      '--swipe-position',
      `${input.value}%`
    );

    map.render();
    notifyVisibilityChange();
  }

  function syncComparisonLayers(state) {
    if (!active || (!leftKeys.size && !rightKeys.size && !bothKeys.size && !hasTemporaryLayers)) return;
    const visibleLayerIds = new Set(
      [...leftKeys, ...rightKeys, ...bothKeys].map((key) => key.slice('layer:'.length))
        .filter((id) => !state.visibleLayerIds.has(id))
    );
    hasTemporaryLayers = visibleLayerIds.size > 0;
    comparisonLayers.synchronize({
      ...state,
      visibleLimitIds: new Set(),
      visibleLayerIds,
    });
  }

  let hasTemporaryLayers = false;
  const unsubscribe = store.subscribe((state) => {
    setActive(state.swipePanelOpen);
    syncComparisonLayers(state);
  });

  function install() {
    swipeLayers(map).forEach(
      (layer) => {
        const key = layer.get('key');
        const side = layerSide(key);
        if (side === 'both') return;
        const onRight = side === 'right';
        let clippedContext;
        eventKeys.push(
          layer.on(
            'prerender',
            (event) => {
              const context =
                event.context;

              const size =
                map.getSize();

              if (!size || !context) {
                return;
              }

              if (side === 'hidden') {
                context.save();
                clippedContext = context;
                context.beginPath();
                context.clip();
                return;
              }

              const width =
                size[0] *
                (
                  Number(
                    input.value
                  ) / 100
                );

              const topLeft =
                getRenderPixel(
                  event,
                  [onRight ? width : 0, 0]
                );

              const topRight =
                getRenderPixel(
                  event,
                  [onRight ? size[0] : width, 0]
                );

              const bottomLeft =
                getRenderPixel(
                  event,
                  [onRight ? width : 0, size[1]]
                );

              const bottomRight =
                getRenderPixel(
                  event,
                  [onRight ? size[0] : width, size[1]]
                );

              context.save();
              clippedContext = context;
              context.beginPath();
              context.moveTo(
                topLeft[0],
                topLeft[1]
              );
              context.lineTo(
                bottomLeft[0],
                bottomLeft[1]
              );
              context.lineTo(
                bottomRight[0],
                bottomRight[1]
              );
              context.lineTo(
                topRight[0],
                topRight[1]
              );
              context.closePath();
              context.clip();
            }
          ),

          layer.on(
            'postrender',
            () => {
              clippedContext?.restore();
              clippedContext = undefined;
            }
          )
        );
      }
    );
  }

  function uninstall() {
    unByKey(eventKeys.splice(0));
  }

  function normalizeSearch(value) {
    return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  }

  function renderSearch({ side, search, results, empty }) {
    const query = normalizeSearch(search.value);
    const state = store.getState();
    const matches = query ? state.descriptor.groups.flatMap((group) => group.layers)
      .filter((layer) => layer.types.length &&
        !(side === 'right' ? rightKeys : bothKeys).has('layer:' + layer.idLayer) &&
        normalizeSearch(layer.labelLayer).includes(query)) : [];

    results.replaceChildren(...matches.map((layer) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = layer.labelLayer;
      button.addEventListener('click', () => {
        const key = 'layer:' + layer.idLayer;
        search.value = '';
        moveLayer(key, side);
        search.focus();
      });
      item.append(button);
      return item;
    }));
    results.hidden = matches.length === 0;
    empty.hidden = !query || matches.length > 0;
  }

  let draggedLayer;

  function moveLayer(key, destination) {
    hiddenKeys.delete(key);
    uncheckedKeys.delete(key);
    leftKeys.delete(key);
    rightKeys.delete(key);
    bothKeys.delete(key);
    const destinationKeys = destination === 'left' ? leftKeys
      : destination === 'right' ? rightKeys : bothKeys;
    destinationKeys.add(key);
    syncComparisonLayers(store.getState());
    refresh();
    const buttons = Array.from(panel.querySelectorAll('[data-swipe-move]'));
    buttons.find((button) => button.dataset.swipeMove === key)?.focus();
  }

  function makeMovable(row, key, name, side) {
    const destination = side === 'left' ? 'right' : 'left';
    row.classList.add('map-swipe-layer-row');
    row.draggable = true;
    row.addEventListener('dragstart', (event) => {
      draggedLayer = { key, side };
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', name);
    });
    row.addEventListener('dragend', () => { draggedLayer = undefined; });

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.swipeMove = key;
    button.textContent = destination === 'right' ? '→' : '←';
    button.setAttribute('aria-label', t(destination === 'right' ? 'swipe.move_right' : 'swipe.move_left', { layer: name }));
    button.addEventListener('click', () => moveLayer(key, destination));
    row.append(button);
  }

  panel.querySelectorAll('[data-swipe-side]').forEach((column) => {
    const side = column.dataset.swipeSide;
    column.addEventListener('dragover', (event) => {
      if (!draggedLayer || draggedLayer.side === side) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    });
    column.addEventListener('drop', (event) => {
      if (!draggedLayer || draggedLayer.side === side) return;
      event.preventDefault();
      const { key } = draggedLayer;
      draggedLayer = undefined;
      moveLayer(key, side);
    });
  });

  function createLayerToggle(layer, checked) {
    const key = layer.get('key');
    const label = document.createElement('label');
    label.className = 'toggle-row';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'toggle-input';
    checkbox.dataset.layerKey = key;
    checkbox.checked = checked;

    const track = document.createElement('span');
    track.className = 'toggle-track';
    track.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('span');
    thumb.className = 'toggle-thumb';
    track.append(thumb);

    const caption = document.createElement('span');
    caption.className = 'toggle-label';
    caption.textContent = layer.get('label') || key;
    label.append(checkbox, track, caption);
    return { label, checkbox };
  }

  function renderPolygonQueries(layers) {
    const queryableTypes = new Map();
    for (const group of store.getState().descriptor.groups) {
      for (const layer of group.layers) {
        queryableTypes.set('layer:' + layer.idLayer, new Set(
          layer.types.filter((type) => type.wfsMapCard?.show).map((type) => type.valueType)
        ));
      }
    }

    const rows = [];
    const focusedKey = queryList.contains(document.activeElement)
      ? document.activeElement.dataset.layerKey
      : undefined;
    let nextFocus;
    for (const layer of layers) {
      const key = layer.get('key');
      if (layerSide(key) === 'hidden' || !queryableTypes.get(key)?.has(layer.get('valueType'))) {
        continue;
      }

      const { label, checkbox } = createLayerToggle(layer, !queryDisabledKeys.has(key));
      checkbox.setAttribute('role', 'switch');
      checkbox.setAttribute('aria-label', t('swipe.query_layer', { layer: layer.get('label') || key }));
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          queryDisabledKeys.delete(key);
        } else {
          queryDisabledKeys.add(key);
        }
        notifyVisibilityChange();
      });
      if (key === focusedKey) nextFocus = checkbox;
      rows.push(label);
    }
    queryList.replaceChildren(...rows);
    queryEmpty.hidden = rows.length > 0;
    nextFocus?.focus();
  }

  function refresh() {
    if (!active) return;

    const layers = swipeLayers(map);
    const focusedKey = list.contains(document.activeElement)
      ? document.activeElement.dataset.layerKey
      : undefined;
    let nextFocus;

    const leftLayers = layers.filter((layer) => {
      const key = layer.get('key');
      return !rightKeys.has(key) && !bothKeys.has(key) && !hiddenKeys.has(key);
    });
    searchableSections.forEach((section) => {
      const keys = section.side === 'right' ? rightKeys : bothKeys;
      section.list.replaceChildren(...layers.filter((layer) => keys.has(layer.get('key'))).map((layer) => {
        const key = layer.get('key');
        const name = layer.get('label') || key;
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '×';
        button.setAttribute('aria-label', t('swipe.remove_layer', { layer: name }));
        button.addEventListener('click', () => {
          keys.delete(key);
          hiddenKeys.add(key);
          syncComparisonLayers(store.getState());
          refresh();
          section.search.focus();
        });
        item.append(name);
        makeMovable(item, key, name, section.side);
        item.append(button);
        return item;
      }));
      renderSearch(section);
    });
    list.replaceChildren(...leftLayers.map((layer) => {
      const key = layer.get('key');
      const { label, checkbox } = createLayerToggle(layer, !uncheckedKeys.has(key));
      if (key === focusedKey) nextFocus = checkbox;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          uncheckedKeys.delete(key);
        } else {
          uncheckedKeys.add(key);
        }
        refresh();
      });
      const name = layer.get('label') || key;
      const row = document.createElement('div');
      row.append(label);
      makeMovable(row, key, name, 'left');
      return row;
    }));

    nextFocus?.focus();
    empty.hidden = leftLayers.length > 0;
    renderPolygonQueries(layers);
    uninstall();
    install();
    map.render();
    notifyVisibilityChange();
  }

  function setActive(nextActive) {
    if (active === nextActive) {
      return active;
    }

    active = nextActive;
    control.hidden = !active;
    panel.hidden = !active;

    if (active) {
      refresh();
    } else {
      uninstall();
      rightKeys.clear();
      bothKeys.clear();
      if (help.open) help.close();
      hiddenKeys.clear();
      uncheckedKeys.clear();
      queryDisabledKeys.clear();
      leftKeys.clear();
      draggedLayer = undefined;
      hasTemporaryLayers = false;
      comparisonLayers.destroy();
      notifyVisibilityChange();
    }

    map.render();
    return active;
  }

  searchableSections.forEach((section) => {
    section.search.addEventListener('input', () => renderSearch(section));
  });
  panel.querySelector('[data-swipe-help]').addEventListener('click', () => help.showModal());
  panel.querySelector('[data-swipe-close]').addEventListener('click', () => {
    store.setState({ swipePanelOpen: false });
  });
  input.addEventListener(
    'input',
    updatePosition
  );

  return {
    toggle() {
      if (active) {
        store.setState({ swipePanelOpen: false });
      } else {
        store.setState({ swipePanelOpen: true, rightPanelOpen: false, climatePanelOpen: false, activeLeftPanel: null });
      }
    },
    refresh,
    queryableLayerIdsAt,
    subscribeVisibility(listener) {
      visibilityListeners.add(listener);
      return () => visibilityListeners.delete(listener);
    },
    destroy() {
      setActive(false);
      unsubscribe();

      input.removeEventListener(
        'input',
        updatePosition
      );

      if (help.open) help.close();
      control.remove();
      panel.remove();
      map.render();
    },
  };
}
