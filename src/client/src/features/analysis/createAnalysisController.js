import { t, locale } from '../../shared/localization.js';
import Draw from 'ol/interaction/Draw.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import KML from 'ol/format/KML.js';
import {
  getArea as getGeodesicArea,
} from 'ol/sphere.js';


const ANALYSIS_FEATURE_KEY =
  'araticum-analysis-feature';

const ALLOWED_EXTENSIONS = new Set([
  'kml',
  'zip',
]);

class GeometryError extends Error {}

const MAX_KML_SIZE =
  10 * 1024 * 1024;

const MAX_ZIP_SIZE =
  50 * 1024 * 1024;


function fileExtension(filename) {
  const parts =
    String(filename || '')
      .toLowerCase()
      .split('.');

  return parts.length > 1
    ? parts.pop()
    : '';
}


function isPolygonFeature(feature) {
  const geometry =
    feature?.getGeometry();

  if (!geometry) {
    return false;
  }

  return [
    'Polygon',
    'MultiPolygon',
  ].includes(
    geometry.getType()
  );
}


function formatArea(areaMeters) {
  if (
    !Number.isFinite(areaMeters) ||
    areaMeters <= 0
  ) {
    return '0 ha';
  }

  const hectares =
    areaMeters / 10000;

  return (
    new Intl.NumberFormat(
      locale,
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    ).format(hectares) +
    ' ha'
  );
}


function totalArea(features, projection) {
  return features.reduce(
    (total, feature) => {
      const geometry =
        feature.getGeometry();

      if (!geometry) {
        return total;
      }

      return (
        total +
        getGeodesicArea(
          geometry,
          {
            projection,
          }
        )
      );
    },
    0
  );
}


function normalizeShapefileResult(
  payload
) {
  if (Array.isArray(payload)) {
    return {
      type: 'FeatureCollection',

      features:
        payload.flatMap(
          (collection) =>
            collection?.features ||
            []
        ),
    };
  }

  return payload;
}


