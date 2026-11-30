# syntax=docker/dockerfile:1

# Сборка статического приложения
FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY presentation/_preview.html ./presentation/_preview.html
COPY presentation/assets ./presentation/assets
COPY presentation/deck-editable-new.pptx ./presentation/deck-editable-new.pptx
COPY presentation/prezi.pptx ./presentation/prezi.pptx
COPY presentation/prezi.html ./presentation/prezi.html
COPY presentation/prezi-slides ./presentation/prezi-slides

RUN npm run build

# Раздача готовой статики через nginx
FROM nginx:stable-alpine AS runtime

# Базовый путь задаётся при старте контейнера: HOME_PAGE=/automarkets/
ENV HOME_PAGE=/

COPY nginx.conf /etc/nginx/automarkets/nginx.conf.template
COPY docker-entrypoint.d/40-home-page.sh /docker-entrypoint.d/40-home-page.sh

RUN sed -i 's/\r$//' \
      /docker-entrypoint.d/40-home-page.sh \
      /etc/nginx/automarkets/nginx.conf.template \
    && chmod +x /docker-entrypoint.d/40-home-page.sh

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
