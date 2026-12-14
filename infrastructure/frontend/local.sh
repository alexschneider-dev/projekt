#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
export APP=$1
export PREFIX AUSGABE
case "$APP" in
  lagerverwaltung-angular) PREFIX=lager; AUSGABE=dist/lager/browser ;;
  bestellungen-nuxt) PREFIX=auftraege; AUSGABE=.output/public ;;
  *) exit 1 ;;
esac
compose=(docker compose -f compose.local.yml)
case "$2" in
  dev) other=test ;;
  test) other=dev ;;
  stop) "${compose[@]}" --profile dev --profile test down; exit ;;
  *) exit 1 ;;
esac

bash ../nginx/development/start.sh
docker exec nginx-projekt nginx -t
docker exec nginx-projekt nginx -s reload

"${compose[@]}" --profile "$2" build "$2"
"${compose[@]}" --profile "$other" stop "$other"
"${compose[@]}" --profile "$2" up -d "$2"
curl -fsS --retry 20 --retry-delay 2 --retry-all-errors -o /dev/null "https://localhost/$PREFIX/"
