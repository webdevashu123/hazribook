import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? '*',

  databaseUrl: (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ''
  ).trim(),
  pgliteDataDir: process.env.PGLITE_DATA_DIR ?? './.local-pgdata',
  runMigrationsOnStart: (process.env.RUN_MIGRATIONS_ON_START ?? 'true').toLowerCase() === 'true',

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET.length >= 16
      ? process.env.JWT_ACCESS_SECRET
      : 'hazribook-dev-only-jwt-secret-change-in-production-2026',
  jwtAccessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
  refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),

  googleClientId: (process.env.GOOGLE_CLIENT_ID ?? '').trim(),
  fieldEncryptionKey:
    process.env.FIELD_ENCRYPTION_KEY && process.env.FIELD_ENCRYPTION_KEY.length >= 16
      ? process.env.FIELD_ENCRYPTION_KEY
      : 'hazribook-dev-only-encryption-key-change-in-prod',

  rateLimitAuthPerMin: Number(process.env.RATE_LIMIT_AUTH_PER_MIN ?? 10),
  rateLimitApiPerMin: Number(process.env.RATE_LIMIT_API_PER_MIN ?? 120),

  minAppVersion: process.env.MIN_APP_VERSION ?? '1.0.0',
  latestAppVersion: process.env.LATEST_APP_VERSION ?? '1.0.0',
  appJoinBaseUrl: (process.env.APP_JOIN_BASE_URL ?? 'https://hazribook.app/join').replace(/\/$/, ''),
};

if (env.isProd) {
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL is required in production');
  }
  if (env.jwtAccessSecret.includes('dev-only')) {
    throw new Error('JWT_ACCESS_SECRET must be set to a strong secret in production');
  }
  if (env.fieldEncryptionKey.includes('dev-only')) {
    throw new Error('FIELD_ENCRYPTION_KEY must be set to a strong secret in production');
  }
}
