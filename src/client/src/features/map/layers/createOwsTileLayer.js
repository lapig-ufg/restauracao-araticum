import TileLayer from 'ol/layer/Tile.js';
import XYZ from 'ol/source/XYZ.js';


function normalizeOwsUrl(host) {
  const normalized =
    host.replace(/\/$/, '');

  return normalized.endsWith('/ows')
    ? normalized
    : `${normalized}/ows`;
}


function createInternalTileUrl(
  host,
  layerType,
  filter,
  tileCoord
) {
  const [z, x, y] = tileCoord;

  const query = new URLSearchParams({
    layers: layerType.valueType,
    MSFILTER: filter || '1=1',
    mode: 'tile',
    tilemode: 'gmap',
    'map.imagetype': 'png',
  });

  return (
    `${normalizeOwsUrl(host)}?` +
    `${query.toString()}` +
    `&tile=${x}+${y}+${z}`
  );
}


function createInternalSource({
  layerType,
  tileHosts,
  filter,
}) {
  if (!tileHosts?.length) {
    throw new Error(
      'Nenhum host de tiles OWS ' +
      'foi configurado.'
    );
  }

  return new XYZ({
    crossOrigin: 'anonymous',

    projection: 'EPSG:3857',

    transition: 0,

    tileUrlFunction(tileCoord) {
      if (!tileCoord) {
        return undefined;
      }

      const hostIndex =
        Math.abs(
          tileCoord[1] +
          tileCoord[2]
        ) % tileHosts.length;

      return createInternalTileUrl(
        tileHosts[hostIndex],
        layerType,
        filter,
        tileCoord
      );
    },
  });
}


function getCapabilitiesBaseUrl(url) {
  return url
    .replace(
      /\/WMTSCapabilities\.xml$/i,
      ''
    )
    .replace(/\/$/, '');
}


function getSentinelLayerName(filter) {
  const selectedLayer =
    filter || 's2cloudless-2025';

  if (
    selectedLayer.endsWith('_3857')
  ) {
    return selectedLayer;
  }

  return `${selectedLayer}_3857`;
}


function createExternalWmtsSource({
  layerType,
  filter,
}) {
  const capabilitiesUrl =
    layerType.origin?.url;

  if (!capabilitiesUrl) {
    throw new Error(
      `A layer ${layerType.valueType} ` +
      'não possui uma URL WMTS.'
    );
  }

  const baseUrl =
    getCapabilitiesBaseUrl(
      capabilitiesUrl
    );

  const layerName =
    getSentinelLayerName(filter);

  const tileUrl =
    `${baseUrl}/${layerName}` +
    '/default/g/' +
    '{z}/{y}/{x}.jpg';

  return new XYZ({
    url: tileUrl,

    projection: 'EPSG:3857',

    tileSize: 256,

    minZoom: 0,

    maxZoom: 14,

    crossOrigin: 'anonymous',

    transition: 0,

    attributions:
      'EOxCloudless © EOX IT Services ' +
      'GmbH, modified Copernicus ' +
      'Sentinel data',
  });
}


function createLayerSource({
  layerType,
  tileHosts,
  filter,
}) {
  const sourceService =
    layerType.origin?.sourceService;

  const typeOfTMS =
    layerType.origin?.typeOfTMS;

  const isExternalWmts =
    sourceService === 'external' &&
    typeOfTMS === 'wmts';

  if (isExternalWmts) {
    return createExternalWmtsSource({
      layerType,
      filter,
    });
  }

  return createInternalSource({
    layerType,
    tileHosts,
    filter,
  });
}


export function createOwsTileLayer({
  key,
  label,
  layerType,
  tileHosts,
  filter = '1=1',
  opacity = 1,
  visible = true,
  zIndex = 10,
  minZoom,
  maxZoom,
}) {
  if (!layerType?.valueType) {
    throw new Error(
      `A layer ${key} não possui ` +
      'valueType.'
    );
  }

  const source = createLayerSource({
    layerType,
    tileHosts,
    filter,
  });

  const layerOptions = {
    opacity,
    visible,
    zIndex,
    preload: 0,
    source,

    properties: {
      key,
      label,

      type: 'ows-layer',

      valueType:
        layerType.valueType,

      filter,

      sourceService:
        layerType.origin
          ?.sourceService,

      typeOfTMS:
        layerType.origin
          ?.typeOfTMS,
    },
  };

  /*
   * Evita passar undefined explicitamente
   * para as opções de zoom.
   */
  if (
    Number.isFinite(minZoom)
  ) {
    layerOptions.minZoom = minZoom;
  }

  if (
    Number.isFinite(maxZoom)
  ) {
    layerOptions.maxZoom = maxZoom;
  }

  return new TileLayer(layerOptions);
}