#!/usr/bin/env bash
# Isolierter Test ohne Produktionsvolumes, Netzwerk oder veröffentlichte Ports.
set -Eeuo pipefail
: "${NGINX_TEST_IMAGE:?NGINX_TEST_IMAGE muss das zu prüfende Image enthalten.}"
docker run --rm --network none --user root \
  --entrypoint /bin/sh "$NGINX_TEST_IMAGE" -ec '
  mkdir -p /var/cache/nginx/a/b /tmp/outside-cache
  printf retained > /var/cache/nginx/a/b/existing
  chown -R 12345:12345 /var/cache/nginx/a /tmp/outside-cache
  chmod 500 /var/cache/nginx/a /var/cache/nginx/a/b
  chmod 400 /var/cache/nginx/a/b/existing
  ln -s /tmp/outside-cache /var/cache/nginx/outside-link
  # Nur im Wegwerfcontainer ersetzen; das ausgelieferte Startskript bleibt echt.
  cat > /usr/sbin/nginx <<"STUB"
#!/bin/sh
set -eu
su -s /bin/sh nginx -c '\''
  test "$(cat /var/cache/nginx/a/b/existing)" = retained
  printf appended >> /var/cache/nginx/a/b/existing
  touch /var/cache/nginx/a/b/new
  mkdir -p /var/cache/nginx/a/new-directory
'\''
test "$(stat -c %u /tmp/outside-cache)" = 12345
touch /tmp/cache-check-passed
STUB
  chmod +x /usr/sbin/nginx
  /bin/sh /usr/local/bin/nginx-start.sh /usr/sbin/nginx
  test -f /tmp/cache-check-passed
  rm /tmp/cache-check-passed
  printf retained > /var/cache/nginx/a/b/existing
  /bin/sh /usr/local/bin/nginx-start.sh /usr/sbin/nginx
  test -f /tmp/cache-check-passed
  echo "Cache beschreibbar, Inhalt erhalten, Linkziel unverändert und erneuter Start erfolgreich."
'
