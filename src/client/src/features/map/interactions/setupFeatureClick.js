import { t } from '../../../shared/localization.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import Feature from 'ol/Feature.js';
import VectorLayer from 'ol/layer/Vector.js';
import VectorSource from 'ol/source/Vector.js';
import { Fill, Stroke, Style } from 'ol/style.js';
import { climateOverride, isClimateLayerType } from '../layers/climate-style.js';

const SEARCH_RADII_PIXELS = [10, 20, 40, 80, 160];
const MIN_SEARCH_DISTANCE = 25;
const MAX_SEARCH_DISTANCE = 100000;
const MAX_FEATURES_PER_LAYER = 100;

function selectedType(layer) {
  return (
    layer.types.find((type) => type.valueType === layer.selectedType) ||
    layer.types[0]
  );
}

function queryVisibility(state, { layer, layerType }) {
  if (!isClimateLayerType(layerType.valueType)) return { enabled: true, hiddenClasses: [] };

  const opacity = state.opacityByLayer.get(layer.idLayer) ?? layerType.opacity ?? 1;
  const override = climateOverride(state, layer, layerType.valueType);
  const hiddenClasses = Object.entries(override?.styles || {})
    .filter(([, style]) => style.opacity === 0)
    .map(([id]) => id);

  return { enabled: opacity > 0 && hiddenClasses.length < 3, hiddenClasses };
}

function featureIsQueryable(feature, hiddenClasses) {
  if (!hiddenClasses.length) return true;
  const classId = String(feature.get('classe'));
  return ['1', '2', '3'].includes(classId) && !hiddenClasses.includes(classId);
}

function queryableLayers(state, visibleLayerIds) {
  const layers = [];

  state.descriptor.groups.forEach((group) => {
    group.layers.forEach((layer) => {
      if (!visibleLayerIds.has(layer.idLayer)) return;

      const layerType = selectedType(layer);
      if (!layerType?.wfsMapCard?.show) return;

      const descriptorLayer = { layer, layerType };
      const visibility = queryVisibility(state, descriptorLayer);
      if (visibility.enabled) layers.push({ ...descriptorLayer, ...visibility });
    });
  });

  return layers;
}

function normalizeOwsUrl(serviceUrl) {
  const normalized = serviceUrl.replace(/\/$/, '');
  return normalized.endsWith('/ows') ? normalized : `${normalized}/ows`;
}

function createSelectionLayer(map) {
  const source = new VectorSource();
  const layer = new VectorLayer({
    source,
    zIndex: 10000,
    properties: {
      key: 'selected-feature',
      type: 'selection-layer',
    },
    style: new Style({
      fill: new Fill({
        color: 'rgba(45, 145, 55, 0.42)',
      }),
      stroke: new Stroke({
        color: 'rgba(20, 105, 30, 1)',
        width: 3,
      }),
    }),
  });

  map.addLayer(layer);

  return {
    show(feature) {
      source.clear();
      source.addFeature(
        new Feature({
          geometry: feature.getGeometry()?.clone(),
        })
      );
    },
    clear() {
      source.clear();
    },
    destroy() {
      map.removeLayer(layer);
    },
  };
}

function createFeatureInfoUrl({ map, event, serviceUrl, layerType, filter }) {
  const size = map.getSize();
  const view = map.getView();

  if (!size) return null;

  const query = new URLSearchParams({
    SERVICE: 'WMS',
    VERSION: '1.1.1',
    REQUEST: 'GetFeatureInfo',
    LAYERS: layerType.valueType,
    QUERY_LAYERS: layerType.valueType,
    STYLES: '',
    FORMAT: 'image/png',
    TRANSPARENT: 'true',
    INFO_FORMAT: 'application/json',
    FEATURE_COUNT: '10',
    SRS: view.getProjection().getCode(),
    BBOX: view.calculateExtent(size).join(','),
    WIDTH: String(size[0]),
    HEIGHT: String(size[1]),
    X: String(Math.round(event.pixel[0])),
    Y: String(Math.round(event.pixel[1])),
    MSFILTER: filter || '1=1',
  });

  return `${normalizeOwsUrl(serviceUrl)}?${query.toString()}`;
}

