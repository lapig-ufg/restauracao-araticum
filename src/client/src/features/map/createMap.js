import Map from 'ol/Map.js';
import View from 'ol/View.js';

import {
  defaults as defaultControls,
} from 'ol/control/defaults.js';

import {
  fromLonLat,
} from 'ol/proj.js';

import {
  createCoordinateControl,
  createScaleControl,
} from './controls/index.js';

import {
  createBaseLayer,
} from './layers/index.js';

export function createMap({
  target,
  basemap,
  mapboxToken,
  coordinatesTarget,
  scaleTarget,
}) {
  if (!target) {
    throw new Error(
      'O target do mapa é obrigatório.'
    );
  }

  const baseLayer = createBaseLayer({
    basemap,
    mapboxToken,
  });

  const mapView = new View({
    center: fromLonLat([
      -49.2643,
      -16.6869,
    ]),
    zoom: 5,
    minZoom: 2,
    maxZoom: 20,
  });

  const coordinateControl =
    createCoordinateControl(
      coordinatesTarget
    );

  const scaleControl =
    createScaleControl(
      scaleTarget
    );

  const map = new Map({
    target,
    layers: [baseLayer],
    controls: defaultControls({
      zoom: false,
    }).extend([
      coordinateControl,
      scaleControl,
    ]),
    view: mapView,
  });

  map.set('baseLayer', baseLayer);

  return map;
}
