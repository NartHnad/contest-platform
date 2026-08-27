#!/usr/bin/env bash
set -euo pipefail
POSTGRES_DB="${POSTGRES_DB:-$(docker compose exec -T postgres printenv POSTGRES_DB | tr -d '\r')}"
POSTGRES_USER="${POSTGRES_USER:-$(docker compose exec -T postgres printenv POSTGRES_USER | tr -d '\r')}"
BACKUP_DIR="${BACKUP_DIR:-/opt/contest/backups}"
BACKUP_ENCRYPTION_PASSWORD_FILE="${BACKUP_ENCRYPTION_PASSWORD_FILE:-/opt/contest/secrets/backup.pass}"
test -r "$BACKUP_ENCRYPTION_PASSWORD_FILE"
mkdir -p "$BACKUP_DIR"; chmod 700 "$BACKUP_DIR"
ts="$(date -u +%Y%m%dT%H%M%SZ)"; plain="$BACKUP_DIR/contest-$ts.dump"; encrypted="$plain.gz.enc"
docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$plain"
gzip "$plain"
openssl enc -aes-256-cbc -pbkdf2 -salt -in "$plain.gz" -out "$encrypted" -pass "file:$BACKUP_ENCRYPTION_PASSWORD_FILE"
rm -f "$plain.gz"
sha256sum "$encrypted" > "$encrypted.sha256"
find "$BACKUP_DIR" -type f -mtime +14 -delete
printf 'Encrypted backup created: %s\n' "$encrypted"
