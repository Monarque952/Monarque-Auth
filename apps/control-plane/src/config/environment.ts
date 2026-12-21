import { z } from 'zod';

const booleanEnvironment = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return value;
}, z.boolean());

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z
    .string()
    .url()
    .refine((value) => ['postgres:', 'postgresql:'].includes(new URL(value).protocol), {
      message: 'DATABASE_URL must use the postgres or postgresql scheme',
    })
    .optional(),
  KEYCLOAK_ISSUER: z.string().url().optional(),
  KEYCLOAK_ADMIN_CLIENT_ID: z.string().trim().min(1).max(128).optional(),
  KEYCLOAK_ADMIN_CLIENT_SECRET: z.string().min(1).max(512).optional(),
  OAUTH_CLIENT_SECRETS_JSON: z.string().max(65_536).optional(),
  AUTH_CONTROL_AUDIENCE: z.string().trim().min(3).max(128).optional(),
  OUTBOX_WORKER_ENABLED: booleanEnvironment.default(false),
  OUTBOX_WORKER_POLL_MS: z.coerce.number().int().min(500).max(60_000).default(5_000),
});

export function validateEnvironment(environment: Record<string, unknown>) {
  const parsed = environmentSchema.parse(environment);

  if (parsed.NODE_ENV === 'production' && !parsed.DATABASE_URL) {
    throw new Error('DATABASE_URL is required in production');
  }
  if (parsed.NODE_ENV === 'production' && !parsed.KEYCLOAK_ISSUER) {
    throw new Error('KEYCLOAK_ISSUER is required in production');
  }
  if (parsed.NODE_ENV === 'production' && !parsed.AUTH_CONTROL_AUDIENCE) {
    throw new Error('AUTH_CONTROL_AUDIENCE is required in production');
  }
  if (Boolean(parsed.KEYCLOAK_ADMIN_CLIENT_ID) !== Boolean(parsed.KEYCLOAK_ADMIN_CLIENT_SECRET)) {
    throw new Error('Keycloak admin client ID and secret must be configured together');
  }
  if (
    parsed.NODE_ENV === 'production' &&
    !parsed.KEYCLOAK_ISSUER?.startsWith('https://')
  ) {
    throw new Error('KEYCLOAK_ISSUER must use HTTPS in production');
  }
  if (
    parsed.NODE_ENV === 'production' &&
    (!parsed.KEYCLOAK_ADMIN_CLIENT_ID || !parsed.KEYCLOAK_ADMIN_CLIENT_SECRET)
  ) {
    throw new Error('Keycloak admin service credentials are required in production');
  }
  if (parsed.NODE_ENV === 'production' && !parsed.OUTBOX_WORKER_ENABLED) {
    throw new Error('OUTBOX_WORKER_ENABLED must be true in production');
  }

  return parsed;
}
