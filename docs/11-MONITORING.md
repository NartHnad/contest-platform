# 11 — Monitoring and Alerts

For a single-VPS deployment, prefer an **external** uptime monitor so an alert still fires when the whole VPS is offline.

Monitor at minimum:

- `GET https://your-domain/api/v1/health` every 1–5 minutes.
- TLS certificate expiry.
- VPS CPU, RAM, disk percentage and load average.
- Docker container restart count.
- HTTP 5xx rate from Caddy/API logs.
- Backup job success/failure.

Suggested initial alert thresholds:

- Disk > 80% warning, > 90% critical.
- Sustained CPU > 85% for 5 minutes.
- RAM > 90% for 5 minutes.
- Health endpoint fails twice consecutively.
- Any failed backup.

The API emits one JSON line per request with request ID, actor ID (when authenticated), method, path, status and duration. It intentionally does **not** log request bodies, cookies, passwords, MFA secrets or session tokens.

You can feed stdout into Docker's log driver, Loki, Better Stack, Datadog, or another service later without changing application code.