export function createAnalysisController({
  map,
  drawingSource,
  stopMapDrawing,
}) {
  const listeners = new Set();

  let drawInteraction = null;

  let state = {
    drawing: false,
    loading: false,
    sourceType: null,
    filename: null,
    features: [],
    areaMeters: 0,
    error: null,
  };


  function emit() {
    listeners.forEach(
      (listener) =>
        listener(getState())
    );
  }


  function setState(patch) {
    state = {
      ...state,
      ...patch,
    };

    emit();
  }


  function getState() {
    return {
      ...state,

      features: [
        ...state.features,
      ],

      hasGeometry:
        state.features.length > 0,

      areaLabel:
        formatArea(
          state.areaMeters
        ),
    };
  }


  function subscribe(listener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }


  function stopDrawing() {
    if (drawInteraction) {
      map.removeInteraction(
        drawInteraction
      );

      drawInteraction = null;
    }

    if (state.drawing) {
      setState({
        drawing: false,
      });
    }
  }


  function removeAnalysisFeatures() {
    state.features.forEach(
      (feature) => {
        drawingSource.removeFeature(
          feature
        );
      }
    );
  }


  function clearGeometry() {
    stopDrawing();
    removeAnalysisFeatures();

    setState({
      drawing: false,
      loading: false,
      sourceType: null,
      filename: null,
      features: [],
      areaMeters: 0,
      error: null,
    });
  }


  function fitFeatures(features) {
    if (!features.length) {
      return;
    }

    const temporaryExtent = [
      Infinity,
      Infinity,
      -Infinity,
      -Infinity,
    ];

    features.forEach((feature) => {
      const extent =
        feature
          .getGeometry()
          ?.getExtent();

      if (!extent) {
        return;
      }

      temporaryExtent[0] =
        Math.min(
          temporaryExtent[0],
          extent[0]
        );

      temporaryExtent[1] =
        Math.min(
          temporaryExtent[1],
          extent[1]
        );

      temporaryExtent[2] =
        Math.max(
          temporaryExtent[2],
          extent[2]
        );

      temporaryExtent[3] =
        Math.max(
          temporaryExtent[3],
          extent[3]
        );
    });

    if (
      temporaryExtent.some(
        (value) =>
          !Number.isFinite(value)
      )
    ) {
      return;
    }

    map.getView().fit(
      temporaryExtent,
      {
        padding: [
          80,
          80,
          80,
          420,
        ],

        duration: 450,

        maxZoom: 16,
      }
    );
  }


  function applyFeatures({
    features,
    sourceType,
    filename = null,
  }) {
    const polygonFeatures =
      features.filter(
        isPolygonFeature
      );

    if (!polygonFeatures.length) {
      throw new GeometryError();
    }

    removeAnalysisFeatures();

    polygonFeatures.forEach(
      (feature) => {
        feature.set(
          'analysisFeature',
          true
        );

        feature.set(
          'analysisFeatureKey',
          ANALYSIS_FEATURE_KEY
        );

        drawingSource.addFeature(
          feature
        );
      }
    );

    const projection =
      map
        .getView()
        .getProjection();

    setState({
      drawing: false,
      loading: false,
      sourceType,
      filename,
      features:
        polygonFeatures,
      areaMeters:
        totalArea(
          polygonFeatures,
          projection
        ),
      error: null,
    });

    fitFeatures(
      polygonFeatures
    );
  }


  function startDrawing() {
    clearGeometry();

    stopMapDrawing?.();

    drawInteraction =
      new Draw({
        source:
          drawingSource,

        type:
          'Polygon',

        stopClick:
          true,
      });

    setState({
      drawing: true,
      sourceType: 'drawing',
      error: null,
    });

    drawInteraction.on(
      'drawend',
      (event) => {
        const feature =
          event.feature;

        feature.set(
          'analysisFeature',
          true
        );

        feature.set(
          'analysisFeatureKey',
          ANALYSIS_FEATURE_KEY
        );

        const projection =
          map
            .getView()
            .getProjection();

        /*
         * A interação já adicionará a
         * feature à drawingSource após o
         * término do evento.
         */
        window.setTimeout(() => {
          setState({
            drawing: false,
            sourceType:
              'drawing',
            filename: null,
            features: [
              feature,
            ],
            areaMeters:
              totalArea(
                [feature],
                projection
              ),
            error: null,
          });

          stopDrawing();
        }, 0);
      }
    );

    map.addInteraction(
      drawInteraction
    );
  }


  async function loadKml(file) {
    const content =
      await file.text();

    const projection =
      map
        .getView()
        .getProjection();

    const features =
      new KML({
        extractStyles: false,
      }).readFeatures(
        content,
        {
          featureProjection:
            projection,
        }
      );

    applyFeatures({
      features,
      sourceType: 'kml',
      filename: file.name,
    });
  }


  async function loadShapefile(file) {
    const { default: shp } = await import('shpjs');
    const buffer =
      await file.arrayBuffer();

    const geoJsonPayload =
      normalizeShapefileResult(
        await shp(buffer)
      );

    const projection =
      map
        .getView()
        .getProjection();

    const features =
      new GeoJSON().readFeatures(
        geoJsonPayload,
        {
          dataProjection:
            'EPSG:4326',

          featureProjection:
            projection,
        }
      );

    applyFeatures({
      features,
      sourceType:
        'shapefile',

      filename:
        file.name,
    });
  }


  async function loadFile(file) {
    if (!file) {
      return;
    }

    stopDrawing();
    stopMapDrawing?.();

    const extension =
      fileExtension(file.name);

    if (
      !ALLOWED_EXTENSIONS.has(
        extension
      )
    ) {
      setState({
        error:
          t('analysis.invalid_format'),
      });

      return;
    }

    const maximumSize =
      extension === 'kml'
        ? MAX_KML_SIZE
        : MAX_ZIP_SIZE;

    if (file.size > maximumSize) {
      setState({
        error:
          extension === 'kml'
            ? (
                t('analysis.kml_size')
              )
            : (
                t('analysis.zip_size')
              ),
      });

      return;
    }

    setState({
      loading: true,
      error: null,
    });

    try {
      if (extension === 'kml') {
        await loadKml(file);
      } else {
        await loadShapefile(
          file
        );
      }
    } catch (error) {
      console.error(
        'Erro ao carregar geometria:',
        error
      );

      setState({
        loading: false,
        error:
          t(error instanceof GeometryError ? 'analysis.invalid_geometry' : 'analysis.load_error'),
      });
    }
  }


  function destroy() {
    stopDrawing();
    clearGeometry();
    listeners.clear();
  }


  return {
    getState,
    subscribe,
    startDrawing,
    stopDrawing,
    loadFile,
    clearGeometry,
    destroy,
  };
}