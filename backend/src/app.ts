import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { getDb } from './db/client';
import { SlidingWindowRateLimiter, rateLimitMiddleware } from './lib/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import authRoutes from './modules/auth/routes';
import orgRoutes from './modules/org/routes';
import sitesRoutes from './modules/sites/routes';
import workersRoutes from './modules/workers/routes';
import attendanceRoutes from './modules/attendance/routes';
import worklogsRoutes from './modules/worklogs/routes';
import ledgerRoutes from './modules/ledger/routes';
import settlementsRoutes from './modules/settlements/routes';
import reportsRoutes from './modules/reports/routes';
import syncRoutes from './modules/sync/routes';
import auditRoutes from './modules/audit/routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Free in-memory general API rate limit (120 req/min/user or IP — replaces paid Redis)
  const apiLimiter = new SlidingWindowRateLimiter(env.rateLimitApiPerMin, 60_000);
  app.use('/api/v1', rateLimitMiddleware(apiLimiter, (req) => `api:${req.auth?.userId ?? req.ip ?? 'unknown'}`));

  // Health check (verifies live DB connectivity without exposing credentials)
  app.get('/health', async (_req, res) => {
    let dbConnected = false;
    let tableCount: number | null = null;
    let dbErrorCode: string | null = null;
    try {
      const db = getDb();
      const r = await db.query<{ c: number }>(
        `select count(*)::int as c from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`
      );
      dbConnected = true;
      tableCount = Number(r.rows[0]?.c ?? 0);
    } catch (err: any) {
      dbConnected = false;
      dbErrorCode = typeof err?.code === 'string' ? err.code : (err?.name ?? 'DB_ERROR');
    }
    res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      service: 'hazribook-api',
      auth_mode: 'password-google-no-otp',
      db_configured: Boolean(env.databaseUrl),
      db_connected: dbConnected,
      table_count: tableCount,
      ...(dbErrorCode ? { db_error_code: dbErrorCode } : {}),
    });
  });

  // Mount all PRD v1 modules (Idempotency-Key runs automatically after requireAuth)
  app.use('/api/v1', authRoutes);
  app.use('/api/v1', orgRoutes);
  app.use('/api/v1', sitesRoutes);
  app.use('/api/v1', workersRoutes);
  app.use('/api/v1', attendanceRoutes);
  app.use('/api/v1', worklogsRoutes);
  app.use('/api/v1', ledgerRoutes);
  app.use('/api/v1', settlementsRoutes);
  app.use('/api/v1', reportsRoutes);
  app.use('/api/v1', syncRoutes);
  app.use('/api/v1', auditRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
