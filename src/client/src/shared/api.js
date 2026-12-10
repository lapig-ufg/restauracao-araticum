const DEFAULT_API_URL = import.meta.env.PROD
  ? '/api/v1'
  : 'http://127.0.0.1:8000/api/v1';


function normalizeUrl(url) {
  return String(url || '')
    .replace(/\/+$/, '');
}

const statisticsCache =
  new Map();

function filenameFromDisposition(
  disposition
) {
  if (!disposition) {
    return null;
  }

  const utf8Match =
    disposition.match(
      /filename\*=UTF-8''([^;]+)/i
    );

  if (utf8Match?.[1]) {
    return decodeURIComponent(
      utf8Match[1]
        .trim()
        .replace(
          /^["']|["']$/g,
          ''
        )
    );
  }

  const filenameMatch =
    disposition.match(
      /filename="?([^";]+)"?/i
    );

  return (
    filenameMatch?.[1]?.trim() ||
    null
  );
}


function fallbackFilename({
  layerTypeName,
  format,
  contentType,
}) {
  const safeLayerName =
    String(
      layerTypeName ||
      'araticum_download'
    )
      .trim()
      .replace(
        /[^a-zA-Z0-9_-]+/g,
        '_'
      );

  if (
    contentType.includes(
      'application/zip'
    )
  ) {
    return (
      `${safeLayerName}_${format}.zip`
    );
  }

  const extensions = {
    csv: 'csv',
    shp: 'zip',
    gpkg: 'gpkg',
    raster: 'tif',
    geojson: 'geojson',
  };

  const extension =
    extensions[format] || 'bin';

  return (
    `${safeLayerName}.${extension}`
  );
}


async function errorMessageFromResponse(
  response
) {
  const contentType =
    response.headers.get(
      'content-type'
    ) || '';

  if (
    contentType.includes(
      'application/json'
    )
  ) {
    try {
      const payload =
        await response.json();

      const detail =
        payload?.detail;

      if (Array.isArray(detail)) {
        return detail
          .map((item) => {
            if (
              typeof item === 'string'
            ) {
              return item;
            }

            return (
              item?.msg ||
              JSON.stringify(item)
            );
          })
          .join('\n');
      }

      return (
        detail ||
        payload?.msg ||
        payload?.message ||
        `Erro HTTP ${response.status}.`
      );
    } catch {
      return (
        `Erro HTTP ${response.status}.`
      );
    }
  }

  try {
    const text =
      await response.text();

    return (
      text.trim() ||
      `Erro HTTP ${response.status}.`
    );
  } catch {
    return (
      `Erro HTTP ${response.status}.`
    );
  }
}


function triggerBrowserDownload(
  blob,
  filename
) {
  const objectUrl =
    URL.createObjectURL(blob);

  const anchor =
    document.createElement('a');

  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;

  document.body.append(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(
      objectUrl
    );
  }, 1000);
}


function triggerRemoteDownload(url) {
  if (
    typeof url !== 'string' ||
    !url.trim()
  ) {
    throw new Error(
      'A URL do arquivo não é válida.'
    );
  }

  window.location.assign(
    url.trim()
  );
}


function validateDownloadFormat({
  layer,
  format,
}) {
  const downloadConfig =
    layer.download || {};

  if (
    downloadConfig[format] !== true
  ) {
    throw new Error(
      `O formato ${format.toUpperCase()} ` +
      'não está disponível para esta camada.'
    );
  }
}


function buildDownloadLayerPayload({
  layer,
  filter,
}) {
  const downloadConfig =
    layer.download || {};

  /*
   * Algumas layers usam um valueType para
   * renderização e outro identificador no
   * serviço dedicado de downloads.
   */
  const downloadValueType =
    downloadConfig.valueType ||
    layer.valueType;

  const layerTypeName =
    downloadConfig.layerTypeName ||
    downloadConfig.layertypename ||
    downloadValueType;

  const filterSelected =
    filter?.valueFilter ||
    layer.filterSelected ||
    '1=1';

  return {
    ...layer,

    /*
     * O valueType encaminhado ao serviço
     * deve ser o identificador aceito pela
     * API dedicada de downloads.
     */
    valueType:
      downloadValueType,

    filterSelected,

    visible: true,

    download: {
      ...downloadConfig,

      layerTypeName,

      loading: true,
    },
  };
}


export async function fetchMapDescriptor(
  language = 'pt'
) {
  const apiUrl =
    import.meta.env.VITE_API_URL ||
    DEFAULT_API_URL;

  const response = await fetch(
    `${normalizeUrl(apiUrl)}` +
    '/map/descriptor' +
    `?lang=${encodeURIComponent(
      language
    )}`
  );

  if (!response.ok) {
    throw new Error(
      'Não foi possível carregar ' +
      `o descritor (${response.status}).`
    );
  }

  return response.json();
}

export async function fetchRegionMask({
  regionType = 'biome',
  regionValue = 'CERRADO',
} = {}) {
  const apiUrl =
    import.meta.env.VITE_API_URL ||
    DEFAULT_API_URL;

  const query =
    new URLSearchParams({
      type: regionType,
      key: regionValue,
    });

  const response = await fetch(
    `${normalizeUrl(apiUrl)}` +
    '/queries/map/extent' +
    `?${query.toString()}`
  );

  if (!response.ok) {
    throw new Error(
      'Não foi possível carregar ' +
      'o contorno regional ' +
      `(${response.status}).`
    );
  }

  const payload =
    await response.json();

  const region =
    payload?.extent;

  if (!region?.geojson) {
    throw new Error(
      'A região solicitada não possui ' +
      'uma geometria de máscara.'
    );
  }

  let geojson =
    region.geojson;

  if (
    typeof geojson === 'string'
  ) {
    try {
      geojson =
        JSON.parse(geojson);
    } catch {
      throw new Error(
        'A máscara regional retornou ' +
        'um GeoJSON inválido.'
      );
    }
  }

  return {
    type:
      region.type ||
      regionType,

    value:
      region.value ||
      regionValue,

    text:
      region.text ||
      regionValue,

    geojson,
  };
}

