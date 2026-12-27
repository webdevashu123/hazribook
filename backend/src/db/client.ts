import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { env } from '../config/env';

export interface DbQueryResult<T extends QueryResultRow = any> {
  rows: T[];
  rowCount: number;
}

export interface DbExecutor {
  query<T extends QueryResultRow = any>(sql: string, params?: unknown[]): Promise<DbQueryResult<T>>;
  exec(sql: string): Promise<void>;
}

export interface DbClient extends DbExecutor {
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  readonly kind: 'pg' | 'pglite';
}

let activeDb: DbClient | null = null;
let warnedInsecureSsl = false;

/** Build a production PostgreSQL client (Supabase Free, Neon Free, Oracle Always Free, Docker). */
export function createPgClient(connectionString: string): DbClient {
  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  let cleanConn = connectionString;
  if (!isLocal) {
    try {
      const u = new URL(connectionString);
      // Manage TLS explicitly below so PG_CA_CERT pinning is honored consistently.
      u.searchParams.delete('sslmode');
      cleanConn = u.toString();
    } catch {
      cleanConn = connectionString;
    }
  }

  let sslConfig: undefined | { rejectUnauthorized: boolean; ca?: string };
  if (!isLocal) {
    if (env.pgCaCert) {
      sslConfig = { rejectUnauthorized: true, ca: env.pgCaCert };
    } else if (env.pgSslRejectUnauthorized) {
      sslConfig = { rejectUnauthorized: true };
    } else {
      if (!warnedInsecureSsl && env.isProd) {
        warnedInsecureSsl = true;
        console.warn(
          '[db] PG_CA_CERT is not set; TLS cert verification is relaxed for pooler compatibility. Set PG_CA_CERT in production to pin Supabase CA.'
        );
      }
      sslConfig = { rejectUnauthorized: false };
    }
  }

  const pool = new Pool({
    connectionString: cleanConn,
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: process.env.VERCEL ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: sslConfig,
  });

  return {
    kind: 'pg',
    async query<T extends QueryResultRow = any>(sql: string, params: unknown[] = []) {
      const result = await pool.query<T>(sql, params);
      return { rows: result.rows, rowCount: result.rowCount ?? result.rows.length };
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>) {
      const client: PoolClient = await pool.connect();
      try {
        await client.query('BEGIN');
        const tx: DbExecutor = {
          async query<R extends QueryResultRow = any>(sql: string, params: unknown[] = []) {
            const res = await client.query<R>(sql, params);
            return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
          },
          async exec(sql: string) {
            await client.query(sql);
          },
        };
        const out = await fn(tx);
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

/**
 * Build an embedded PGlite (WebAssembly PostgreSQL) client for zero-setup dev & tests!
 * Runs the EXACT same PostgreSQL schema, views, enums, partial indexes, and RLS SQL.
 */
export async function createPgliteClient(dataDir?: string): Promise<DbClient> {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  await db.waitReady;

  return {
    kind: 'pglite',
    async query<T extends QueryResultRow = any>(sql: string, params: unknown[] = []) {
      const res = await db.query<T>(sql, params as any[]);
      return { rows: res.rows as T[], rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string) {
      await db.exec(sql);
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>) {
      return db.transaction(async (rawTx) => {
        const tx: DbExecutor = {
          async query<R extends QueryResultRow = any>(sql: string, params: unknown[] = []) {
            const res = await rawTx.query<R>(sql, params as any[]);
            return { rows: res.rows as R[], rowCount: res.affectedRows ?? res.rows.length };
          },
          async exec(sql: string) {
            await rawTx.exec(sql);
          },
        };
        return fn(tx);
      });
    },
    async close() {
      await db.close();
    },
  };
}

export async function initDb(customClient?: DbClient): Promise<DbClient> {
  if (customClient) {
    activeDb = customClient;
    return activeDb;
  }
  if (env.databaseUrl) {
    activeDb = createPgClient(env.databaseUrl);
  } else {
    activeDb = await createPgliteClient(env.pgliteDataDir);
  }
  return activeDb;
}

export function setDb(client: DbClient) {
  activeDb = client;
}

export function getDb(): DbClient {
  if (!activeDb) {
    throw new Error('Database has not been initialized. Call initDb() first.');
  }
  return activeDb;
}

export function hasDb(): boolean {
  return Boolean(activeDb);
}
