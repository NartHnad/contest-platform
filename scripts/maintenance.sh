#!/usr/bin/env bash
set -euo pipefail
POSTGRES_DB="${POSTGRES_DB:-$(docker compose exec -T postgres printenv POSTGRES_DB | tr -d '\r')}"
POSTGRES_USER="${POSTGRES_USER:-$(docker compose exec -T postgres printenv POSTGRES_USER | tr -d '\r')}"
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
DELETE FROM "Session" WHERE "expiresAt" < NOW();
DELETE FROM "PasswordResetToken" WHERE "expiresAt" < NOW() - INTERVAL '1 day' OR "usedAt" < NOW() - INTERVAL '1 day';
-- Deliberately keep stale SubmissionFile rows. An R2 object may already exist even
-- when the client never called /files/complete. Preserve objectKey for auditable,
-- explicit orphan cleanup instead of deleting the only reference automatically.
SQL