export function fetchStatisticsSummary({
  regionType = 'biome',
  regionValue = 'CERRADO',
  forceRefresh = false,
} = {}) {
  const cacheKey =
    `${regionType}:${regionValue}`;

  if (
    !forceRefresh &&
    statisticsCache.has(cacheKey)
  ) {
    return statisticsCache.get(
      cacheKey
    );
  }

  const apiUrl =
    import.meta.env.VITE_API_URL ||
    DEFAULT_API_URL;

  const query =
    new URLSearchParams({
      typeRegion: regionType,
      valueRegion: regionValue,
    });

  const request = fetch(
    `${normalizeUrl(apiUrl)}` +
    '/queries/charts/resumo' +
    `?${query.toString()}`
  )
    .then(async (response) => {
      if (!response.ok) {
        const message =
          await errorMessageFromResponse(
            response
          );

        throw new Error(message);
      }

      return response.json();
    })
    .catch((error) => {
      /*
       * Uma resposta com erro não deve
       * permanecer armazenada no cache.
       */
      statisticsCache.delete(
        cacheKey
      );

      throw error;
    });

  statisticsCache.set(
    cacheKey,
    request
  );

  return request;
}


export async function downloadLayer({
  layer,
  filter,
  region,
  format,
}) {
  if (!layer?.valueType) {
    throw new Error(
      'A camada selecionada não possui ' +
      'um identificador válido.'
    );
  }

  validateDownloadFormat({
    layer,
    format,
  });

  const downloadConfig =
    layer.download || {};

  const downloadValueType =
    downloadConfig.valueType ||
    layer.valueType;

  const layerTypeName =
    downloadConfig.layerTypeName ||
    downloadConfig.layertypename ||
    downloadValueType;

  const downloadLayerPayload =
    buildDownloadLayerPayload({
      layer,
      filter,
    });

  const apiUrl =
    import.meta.env.VITE_API_URL ||
    DEFAULT_API_URL;

  const response = await fetch(
    `${normalizeUrl(
      apiUrl
    )}/map/download`,
    {
      method: 'POST',

      headers: {
        'Content-Type':
          'application/json',

        Accept:
          'application/json, ' +
          'application/octet-stream, ' +
          'application/zip, ' +
          'application/geopackage+sqlite3, ' +
          'text/csv, ' +
          'image/tiff, ' +
          '*/*',
      },

      body: JSON.stringify({
        layer:
          downloadLayerPayload,

        filter: {
          valueFilter:
            filter?.valueFilter ||
            downloadLayerPayload
              .filterSelected ||
            '1=1',

          viewValueFilter:
            filter?.viewValueFilter ||
            'Todos',
        },

        region: region || {
          type: 'country',
          text: 'Brasil',
          value: 'BRASIL',
        },

        typeDownload:
          format,
      }),
    }
  );

  if (!response.ok) {
    const message =
      await errorMessageFromResponse(
        response
      );

    throw new Error(message);
  }

  const contentType =
    response.headers.get(
      'content-type'
    ) || '';

  /*
   * O serviço dedicado gera o arquivo no
   * S3 e normalmente retorna um JSON com
   * a URL pública do arquivo.
   */
  if (
    contentType.includes(
      'application/json'
    )
  ) {
    let payload;

    try {
      payload =
        await response.json();
    } catch (error) {
      console.error(
        'Erro ao interpretar a resposta ' +
        'do download:',
        error
      );

      throw new Error(
        'O serviço retornou uma ' +
        'resposta JSON inválida.'
      );
    }

    console.debug(
      'Resposta recebida do download:',
      payload
    );

    const downloadUrl =
      payload?.url;

    if (
      typeof downloadUrl !==
        'string' ||
      !downloadUrl.trim()
    ) {
      throw new Error(
        payload?.detail ||
        payload?.msg ||
        payload?.message ||
        'O serviço não retornou ' +
        'a URL do arquivo.'
      );
    }

    const filename =
      payload.file_name ||
      fallbackFilename({
        layerTypeName,
        format,
        contentType:
          payload.content_type ||
          'application/zip',
      });

    triggerRemoteDownload(
      downloadUrl
    );

    return {
      filename,

      size:
        Number(payload.size) || 0,

      contentType:
        payload.content_type ||
        'application/zip',

      url:
        downloadUrl.trim(),
    };
  }

  /*
   * Compatibilidade com serviços que
   * devolvam os bytes diretamente.
   */
  const blob =
    await response.blob();

  if (!blob.size) {
    throw new Error(
      'O serviço retornou um ' +
      'arquivo vazio.'
    );
  }

  const disposition =
    response.headers.get(
      'content-disposition'
    );

  const filename =
    filenameFromDisposition(
      disposition
    ) ||
    fallbackFilename({
      layerTypeName,
      format,

      contentType:
        contentType ||
        blob.type ||
        '',
    });

  triggerBrowserDownload(
    blob,
    filename
  );

  return {
    filename,

    size:
      blob.size,

    contentType:
      contentType ||
      blob.type ||
      'application/octet-stream',
  };
}
export async function fetchClimateGeometry(valueType, signal) {
  const apiUrl = import.meta.env.VITE_API_URL || DEFAULT_API_URL;
  const response = await fetch(
    `${normalizeUrl(apiUrl)}/map/climate/${encodeURIComponent(valueType)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error(await errorMessageFromResponse(response));
  }

  return response.json();
}
