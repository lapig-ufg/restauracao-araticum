import { t } from '../../shared/localization.js';

const palette = [
  '#a3c9f1', '#99d9a4', '#f6e68c', '#f6bc87', '#e48d87', '#d1a5d2', '#c5a895', '#ffffff',
  '#467fbd', '#4da573', '#cab039', '#de8447', '#c4524c', '#9c62a2', '#9f7354', '#bcbfba',
  '#244e7d', '#32634a', '#7e792d', '#9a5029', '#823339', '#674271', '#624936', '#252923',
];

export function createClimateColorPicker(root) {
  const dialog = document.createElement('dialog');
  dialog.className = 'climate-color-picker';
  dialog.setAttribute('aria-labelledby', 'climate-color-picker-title');
  dialog.innerHTML = `
    <form method="dialog">
      <header class="climate-color-picker-header">
        <h2 id="climate-color-picker-title">${t('climate_styles.choose_color')}</h2>
      </header>
      <div class="climate-color-picker-body">
        <div class="climate-color-palette" role="group" aria-label="${t('climate_styles.color')}"></div>
        <label class="field-label">${t('climate_styles.hex')}
          <span class="climate-color-value">
            <span class="climate-color-preview" aria-hidden="true"></span>
            <input class="field-select" name="hex" maxlength="7" pattern="#[0-9A-Fa-f]{6}" required>
          </span>
        </label>
        <div class="download-actions climate-color-picker-actions">
          <button type="submit" value="cancel" formnovalidate>${t('climate_styles.cancel')}</button>
          <button type="submit" value="apply">${t('climate_styles.apply')}</button>
        </div>
      </div>
    </form>
  `;
  root.append(dialog);

  const header = dialog.querySelector('header');
  const hex = dialog.querySelector('input');
  const preview = dialog.querySelector('.climate-color-preview');
  const swatches = dialog.querySelector('.climate-color-palette');
  let applyColor;
  let drag;

  function updatePreview() {
    const color = hex.validity.valid ? hex.value.toLowerCase() : '';
    if (color) preview.style.backgroundColor = color;
    for (const button of swatches.children) {
      button.setAttribute('aria-pressed', String(button.value === color));
    }
  }

  for (const color of palette) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = color;
    button.setAttribute('aria-label', color);
    button.style.backgroundColor = color;
    button.addEventListener('click', () => {
      hex.value = color;
      updatePreview();
    });
    swatches.append(button);
  }
  hex.addEventListener('input', updatePreview);

  function position(x, y) {
    const { width, height } = dialog.getBoundingClientRect();
    dialog.style.left = `${Math.max(0, Math.min(x, window.innerWidth - width))}px`;
    dialog.style.top = `${Math.max(0, Math.min(y, window.innerHeight - height))}px`;
    dialog.style.margin = '0';
  }

  header.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const { left, top } = dialog.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener('pointermove', (event) => {
    if (drag?.id === event.pointerId) position(event.clientX - drag.x, event.clientY - drag.y);
  });
  header.addEventListener('lostpointercapture', () => { drag = null; });

  function fitViewport() {
    if (!dialog.open || !dialog.style.left) return;
    const { left, top } = dialog.getBoundingClientRect();
    position(left, top);
  }
  window.addEventListener('resize', fitViewport);

  dialog.addEventListener('close', () => {
    const apply = applyColor;
    applyColor = null;
    if (dialog.returnValue === 'apply' && hex.validity.valid) apply?.(hex.value.toLowerCase());
  });

  return {
    open(color, apply) {
      applyColor = apply;
      hex.value = color;
      updatePreview();
      dialog.returnValue = '';
      dialog.showModal();
      fitViewport();
    },
    destroy() {
      applyColor = null;
      window.removeEventListener('resize', fitViewport);
      dialog.remove();
    },
  };
}
