#!/usr/bin/env bash
set -euo pipefail
if [[ $# -ne 1 ]]; then echo "Usage: $0 backup.dump.gz.enc"; exit 2; fi
POSTGRES_DB="${POSTGRES_DB:-$(docker compose exec -T postgres printenv POSTGRES_DB | tr -d '\r')}"
POSTGRES_USER="${POSTGRES_USER:-$(docker compose exec -T postgres printenv POSTGRES_USER | tr -d '\r')}"
BACKUP_ENCRYPTION_PASSWORD_FILE="${BACKUP_ENCRYPTION_PASSWORD_FILE:-/opt/contest/secrets/backup.pass}"
file="$1"; test -f "$file"; test -r "$BACKUP_ENCRYPTION_PASSWORD_FILE"
if [[ -f "$file.sha256" ]]; then (cd "$(dirname "$file")" && sha256sum -c "$(basename "$file").sha256"); fi
echo "WARNING: this restores into $POSTGRES_DB. Press Ctrl+C within 5 seconds to abort."; sleep 5
openssl enc -d -aes-256-cbc -pbkdf2 -in "$file" -pass "file:$BACKUP_ENCRYPTION_PASSWORD_FILE" | gunzip | docker compose exec -T postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner
