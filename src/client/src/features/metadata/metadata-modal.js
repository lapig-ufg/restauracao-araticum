import { t } from '../../shared/localization.js';
import './metadata-modal.css';

function textValue(value) {
  if (typeof value !== 'string') return '';

  const parser = new DOMParser();
  const documentValue = parser.parseFromString(value, 'text/html');
  return documentValue.body.textContent?.trim() || '';
}

function selectedType(layer) {
  return (
    layer.types.find((type) => type.valueType === layer.selectedType) ||
    layer.types[0]
  );
}

export function createMetadataModal() {
  const root = document.createElement('div');
  root.className = 'metadata-modal-root';
  root.hidden = true;
  document.body.append(root);

  function close() {
    root.hidden = true;
    root.innerHTML = '';
  }

  function open(layer) {
    const type = selectedType(layer);
    const metadata = Array.isArray(type?.metadata) ? type.metadata : [];

    root.hidden = false;
    root.innerHTML = `
      <div class="metadata-backdrop" data-close-metadata></div>
      <section
        class="metadata-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="metadata-title"
      >
        <header class="metadata-header">
          <div>
            <span class="metadata-eyebrow">${t('metadata.title')}</span>
            <h2 id="metadata-title"></h2>
          </div>
          <button
            class="metadata-close"
            type="button"
            aria-label="${t('metadata.close')}"
            data-close-metadata
          >
            ×
          </button>
        </header>
        <div class="metadata-content"></div>
      </section>
    `;

    root.querySelector('#metadata-title').textContent = layer.labelLayer;
    const content = root.querySelector('.metadata-content');

    if (!metadata.length) {
      const empty = document.createElement('p');
      empty.className = 'metadata-empty';
      empty.textContent = t('metadata.empty');
      content.append(empty);
    } else {
      metadata.forEach((item) => {
        if (!item || typeof item !== 'object') return;

        const title = textValue(item.title);
        const description = textValue(item.description);
        if (!title && !description) return;

        const entry = document.createElement('article');
        entry.className = 'metadata-entry';

        const heading = document.createElement('h3');
        heading.textContent = title || t('metadata.fallback_title');
        entry.append(heading);

        const paragraph = document.createElement('p');
        paragraph.textContent = description || t('metadata.no_description');
        entry.append(paragraph);

        content.append(entry);
      });
    }

    root.querySelectorAll('[data-close-metadata]').forEach((element) => {
      element.addEventListener('click', close);
    });

    root.querySelector('.metadata-close')?.focus();
  }

  function onOpen(event) {
    if (event.detail) open(event.detail);
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && !root.hidden) close();
  }

  window.addEventListener('araticum:metadata-open', onOpen);
  window.addEventListener('keydown', onKeyDown);

  return {
    close,
    destroy() {
      window.removeEventListener('araticum:metadata-open', onOpen);
      window.removeEventListener('keydown', onKeyDown);
      root.remove();
    },
  };
}
