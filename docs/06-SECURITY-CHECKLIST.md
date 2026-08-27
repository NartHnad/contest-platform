# 06 — Security Checklist

## Before production

- [ ] Replace every example password/key.
- [ ] `NODE_ENV=production`.
- [ ] `TURNSTILE_ENABLED=true` and Siteverify succeeds.
- [ ] HTTPS end-to-end; Cloudflare Full (strict).
- [ ] PostgreSQL has no public port.
- [ ] API/Web internal ports have no public port.
- [ ] SSH key-only; root/password login disabled after validation.
- [ ] Admin and judge accounts have MFA enabled.
- [ ] No shared admin accounts.
- [ ] GitHub branch protection enabled.
- [ ] Dependabot enabled.
- [ ] CodeQL/Gitleaks/Trivy pipeline green.
- [ ] `pnpm audit`/SCA findings reviewed.
- [ ] CORS contains only intended production origin(s).
- [ ] Nonce-based CSP works with Turnstile and R2; production `script-src` has no `unsafe-inline`.
- [ ] R2 bucket is private and token is bucket-scoped.
- [ ] Upload MIME/type/size rules match contest rules.
- [ ] Rate limits load-tested so campus NAT users are not accidentally blocked.
- [ ] Database backup succeeds off-site.
- [ ] Restore drill completed.
- [ ] Test contestant cannot read another contestant's submission.
- [ ] Test judge cannot read unassigned submissions through API IDs.
- [ ] Test non-admin cannot call admin endpoints.
- [ ] Audit events exist for login, role changes, finalization and scoring.
- [ ] Error responses do not expose stack traces/secrets.
- [ ] Logs do not contain password/session/MFA secrets.
- [ ] Dependency versions have been refreshed/patched immediately before launch.

## Important production improvement

The reference file upload verifies object metadata after upload but does not perform malware scanning. If contestants can submit archives, Office documents, or files later opened by staff, add an antivirus/sandbox scanning stage before staff download.
