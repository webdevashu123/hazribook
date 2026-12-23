import { createApp } from './app';
import { env } from './config/env';
import { initDb } from './db/client';
import { runMigrations } from './db/migrate';
import { maybeRunDailyRetention } from './db/retention';

async function main() {
  const db = await initDb();
  console.log(`[hazribook-api] Database ready (${db.kind})`);

  if (env.runMigrationsOnStart) {
    await runMigrations(db, { seed: !env.isProd && db.kind === 'pglite' });
    console.log('[hazribook-api] Migrations applied.');
  }

  // Run 2-year data retention on startup and daily thereafter
  void maybeRunDailyRetention(db);
  setInterval(() => void maybeRunDailyRetention(db), 24 * 60 * 60 * 1000).unref();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[hazribook-api] Listening on http://localhost:${env.port}`);
    console.log(`[hazribook-api] Auth mode: NO OTP (Password + Google Sign-In + Invite Codes)`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[hazribook-api] Received ${signal}, shutting down...`);
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[hazribook-api] Fatal startup error:', err);
  process.exit(1);
});
