import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';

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
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            service: 'hazribook-api',
            auth_mode: 'password-google-no-otp',
            db_configured: false,
            db_connected: false,
            message: 'Add DATABASE_URL (Supabase IPv4 Pooler URI) in Vercel Project Settings -> Environment Variables, then redeploy.',
          })
        );
        return;
      }
      res.statusCode = 503;
      res.end(
        JSON.stringify({
          error: {
            code: 'DB_NOT_CONFIGURED',
            message: 'Database not configured yet. Add DATABASE_URL (Supabase IPv4 Pooler URI) in Vercel Project Settings -> Environment Variables and redeploy.',
          },
        })
      );
    };
  }

  // Ensure JWT / encryption secrets exist if not yet configured
  if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 16) {
    process.env.JWT_ACCESS_SECRET = crypto.randomBytes(32).toString('base64url');
  }
  if (!process.env.FIELD_ENCRYPTION_KEY || process.env.FIELD_ENCRYPTION_KEY.length < 16) {
    process.env.FIELD_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64url');
  }

  if (!appPromise) {
    appPromise = (async () => {
      // @ts-ignore - compiled into dist before bundling
      const { initDb } = await import('./dist/db/client.js');
      // @ts-ignore - compiled into dist before bundling
      const { createApp } = await import('./dist/app.js');
      // @ts-ignore - compiled into dist before bundling
      const { maybeRunDailyRetention } = await import('./dist/db/retention.js');
      const db = await initDb();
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

