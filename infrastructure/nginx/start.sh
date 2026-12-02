#!/bin/sh
set -eu

# Persistente Cache-Einträge können einer UID aus einem früheren Image gehören.
# Inhalte erhalten und symbolischen Links außerhalb des Volumes nicht folgen.
mkdir -p /var/cache/nginx
find /var/cache/nginx -xdev \( -type d -o -type f \) -exec chown nginx:nginx {} +
find /var/cache/nginx -xdev -type d -exec chmod u+rwx {} +
find /var/cache/nginx -xdev -type f -exec chmod u+rw {} +

# Nginx bleibt PID 1 und erhält das konfigurierte Stoppsignal unmittelbar.
exec "$@"
