#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
source scripts/errors/local.sh
infra=../../infrastructure
# Auf dem Mac kann Colima laufen, während der Standard-Socket fehlt.
if [[ -z "${DOCKER_CONTEXT:-}" && -z "${DOCKER_HOST:-}" && ! -S /var/run/docker.sock &&
      -S "$HOME/.colima/default/docker.sock" && "$(docker context show)" == default ]]; then
  export DOCKER_CONTEXT=colima
fi

mode=${1:-}
case "$mode" in
  check)
    docker build --target dev -t projekt-versand:pruefung .
    docker run --rm projekt-versand:pruefung ruff check --no-cache versand tests migrationen
    docker run --rm projekt-versand:pruefung python -m pytest -p no:cacheprovider
    exit
    ;;
  dev) other=test ;;
  test) other=dev ;;
  stop) ;;
  *) echo "$ERROR_PROFILE" >&2; exit 1 ;;
esac

compose=(docker compose --env-file .env.local -f compose.local.yml)
if [[ "$mode" == stop ]]; then
  "${compose[@]}" --profile dev --profile test down
  exit
fi

bash "$infra/postgres/development/start.sh"
psql=(docker exec postgres-projekt psql -X -U postgres -d postgres)
exists=$("${psql[@]}" -Atc "SELECT 1 FROM pg_roles WHERE rolname='versand_app'")
if [[ ! -f .env.local && -z "$exists" ]]; then
  (umask 077; set -C; echo "VERSAND_PASSWORT=$(openssl rand -hex 32)" > .env.local)
fi
if ! grep -Eq '^VERSAND_PASSWORT=[0-9a-f]{64}$' .env.local; then
  echo "$ERROR_PASSWORD" >&2
  exit 1
fi

if [[ -z "$exists" ]]; then
  export DATABASE_APP_PASSWORD="$(sed -n 's/^VERSAND_PASSWORT=//p' .env.local)"
  docker exec --env DATABASE_APP_PASSWORD postgres-projekt psql -X -U postgres -d postgres \
    -v app_schema=versand -f /opt/projekt-postgres/provision-app.sql
  unset DATABASE_APP_PASSWORD
fi

docker compose -f "$infra/kafka/compose.local.yml" up -d --wait
bash "$infra/nginx/development/start.sh"
docker exec nginx-projekt nginx -t
docker exec nginx-projekt nginx -s reload

"${compose[@]}" --profile "$mode" build
"${compose[@]}" --profile "$mode" run --rm --no-deps "api-$mode" alembic upgrade head
"${compose[@]}" --profile "$other" stop "api-$other" "worker-$other"
"${compose[@]}" --profile "$mode" up -d --wait
curl -fsS --retry 5 --retry-delay 2 --retry-all-errors https://localhost/versand/health
