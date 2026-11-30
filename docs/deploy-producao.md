# Deploy de produção

O arquivo `compose.production.yml` compila o frontend a partir do lockfile,
serve o build pelo Nginx e encaminha `/api/v1/` ao FastAPI pela rede interna.
A configuração de desenvolvimento continua em `compose.yml`.

1. Prepare o arquivo de ambiente da API a partir de `src/server/.env.example`.
   Defina `ARATICUM_SERVER_ENV_FILE` para apontar para esse arquivo no servidor
   ou use o padrão `src/server/.env`. Guarde as credenciais fora do repositório.
2. Se usar mapas-base da Mapbox, passe `VITE_MAPBOX_TOKEN` ao build com um token
   público restrito ao domínio da plataforma.
3. A partir da raiz do repositório, execute:

   ```sh
   docker compose -f compose.production.yml up -d --build
   ```

4. Configure o proxy HTTPS da empresa para encaminhar o domínio da plataforma
   para `http://127.0.0.1:8080`. Esse é o endereço padrão no servidor. Se o proxy
   estiver em outra máquina, ajuste `ARATICUM_BIND_ADDRESS` para um endereço
   acessível pelo proxy. Use `ARATICUM_WEB_PORT` para alterar a porta.
5. Acesse o domínio e confirme o carregamento de tiles e o funcionamento da
   troca PT/EN, do Swipe, da consulta por clique, das estatísticas e dos
   downloads. A rota `/api/v1/health/ready` verifica a resposta da API no
   deploy. Valide OWS e PostgreSQL com os fluxos que dependem deles.

Para acompanhar os logs:

```sh
docker compose -f compose.production.yml logs -f web api
```
