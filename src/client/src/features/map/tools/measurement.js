import { locale } from '../../../shared/localization.js';
import Overlay from 'ol/Overlay.js';
import { getArea, getLength } from 'ol/sphere.js';

export function formatLength(line) {
  const length = getLength(line);
  const formatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  });

  return length >= 1000
    ? `${formatter.format(length / 1000)} km`
    : `${formatter.format(length)} m`;
}

export function formatArea(polygon) {
  const area = getArea(polygon);
  const formatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  });

  if (area >= 1000000) return `${formatter.format(area / 1000000)} km²`;
  if (area >= 10000) return `${formatter.format(area / 10000)} ha`;
  return `${formatter.format(area)} m²`;
}

export function createMeasurementLabels(map) {
  const overlays = new Set();

  function createLabel() {
    const element = document.createElement('div');
    element.className = 'map-measure-label is-live';
    const overlay = new Overlay({
      element,
      positioning: 'bottom-center',
      offset: [0, -10],
      stopEvent: false,
    });

    map.addOverlay(overlay);

    return {
      update(text, coordinate) {
        element.textContent = text;
        overlay.setPosition(coordinate);
      },
      persist() {
        element.classList.remove('is-live');
        overlays.add(overlay);
      },
      remove() {
        map.removeOverlay(overlay);
        overlays.delete(overlay);
      },
    };
  }

  function clear() {
    overlays.forEach((overlay) => map.removeOverlay(overlay));
    overlays.clear();
  }

  return { createLabel, clear, destroy: clear };
}
