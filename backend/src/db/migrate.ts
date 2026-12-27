import fs from 'fs';
import path from 'path';
import type { DbClient } from './client';
import { initDb } from './client';
import { hashPassword } from '../lib/crypto';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');

export async function runMigrations(db: DbClient, opts: { seed?: boolean } = {}): Promise<void> {
  const ordered = [
    '001_initial_schema.sql',
    '003_auto_retention_2yr.sql',
    '004_plan_security_indexes.sql',
    '005_security_hardening.sql',
  ];
  for (const file of ordered) {
    const filePath = path.join(MIGRATIONS_DIR, file);
    if (!fs.existsSync(filePath)) continue;
    const sql = fs.readFileSync(filePath, 'utf8');
    await db.exec(sql);
  }

  if (opts.seed) {
    const seedPath = path.join(MIGRATIONS_DIR, '002_seed_dev.sql');
    let seedSql = fs.readFileSync(seedPath, 'utf8');
    // Replace placeholder with a real scrypt hash of "password123"
    const devHash = hashPassword('password123');
    seedSql = seedSql.replace('DEV_SEED_PASSWORD_PLACEHOLDER', devHash);
    await db.exec(seedSql);
  }
}

// CLI execution: tsx src/db/migrate.ts [--seed]
if (require.main === module) {
  const seed = process.argv.includes('--seed');
  void (async () => {
    const db = await initDb();
    try {
      console.log(`[migrate] Connected using ${db.kind}`);
      await runMigrations(db, { seed });
      console.log(`[migrate] Migrations applied${seed ? ' + dev seed loaded' : ''}.`);
    } finally {
      await db.close();
    }
  })().catch((err) => {
    console.error('[migrate] Failed:', err);
    process.exit(1);
  });
}