function calculateSearchDistance(map, radiusPixels) {
  const resolution = map.getView().getResolution() || 1;

  return Math.min(
    Math.max(resolution * radiusPixels, MIN_SEARCH_DISTANCE),
    MAX_SEARCH_DISTANCE
  );
}

function createNearestFeatureUrl({
  map,
  coordinate,
  serviceUrl,
  layerType,
  filter,
  radiusPixels,
}) {
  const projection = map.getView().getProjection().getCode();
  const searchDistance = calculateSearchDistance(map, radiusPixels);
  const [x, y] = coordinate;
  const bbox = [
    x - searchDistance,
    y - searchDistance,
    x + searchDistance,
    y + searchDistance,
  ];

  const query = new URLSearchParams({
    SERVICE: 'WFS',
    VERSION: '1.0.0',
    REQUEST: 'GetFeature',
    TYPENAME: layerType.valueType,
    OUTPUTFORMAT: 'application/json',
    SRSNAME: projection,
    BBOX: [...bbox, projection].join(','),
    MAXFEATURES: String(MAX_FEATURES_PER_LAYER),
    MSFILTER: filter || '1=1',
  });

  return `${normalizeOwsUrl(serviceUrl)}?${query.toString()}`;
}

async function readJson(response) {
  if (!response.ok) {
    throw new Error(`A consulta retornou ${response.status}.`);
  }

  const text = await response.text();
  return text.trim() ? JSON.parse(text) : null;
}

function readGeoJsonFeatures(payload, projection) {
  if (!payload) return [];

  return new GeoJSON().readFeatures(payload, {
    featureProjection: projection,
  });
}

async function findExactResults({ map, event, serviceUrl, layers, state, signal }) {
  const projection = map.getView().getProjection().getCode();
  const responses = await Promise.allSettled(
    layers.map(async (descriptorLayer) => {
      const { layer, layerType } = descriptorLayer;
      const url = createFeatureInfoUrl({
        map,
        event,
        serviceUrl,
        layerType,
        filter: state.selectedFilterByLayer.get(layer.idLayer),
      });

      if (!url) return [];

      const payload = await readJson(await fetch(url, { signal }));
      const features = readGeoJsonFeatures(payload, projection);

      return features.filter((feature) =>
        featureIsQueryable(feature, descriptorLayer.hiddenClasses)
      ).map((feature) => {
        const properties = { ...feature.getProperties() };
        delete properties.geometry;

        return {
          ...descriptorLayer,
          properties,
          feature,
          popupCoordinate: event.coordinate,
        };
      });
    })
  );

  return responses.flatMap((response) =>
    response.status === 'fulfilled' ? response.value : []
  );
}

function candidatesFromPayload({ payload, descriptorLayer, coordinate, projection }) {
  return readGeoJsonFeatures(payload, projection)
    .filter((feature) => featureIsQueryable(feature, descriptorLayer.hiddenClasses))
    .map((feature) => {
      const geometry = feature.getGeometry();
      if (!geometry) return null;

      const closestPoint = geometry.getClosestPoint(coordinate);
      const deltaX = closestPoint[0] - coordinate[0];
      const deltaY = closestPoint[1] - coordinate[1];
      const properties = { ...feature.getProperties() };
      delete properties.geometry;

      return {
        ...descriptorLayer,
        properties,
        feature,
        popupCoordinate: closestPoint,
        distanceSquared: deltaX * deltaX + deltaY * deltaY,
      };
    })
    .filter(Boolean);
}

async function searchCandidatesAtRadius({
  map,
  event,
  serviceUrl,
  layers,
  state,
  signal,
  radiusPixels,
}) {
  const projection = map.getView().getProjection().getCode();
  const responses = await Promise.allSettled(
    layers.map(async (descriptorLayer) => {
      const { layer, layerType } = descriptorLayer;
      const url = createNearestFeatureUrl({
        map,
        coordinate: event.coordinate,
        serviceUrl,
        layerType,
        radiusPixels,
        filter: state.selectedFilterByLayer.get(layer.idLayer),
      });
      const payload = await readJson(await fetch(url, { signal }));

      return candidatesFromPayload({
        payload,
        descriptorLayer,
        coordinate: event.coordinate,
        projection,
      });
    })
  );

  return responses.flatMap((response) =>
    response.status === 'fulfilled' ? response.value : []
  );
}

