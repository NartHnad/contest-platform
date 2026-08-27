# 09 — Compact Threat Model

| Asset / abuse case | Main control |
|---|---|
| Credential stuffing | Turnstile, rate-limit, Argon2id, MFA privileged users |
| Session theft | HttpOnly/Secure cookie, opaque random token, expiry, TLS |
| CSRF | SameSite + DB-backed CSRF hash + custom header |
| IDOR/BOLA on submissions | backend ownership check |
| Judge reads arbitrary submission | explicit JudgeAssignment check |
| Score tampering | RBAC, assignment, ScoreEvent history, audit log |
| Admin abuse | MFA, separate accounts, audit log; add dual approval for final results if needed |
| SQL injection | Prisma typed API; parameterized query for leaderboard argument |
| Malicious upload | allowlisted types, size limits, generated keys, private bucket; add malware scanner for risky file types |
| Database exposure | no host port, internal Docker network, VPS firewall |
| Bot registrations | Turnstile server verification + endpoint rate limits |
| Dependency compromise | lockfile, Dependabot, CodeQL, Gitleaks, Trivy, patch process |
| Server loss | off-site database backups + R2 file storage + restore runbook |

Residual risk: this repository is a reference implementation, not a certification. A real deployment still requires environment-specific review, security testing and operational discipline.
