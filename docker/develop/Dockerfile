FROM node:22-alpine AS frontend

WORKDIR /build

COPY package.json package-lock.json ./
COPY src/client/package.json ./src/client/
RUN npm ci

COPY src/client ./src/client

ARG VITE_MAPBOX_TOKEN
ENV VITE_API_URL=/api/v1

RUN npm run build


FROM python:3.13-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY src/server/ ./
RUN python -m pip install --no-cache-dir -e .

COPY --from=frontend /build/src/client/dist/ /app/frontend/

EXPOSE 3000

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "3000"]