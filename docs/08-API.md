# 08 — API Quick Reference

Prefix: `/api/v1`

## Auth

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/logout`
- `POST /auth/mfa/setup`
- `POST /auth/mfa/enable`

Authenticated POST/PATCH/DELETE requests require `X-CSRF-Token` copied from the `XSRF-TOKEN` cookie. Browser helper `apps/web/src/lib/api.ts` does this automatically.

## Contests

- `GET /contests`
- `GET /contests/:slug`
- `POST /contests/:id/register`
- Admin: `GET /contests/admin/all`
- Admin: `POST /contests`
- Admin: `PATCH /contests/:id`
- Admin: `POST /contests/:id/publish`

## Submissions

- `GET /submissions/mine`
- `GET /submissions/:id` — owner only
- `POST /submissions` — creates a new immutable version
- `POST /submissions/:id/finalize`

## Files

- `POST /files/presign`
- browser `PUT` to returned R2 URL
- `POST /files/complete`
- `GET /files/:id/download` — owner, assigned judge, or admin; returns a short-lived signed URL

## Judging

- `GET /judging/assignments`
- Admin: `POST /judging/assign`
- `POST /judging/:submissionId/score`
- `GET /judging/leaderboard/:contestId`

## Admin

- `GET /admin/users`
- `GET /admin/audit`
- Super-admin: `PATCH /admin/users/:id/role`
- `PATCH /admin/users/:id/active`
