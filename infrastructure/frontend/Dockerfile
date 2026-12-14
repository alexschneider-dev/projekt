FROM node:22-bookworm-slim AS pakete
WORKDIR /apps/frontend
ENV NG_CLI_ANALYTICS=false NUXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --ignore-scripts

FROM pakete AS dev
COPY --from=styles . /apps/shared/styles
COPY . .
CMD ["npm", "run", "dev"]

FROM dev AS bau
RUN npm run build

FROM nginx:alpine AS test
ARG PREFIX
ARG AUSGABE
COPY --from=bau /apps/frontend/${AUSGABE}/ /usr/share/nginx/html/${PREFIX}/
RUN printf 'server { listen 4200; root /usr/share/nginx/html; location /%s/ { try_files $uri $uri/ /%s/index.html; } }' "$PREFIX" "$PREFIX" > /etc/nginx/conf.d/default.conf
