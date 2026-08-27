FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=$PNPM_HOME:$PATH
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable
WORKDIR /app
COPY package.json pnpm*.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN if [ -f pnpm-lock.yaml ]; then pnpm install --filter @contest/api... --frozen-lockfile; else pnpm install --filter @contest/api... --no-frozen-lockfile; fi
COPY apps/api apps/api
WORKDIR /app/apps/api
RUN pnpm prisma:generate && pnpm build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -r -m -u 10001 -d /home/appuser appuser
WORKDIR /app/apps/api
COPY --from=base /app /app
USER appuser
EXPOSE 4000
CMD ["node","/app/apps/api/dist/main.js"]
