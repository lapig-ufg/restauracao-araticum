import Feature from 'ol/Feature.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import Polygon from 'ol/geom/Polygon.js';
import VectorLayer from 'ol/layer/Vector.js';
import {
  get as getProjection,
  transform,
} from 'ol/proj.js';
import VectorSource from 'ol/source/Vector.js';
import Fill from 'ol/style/Fill.js';
import Stroke from 'ol/style/Stroke.js';
import Style from 'ol/style/Style.js';

function maskStyle() {
  return new Style({
    fill: new Fill({
      color:
        'rgba(102, 112, 105, 0.54)',
    }),

    /*
     * Sem stroke na borda externa da
     * máscara continental.
     */
    stroke: null,
  });
}


function outlineStyle() {
  return new Style({
    fill: new Fill({
      color:
        'rgba(255, 255, 255, 0.72)',
    }),

    stroke: new Stroke({
      color:
        '#63714f',

      width: 1.5,
    }),
  });
}


function readRegionGeometry({
  geojson,
  featureProjection,
}) {
  const format =
    new GeoJSON();

  const options = {
    dataProjection:
      'EPSG:4326',

    featureProjection,
  };

  if (
    geojson?.type === 'Polygon' ||
    geojson?.type ===
      'MultiPolygon'
  ) {
    return format.readGeometry(
      geojson,
      options
    );
  }

  if (
    geojson?.type === 'Feature'
  ) {
    return format
      .readFeature(
        geojson,
        options
      )
      ?.getGeometry() || null;
  }

  if (
    geojson?.type ===
      'FeatureCollection'
  ) {
    return format
      .readFeatures(
        geojson,
        options
      )[0]
      ?.getGeometry() || null;
  }

  return null;
}


function exteriorRings(
  geojson
) {
  if (
    geojson?.type === 'Polygon'
  ) {
    const outerRing =
      geojson.coordinates?.[0];

    return outerRing
      ? [outerRing]
      : [];
  }

  if (
    geojson?.type ===
      'MultiPolygon'
  ) {
    return (
      geojson.coordinates || []
    )
      .map(
        (polygon) =>
          polygon?.[0]
      )
      .filter(Boolean);
  }

  if (
    geojson?.type === 'Feature'
  ) {
    return exteriorRings(
      geojson.geometry
    );
  }

  if (
    geojson?.type ===
      'FeatureCollection'
  ) {
    return (
      geojson.features || []
    ).flatMap(
      (feature) =>
        exteriorRings(
          feature
        )
    );
  }

  return [];
}


function signedRingArea(ring) {
  let area = 0;

  for (
    let index = 0;
    index < ring.length - 1;
    index += 1
  ) {
    const current =
      ring[index];

    const next =
      ring[index + 1];

    area +=
      current[0] * next[1] -
      next[0] * current[1];
  }

  return area / 2;
}


function closeRing(ring) {
  if (!ring?.length) {
    return [];
  }

  const normalized =
    ring.map(
      (coordinate) => [
        Number(coordinate[0]),
        Number(coordinate[1]),
      ]
    );

  const first =
    normalized[0];

  const last =
    normalized[
      normalized.length - 1
    ];

  if (
    first[0] !== last[0] ||
    first[1] !== last[1]
  ) {
    normalized.push([
      first[0],
      first[1],
    ]);
  }

  return normalized;
}


function orientRing(
  ring,
  clockwise
) {
  const closed =
    closeRing(ring);

  const isClockwise =
    signedRingArea(closed) < 0;

  if (
    isClockwise === clockwise
  ) {
    return closed;
  }

  return [
    ...closed,
  ].reverse();
}

function transformRing(
  ring,
  sourceProjection,
  destinationProjection
) {
  return ring.map(
    (coordinate) =>
      transform(
        coordinate,
        sourceProjection,
        destinationProjection
      )
  );
}


function createInverseMaskGeometry({
  geojson,
  featureProjection,
}) {
  const projection =
    getProjection(
      featureProjection
    );

  const projectionExtent =
    projection?.getExtent();

  if (!projectionExtent) {
    throw new Error(
      'A projeção do mapa não possui ' +
      'uma extensão válida.'
    );
  }

  const [
    minimumX,
    minimumY,
    maximumX,
    maximumY,
  ] = projectionExtent;

  const outerRing =
    orientRing(
      [
        [
          minimumX,
          minimumY,
        ],
        [
          maximumX,
          minimumY,
        ],
        [
          maximumX,
          maximumY,
        ],
        [
          minimumX,
          maximumY,
        ],
        [
          minimumX,
          minimumY,
        ],
      ],
      false
    );

  const holes =
    exteriorRings(geojson)
      .map(
        (ring) =>
          closeRing(ring)
      )
      .filter(
        (ring) =>
          ring.length >= 4
      )
      .map(
        (ring) =>
          transformRing(
            ring,
            'EPSG:4326',
            featureProjection
          )
      )
      .map(
        (ring) =>
          orientRing(
            ring,
            true
          )
      );

  if (!holes.length) {
    throw new Error(
      'A geometria regional não possui ' +
      'anéis válidos para a máscara.'
    );
  }

  return new Polygon([
    outerRing,
    ...holes,
  ]);
}


export function createRegionContextLayer({
  region,
  mapProjection = 'EPSG:3857',
  visible = true,
  zIndex = 5,
}) {
  if (!region?.geojson) {
    throw new Error(
      'A região não possui uma ' +
      'geometria disponível.'
    );
  }

  const regionGeometry =
    readRegionGeometry({
      geojson:
        region.geojson,

      featureProjection:
        mapProjection,
    });

  if (!regionGeometry) {
    throw new Error(
      'Não foi possível interpretar ' +
      'a geometria regional.'
    );
  }

  const inverseGeometry =
    createInverseMaskGeometry({
      geojson:
        region.geojson,

      featureProjection:
        mapProjection,
    });

  const maskFeature =
    new Feature({
      geometry:
        inverseGeometry,
    });

  maskFeature.setProperties({
    contextMask: true,

    regionType:
      region.type,

    regionValue:
      region.value,
  });

  const outlineFeature =
    new Feature({
      geometry:
        regionGeometry,
    });

  outlineFeature.setProperties({
    contextOutline: true,

    regionType:
      region.type,

    regionValue:
      region.value,

    regionText:
      region.text,
  });

  const source =
    new VectorSource({
      wrapX: true,

      features: [
        maskFeature,
        outlineFeature,
      ],
    });

  const layer =
    new VectorLayer({
      source,
      visible,
      zIndex,

      renderBuffer: 200,

      style(feature) {
        if (
          feature.get(
            'contextMask'
          )
        ) {
          return maskStyle();
        }

        return outlineStyle();
      },

      updateWhileAnimating:
        false,

      updateWhileInteracting:
        false,

      properties: {
        key:
          'region-context',

        type:
          'region-context',

        interactive:
          false,

        regionType:
          region.type,

        regionValue:
          region.value,
      },
    });

  return {
    layer,
    source,
    maskFeature,
    outlineFeature,
  };
}