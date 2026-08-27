import { z } from 'zod';

const boolFromString = z.preprocess((v) => v === true || v === 'true', z.boolean());

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().default('Contest Platform'),
  APP_URL: z.string().url().default('http://localhost:8080'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  SESSION_COOKIE_NAME: z.string().default('contest_session'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
  APP_ENCRYPTION_KEY_BASE64: z.string().min(1),
  TRUST_PROXY: z.coerce.number().int().min(0).max(2).default(1),
  CORS_ORIGINS: z.string().default('http://localhost:8080'),
  TURNSTILE_ENABLED: boolFromString.default(false),
  TURNSTILE_SECRET_KEY: z.string().optional().default(''),
  TURNSTILE_HOSTNAME: z.string().optional().default(''),
  SMTP_ENABLED: boolFromString.default(false),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: boolFromString.default(false),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('Contest Platform <no-reply@example.com>'),
  R2_ENABLED: boolFromString.default(false),
  R2_ACCOUNT_ID: z.string().optional().default(''),
  R2_ACCESS_KEY_ID: z.string().optional().default(''),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(''),
  R2_BUCKET: z.string().default('contest-submissions'),
  R2_PUBLIC_BASE_URL: z.string().optional().default(''),
  R2_MAX_UPLOAD_MB: z.coerce.number().positive().max(500).default(50),
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>) {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    console.error(parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
  }
  const key = Buffer.from(parsed.data.APP_ENCRYPTION_KEY_BASE64, 'base64');
  if (key.length !== 32) throw new Error('APP_ENCRYPTION_KEY_BASE64 must decode to exactly 32 bytes');
  if (parsed.data.NODE_ENV === 'production' && parsed.data.TURNSTILE_ENABLED && !parsed.data.TURNSTILE_SECRET_KEY) {
    throw new Error('TURNSTILE_SECRET_KEY is required when TURNSTILE_ENABLED=true');
  }
  return parsed.data;
}
