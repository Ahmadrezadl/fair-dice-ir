#!/usr/bin/env bash
# Update fairdice.ir in place on the server:
#   bash /opt/fair-dice-ir/deploy/deploy.sh
# First-time setup (database, .env.local, nginx, TLS) is described in deploy/README.md.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/fair-dice-ir}"
BRANCH="${BRANCH:-main}"
cd "$APP_DIR"

if [ ! -f apps/web/.env.local ]; then
  echo "apps/web/.env.local is missing - see deploy/README.md" >&2
  exit 1
fi

if [ "${SKIP_FETCH:-0}" != "1" ]; then
  echo "==> fetching $BRANCH"
  git fetch --quiet origin "$BRANCH"
  git reset --hard "origin/$BRANCH"
else
  echo "==> SKIP_FETCH=1: deploying the current checkout ($(git rev-parse --short HEAD))"
fi

echo "==> installing dependencies"
npm ci --no-audit --no-fund

echo "==> testing and building"
npm run test:sdk
npm run build

echo "==> migrating database"
(cd apps/web && npm run migrate)

echo "==> (re)starting pm2 processes"
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

echo "==> health check"
for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:3700/api/health >/dev/null; then
    curl -fsS http://127.0.0.1:3700/api/health; echo
    echo "deployed $(git rev-parse --short HEAD)"
    exit 0
  fi
  sleep 1
done
echo "health check failed" >&2
exit 1
