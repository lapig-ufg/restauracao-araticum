import { t } from '../../../shared/localization.js';
import MousePosition from 'ol/control/MousePosition.js';

import {
  fromLonLat,
} from 'ol/proj.js';

export function createCoordinateControl(
  targetElement
) {
  if (!targetElement) {
    throw new Error(
      'O elemento das coordenadas não foi encontrado.'
    );
  }

  return new MousePosition({
    projection: 'EPSG:4326',

    target: targetElement,

    className: 'mouse-position-value',

    placeholder: '--, --',

    coordinateFormat(coordinate) {
      if (!coordinate) {
        return '--, --';
      }

      const longitude = coordinate[0];
      const latitude = coordinate[1];

      return (
        `${longitude.toFixed(4)}, ` +
        `${latitude.toFixed(4)}`
      );
    },
  });
}

export function setupCoordinateSearch(map) {
  if (!map) {
    throw new Error(
      'O mapa é obrigatório para configurar a busca.'
    );
  }

  const searchButton =
    document.getElementById(
      'coordinate-search-button'
    );

  const searchPanel =
    document.getElementById(
      'coordinate-search-panel'
    );

  const latitudeInput =
    document.getElementById(
      'coordinate-latitude'
    );

  const longitudeInput =
    document.getElementById(
      'coordinate-longitude'
    );

  const errorElement =
    document.getElementById(
      'coordinate-search-error'
    );

  if (
    !searchButton ||
    !searchPanel ||
    !latitudeInput ||
    !longitudeInput ||
    !errorElement
  ) {
    throw new Error(
      'Os elementos da busca por coordenadas não foram encontrados.'
    );
  }

  function clearError() {
    errorElement.textContent = '';

    searchPanel.classList.remove(
      'coordinate-search-panel-error'
    );
  }

  function showError(message) {
    errorElement.textContent = message;

    searchPanel.classList.add(
      'coordinate-search-panel-error'
    );
  }

  function closePanel() {
    searchPanel.hidden = true;

    searchButton.setAttribute(
      'aria-expanded',
      'false'
    );

    clearError();
  }

  function openPanel() {
    searchPanel.hidden = false;

    searchButton.setAttribute(
      'aria-expanded',
      'true'
    );

    clearError();

    requestAnimationFrame(() => {
      latitudeInput.focus();
    });
  }

  function togglePanel() {
    if (searchPanel.hidden) {
      openPanel();
      return;
    }

    closePanel();
  }

  searchButton.addEventListener(
    'click',
    togglePanel
  );

  searchPanel.addEventListener(
    'submit',
    (event) => {
      event.preventDefault();

      clearError();

      const latitudeText =
        latitudeInput.value.trim();

      const longitudeText =
        longitudeInput.value.trim();

      if (
        latitudeText === '' ||
        longitudeText === ''
      ) {
        showError(
          'Informe a latitude e a longitude.'
        );

        return;
      }

      const latitude =
        Number(latitudeText);

      const longitude =
        Number(longitudeText);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        showError(
          t('map.invalid_coordinates')
        );

        return;
      }

      if (
        latitude < -90 ||
        latitude > 90
      ) {
        showError(
          'A latitude deve estar entre -90 e 90.'
        );

        latitudeInput.focus();

        return;
      }

      if (
        longitude < -180 ||
        longitude > 180
      ) {
        showError(
          'A longitude deve estar entre -180 e 180.'
        );

        longitudeInput.focus();

        return;
      }

      const coordinate = fromLonLat([
        longitude,
        latitude,
      ]);

      const currentZoom =
        map.getView().getZoom() ?? 5;

      map.getView().animate({
        center: coordinate,
        zoom: Math.max(
          currentZoom,
          12
        ),
        duration: 900,
      });

      closePanel();
    }
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === 'Escape' &&
        !searchPanel.hidden
      ) {
        closePanel();
        searchButton.focus();
      }
    }
  );

  document.addEventListener(
    'pointerdown',
    (event) => {
      const clickedElement =
        event.target;

      if (
        !(clickedElement instanceof Node)
      ) {
        return;
      }

      const clickedInsidePanel =
        searchPanel.contains(
          clickedElement
        );

      const clickedButton =
        searchButton.contains(
          clickedElement
        );

      if (
        !searchPanel.hidden &&
        !clickedInsidePanel &&
        !clickedButton
      ) {
        closePanel();
      }
    }
  );
}