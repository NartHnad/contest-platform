FROM node:24-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY package.json pnpm*.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
RUN if [ -f pnpm-lock.yaml ]; then pnpm install --filter @contest/web... --frozen-lockfile; else pnpm install --filter @contest/web... --no-frozen-lockfile; fi
COPY apps/web apps/web
WORKDIR /app/apps/web
ARG NEXT_PUBLIC_API_BASE_URL=/api/v1
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN pnpm build
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
RUN useradd -r -u 10001 appuser
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
USER appuser
EXPOSE 3000
CMD ["node","apps/web/server.js"]
