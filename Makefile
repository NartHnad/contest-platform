.PHONY: up down logs migrate seed backup maintenance
up:
	docker compose up -d --build
down:
	docker compose down
logs:
	docker compose logs -f --tail=200
migrate:
	docker compose run --rm api npm run prisma:migrate:deploy
seed:
	docker compose run --rm api npm run prisma:seed
backup:
	set -a; . ./.env; set +a; ./scripts/backup-db.sh

maintenance:
	./scripts/maintenance.sh
