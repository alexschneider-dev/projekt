#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
source scripts/errors/local.sh
infra=../../infrastructure
mode=${1:-}
case "$mode" in
  dev) other=test ;;
  test) other=dev ;;
  stop) ;;
  *) echo "$ERROR_PROFILE" >&2; exit 1 ;;
esac

compose=(docker compose --env-file .env.local -f compose.local.yml)
if [[ "$mode" == stop ]]; then
  "${compose[@]}" --profile dev --profile test --profile bau down
  exit
fi

bash "$infra/postgres/development/start.sh"
psql=(docker exec postgres-projekt psql -X -U postgres -d postgres)
exists=$("${psql[@]}" -Atc "SELECT 1 FROM pg_roles WHERE rolname='lagerverwaltung_app'")
if [[ ! -f .env.local && -z "$exists" ]]; then
  (umask 077; set -C; printf 'LAGER_PASSWORT=%s\nLAGER_API_PASSWORT=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 24)" > .env.local)
fi
if ! grep -Eq '^LAGER_API_PASSWORT=[0-9a-f]{48}$' .env.local || ! grep -Eq '^LAGER_PASSWORT=[0-9a-f]{64}$' .env.local; then
  echo "$ERROR_PASSWORD" >&2
  exit 1
fi

if [[ -z "$exists" ]]; then
  export DATABASE_APP_PASSWORD="$(sed -n 's/^LAGER_PASSWORT=//p' .env.local)"
  docker exec --env DATABASE_APP_PASSWORD postgres-projekt psql -X -U postgres -d postgres \
    -v app_schema=lagerverwaltung -f /opt/projekt-postgres/provision-app.sql
  unset DATABASE_APP_PASSWORD
fi

docker compose -f "$infra/kafka/compose.local.yml" up -d --wait
bash "$infra/nginx/development/start.sh"
docker exec nginx-projekt nginx -t
docker exec nginx-projekt nginx -s reload

"${compose[@]}" --profile "$other" stop "api-$other"
if [[ "$mode" == test ]]; then
  "${compose[@]}" run --rm bau
fi
"${compose[@]}" --profile "$mode" up -d --wait --force-recreate "api-$mode"
