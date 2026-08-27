# Contest Platform — Production-Lite Reference Implementation

A complete student-scale contest website reference implementation for ~100 concurrent users while preserving the production controls that matter: secure authentication, database sessions, RBAC, MFA for privileged roles, CSRF protection, rate limiting, Cloudflare Turnstile integration, R2 presigned uploads, audit logs, Docker deployment, backups, CI security scanning, health checks and operational runbooks.

## Stack

- Next.js 16.3.3 + React 19.2.8
- NestJS 11.2.x (Express adapter intentionally chosen for simpler operations at this scale)
- PostgreSQL 18
- Prisma ORM 7.9.1 + PostgreSQL driver adapter
- Argon2id password hashing
- TOTP MFA (`otplib`)
- Cloudflare Turnstile (optional in local dev, recommended in production)
- Cloudflare R2 through its S3-compatible API
- Caddy reverse proxy
- Docker Compose
- GitHub Actions / CodeQL / Gitleaks / Trivy

## Included roles

- `CONTESTANT`
- `JUDGE`
- `ADMIN`
- `SUPER_ADMIN`

## Main flows

1. Register/login/logout with DB-backed opaque sessions.
2. CSRF protection on state-changing authenticated requests.
3. Optional Turnstile server-side verification on login/register.
4. MFA setup/enable/challenge for judges/admins.
5. Contest creation/publishing and public contest browsing.
6. Registration for contests.
7. Versioned text submissions and explicit finalization.
8. R2 presigned file upload and attachment finalization.
9. Judge assignment, scoring and score history.
10. Leaderboard calculated from accepted score events.
11. Immutable-style audit events for sensitive operations.
12. Health endpoint, structured logs and request IDs.

## Local quick start

1. Copy the environment file:

   ```bash
   cp .env.example .env
   ```

2. Generate a 32-byte encryption key and put it in `.env`:

   ```bash
   openssl rand -base64 32
   ```

3. Set a strong `POSTGRES_PASSWORD`, then install dependencies:

   ```bash
   corepack enable
   pnpm install
   ```

   The first install generates `pnpm-lock.yaml`. **Commit that lockfile before production**; CI/Docker automatically switch to frozen-lockfile mode once it exists.

4. Start PostgreSQL:

   ```bash
   docker compose up -d postgres
   ```

5. For running API outside Docker, temporarily change `DATABASE_URL` host from `postgres` to `localhost` and expose the dev DB via `compose.dev.yml`, or simply run the full stack in Docker:

   ```bash
   docker compose up -d --build
   ```

> Runtime note: the API container starts the compiled NestJS artifact directly with `node dist/main.js`. `pnpm`/Corepack is used only during image build, avoiding package-manager downloads and writable Corepack caches at container startup.

6. Apply schema and seed the first admin:

   ```bash
   docker compose exec api npm run prisma:migrate:deploy
   docker compose exec api npm run prisma:seed
   ```

7. Visit:

   - App: `http://localhost:8080`
   - API health: `http://localhost:8080/api/v1/health`

## Production deployment

Read these in order:

- `docs/01-ARCHITECTURE.md`
- `docs/02-CLOUDFLARE.md`
- `docs/03-R2.md`
- `docs/04-VPS-DEPLOY.md`
- `docs/05-BACKUP-RESTORE.md`
- `docs/06-SECURITY-CHECKLIST.md`
- `docs/07-OPERATIONS.md`
- `docs/08-API.md`
- `docs/09-THREAT-MODEL.md`
- `docs/10-EMAIL.md`
- `docs/11-MONITORING.md`

## Security design notes

- Never store access tokens or session identifiers in `localStorage`.
- Session cookie is `HttpOnly`, `Secure` in production, and `SameSite=Lax`.
- The raw session token is never stored in PostgreSQL; only its SHA-256 hash is stored.
- CSRF tokens are also stored as hashes in DB and checked using constant-time comparison.
- Passwords use Argon2id.
- MFA secrets are AES-256-GCM encrypted at rest with `APP_ENCRYPTION_KEY_BASE64`.
- Authorization is performed on the backend, including ownership/assignment checks.
- Database and internal application ports are not published in production Compose.
- Uploads go directly to R2 with short-lived presigned URLs; object keys are generated server-side.
- Audit records are append-only at the application layer.

## What this project intentionally does not include

For ~100 concurrent users, it intentionally avoids Kubernetes, Redis, Kafka/RabbitMQ, managed load balancers, service mesh and multi-region databases. Those can be added later without changing the domain model.

## Before a real contest

Do not treat example credentials, example policy values or example Cloudflare rules as final. Run dependency/security scans, review the threat model, rotate all secrets, test database restore, perform a load test, and conduct an application security review before accepting real participant data.
