import { t, locale } from '../../../shared/localization.js';
import Overlay from 'ol/Overlay.js';

import './popup.css';

function formatNumber(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return String(value ?? t('common.not_available'));
  }

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(number);
}

function formatValue(value, columnType) {
  if (value === null || value === undefined || value === '') {
    return t('common.not_available');
  }

  if (['double', 'float', 'number', 'numeric', 'integer'].includes(columnType)) {
    return formatNumber(value);
  }

  return String(value);
}

function validAttributes(layerType) {
  const attributes = layerType?.wfsMapCard?.attributes;

  if (!Array.isArray(attributes)) {
    return [];
  }

  return attributes.filter(
    (attribute) =>
      attribute &&
      typeof attribute.column === 'string' &&
      attribute.column.trim() &&
      typeof attribute.label === 'string' &&
      attribute.label.trim()
  );
}

export function createMapPopup(map) {
  const element = document.createElement('div');
  element.className = 'map-popup';
  element.hidden = true;
  element.innerHTML = `
    <header class="map-popup-header">
      <h2>${t('popup.title')}</h2>
      <button type="button" aria-label="${t('popup.close')}">×</button>
    </header>
    <div class="map-popup-content"></div>
  `;

  map.getTargetElement().append(element);

  const overlay = new Overlay({
    element,
    positioning: 'bottom-center',
    offset: [0, -16],
    stopEvent: true,
    autoPan: {
      animation: {
        duration: 220,
      },
      margin: 24,
    },
  });

  map.addOverlay(overlay);

  const content = element.querySelector('.map-popup-content');
  const closeButton = element.querySelector('.map-popup-header button');

  const closeListeners = new Set();

  function close() {
    overlay.setPosition(undefined);
    element.hidden = true;
    content.innerHTML = '';
    closeListeners.forEach((listener) => listener());
  }

  function showLoading(coordinate) {
    content.innerHTML = `<p class="map-popup-message">${t('popup.loading')}</p>`;
    element.hidden = false;
    overlay.setPosition(coordinate);
  }

  function showError(coordinate, message = t('popup.error')) {
    content.innerHTML = '';
    const paragraph = document.createElement('p');
    paragraph.className = 'map-popup-message is-error';
    paragraph.textContent = message;
    content.append(paragraph);
    element.hidden = false;
    overlay.setPosition(coordinate);
  }

  function showEmpty(
    coordinate
  ) {
    content.innerHTML = '';

    const paragraph =
      document.createElement('p');

    paragraph.className =
      'map-popup-message';

    paragraph.textContent =
      t('popup.empty');

    content.append(paragraph);

    element.hidden = false;

    overlay.setPosition(
      coordinate
    );
  }

  function showResults(coordinate, results) {
    content.innerHTML = '';

    results.forEach(({ layer, layerType, properties }) => {
      const section = document.createElement('section');
      section.className = 'map-popup-layer';

      const title = document.createElement('h3');
      title.textContent = layerType.viewValueType || layer.labelLayer;
      section.append(title);

      const fields = document.createElement('dl');
      fields.className = 'map-popup-fields';

      validAttributes(layerType).forEach((attribute) => {
        const row = document.createElement('div');
        const label = document.createElement('dt');
        const value = document.createElement('dd');

        label.textContent = `${attribute.label}:`;
        value.textContent = formatValue(
          properties[attribute.column],
          attribute.columnType
        );

        row.append(label, value);
        fields.append(row);
      });

      section.append(fields);
      content.append(section);
    });

    element.hidden = false;
    overlay.setPosition(coordinate);
  }

  closeButton.addEventListener('click', close);

  return {
    close,
    onClose(listener) {
      closeListeners.add(listener);
      return () => closeListeners.delete(listener);
    },
    showLoading,
    showEmpty,
    showError,
    showResults,

    destroy() {
      closeListeners.clear();
      map.removeOverlay(
        overlay
      );

      element.remove();
    },
  }
}
