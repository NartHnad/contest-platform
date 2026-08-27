# 10 — Transactional Email / Password Recovery

The API uses SMTP through Nodemailer so you can use Brevo, Amazon SES, Mailgun SMTP, Postmark SMTP or another reputable transactional email provider without changing application code.

## Production configuration

```env
SMTP_ENABLED=true
SMTP_HOST=smtp.provider.example
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM=Contest Platform <no-reply@your-domain.example>
```

For port 587 use STARTTLS (`SMTP_SECURE=false`). For implicit TLS on 465, use `SMTP_SECURE=true` if supported by the provider.

## DNS deliverability

Configure the exact SPF, DKIM and DMARC records provided/recommended by your mail provider. Do not invent these records: values are provider/domain-specific.

## Password reset security

- The endpoint gives the same success response whether an email exists or not.
- Only a SHA-256 hash of the reset token is stored.
- Reset tokens expire after 30 minutes and are single-use.
- A successful password reset revokes every existing session for that account.
- Turnstile can protect both request/reset forms when enabled.

In development with SMTP disabled, the API logs a development reset URL. Production never returns a reset token to the browser.
