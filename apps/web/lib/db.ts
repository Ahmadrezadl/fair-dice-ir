import 'server-only';
import pg from 'pg';

const g = globalThis as unknown as { __fdPool?: pg.Pool };

/** Shared Postgres pool (DATABASE_URL). */
export function db(): pg.Pool {
  if (!g.__fdPool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    g.__fdPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    g.__fdPool.on('error', (e) => console.error('pg pool error', e.message));
  }
  return g.__fdPool;
}

export async function q<T extends pg.QueryResultRow = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await db().query<T>(sql, params);
  return r.rows;
}
