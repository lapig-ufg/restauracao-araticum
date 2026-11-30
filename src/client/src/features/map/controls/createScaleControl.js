import ScaleLine from 'ol/control/ScaleLine.js';

export function createScaleControl(
  targetElement
) {
  if (!targetElement) {
    throw new Error(
      'O elemento da escala não foi encontrado.'
    );
  }

  return new ScaleLine({
    target: targetElement,

    units: 'metric',

    bar: true,

    steps: 4,

    text: true,

    minWidth: 180,

    maxWidth: 240,
  });
}