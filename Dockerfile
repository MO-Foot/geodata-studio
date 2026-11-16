# GeoData Studio — immagine per l'installazione su un server proprio (es. TrueNAS SCALE)
# Fase 1: compila il sito in modalità «server» (API e proxy sullo stesso indirizzo dell'app)
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV VITE_BACKEND=server VITE_PROXY_URL=/proxy
RUN npm run build

# Fase 2: solo il server (Node, nessuna dipendenza esterna) e il sito compilato
FROM node:24-alpine
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data PUBLIC_DIR=/app/public NODE_NO_WARNINGS=1
WORKDIR /app
COPY server/server.mjs ./server.mjs
COPY --from=build /src/dist ./public
RUN mkdir -p /data && chown -R node:node /data /app
USER node
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1
CMD ["node", "server.mjs"]
