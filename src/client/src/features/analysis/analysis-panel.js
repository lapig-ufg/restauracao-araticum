import { t } from '../../shared/localization.js';
import './analysis-panel.css';


function sourceLabel(sourceType) {
  const labels = {
    drawing:
      t('analysis.drawing_source'),

    kml:
      t('analysis.kml_source'),

    shapefile:
      t('analysis.shapefile_source'),
  };

  return (
    labels[sourceType] ||
    t('analysis.geometry')
  );
}


export function renderAnalysisPanel({
  container,
  controller,
}) {
  let unsubscribe = null;


  function render(state) {
    container.innerHTML = `
      <section
        class="analysis-panel"
        aria-label="${t('analysis.label')}"
      >
        <section
          class="analysis-section"
        >
          <header
            class="analysis-section-header"
          >
            ${t('analysis.area')}
          </header>

          <div
            class="analysis-section-content"
          >
            <label
              class="analysis-upload-zone
                ${
                  state.loading
                    ? 'is-loading'
                    : ''
                }"
              tabindex="0"
            >
              <input
                class="analysis-file-input"
                type="file"
                accept=".kml,.zip"
                ${state.loading
                  ? 'disabled'
                  : ''}
              >

              <span
                class="analysis-upload-icon"
                aria-hidden="true"
              >
                ↓
              </span>

              <strong>
                ${
                  state.loading
                    ? (
                        t('analysis.loading')
                      )
                    : (
                        t('analysis.choose_file')
                      )
                }
              </strong>

              <span>
                ${t('analysis.formats')}
              </span>

              <small>
                ${t('analysis.drop_file')}
              </small>
            </label>

            <div
              class="analysis-divider"
            >
              <span>${t('common.or')}</span>
            </div>

            <button
              class="analysis-primary-button"
              type="button"
              data-analysis-action="draw"
              ${
                state.loading
                  ? 'disabled'
                  : ''
              }
            >
              ${
                state.drawing
                  ? (
                      t('analysis.drawing')
                    )
                  : (
                      t('analysis.draw')
                    )
              }
            </button>

            ${
              state.drawing
                ? `
                    <p
                      class="analysis-help"
                    >
                      ${t('analysis.draw_help')}
                    </p>
                  `
                : ''
            }

            ${
              state.error
                ? `
                    <p
                      class="analysis-message
                        is-error"
                      role="alert"
                    >
                      ${state.error}
                    </p>
                  `
                : ''
            }
          </div>
        </section>

        ${
          state.hasGeometry
            ? `
                <section
                  class="analysis-section"
                >
                  <header
                    class="
                      analysis-section-header
                    "
                  >
                    ${t('analysis.current_geometry')}
                  </header>

                  <div
                    class="
                      analysis-section-content
                    "
                  >
                    <dl
                      class="
                        analysis-summary
                      "
                    >
                      <div>
                        <dt>${t('analysis.source')}</dt>
                        <dd>
                          ${
                            sourceLabel(
                              state.sourceType
                            )
                          }
                        </dd>
                      </div>

                      ${
                        state.filename
                          ? `
                              <div>
                                <dt>
                                  ${t('analysis.file')}
                                </dt>
                                <dd data-analysis-filename></dd>
                              </div>
                            `
                          : ''
                      }

                      <div>
                        <dt>
                          ${t('analysis.polygons')}
                        </dt>
                        <dd>
                          ${
                            state.features
                              .length
                          }
                        </dd>
                      </div>

                      <div>
                        <dt>
                          ${t('analysis.approximate_area')}
                        </dt>
                        <dd>
                          ${
                            state.areaLabel
                          }
                        </dd>
                      </div>
                    </dl>

                    <div
                      class="
                        analysis-actions
                      "
                    >
                      <button
                        class="
                          analysis-primary-button
                        "
                        type="button"
                        data-analysis-action="
                          analyze
                        "
                      >
                        ${t('analysis.run')}
                      </button>

                      <button
                        class="
                          analysis-secondary-button
                        "
                        type="button"
                        data-analysis-action="
                          clear
                        "
                      >
                        ${t('common.remove')}
                      </button>
                    </div>

                    <p
                      class="analysis-message
                        is-info"
                      data-analysis-placeholder
                      hidden
                    >
                      ${t('analysis.indicators_pending')}
                    </p>
                  </div>
                </section>
              `
            : ''
        }

        <section
          class="analysis-section"
        >
          <header
            class="analysis-section-header"
          >
            ${t('analysis.restore')}
          </header>

          <div
            class="analysis-section-content"
          >
            <label
              class="analysis-token-label"
            >
              <span>
                ${t('analysis.token')}
              </span>

              <input
                class="analysis-token-input"
                type="text"
                inputmode="numeric"
                pattern="[0-9]*"
                placeholder="${t('analysis.token_placeholder')}"
                disabled
              >
            </label>

            <button
              class="analysis-secondary-button"
              type="button"
              disabled
            >
              ${t('analysis.retrieve')}
            </button>

            <small
              class="analysis-future-note"
            >
              ${t('analysis.token_pending')}
            </small>
          </div>
        </section>
      </section>
    `;


    const filename = container.querySelector('[data-analysis-filename]');
    if (filename) filename.textContent = state.filename;

    const uploadZone =
      container.querySelector(
        '.analysis-upload-zone'
      );

    const fileInput =
      container.querySelector(
        '.analysis-file-input'
      );

    fileInput?.addEventListener(
      'change',
      () => {
        controller.loadFile(
          fileInput.files?.[0]
        );
      }
    );


    uploadZone?.addEventListener(
      'dragover',
      (event) => {
        event.preventDefault();

        uploadZone.classList.add(
          'is-dragging'
        );
      }
    );


    uploadZone?.addEventListener(
      'dragleave',
      () => {
        uploadZone.classList.remove(
          'is-dragging'
        );
      }
    );


    uploadZone?.addEventListener(
      'drop',
      (event) => {
        event.preventDefault();

        uploadZone.classList.remove(
          'is-dragging'
        );

        controller.loadFile(
          event.dataTransfer
            ?.files?.[0]
        );
      }
    );


    container
      .querySelector(
        '[data-analysis-action="draw"]'
      )
      ?.addEventListener(
        'click',
        () => {
          controller.startDrawing();
        }
      );


    container
      .querySelector(
        '[data-analysis-action="clear"]'
      )
      ?.addEventListener(
        'click',
        () => {
          controller.clearGeometry();
        }
      );


    container
      .querySelector(
        '[data-analysis-action="analyze"]'
      )
      ?.addEventListener(
        'click',
        () => {
          const message =
            container.querySelector(
              '[data-analysis-placeholder]'
            );

          if (message) {
            message.hidden = false;
          }
        }
      );
  }


  render(
    controller.getState()
  );

  unsubscribe =
    controller.subscribe(render);

  return () => {
    unsubscribe?.();
  };
}