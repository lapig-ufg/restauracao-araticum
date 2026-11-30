import TileLayer from 'ol/layer/Tile.js';
import XYZ from 'ol/source/XYZ.js';

function createMapboxSource({
  basemap,
  mapboxToken,
}) {
  if (!mapboxToken) {
    throw new Error(
      `O mapa-base "${basemap.viewValueType}" ` +
      'precisa de VITE_MAPBOX_TOKEN.'
    );
  }

  const style =
    basemap.style || 'streets-v12';

  return new XYZ({
    url:
      'https://api.mapbox.com/' +
      `styles/v1/mapbox/${style}/tiles/512/` +
      '{z}/{x}/{y}' +
      `?access_token=${mapboxToken}`,
    tileSize: 512,
    maxZoom: 22,
    crossOrigin: 'anonymous',
    attributions:
      '© Mapbox © OpenStreetMap',
  });
}

function createGoogleSource() {
  return new XYZ({
    url:
      'https://mt1.google.com/vt/' +
      'lyrs=m&x={x}&y={y}&z={z}',
    tileSize: 256,
    maxZoom: 22,
    crossOrigin: 'anonymous',
    attributions: '© Google',
  });
}

export function createBaseSource({
  basemap,
  mapboxToken,
}) {
  if (!basemap) {
    throw new Error(
      'Nenhum mapa-base foi configurado.'
    );
  }

  switch (basemap.provider) {
    case 'mapbox':
      return createMapboxSource({
        basemap,
        mapboxToken,
      });

    case 'google':
      return createGoogleSource();

    default:
      throw new Error(
        'Provedor de mapa-base não suportado: ' +
        String(basemap.provider)
      );
  }
}

export function createBaseLayer({
  basemap,
  mapboxToken,
}) {
  return new TileLayer({
    source: createBaseSource({
      basemap,
      mapboxToken,
    }),
    visible: true,
    opacity: basemap.opacity ?? 1,
    zIndex: 0,
    properties: {
      key: 'basemap',
      type: 'basemap',
      basemapId: basemap.valueType,
      label: basemap.viewValueType,
      provider: basemap.provider,
    },
  });
}

export function updateBaseLayer({
  layer,
  basemap,
  mapboxToken,
}) {
  if (!layer || !basemap) {
    return;
  }

  if (
    layer.get('basemapId') ===
    basemap.valueType
  ) {
    return;
  }

  const source = createBaseSource({
    basemap,
    mapboxToken,
  });

  layer.setSource(source);
  layer.setOpacity(
    basemap.opacity ?? 1
  );
  layer.set('basemapId', basemap.valueType);
  layer.set('label', basemap.viewValueType);
  layer.set('provider', basemap.provider);
}
