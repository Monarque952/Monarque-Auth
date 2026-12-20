import { z } from 'zod';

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
  AUTH_CONTROL_AUDIENCE: z.string().trim().min(3).max(128).optional(),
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
  if (
    parsed.NODE_ENV === 'production' &&
    !parsed.KEYCLOAK_ISSUER?.startsWith('https://')
  ) {
    throw new Error('KEYCLOAK_ISSUER must use HTTPS in production');
  }

  return parsed;
}
