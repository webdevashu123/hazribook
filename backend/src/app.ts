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
      origin: (origin, cb) => {
        // Same-origin / curl / native / server-to-server requests send no Origin header.
        if (!origin) return cb(null, true);
        if (env.corsAllowedOrigins === true) return cb(null, true);
        if (env.corsAllowedOrigins.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Fast IP-based general API guard (auth-heavy routes also enforce DB-backed limits)
  const apiLimiter = new SlidingWindowRateLimiter(env.rateLimitApiPerMin, 60_000);
  app.use('/api/v1', rateLimitMiddleware(apiLimiter, (req) => `api:${req.ip ?? 'unknown'}`));

  // Minimal public health check (SEC-22: avoids leaking table count / DB error details publicly)
  app.get('/health', async (_req, res) => {
    let dbConnected = false;
    try {
      const db = getDb();
      await db.query('select 1');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
    res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      service: 'hazribook-api',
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
