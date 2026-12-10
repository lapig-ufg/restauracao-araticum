import { t, currentLanguage, changeLanguage, localizeDocument } from './shared/localization.js';
import 'ol/ol.css';

import './style.css';
import './features/map/map.css';

import { createMap } from './features/map/index.js';
import { setupCoordinateSearch } from './features/map/controls/index.js';
import {
  createCoordinateGrid,
  createMapLayerController,
  createRegionContextLayer,
  updateBaseLayer,
} from './features/map/layers/index.js';
import { createLeftSideBar } from './features/left-side-bar/left-side-bar.js';
import { createRightSideBar } from './features/right-side-bar/right-side-bar.js';
import { createLegendPanel } from './features/legend/legend.js';
import { createMetadataModal } from './features/metadata/metadata-modal.js';
import {
  fetchMapDescriptor,
  fetchRegionMask,
} from './shared/api.js';
import {
  buildInitialState,
  createApplicationState,
} from './shared/state.js';
import { createMapPopup } from './features/map/popup/popup.js';
import { setupFeatureClick } from './features/map/interactions/setupFeatureClick.js';
import { createMapTools } from './features/map/tools/createMapTools.js';
import { createAnalysisController } from './features/analysis/createAnalysisController.js';

function findSelectedBasemap(state) {
  return state.descriptor.basemaps.find(
    (basemap) =>
      basemap.valueType ===
      state.selectedBasemapId
  );
}

async function initializeApplication(language = currentLanguage) {
  const mapboxToken =
    import.meta.env.VITE_MAPBOX_TOKEN;

  const mapTarget = document.getElementById('map');
  const coordinatesTarget = document.getElementById('coordinates-label');
  const scaleTarget = document.getElementById('scale-line-container');
  const leftRoot = document.getElementById('left-sidebar-root');
  const rightRoot = document.getElementById('right-sidebar-root');
  const legendRoot = document.getElementById('legend-root');

  if (
    !mapTarget ||
    !coordinatesTarget ||
    !scaleTarget ||
    !leftRoot ||
    !rightRoot ||
    !legendRoot
  ) {
    throw new Error(
      'A estrutura principal da página não foi encontrada.'
    );
  }

  leftRoot.innerHTML = `
    <div class="application-loading">
      ${t('app.loading')}
    </div>
  `;

  const [
    descriptor,
    cerradoRegion,
  ] = await Promise.all([
    fetchMapDescriptor(language),

    fetchRegionMask({
      regionType: 'biome',
      regionValue: 'CERRADO',
    }),
  ]);

  const initialState = buildInitialState(
    descriptor,
    language
  );

  const store =
    createApplicationState(initialState);

  const initialBasemap =
    findSelectedBasemap(initialState);

  if (!initialBasemap) {
    throw new Error(
      'O descriptor não possui um mapa-base válido.'
    );
  }

  const map = createMap({
    target: mapTarget,
    basemap: initialBasemap,
    mapboxToken,
    coordinatesTarget,
    scaleTarget,
  });

  const regionContext =
    createRegionContextLayer({
      region:
        cerradoRegion,

      mapProjection:
        map
          .getView()
          .getProjection(),

      visible: true,

      zIndex: 5,
    });

  map.addLayer(
    regionContext.layer
  );

  const coordinateGrid =
    createCoordinateGrid({
      config:
        descriptor.coordinateGrid,
    });

  coordinateGrid.setVisible(
    initialState.coordinateGridVisible
  );

  map.addLayer(
    coordinateGrid
  );

  setupCoordinateSearch(map);

  const mapTools = createMapTools({
    map,
    target: mapTarget,
    rightRoot,
    store,
  });

  const analysisController =
    createAnalysisController({
      map,

      drawingSource:
        mapTools.drawingSource,

      stopMapDrawing:
        mapTools.stopDrawing,
    });

  const mapResizeObserver =
    new ResizeObserver(() => {
      window.requestAnimationFrame(() => {
        map.updateSize();
      });
    });

  mapResizeObserver.observe(mapTarget);

  const layerController =
    createMapLayerController({ map });

  const popup = createMapPopup(map);

  setupFeatureClick({
    map,
    store,
    popup,
    swipe: mapTools.swipe,
  });

  layerController.synchronize(
    store.getState()
  );

  let appliedBasemapId =
    initialState.selectedBasemapId;

  let appliedCoordinateGridVisible =
    initialState.coordinateGridVisible;

  store.subscribe((state) => {
    layerController.synchronize(state);

    if (
      state.coordinateGridVisible !==
      appliedCoordinateGridVisible
    ) {
      coordinateGrid.setVisible(
        state.coordinateGridVisible
      );

      appliedCoordinateGridVisible =
        state.coordinateGridVisible;
    }
    if (
      state.selectedBasemapId ===
      appliedBasemapId
    ) {
      return;
    }

    const basemap =
      findSelectedBasemap(state);

    if (!basemap) {
      console.warn(
        'Base-map not found:',
        state.selectedBasemapId
      );

      return;
    }

    updateBaseLayer({
      layer:
        map.get('baseLayer'),

      basemap,

      mapboxToken,
    });

    appliedBasemapId =
      state.selectedBasemapId;
  });

  createLeftSideBar({
    root: leftRoot,
    store,
    analysisController,

    onStatistics() {
      store.setState({
        rightPanelOpen: true,
        swipePanelOpen: false,
        climatePanelOpen: false,
      });
    },
  });

  const statisticsRoot = document.createElement('div');
  statisticsRoot.className = 'right-statistics-host';
  rightRoot.append(statisticsRoot);
  createRightSideBar({
    root: statisticsRoot,
    store,
  });

  createLegendPanel({
    root: legendRoot,
    store,
  });

  createMetadataModal();

  window.addEventListener(
    'araticum:language-change',
    (event) => changeLanguage(event.detail)
  );

  return {
    map,
    store,
    layerController,
    coordinateGrid,
    mapResizeObserver,
    mapTools,
    analysisController,
    regionContext,
  };
}

localizeDocument();
initializeApplication().catch((error) => {
  console.error(
    'Erro ao inicializar a Plataforma Araticum:',
    error
  );

  const root = document.getElementById(
    'left-sidebar-root'
  );

  if (root) {
    root.innerHTML = `
      <div class="application-error">
        ${t('app.error')}
      </div>
    `;
  }
});
