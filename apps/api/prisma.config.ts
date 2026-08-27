import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { defineConfig } from 'prisma/config';

// pnpm --filter runs Prisma with cwd=apps/api, while the project's canonical
// .env lives at the repository root. Load it explicitly for local tooling.
// In Docker/CI the variables are injected by the environment, so missing files
// are intentionally ignored.
for (const candidate of [resolve(process.cwd(), '../../.env'), resolve(process.cwd(), '.env')]) {
  try {
    loadEnvFile(candidate);
  } catch {
    // No local env file is expected during image builds and some CI jobs.
  }
}

// `prisma generate` does not connect to the database, but Prisma 7 still needs
// a datasource URL while loading the config. The fallback is build-time only;
// migrate/runtime commands receive DATABASE_URL from .env or Docker Compose.
const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://contest:contest@127.0.0.1:5432/contest?schema=public';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: databaseUrl,
  },
});
