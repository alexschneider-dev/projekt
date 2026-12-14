FROM node:22-bookworm-slim AS dev
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit
COPY prisma ./prisma
RUN node_modules/.bin/prisma generate
COPY tsconfig.json ./
COPY src ./src
USER node

FROM dev AS test
USER root
RUN node_modules/.bin/tsc && npm prune --omit=dev --ignore-scripts --no-audit
ENV NODE_ENV=production
USER node
