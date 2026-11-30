import { t, locale } from '../../shared/localization.js';
import {
  fetchStatisticsSummary,
} from '../../shared/api.js';

import './right-side-bar.css';


const METHOD_COLORS = [
  '#7b2dea',
  '#ff4a0b',
  '#04df75',
  '#ad7615',
  '#9b26df',
  '#01a8a3',
  '#e4c61f',
  '#dd2b85',
  '#376bd6',
  '#7ab642',
  '#cc5410',
  '#6754ce',
];

const METHOD_LEGEND_LIMIT = 6;


function escapeHtml(value) {
  const element =
    document.createElement('div');

  element.textContent =
    String(value ?? '');

  return element.innerHTML;
}


function numericValue(value) {
  const number =
    Number(value);

  return Number.isFinite(number)
    ? number
    : 0;
}


function formatNumber(
  value,
  maximumFractionDigits = 2
) {
  return new Intl.NumberFormat(
    locale,
    {
      minimumFractionDigits: 0,
      maximumFractionDigits,
    }
  ).format(
    numericValue(value)
  );
}


function formatArea(value) {
  return (
    `${formatNumber(value, 3)} ha`
  );
}


function formatPercent(value) {
  return (
    `${formatNumber(value, 4)}%`
  );
}


function normalizeStatistics(payload) {
  const regionArea =
    numericValue(
      payload?.region?.area_region
    );

  const restorationArea =
    numericValue(
      payload?.restoration?.value
    );

  const percentage =
    regionArea > 0
      ? (
          restorationArea /
          regionArea
        ) * 100
      : 0;

  const methods =
    Array.isArray(payload?.methods)
      ? payload.methods.map(
          (item, index) => ({
            method:
              item.method && item.method !== 'Sem informação'
                ? item.method
                : t('statistics.no_information'),

            areaHa:
              numericValue(
                item.area_ha
              ),

            featureCount:
              numericValue(
                item.feature_count
              ),

            color:
              METHOD_COLORS[
                index %
                METHOD_COLORS.length
              ],
          })
        )
      : [];

  const methodsTotal =
    methods.reduce(
      (total, item) =>
        total + item.areaHa,
      0
    );

  const ranking =
    Array.isArray(payload?.ranking)
      ? payload.ranking.map(
          (item, index) => ({
            position:
              index + 1,

            initiative:
              item.initiative ||
              t('common.not_available'),

            source:
              item.source ||
              t('common.not_available_feminine'),

            areaHa:
              numericValue(
                item.area_ha
              ),

            featureCount:
              numericValue(
                item.feature_count
              ),
          })
        )
      : [];

  return {
    regionArea,
    restorationArea,
    percentage,
    methods,
    methodsTotal,
    ranking,
  };
}


function sectionButton({
  id,
  title,
  expanded,
}) {
  return `
    <button
      class="
        statistics-section-button
      "
      type="button"
      data-statistics-section="${id}"
      aria-expanded="${expanded}"
    >
      <span
        class="
          statistics-section-title
        "
      >
        <span
          class="
            statistics-trend-icon
          "
          aria-hidden="true"
        >
          ↗
        </span>

        ${escapeHtml(title)}
      </span>

      <span
        class="
          statistics-expand-icon
        "
        aria-hidden="true"
      >
        ${expanded ? '−' : '+'}
      </span>
    </button>
  `;
}


function renderGeneralInformation(data) {
  return `
    <div
      class="
        statistics-section-content
      "
    >
      <dl
        class="
          statistics-information
        "
      >
        <div>
          <dt>
            ${t('statistics.biome')}
          </dt>

          <dd>
            Cerrado
          </dd>
        </div>

        <div>
          <dt>
            ${t('statistics.region_area')}
          </dt>

          <dd>
            ${formatArea(
              data.regionArea
            )}
          </dd>
        </div>

        <div>
          <dt>
            ${t('statistics.restoration_area')}
          </dt>

          <dd>
            ${formatArea(
              data.restorationArea
            )}

            <small>
              (${formatPercent(
                data.percentage
              )} ${t('statistics.of_cerrado')})
            </small>
          </dd>
        </div>

        <div>
          <dt>
            ${t('statistics.note')}
          </dt>

          <dd>
            ${t('statistics.araticum')}

            <a
              href="https://www.instagram.com/rede.araticum/"
              target="_blank"
              rel="noopener noreferrer"
              title="${t('statistics.instagram')}"
            >
              ${t('statistics.instagram_link')}
            </a>
          </dd>
        </div>
      </dl>
    </div>
  `;
}