async function findNearestResult(options) {
  for (const radiusPixels of SEARCH_RADII_PIXELS) {
    if (options.signal.aborted) return null;
    const candidates = await searchCandidatesAtRadius({
      ...options,
      radiusPixels,
    });

    if (!candidates.length) continue;

    candidates.sort(
      (left, right) => left.distanceSquared - right.distanceSquared
    );

    return candidates[0];
  }

  return null;
}

function popupResult(result) {
  return {
    layer: result.layer,
    layerType: result.layerType,
    properties: result.properties,
  };
}

export function setupFeatureClick({ map, store, popup, swipe }) {
  let currentQuery = null;
  const selection = createSelectionLayer(map);

  function queryableLayerIdsAt(pixel, state) {
    return swipe ? swipe.queryableLayerIdsAt(pixel, state) : state.visibleLayerIds;
  }

  const unsubscribePopup = popup.onClose(() => {
    currentQuery?.controller.abort();
    currentQuery = null;
    selection.clear();
  });

  function clearQuery() {
    popup.close();
  }

  function checkVisibility() {
    if (!currentQuery) return;

    const { pixel, layers, results } = currentQuery;
    const state = store.getState();
    const visibleIds = queryableLayerIdsAt(pixel, state);
    const relevantLayers = results || layers;
    const becameHidden = relevantLayers.some((entry) => {
      if (!visibleIds.has(entry.layer.idLayer)) return true;
      const { enabled, hiddenClasses } = queryVisibility(state, entry);
      if (!enabled) return true;
      return results
        ? !featureIsQueryable(entry.feature, hiddenClasses)
        : hiddenClasses.join(',') !== entry.hiddenClasses.join(',');
    });
    if (becameHidden) clearQuery();
  }

  async function onSingleClick(event) {
    const state = store.getState();
    const layers = queryableLayers(state, queryableLayerIdsAt(event.pixel, state));
    const serviceUrl = state.descriptor.owsServiceUrl;

    if (!layers.length) {
      if (currentQuery) clearQuery();
      return;
    }

    currentQuery?.controller.abort();
    const query = {
      controller: new AbortController(),
      pixel: event.pixel,
      layers,
    };
    currentQuery = query;

    if (!serviceUrl) {
      selection.clear();
      popup.showError(event.coordinate, t('popup.unconfigured'));
      return;
    }

    const options = { map, event, serviceUrl, layers, state, signal: query.controller.signal };
    popup.showLoading(event.coordinate);

    try {
      const exactResults = await findExactResults(options);
      if (currentQuery !== query) return;

      if (exactResults.length) {
        const selected = exactResults[0];
        query.results = exactResults;
        selection.show(selected.feature);
        popup.showResults(selected.popupCoordinate, exactResults.map(popupResult));
        return;
      }

      const nearest = await findNearestResult(options);
      if (currentQuery !== query) return;

      if (!nearest) {
        selection.clear();
        popup.showEmpty(event.coordinate);
        return;
      }

      query.results = [nearest];
      selection.show(nearest.feature);
      popup.showResults(nearest.popupCoordinate, [popupResult(nearest)]);
    } catch (error) {
      if (currentQuery !== query || error.name === 'AbortError') return;

      selection.clear();
      console.error('Erro ao consultar informações da camada:', error);
      popup.showError(event.coordinate);
    }
  }

  const unsubscribeStore = store.subscribe(checkVisibility);
  const unsubscribeSwipe = swipe?.subscribeVisibility(checkVisibility);
  map.on('singleclick', onSingleClick);

  return function destroy() {
    currentQuery?.controller.abort();
    currentQuery = null;
    unsubscribeStore();
    unsubscribePopup();
    unsubscribeSwipe?.();
    map.un('singleclick', onSingleClick);
    selection.destroy();
  };
}
