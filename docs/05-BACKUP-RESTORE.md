# 05 — Backup and Restore

A backup policy is useful only if restore has been tested.

## Local dump

`scripts/backup-db.sh` writes a PostgreSQL custom-format dump, gzip compression, AES-256-CBC encryption with PBKDF2, and a SHA-256 checksum. Create `/opt/contest/secrets/backup.pass` with a high-entropy passphrase, `chmod 600` it, keep an offline copy, and set `BACKUP_ENCRYPTION_PASSWORD_FILE` in `.env`.

Example cron:

```cron
17 2 * * * cd /opt/contest/app && set -a && . ./.env && set +a && ./scripts/backup-db.sh >> /var/log/contest-backup.log 2>&1
```

## Off-site copy

Copy completed backup files to R2 or another independent storage location with an account/token different from normal application credentials where possible. Use `rclone` configured with R2's S3 endpoint or your preferred backup agent.

Suggested retention for a student competition:

- 7–14 daily
- 4 weekly
- 3 monthly

## Restore drill

At least once before the contest:

1. Create an empty test database.
2. Restore the newest backup.
3. Start a disposable API instance against it.
4. Verify users, contests, submissions, file metadata and audit history.
5. Record restore duration and problems.

Never run an untested restore directly against the only production database.
