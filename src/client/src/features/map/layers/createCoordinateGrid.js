import Graticule from 'ol/layer/Graticule.js';
import Stroke from 'ol/style/Stroke.js';


export function createCoordinateGrid({
  config,
}) {
  const strokeConfig =
    config?.stroke || {};

  const targetSize =
    Number(config?.targetSize);

  const maxLines =
    Number(config?.maxLines);

  const zIndex =
    Number(config?.zIndex);

  const strokeWidth =
    Number(strokeConfig.width);

  return new Graticule({
    visible:
      config?.visible === true,

    showLabels:
      config?.showLabels !== false,

    wrapX:
      config?.wrapX === true,

    targetSize:
      Number.isFinite(targetSize)
        ? targetSize
        : 120,

    maxLines:
      Number.isFinite(maxLines)
        ? maxLines
        : 100,

    zIndex:
      Number.isFinite(zIndex)
        ? zIndex
        : 1000,

    strokeStyle: new Stroke({
      color:
        strokeConfig.color ||
        'rgba(63, 76, 47, 0.55)',

      width:
        Number.isFinite(strokeWidth)
          ? strokeWidth
          : 1,

      lineDash:
        Array.isArray(
          strokeConfig.lineDash
        )
          ? strokeConfig.lineDash
          : [
              3,
              5,
            ],
    }),

    properties: {
      key: 'coordinate-grid',
      type: 'client-option',

      optionId:
        config?.id ||
        'coordinate_grid',
    },
  });
}