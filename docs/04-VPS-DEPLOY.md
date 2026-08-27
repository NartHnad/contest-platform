# 04 — VPS Production Deployment

Recommended baseline: Ubuntu LTS, 2 vCPU, 4 GB RAM, 60+ GB SSD.

## 1. OS hardening

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y ca-certificates curl git ufw unattended-upgrades
sudo timedatectl set-timezone UTC
```

Create a non-root deploy user and use SSH keys. Disable password SSH and root SSH after verifying key login in a second terminal.

Minimal UFW before Cloudflare-only lockdown:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from YOUR_ADMIN_IP to any port 22 proto tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 2. Docker

Install Docker Engine from Docker's official repository, add the deploy user only if you accept that Docker group membership is effectively root-equivalent.

## 3. Application directory

```bash
sudo mkdir -p /opt/contest
sudo chown $USER:$USER /opt/contest
cd /opt/contest
git clone YOUR_PRIVATE_REPOSITORY_URL app
cd app
cp .env.example .env
chmod 600 .env
```

Generate secrets:

```bash
openssl rand -base64 32   # APP_ENCRYPTION_KEY_BASE64
openssl rand -hex 24      # DB password; URL-safe for DATABASE_URL
```

Edit `.env`. Never paste production secrets into issue trackers or screenshots.

## 4. Build and database

```bash
docker compose build --pull
docker compose up -d postgres
docker compose run --rm api npm run prisma:migrate:deploy
docker compose run --rm api npm run prisma:seed
docker compose up -d
curl -fsS http://127.0.0.1/api/v1/health
```

After the first seed, remove `SEED_ADMIN_PASSWORD` from the long-lived `.env` if you will not seed again.

## 5. TLS

The included `Caddyfile` listens on HTTP for local use. For production, copy `Caddyfile.production.example` to `Caddyfile.production`, replace `contest.example.com`, place the Cloudflare Origin Certificate at `secrets/origin.crt` and private key at `secrets/origin.key`, set permissions to owner-read only, then run `docker compose -f docker-compose.yml -f compose.prod.yml up -d`. Terminate TLS on the origin too. Use either:

- Caddy with a publicly trusted certificate, or
- a Cloudflare Origin Certificate mounted into Caddy.

Cloudflare SSL mode must be Full (strict).

## 6. First privileged-user actions

1. Log in as the seeded super admin.
2. Enable TOTP MFA immediately.
3. Create separate named admin/judge accounts; do not share one admin password.
4. Confirm audit events are recorded.
5. Rotate the bootstrap password.

## 7. Production freeze

During the live contest, freeze feature releases. Only security/critical fixes should be deployed, with a backup and rollback plan first.
