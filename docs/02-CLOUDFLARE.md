# 02 — Cloudflare Setup

## DNS and proxy

1. Add the domain to Cloudflare.
2. Create `A` records for the apex/domain pointing to the VPS public IP.
3. Enable the orange-cloud proxy.
4. Set SSL/TLS mode to **Full (strict)** after installing a Cloudflare Origin Certificate or a publicly trusted certificate on Caddy.
5. Never use Flexible SSL.

## WAF

Enable Cloudflare's managed/free rules available to the account. Start in log/managed mode where practical, observe false positives, then block.

Recommended custom concepts (adapt values after testing):

- Challenge obvious automated abuse on `/api/v1/auth/register` and `/api/v1/auth/login`.
- Block clearly unwanted countries only if contest policy legally/business-wise requires it.
- Avoid broad rules that could lock out legitimate school/campus NAT networks.

## Turnstile

1. Dashboard -> Turnstile -> Add widget.
2. Use Managed mode.
3. Add production hostnames.
4. Put the **site key** in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
5. Put the **secret key** only in API `.env` as `TURNSTILE_SECRET_KEY`.
6. Set `TURNSTILE_ENABLED=true` in production.
7. Rebuild the web image because `NEXT_PUBLIC_*` values are build-time values.

The API calls Cloudflare Siteverify. Do not remove server-side verification.

## Origin lockdown (recommended after validation)

Use the VPS firewall to allow HTTP/HTTPS only from Cloudflare IP ranges, and allow SSH only from your administrator IP/VPN. Keep an emergency console path from the VPS provider before applying this. **This is required before using the supplied production Caddy configuration that trusts `CF-Connecting-IP` for client-IP/rate-limit logging.**

Cloudflare IP ranges change; obtain the current ranges from Cloudflare documentation instead of hardcoding old values from this repository.
