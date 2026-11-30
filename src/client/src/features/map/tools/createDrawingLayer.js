import VectorLayer from 'ol/layer/Vector.js';
import VectorSource from 'ol/source/Vector.js';
import {
  Circle as CircleStyle,
  Fill,
  Stroke,
  Style,
} from 'ol/style.js';

export function createDrawingLayer(map) {
  const source = new VectorSource({
    wrapX: false,
  });

  const layer = new VectorLayer({
    source,
    zIndex: 9000,
    properties: {
      key: 'user-drawings',
      type: 'drawing-layer',
    },
    style: new Style({
      fill: new Fill({
        color: 'rgba(63, 76, 47, 0.20)',
      }),
      stroke: new Stroke({
        color: '#3f4c2f',
        width: 3,
      }),
      image: new CircleStyle({
        radius: 7,
        fill: new Fill({
          color: '#63714f',
        }),
        stroke: new Stroke({
          color: '#3f4c2f',
          width: 2,
        }),
      }),
    }),
  });

  map.addLayer(layer);

  return {
    layer,
    source,
    clear() {
      source.clear();
    },
    destroy() {
      source.clear();
      map.removeLayer(layer);
    },
  };
}
