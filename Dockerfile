# Worker de ingesta SaaZ (bot de WhatsApp, solo-lectura) para Render / cualquier Docker host.
FROM node:20-slim

# Herramientas de build para dependencias nativas de Baileys + certificados TLS (fetch al webhook).
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates python3 make g++ git \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Instalá dependencias primero (mejor cache). Usa lockfile si existe.
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

# Código del worker.
COPY index.js ./

# La sesión de WhatsApp se persiste acá (montá un disco en este path en Render).
ENV WA_AUTH_DIR=/app/auth
RUN mkdir -p /app/auth

CMD ["node", "index.js"]
