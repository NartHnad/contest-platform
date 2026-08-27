#!/usr/bin/env bash
set -euo pipefail
git pull --ff-only
docker compose build --pull
# Apply already-created Prisma migrations before rolling app containers.
docker compose run --rm api npm run prisma:migrate:deploy
docker compose up -d --remove-orphans
sleep 3
curl -fsS http://127.0.0.1/api/v1/health >/dev/null
docker image prune -f
printf 'Deployment healthy.\n'
