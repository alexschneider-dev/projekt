FROM nginx:1.30.8-alpine

# Aktuelle Sicherheitskorrekturen der Systempakete einspielen.
RUN apk upgrade --no-cache \
  && apk add --no-cache 'libcrypto3>=3.5.10-r0' 'libssl3>=3.5.10-r0'

COPY default.conf /etc/nginx/conf.d/default.conf
