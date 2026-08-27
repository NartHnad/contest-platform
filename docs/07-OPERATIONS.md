# 07 — Operations Runbook

## Daily during contest

- Check `/api/v1/health` from an external uptime monitor.
- Check VPS CPU, RAM, disk and load.
- Review 5xx/error tracking.
- Verify backup completed.
- Review unusual failed login / WAF activity.
- Do not make feature releases during the live contest.

## If disk > 80%

1. Inspect `docker system df` and log growth.
2. Confirm a fresh off-site DB backup.
3. Prune unused Docker images safely.
4. Do not delete the PostgreSQL volume.
5. Increase disk if trend indicates exhaustion before contest end.

## If API is unhealthy

```bash
docker compose ps
docker compose logs --tail=200 api
docker compose logs --tail=200 postgres
curl -v http://127.0.0.1/api/v1/health
```

## Suspected compromised privileged account

1. Disable the user (`active=false`) from another super-admin account.
2. This invalidates their sessions.
3. Review audit events and Cloudflare logs for the timeframe.
4. Rotate credentials/secrets if exposure is possible.
5. Preserve logs/evidence before deleting anything.
6. Correct unauthorized state using explicit audited actions.
7. Write a post-incident report.

## Release procedure

1. Create DB backup.
2. CI green.
3. Review migration SQL.
4. Deploy outside peak hours.
5. Apply migration.
6. Start new containers.
7. Health check and smoke test login/submission/admin.
8. Roll back application image if health degrades; for destructive DB migrations use a prepared restore/migration rollback plan.