function polarCoordinate({
  centerX,
  centerY,
  radius,
  angle,
}) {
  const radians =
    (
      angle - 90
    ) *
    Math.PI /
    180;

  return {
    x:
      centerX +
      radius *
      Math.cos(radians),

    y:
      centerY +
      radius *
      Math.sin(radians),
  };
}


function pieSlicePath({
  centerX,
  centerY,
  radius,
  startAngle,
  endAngle,
}) {
  const start =
    polarCoordinate({
      centerX,
      centerY,
      radius,
      angle: endAngle,
    });

  const end =
    polarCoordinate({
      centerX,
      centerY,
      radius,
      angle: startAngle,
    });

  const largeArcFlag =
    endAngle - startAngle > 180
      ? 1
      : 0;

  return [
    `M ${centerX} ${centerY}`,
    `L ${start.x} ${start.y}`,
    `A ${radius} ${radius}`,
    `0 ${largeArcFlag} 0`,
    `${end.x} ${end.y}`,
    'Z',
  ].join(' ');
}


function renderPieChart(data) {
  if (
    !data.methods.length ||
    data.methodsTotal <= 0
  ) {
    return `
      <p
        class="statistics-empty"
      >
        ${t('statistics.chart_empty')}
      </p>
    `;
  }

  let accumulatedAngle = 0;

  const slices =
    data.methods.map(
      (item, index) => {
        const proportion =
          item.areaHa /
          data.methodsTotal;

        const startAngle =
          accumulatedAngle;

        const endAngle =
          index ===
          data.methods.length - 1
            ? 360
            : (
                startAngle +
                proportion * 360
              );

        accumulatedAngle =
          endAngle;

        const path =
          pieSlicePath({
            centerX: 100,
            centerY: 100,
            radius: 82,
            startAngle,
            endAngle,
          });

        return `
          <path
            class="
              statistics-pie-slice
            "
            d="${path}"
            fill="${item.color}"
            stroke="#ffffff"
            stroke-width="2"
            tabindex="0"
            data-method="${
              escapeHtml(item.method)
            }"
            data-area="${
              item.areaHa
            }"
            data-percentage="${
              proportion * 100
            }"
            aria-label="${
              escapeHtml(item.method)
            }: ${
              formatArea(item.areaHa)
            }"
          ></path>
        `;
      }
    ).join('');

  return `
    <div
      class="
        statistics-pie-container
      "
    >
      <svg
        class="statistics-pie"
        viewBox="0 0 200 200"
        role="img"
        aria-label="${t('statistics.chart_label')}"
      >
        ${slices}
      </svg>
    </div>
  `;
}


function renderMethods(data) {
  const largestMethods =
    [...data.methods]
      .sort(
        (first, second) =>
          second.areaHa -
          first.areaHa
      )
      .slice(
        0,
        METHOD_LEGEND_LIMIT
      );

  const legend =
    largestMethods.map(
      (item) => `
        <li>
          <span
            class="
              statistics-color
            "
            style="
              background:
                ${item.color};
            "
          ></span>

          <span
            class="
              statistics-method-name
            "
          >
            ${escapeHtml(
              item.method
            )}
          </span>
        </li>
      `
    ).join('');

  return `
    <div
      class="
        statistics-section-content
      "
    >
      <h4>
        ${t('statistics.area_by_method')}
      </h4>

      <div
        class="
          statistics-proportion-intro
        "
      >
        <span
          class="
            statistics-proportion-icon
          "
          aria-hidden="true"
        >
          ↗
        </span>

        <p>
          ${t('statistics.proportion_intro')}

          <strong>
            ${formatArea(
              data.restorationArea
            )}
          </strong>

          ${t('statistics.proportion_methods')}
        </p>
      </div>

      ${
        data.methods.length
          ? `
              <ul
                class="
                  statistics-legend-list
                "
              >
                ${legend}
              </ul>

              ${renderPieChart(data)}
            `
          : `
              <p
                class="
                  statistics-empty
                "
              >
                ${t('statistics.no_methods')}
              </p>
            `
      }
    </div>
  `;
}


