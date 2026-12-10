import { t } from '../../../shared/localization.js';

const baseColors = {
  anacardium_humile_continuous: '#c04c20',
  annona_crassiflora_continuous: '#638024',
  attalea_speciosa_continuous: '#704128',
  byrsonima_crassifolia_continuous: '#a87a05',
  caryocar_brasiliense_continuous: '#d36907',
  dipteryx_alata_continuous: '#91363b',
  eugenia_dysenterica_continuous: '#777219',
  hancornia_speciosa_continuous: '#a13e75',
  syagrus_oleracea_continuous: '#17746c',
  syngonanthus_nitens_continuous: '#9b5423',
};

export const climateClasses = [1, 2, 3];

export function climateClassLabel(id) {
  return t(`climate_styles.class_${id}`);
}

export function defaultClimateStyles(valueType) {
  const base = baseColors[valueType];
  const channels = base.slice(1).match(/../g).map((value) => parseInt(value, 16));
  return Object.fromEntries(climateClasses.map((id) => {
    const tint = [0.66, 0.35, 0][id - 1];
    const color = '#' + channels.map((channel) =>
      Math.round(channel + (255 - channel) * tint).toString(16).padStart(2, '0')
    ).join('');
    return [id, { color, opacity: 1 }];
  }));
}

export function isClimateLayerType(valueType) {
  return Object.hasOwn(baseColors, valueType);
}

export function visibleClimateLayers(state) {
  return (state.descriptor.groups.find((group) => group.idGroup === 'climate_adaptation')
    ?.layers || []).filter((layer) =>
      state.visibleLayerIds.has(layer.idLayer) && isClimateLayerType(layer.selectedType)
    );
}

export function climateOverride(state, layer, type = layer.selectedType) {
  const override = state.climateStyles.get(layer.idLayer);
  return override?.valueType === type ? override : null;
}
