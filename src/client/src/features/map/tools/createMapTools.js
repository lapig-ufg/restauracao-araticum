import { t } from '../../../shared/localization.js';
import Draw from 'ol/interaction/Draw.js';
import { unByKey } from 'ol/Observable.js';
import { fromLonLat } from 'ol/proj.js';

import { createDrawingLayer } from './createDrawingLayer.js';
import {
  createMeasurementLabels,
  formatArea,
  formatLength,
} from './measurement.js';
import { createLayerSwipe } from './swipe.js';
import { createClimateStylesPanel } from '../../right-side-bar/climate-styles-panel.js';
import './map-tools.css';

const INITIAL_CENTER = fromLonLat([-49.2643, -16.6869]);
const INITIAL_ZOOM = 5;

const DRAW_TOOLS = {
  point: { type: 'Point' },
  'draw-area': { type: 'Polygon' },
  'measure-distance': { type: 'LineString', measure: 'length' },
  'measure-area': { type: 'Polygon', measure: 'area' },
};

const ICONS = {
  zoomIn: '<path d="M12 5v14M5 12h14"/>',
  zoomOut: '<path d="M5 12h14"/>',
  fullscreen: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  swipe: '<path d="M4 4h16v16H4zM12 4v16M8 8v8"/>',
  point: '<path d="M12 21s6-5.3 6-12a6 6 0 1 0-12 0c0 6.7 6 12 6 12z"/><circle cx="12" cy="9" r="2"/>',
  drawArea: '<path d="M5 5l13 2 1 11-12 1z"/><circle cx="5" cy="5" r="1.5"/><circle cx="18" cy="7" r="1.5"/><circle cx="19" cy="18" r="1.5"/><circle cx="7" cy="19" r="1.5"/>',
  distance: '<path d="M4 16L16 4l4 4L8 20zM9 15l2 2M12 12l2 2M15 9l2 2"/>',
  measureArea: '<path d="M4 17l3-10 10-3 3 13-8 3zM8 15h8M9 12h6"/>',
  home: '<path d="M4 11l8-7 8 7v9h-6v-6h-4v6H4z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

function button(action, label, iconName, tooltip = label) {
  return `
    <button
      class="map-tool-button"
      type="button"
      data-map-tool="${action}"
      aria-label="${label}"
      aria-pressed="false"
    >
      ${icon(iconName)}
      <span class="map-tool-tooltip" aria-hidden="true">${tooltip}</span>
    </button>
  `;
}

async function toggleFullscreen(target) {
  if (!document.fullscreenElement) {
    await target.requestFullscreen();
  } else {
    await document.exitFullscreen();
  }
}

function measurementText(geometry, measure) {
  return measure === 'length'
    ? formatLength(geometry)
    : formatArea(geometry);
}

function measurementCoordinate(geometry, measure) {
  return measure === 'length'
    ? geometry.getLastCoordinate()
    : geometry.getInteriorPoint().getCoordinates();
}

export function createMapTools({ map, target, rightRoot, store }) {
  const drawing = createDrawingLayer(map);
  const labels = createMeasurementLabels(map);
  const swipe = createLayerSwipe({ map, rightRoot, store });
  const climate = createClimateStylesPanel({ root: rightRoot, mapTarget: target, store });
  const toolbar = document.createElement('nav');
  let activeDraw = null;
  let activeTool = null;
  let geometryChangeKey = null;
  let liveLabel = null;

  toolbar.className = 'map-tools';
  toolbar.setAttribute('aria-label', t('controls.title'));
  toolbar.innerHTML = [
    button('zoom-in', t('controls.zoom_in'), 'zoomIn'),
    button('zoom-out', t('controls.zoom_out'), 'zoomOut'),
    button('fullscreen', t('controls.fullscreen'), 'fullscreen'),
    button('swipe', t('controls.compare'), 'swipe', 'Swipe'),
    button('point', t('controls.point'), 'point'),
    button('draw-area', t('controls.draw'), 'drawArea'),
    button('measure-distance', t('controls.measure'), 'distance'),
    button('measure-area', t('controls.measureArea'), 'measureArea'),
    button('reset-view', t('controls.reset_zoom'), 'home'),
    button('clear-drawings', t('controls.clear'), 'trash'),
  ].join('');

  target.append(toolbar);

  function setButtonActive(action, active) {
    const element = toolbar.querySelector(`[data-map-tool="${action}"]`);
    element?.classList.toggle('is-active', active);
    element?.setAttribute('aria-pressed', String(active));
  }

  function stopDrawing() {
    if (activeDraw) {
      map.removeInteraction(activeDraw);
      activeDraw = null;
    }

    if (geometryChangeKey) {
      unByKey(geometryChangeKey);
      geometryChangeKey = null;
    }

    if (liveLabel) {
      liveLabel.remove();
      liveLabel = null;
    }

    if (activeTool) setButtonActive(activeTool, false);
    activeTool = null;
  }

  function startDrawing(action) {
    if (activeTool === action) {
      stopDrawing();
      return;
    }

    stopDrawing();
    const configuration = DRAW_TOOLS[action];
    activeTool = action;
    setButtonActive(action, true);

    activeDraw = new Draw({
      source: drawing.source,
      type: configuration.type,
      stopClick: true,
    });

    activeDraw.on('drawstart', (event) => {
      if (!configuration.measure) return;

      liveLabel = labels.createLabel();
      geometryChangeKey = event.feature.getGeometry().on('change', (changeEvent) => {
        const geometry = changeEvent.target;
        liveLabel.update(
          measurementText(geometry, configuration.measure),
          measurementCoordinate(geometry, configuration.measure)
        );
      });
    });

    activeDraw.on('drawend', (event) => {
      if (geometryChangeKey) {
        unByKey(geometryChangeKey);
        geometryChangeKey = null;
      }

      if (configuration.measure && liveLabel) {
        const geometry = event.feature.getGeometry();
        liveLabel.update(
          measurementText(geometry, configuration.measure),
          measurementCoordinate(geometry, configuration.measure)
        );
        liveLabel.persist();
        liveLabel = null;
      }

      if (configuration.type === 'Point') stopDrawing();
    });

    map.addInteraction(activeDraw);
  }

  function clearDrawings() {
    stopDrawing();
    drawing.clear();
    labels.clear();
  }

  async function onClick(event) {
    const toolButton = event.target.closest('[data-map-tool]');
    if (!toolButton) return;

    const action = toolButton.dataset.mapTool;
    const view = map.getView();

    if (DRAW_TOOLS[action]) {
      startDrawing(action);
      return;
    }

    switch (action) {
      case 'zoom-in':
        view.animate({
          zoom: Math.min((view.getZoom() ?? INITIAL_ZOOM) + 1, view.getMaxZoom()),
          duration: 180,
        });
        break;
      case 'zoom-out':
        view.animate({
          zoom: Math.max((view.getZoom() ?? INITIAL_ZOOM) - 1, view.getMinZoom()),
          duration: 180,
        });
        break;
      case 'fullscreen':
        try {
          await toggleFullscreen(document.getElementById('app-shell') || target);
        } catch (error) {
          console.error('Não foi possível alternar a tela cheia:', error);
        }
        break;
      case 'swipe':
        swipe.toggle();
        break;
      case 'reset-view':
        stopDrawing();
        view.cancelAnimations();
        view.animate({
          center: INITIAL_CENTER,
          zoom: INITIAL_ZOOM,
          duration: 450,
        });
        break;
      case 'clear-drawings':
        clearDrawings();
        break;
      default:
        break;
    }
  }

  function onFullscreenChange() {
    setButtonActive('fullscreen', Boolean(document.fullscreenElement));
    window.requestAnimationFrame(() => map.updateSize());
  }

  function onLayerChange() {
    swipe.refresh();
  }

  const unsubscribeSwipeButton = store.subscribe((state) => {
    setButtonActive('swipe', state.swipePanelOpen);
  });

  toolbar.addEventListener('click', onClick);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  map.getLayers().on(['add', 'remove'], onLayerChange);

  return {
    swipe,
    drawingLayer: drawing.layer,
    drawingSource: drawing.source,
    clearDrawings,
    stopDrawing,
    destroy() {
      stopDrawing();
      swipe.destroy();
      climate.destroy();
      unsubscribeSwipeButton();
      labels.destroy();
      drawing.destroy();
      toolbar.removeEventListener('click', onClick);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      map.getLayers().un(['add', 'remove'], onLayerChange);
      toolbar.remove();
    },
  };
}
