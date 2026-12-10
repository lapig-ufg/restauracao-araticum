import GeoJSON from 'ol/format/GeoJSON.js';
import VectorLayer from 'ol/layer/Vector.js';
import VectorSource from 'ol/source/Vector.js';
import { Fill, Style } from 'ol/style.js';
import { climateOverride } from './climate-style.js';
import {
  createOwsTileLayer,
} from './createOwsTileLayer.js';


function applyClimateStyles(layer, styles) {
  const byClass = Object.fromEntries(Object.entries(styles).map(([id, style]) => {
    const alpha = Math.round(style.opacity * 255).toString(16).padStart(2, '0');
    return [id, new Style({ fill: new Fill({ color: style.color + alpha }) })];
  }));
  layer.set('climateStyles', styles);
  layer.setStyle((feature) => byClass[feature.get('classe')]);
}


function selectedType(layer) {
  return (
    layer.types.find(
      (item) =>
        item.valueType ===
        layer.selectedType
    ) ||
    layer.types[0]
  );
}


export function createMapLayerController({
  map,
}) {
  const managedLayers = new Map();


  function removeMissing(
    expectedKeys
  ) {
    managedLayers.forEach(
      (layer, key) => {
        if (expectedKeys.has(key)) {
          return;
        }

        map.removeLayer(layer);
        managedLayers.delete(key);
      }
    );
  }


  function upsertLayer({
    key,
    label,
    type,
    hosts,
    filter,
    opacity,
    zIndex,
    minZoom,
    maxZoom,
    climate,
  }) {
    const current =
      managedLayers.get(key);

    const sourceChanged =
      current?.get('climateData') !== climate?.data ||
      current?.get('valueType') !==
        type.valueType ||
      current?.get('filter') !==
        filter ||
      current?.get(
        'sourceService'
      ) !==
        type.origin?.sourceService ||
      current?.get('typeOfTMS') !==
        type.origin?.typeOfTMS;

    /*
     * A layer existente é preservada quando
     * apenas opacidade, visibilidade ou
     * zIndex mudam.
     */
    if (
      current &&
      !sourceChanged
    ) {
      if (climate && current.get('climateStyles') !== climate.styles) {
        applyClimateStyles(current, climate.styles);
      }
      current.setOpacity(opacity);
      current.setVisible(true);
      current.setZIndex(zIndex);

      return;
    }

    /*
     * A source só é recriada quando muda:
     *
     * - o tipo da layer;
     * - o filtro;
     * - a origem;
     * - o tipo do serviço.
     */
    if (current) {
      map.removeLayer(current);
    }

    const next = climate
      ? new VectorLayer({
        source: new VectorSource({
          features: new GeoJSON().readFeatures(climate.data, {
            featureProjection: map.getView().getProjection(),
          }),
        }),
        opacity,
        zIndex,
        minZoom,
        maxZoom,
        properties: {
          key, label, valueType: type.valueType, filter,
          type: 'ows-layer',
          sourceService: type.origin?.sourceService,
          typeOfTMS: type.origin?.typeOfTMS,
          climateData: climate.data,
        },
      })
      : createOwsTileLayer({
        key,
        label,
        layerType: type,
        tileHosts: hosts,
        filter,
        opacity,
        visible: true,
        zIndex,
        minZoom,
        maxZoom,
      });

    if (climate) applyClimateStyles(next, climate.styles);

    managedLayers.set(
      key,
      next
    );

    map.addLayer(next);
  }


  function synchronize(state) {
    const expectedKeys = new Set();

    const hosts =
      state.descriptor.tileHosts || [];

    /*
     * Limites
     */
    state.descriptor.limits.forEach(
      (limit, index) => {
        const key =
          `limit:${limit.valueType}`;

        const isVisible =
          state.visibleLimitIds.has(
            limit.valueType
          );

        if (!isVisible) {
          return;
        }

        expectedKeys.add(key);

        upsertLayer({
          key,

          label:
            limit.viewValueType,

          type: limit,

          hosts,

          filter: '1=1',

          opacity:
            limit.opacity ?? 1,

          zIndex:
            20 + index,

          minZoom:
            limit.minZoom,

          maxZoom:
            limit.maxZoom,
        });
      }
    );

    /*
     * Layers temáticas
     */
    let thematicIndex = 0;

    state.descriptor.groups.forEach(
      (group) => {
        group.layers.forEach(
          (layer) => {
            const key =
              `layer:${layer.idLayer}`;

            const isVisible =
              state.visibleLayerIds.has(
                layer.idLayer
              );

            if (!isVisible) {
              return;
            }

            const type =
              selectedType(layer);

            if (!type) {
              return;
            }

            expectedKeys.add(key);

            const selectedFilter =
              state
                .selectedFilterByLayer
                .get(layer.idLayer) ||
              type.filterSelected ||
              type.filters?.[0]
                ?.valueFilter ||
              '1=1';

            const selectedOpacity =
              state
                .opacityByLayer
                .get(layer.idLayer) ??
              type.opacity ??
              1;

            upsertLayer({
              key,
              climate: climateOverride(state, layer, type.valueType),

              label:
                layer.labelLayer,

              type,

              hosts,

              filter:
                selectedFilter,

              opacity:
                selectedOpacity,

              zIndex:
                100 +
                thematicIndex,

              minZoom:
                layer.minZoom ??
                type.minZoom,

              maxZoom:
                layer.maxZoom ??
                type.maxZoom,
            });

            thematicIndex += 1;
          }
        );
      }
    );

    removeMissing(expectedKeys);
  }


  function destroy() {
    managedLayers.forEach(
      (layer) => {
        map.removeLayer(layer);
      }
    );

    managedLayers.clear();
  }


  return {
    synchronize,
    destroy,
  };
}