function csvCell(value) {
  const escaped =
    String(value ?? '')
      .replace(
        /"/g,
        '""'
      );

  return `"${escaped}"`;
}


function exportRankingCsv(ranking) {
  const header = [
    t('statistics.rank'),
    t('statistics.initiative'),
    t('statistics.source'),
    t('statistics.hectares'),
    t('statistics.polygon_count'),
  ];

  const rows =
    ranking.map(
      (item) => [
        item.position,
        item.initiative,
        item.source,
        item.areaHa,
        item.featureCount,
      ]
    );

  const csv = [
    header,
    ...rows,
  ]
    .map(
      (row) =>
        row
          .map(csvCell)
          .join(';')
    )
    .join('\r\n');

  const blob =
    new Blob(
      [
        '\uFEFF',
        csv,
      ],
      {
        type:
          'text/csv;charset=utf-8',
      }
    );

  const url =
    URL.createObjectURL(blob);

  const anchor =
    document.createElement('a');

  anchor.href = url;

  anchor.download =
    'ranking_areas_restauradas.csv';

  document.body.append(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}


function renderRanking(data) {
  const rows =
    data.ranking.map(
      (item) => `
        <tr>
          <td>
            ${item.position}º
          </td>

          <td>
            ${escapeHtml(
              item.initiative
            )}
          </td>

          <td>
            ${escapeHtml(
              item.source
            )}
          </td>

          <td>
            ${formatArea(
              item.areaHa
            )}
          </td>
        </tr>
      `
    ).join('');

  return `
    <div
      class="
        statistics-section-content
      "
    >
      <h4>
        ${t('statistics.initiatives')}
      </h4>

      <div
        class="
          statistics-export-actions
        "
      >
        <button
          class="
            statistics-export-button
            is-csv
          "
          type="button"
          data-statistics-export="csv"
          title="${t('statistics.export_csv')}"
        >
          CSV
        </button>

        <button
          class="
            statistics-export-button
            is-print
          "
          type="button"
          data-statistics-export="print"
          title="${t('statistics.print')}"
        >
          PDF
        </button>
      </div>

      ${
        data.ranking.length
          ? `
              <div
                class="
                  statistics-table-wrapper
                "
              >
                <table
                  class="
                    statistics-ranking-table
                  "
                >
                  <thead>
                    <tr>
                      <th>
                        #
                      </th>

                      <th>
                        ${t('statistics.initiative')}
                      </th>

                      <th>
                        ${t('statistics.source')}
                      </th>

                      <th>
                        ${t('statistics.hectares')}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    ${rows}
                  </tbody>
                </table>
              </div>
            `
          : `
              <p
                class="
                  statistics-empty
                "
              >
                ${t('statistics.no_initiatives')}
              </p>
            `
      }
    </div>
  `;
}


function getPieTooltip() {
  let tooltip =
    document.querySelector(
      '[data-statistics-pie-tooltip]'
    );

  if (tooltip) {
    return tooltip;
  }

  tooltip =
    document.createElement('div');

  tooltip.className =
    'statistics-pie-tooltip';

  tooltip.dataset
    .statisticsPieTooltip = '';

  tooltip.setAttribute(
    'role',
    'tooltip'
  );

  tooltip.hidden = true;

  tooltip.innerHTML = `
    <span
      class="
        statistics-tooltip-color
      "
      aria-hidden="true"
    ></span>

    <span
      class="
        statistics-tooltip-text
      "
    ></span>
  `;

  document.body.append(tooltip);

  return tooltip;
}


function hideGlobalPieTooltip() {
  const tooltip =
    document.querySelector(
      '[data-statistics-pie-tooltip]'
    );

  if (tooltip) {
    tooltip.hidden = true;
  }
}


export function createRightSideBar({
  root,
  store,
}) {
  let statisticsData = null;
  let loading = false;
  let error = null;

  const expandedSections =
    new Set([
      'general',
    ]);


  async function loadStatistics() {
    if (
      loading ||
      statisticsData
    ) {
      return;
    }

    loading = true;
    error = null;

    render(
      store.getState()
    );

    try {
      const payload =
        await fetchStatisticsSummary({
          regionType:
            'biome',

          regionValue:
            'CERRADO',
        });

      statisticsData =
        normalizeStatistics(
          payload
        );
    } catch (loadError) {
      console.error(
        'Erro ao carregar estatísticas:',
        loadError
      );

      error =
        loadError.message ||
        t('statistics.error');
    } finally {
      loading = false;

      render(
        store.getState()
      );
    }
  }


  function toggleSection(sectionId) {
    hideGlobalPieTooltip();

    if (
      expandedSections.has(
        sectionId
      )
    ) {
      expandedSections.delete(
        sectionId
      );
    } else {
      expandedSections.add(
        sectionId
      );
    }

    render(
      store.getState()
    );
  }


  function renderSection({
    id,
    title,
    content,
  }) {
    const expanded =
      expandedSections.has(id);

    return `
      <section
        class="
          statistics-section
          ${expanded
            ? 'is-expanded'
            : ''}
        "
      >
        ${sectionButton({
          id,
          title,
          expanded,
        })}

        ${
          expanded
            ? content
            : ''
        }
      </section>
    `;
  }


  function attachPieEvents() {
    const slices =
      root.querySelectorAll(
        '.statistics-pie-slice'
      );

    if (!slices.length) {
      hideGlobalPieTooltip();
      return;
    }

    const pieTooltip =
      getPieTooltip();

    const tooltipColor =
      pieTooltip.querySelector(
        '.statistics-tooltip-color'
      );

    const tooltipText =
      pieTooltip.querySelector(
        '.statistics-tooltip-text'
      );


    function positionPieTooltip({
      clientX,
      clientY,
    }) {
      const pageMargin = 10;
      const cursorDistance = 14;

      pieTooltip.style.left =
        '0px';

      pieTooltip.style.top =
        '0px';

      const tooltipRect =
        pieTooltip
          .getBoundingClientRect();

      let left =
        clientX +
        cursorDistance;

      let top =
        clientY -
        tooltipRect.height -
        cursorDistance;

      if (top < pageMargin) {
        top =
          clientY +
          cursorDistance;
      }

      const maximumLeft =
        Math.max(
          pageMargin,

          window.innerWidth -
          tooltipRect.width -
          pageMargin
        );

      const maximumTop =
        Math.max(
          pageMargin,

          window.innerHeight -
          tooltipRect.height -
          pageMargin
        );

      left =
        Math.max(
          pageMargin,

          Math.min(
            left,
            maximumLeft
          )
        );

      top =
        Math.max(
          pageMargin,

          Math.min(
            top,
            maximumTop
          )
        );

      pieTooltip.style.left =
        `${left}px`;

      pieTooltip.style.top =
        `${top}px`;
    }


    function showPieTooltip(
      slice,
      event = null
    ) {
      const method =
        slice.dataset.method ||
        t('statistics.no_information');

      const area =
        numericValue(
          slice.dataset.area
        );

      const percentage =
        numericValue(
          slice.dataset.percentage
        );

      tooltipColor.style.background =
        slice.getAttribute('fill') ||
        '#777777';

      tooltipText.textContent =
        `${method}: ` +
        `${formatNumber(
          area,
          3
        )} ha ` +
        `(${formatPercent(
          percentage
        )})`;

      pieTooltip.hidden = false;

      if (event) {
        positionPieTooltip({
          clientX:
            event.clientX,

          clientY:
            event.clientY,
        });

        return;
      }

      const sliceRect =
        slice.getBoundingClientRect();

      positionPieTooltip({
        clientX:
          sliceRect.left +
          sliceRect.width / 2,

        clientY:
          sliceRect.top +
          sliceRect.height / 2,
      });
    }


    function hidePieTooltip() {
      pieTooltip.hidden = true;
    }


    slices.forEach((slice) => {
      slice.addEventListener(
        'mouseenter',
        (event) => {
          showPieTooltip(
            slice,
            event
          );
        }
      );

      slice.addEventListener(
        'mousemove',
        (event) => {
          if (
            pieTooltip.hidden
          ) {
            showPieTooltip(
              slice,
              event
            );

            return;
          }

          positionPieTooltip({
            clientX:
              event.clientX,

            clientY:
              event.clientY,
          });
        }
      );

      slice.addEventListener(
        'mouseleave',
        hidePieTooltip
      );

      slice.addEventListener(
        'focus',
        () => {
          showPieTooltip(slice);
        }
      );

      slice.addEventListener(
        'blur',
        hidePieTooltip
      );
    });
  }


  function attachEvents(state) {
    root
      .querySelector(
        '[data-statistics-close]'
      )
      ?.addEventListener(
        'click',
        () => {
          hideGlobalPieTooltip();

          store.setState({
            rightPanelOpen:
              false,
          });
        }
      );

    root
      .querySelectorAll(
        '[data-statistics-section]'
      )
      .forEach((button) => {
        button.addEventListener(
          'click',
          () => {
            toggleSection(
              button.dataset
                .statisticsSection
            );
          }
        );
      });

    root
      .querySelector(
        '[data-statistics-export="csv"]'
      )
      ?.addEventListener(
        'click',
        () => {
          exportRankingCsv(
            statisticsData
              ?.ranking || []
          );
        }
      );

    root
      .querySelector(
        '[data-statistics-export="print"]'
      )
      ?.addEventListener(
        'click',
        () => {
          hideGlobalPieTooltip();
          window.print();
        }
      );

    attachPieEvents();

    if (
      state.rightPanelOpen &&
      !statisticsData &&
      !loading &&
      !error
    ) {
      loadStatistics();
    }
  }


  function render(state) {
    hideGlobalPieTooltip();

    root.innerHTML = '';

    if (!state.rightPanelOpen) {
      return;
    }

    if (loading) {
      root.innerHTML = `
        <aside
          class="right-panel"
        >
          <header
            class="
              statistics-panel-header
            "
          >
            <button
              type="button"
              data-statistics-close
              aria-label="${t('statistics.close')}"
            >
              ×
            </button>

            <h2>
              ${t('menu.statistics')}
            </h2>
          </header>

          <div
            class="
              statistics-loading
            "
          >
            <span
              class="
                statistics-spinner
              "
              aria-hidden="true"
            ></span>

            ${t('statistics.loading')}
          </div>
        </aside>
      `;

      attachEvents(state);
      return;
    }

    if (error) {
      root.innerHTML = `
        <aside
          class="right-panel"
        >
          <header
            class="
              statistics-panel-header
            "
          >
            <button
              type="button"
              data-statistics-close
              aria-label="${t('statistics.close')}"
            >
              ×
            </button>

            <h2>
              ${t('menu.statistics')}
            </h2>
          </header>

          <div
            class="
              statistics-error
            "
            role="alert"
          >
            ${escapeHtml(error)}
          </div>

          <button
            class="
              statistics-retry-button
            "
            type="button"
            data-statistics-retry
          >
            ${t('common.retry')}
          </button>
        </aside>
      `;

      root
        .querySelector(
          '[data-statistics-retry]'
        )
        ?.addEventListener(
          'click',
          () => {
            error = null;
            loadStatistics();
          }
        );

      attachEvents(state);
      return;
    }

    if (!statisticsData) {
      root.innerHTML = `
        <aside
          class="right-panel"
        >
          <div
            class="
              statistics-loading
            "
          >
            ${t('statistics.preparing')}
          </div>
        </aside>
      `;

      attachEvents(state);
      return;
    }

    root.innerHTML = `
      <aside
        class="right-panel"
      >
        <header
          class="
            statistics-panel-header
          "
        >
          <button
            type="button"
            data-statistics-close
            aria-label="${t('statistics.close')}"
          >
            ×
          </button>

          <h2>
            ${t('menu.statistics')}
          </h2>
        </header>

        <div
          class="statistics-region"
        >
          Cerrado
        </div>

        ${renderSection({
          id:
            'general',

          title:
            t('statistics.general'),

          content:
            renderGeneralInformation(
              statisticsData
            ),
        })}

        ${renderSection({
          id:
            'proportion',

          title:
            t('statistics.proportions'),

          content:
            renderMethods(
              statisticsData
            ),
        })}

        ${renderSection({
          id:
            'ranking',

          title:
            t('statistics.rankings'),

          content:
            renderRanking(
              statisticsData
            ),
        })}
      </aside>
    `;

    attachEvents(state);
  }


  render(
    store.getState()
  );

  const unsubscribe =
    store.subscribe(render);

  return () => {
    hideGlobalPieTooltip();
    unsubscribe();
  };
}