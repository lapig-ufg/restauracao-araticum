# Plataforma Araticum: Arquitetura de Integração OWS

## 1. Objetivo

Este documento consolida a engenharia reversa da plataforma legada e define a arquitetura da nova integração entre o frontend OpenLayers, a API FastAPI e o ecossistema OWS.

## 2. Serviços identificados

- **OWS API**: catálogo e metadados (`/map/layers`, `/map/basemaps`, `/map/limits`, `/map/layerfromname`).
- **OWS Service**: WMS, WFS, WCS, GetLegendGraphic, GetStyles e API remota de download.
- **Nós de tiles O1 a O4**: templates equivalentes entregues à source XYZ do OpenLayers.
- **Fontes WMTS externas**: capabilities buscadas pelo proxy Node legado e interpretadas no navegador.
- **Descritores locais**: seleção, agrupamento, ordenação, visibilidade e traduções de grupos/camadas.

## 3. Responsabilidades

### FastAPI

- carregar e validar configurações;
- acessar OWS API e OWS Service por clientes separados;
- normalizar e versionar descritores;
- validar IDs de layers, variantes, regiões e filtros;
- aplicar timeout, limites, cache e erros padronizados;
- executar WFS protegido;
- intermediar legendas e estilos;
- cadastrar fontes WMTS por `source_id`;
- coordenar downloads e arquivos temporários;
- nunca aceitar URL upstream arbitrária.

### Frontend/OpenLayers

- criar e atualizar TileLayer, XYZ e WMTS;
- calcular `{x}`, `{y}` e `{z}`;
- carregar tiles públicos diretamente dos nós permitidos;
- controlar visibilidade, opacidade, ordem, seleção e estados visuais;
- cancelar consultas de identificação anteriores;
- renderizar popups somente com os campos permitidos pelo catálogo.

### Infraestrutura

- balanceamento e health checks dos nós de tiles;
- TLS, cache e limites de tráfego;
- persistência e expurgo de arquivos de download;
- filas para trabalhos longos, quando necessárias.

## 4. Fluxos legados confirmados

### Catálogo

```text
Frontend -> Node -> OWS API (layers, basemaps, limits)
                 -> descritores locais
                 -> merge por valueType
                 -> catálogo combinado
```

### Tiles internos

```text
OpenLayers XYZ -> [O1, O2, O3, O4]
```

Template legado:

```text
<host>/ows?layers=<layer>&MSFILTER=<expr>&mode=tile&tile={x}+{y}+{z}&tilemode=gmap&map.imagetype=png
```

### Identificação WFS

- uma consulta fixa para `municipios_info`;
- uma consulta para cada layer visível, vetorial, consultável e presente no pixel;
- bbox calculado pelo legado com buffer fixo de 20 km;
- WFS 1.0.0, GeoJSON, sem `maxFeatures`, timeout ou cancelamento.

### Legendas e estilos

- legenda via WMS 1.1.1 `GetLegendGraphic`, carregada como imagem direta;
- estilo via WMS 1.1.1 `GetStyles`, salvo como `.sld` sem validação;
- legenda não recebe MSFILTER regional.

### Downloads

- frontend ativo chama `POST OWS/api/download`;
- rota Node `/service/download` é implementação separada e sem consumidor frontend confirmado;
- SHP/CSV/GPKG usam WFS; TIFF usa WCS;
- implementação nova deve começar como adaptador seguro e evoluir para operação direta.

### WMTS

- proxy legado aceita URL arbitrária e possui risco alto de SSRF;
- XML é interpretado no frontend;
- `filterSelected` identifica a layer WMTS;
- `origin.epsg` é usado como matrix set, apesar do nome incorreto.

## 5. Decisões de arquitetura

1. OWS API e OWS Service terão clientes separados.
2. Tiles públicos continuarão diretos no navegador.
3. WFS, legendas, estilos e downloads passarão pelo FastAPI.
4. Não haverá proxy HTTP genérico.
5. `typeName`, `MSFILTER` e URLs upstream não serão aceitos do frontend.
6. Filtros serão estruturados e resolvidos por allowlist.
7. Regiões usarão IDs estáveis: `city`, `state`, `biome`, `special_region`.
8. `origin` será uma união discriminada: `internal_xyz`, `external_xyz`, `external_wmts`.
9. `matrix_set_id` e `projection` serão campos distintos.
10. Catálogo e capabilities terão cache e fallback para último valor válido.
11. Downloads usarão nomes temporários aleatórios, TTL e limites de concorrência.
12. Erros upstream terão códigos locais padronizados.

## 6. Configuração proposta

```env
OWS_API_URL=
OWS_SERVICE_URL=
OWS_TILE_HOSTS=[]
OWS_DOWNLOAD_URL=
OWS_CONNECT_TIMEOUT_SECONDS=5
OWS_READ_TIMEOUT_SECONDS=30
OWS_WRITE_TIMEOUT_SECONDS=30
OWS_POOL_TIMEOUT_SECONDS=5
OWS_VERIFY_SSL=true
OWS_WMS_VERSION=1.1.1
OWS_WFS_VERSION=1.0.0
OWS_WCS_VERSION=2.0.0
```

## 7. Endpoints planejados

### Fase 2A

- `GET /api/v1/integrations/ows/status`
- `GET /api/v1/integrations/ows-api/status`

### Fase 2B

- `GET /api/v1/map/descriptor?lang=pt`
- `GET /api/v1/map/layer-types/{layer_id}?lang=pt`

### Fase 2C

- `POST /api/v1/features/identify`

### Fase 2D

- `GET /api/v1/layers/{layer_id}/legend`
- `GET /api/v1/layers/{layer_id}/style`

### Fase 2E

- `GET /api/v1/wmts/sources/{source_id}/configuration`

### Fase 2F

- `POST /api/v1/downloads`
- `GET /api/v1/downloads/{job_id}`
- `GET /api/v1/downloads/{job_id}/file`

## 8. Problemas do legado que não serão reproduzidos

- URL arbitrária em proxy;
- campos de filtro concatenados sem validação;
- `valueType` ou `typeName` controlado pelo cliente;
- ausência de timeout e limite de resposta;
- ausência de cancelamento de WFS;
- builders divergentes para tiles, WFS e download;
- `biome` versus `bioma`;
- `roads` versus `estradas`;
- `filterSelected` com múltiplos significados;
- `origin.epsg` usado como matrix set;
- acúmulo de layers na troca de idioma;
- arquivos temporários sem expurgo;
- respostas OWS gravadas sem validar status e MIME;
- capabilities sem cache;
- CORS global aberto.

## 9. Sequência de implementação

1. Fase 2A: configuração, clientes e status.
2. Fase 2B: catálogo e descritores.
3. Fase 2C: identificação WFS segura.
4. Fase 2D: legendas e estilos.
5. Fase 2E: fontes WMTS cadastradas.
6. Fase 2F: downloads e jobs.

## 10. Itens ainda não confirmados

- schema completo das respostas reais da OWS API;
- autenticação e limites da API remota de download;
- MIME e estrutura real de GetStyles;
- URLs WMTS reais e hosts anunciados nas capabilities;
- equivalência operacional e health dos nós O1 a O4;
- limites aplicados pela infraestrutura OWS.
