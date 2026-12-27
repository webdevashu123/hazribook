import type { IncomingMessage, ServerResponse } from 'node:http';

let appPromise: Promise<any> | null = null;

function resolveDbUrl() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ''
  ).trim();
}

async function getHandler() {
  const databaseUrl = resolveDbUrl();
  if (!databaseUrl) {
    return (req: IncomingMessage, res: ServerResponse) => {
      res.setHeader('Content-Type', 'application/json');
      const url = (req.url ?? '/').split('?')[0];
      if (url === '/health') {
        res.statusCode = 503;
        res.end(JSON.stringify({ ok: false, service: 'hazribook-api' }));
        return;
      }
      res.statusCode = 503;
      res.end(
        JSON.stringify({
          error: {
            code: 'DB_NOT_CONFIGURED',
            message: 'Database not configured. Add DATABASE_URL in Vercel Environment Variables and redeploy.',
          },
        })
      );
    };
  }

  // SEC-11: Never silently generate ephemeral random secrets across serverless cold starts.
  // Failing fast prevents silent corruption of encrypted Aadhaar/bank fields & session instability.
  const hasJwtSecret = Boolean(process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET.length >= 16);
  const hasEncKey = Boolean(process.env.FIELD_ENCRYPTION_KEY && process.env.FIELD_ENCRYPTION_KEY.length >= 16);
  if (!hasJwtSecret || !hasEncKey) {
    return (_req: IncomingMessage, res: ServerResponse) => {
      res.setHeader('Content-Type', 'application/json');
      res.statusCode = 503;
      res.end(
        JSON.stringify({
          error: {
            code: 'CONFIG_ERROR',
            message: 'Server security secrets (JWT_ACCESS_SECRET / FIELD_ENCRYPTION_KEY) are not configured properly.',
          },
        })
      );
    };
  }

  if (!appPromise) {
    appPromise = (async () => {
      // @ts-ignore - compiled into dist before bundling
      const { initDb } = await import('./dist/db/client.js');
      // @ts-ignore - compiled into dist before bundling
      const { createApp } = await import('./dist/app.js');
      // @ts-ignore - compiled into dist before bundling
      const { maybeRunDailyRetention } = await import('./dist/db/retention.js');
      // @ts-ignore - compiled into dist before bundling
      const { ensureSecuritySchema } = await import('./dist/db/securitySchema.js');
      const db = await initDb();
      await ensureSecuritySchema(db);
      void maybeRunDailyRetention(db);
      return createApp();
    })();
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getHandler();
  return app(req, res);
}
